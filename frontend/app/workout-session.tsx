import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';

const COLORS = {
  primary: '#2563EB',
  secondary: '#F97316',
  background: '#F3F4F6',
  white: '#FFFFFF',
  text: '#1F2937',
  textLight: '#6B7280',
  success: '#10B981',
  error: '#EF4444',
};

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Exercise {
  id: string;
  name: string;
  category: string;
  muscle_groups: string[];
  instructions: string[];
}

interface WorkoutExercise {
  exercise_id: string;
  sets: number;
  reps?: number;
  duration?: number;
  weight?: number;
  rest_time?: number;
  order: number;
}

interface Workout {
  id: string;
  name: string;
  exercises: WorkoutExercise[];
}

interface WorkoutSession {
  id: string;
  workout_id: string;
  workout_name: string;
  started_at: string;
  exercises: {
    exercise_id: string;
    sets_completed: Array<{ reps?: number; weight?: number; duration?: number }>;
  }[];
}

interface SetModalData {
  exerciseId: string;
  exerciseName: string;
  setNumber: number;
  plannedReps?: number;
  plannedWeight?: number;
  plannedDuration?: number;
}

export default function WorkoutSessionScreen() {
  const { sessionId, workoutId } = useLocalSearchParams<{ sessionId: string; workoutId: string }>();
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [session, setSession] = useState<WorkoutSession | null>(null);
  const [exercises, setExercises] = useState<{ [key: string]: Exercise }>({});
  const [isLoading, setIsLoading] = useState(true);
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
  const [timer, setTimer] = useState(0);
  const [isResting, setIsResting] = useState(false);
  const [restTimer, setRestTimer] = useState(0);
  const [showSetModal, setShowSetModal] = useState(false);
  const [setModalData, setSetModalData] = useState<SetModalData | null>(null);
  const [setForm, setSetForm] = useState({ reps: '', weight: '', duration: '' });

  useEffect(() => {
    if (sessionId && workoutId) {
      loadWorkoutSession();
    }
  }, [sessionId, workoutId]);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimer(prev => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isResting && restTimer > 0) {
      interval = setInterval(() => {
        setRestTimer(prev => {
          if (prev <= 1) {
            setIsResting(false);
            Alert.alert('Rest Complete', 'Time to start your next set!');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isResting, restTimer]);

  const loadWorkoutSession = async () => {
    try {
      const [workoutResponse, sessionResponse] = await Promise.all([
        fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/workouts/${workoutId}`, {
          credentials: 'include',
        }),
        fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/workout-sessions?is_completed=false`, {
          credentials: 'include',
        })
      ]);

      if (workoutResponse.ok && sessionResponse.ok) {
        const workoutData = await workoutResponse.json();
        const sessionsData = await sessionResponse.json();
        const currentSession = sessionsData.find((s: WorkoutSession) => s.id === sessionId);

        setWorkout(workoutData);
        setSession(currentSession);

        // Load exercise details
        const exercisePromises = workoutData.exercises.map((we: WorkoutExercise) =>
          fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/exercises/${we.exercise_id}`, {
            credentials: 'include',
          }).then(res => res.json())
        );

        const exerciseData = await Promise.all(exercisePromises);
        const exerciseMap: { [key: string]: Exercise } = {};
        exerciseData.forEach((exercise: Exercise) => {
          exerciseMap[exercise.id] = exercise;
        });
        setExercises(exerciseMap);
      }
    } catch (error) {
      console.error('Failed to load workout session:', error);
      Alert.alert('Error', 'Failed to load workout session');
      router.back();
    } finally {
      setIsLoading(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const openSetModal = (exerciseId: string, setNumber: number) => {
    const workoutExercise = workout?.exercises.find(we => we.exercise_id === exerciseId);
    const exercise = exercises[exerciseId];
    
    if (!workoutExercise || !exercise) return;

    setSetModalData({
      exerciseId,
      exerciseName: exercise.name,
      setNumber,
      plannedReps: workoutExercise.reps,
      plannedWeight: workoutExercise.weight,
      plannedDuration: workoutExercise.duration,
    });
    
    setSetForm({
      reps: workoutExercise.reps?.toString() || '',
      weight: workoutExercise.weight?.toString() || '',
      duration: workoutExercise.duration?.toString() || '',
    });
    
    setShowSetModal(true);
  };

  const completeSet = async () => {
    if (!setModalData || !session) return;

    try {
      const setData: any = {};
      if (setForm.reps) setData.reps = parseInt(setForm.reps);
      if (setForm.weight) setData.weight = parseFloat(setForm.weight);
      if (setForm.duration) setData.duration = parseInt(setForm.duration);

      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/workout-sessions/${session.id}/exercise`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          exercise_id: setModalData.exerciseId,
          set_data: setData,
        }),
      });

      if (response.ok) {
        setShowSetModal(false);
        
        // Start rest timer
        const workoutExercise = workout?.exercises.find(we => we.exercise_id === setModalData.exerciseId);
        if (workoutExercise?.rest_time) {
          setRestTimer(workoutExercise.rest_time);
          setIsResting(true);
        }
        
        // Reload session to get updated data
        await loadWorkoutSession();
      } else {
        Alert.alert('Error', 'Failed to record set');
      }
    } catch (error) {
      console.error('Failed to complete set:', error);
      Alert.alert('Error', 'Failed to record set');
    }
  };

  const completeWorkout = async () => {
    if (!session) return;

    Alert.alert(
      'Complete Workout',
      'Are you sure you want to finish this workout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Complete',
          onPress: async () => {
            try {
              const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/workout-sessions/${session.id}/complete`, {
                method: 'PUT',
                headers: {
                  'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify({
                  calories_burned: Math.floor(timer * 0.1), // Simple calorie estimation
                }),
              });

              if (response.ok) {
                Alert.alert('Congratulations!', 'Workout completed successfully!', [
                  { text: 'OK', onPress: () => router.replace('/') },
                ]);
              } else {
                Alert.alert('Error', 'Failed to complete workout');
              }
            } catch (error) {
              console.error('Failed to complete workout:', error);
              Alert.alert('Error', 'Failed to complete workout');
            }
          },
        },
      ]
    );
  };

  const getCompletedSets = (exerciseId: string) => {
    const sessionExercise = session?.exercises.find(e => e.exercise_id === exerciseId);
    return sessionExercise?.sets_completed.length || 0;
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading workout session...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!workout || !session) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={64} color={COLORS.textLight} />
          <Text style={styles.errorTitle}>Session not found</Text>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const sortedExercises = workout.exercises.sort((a, b) => a.order - b.order);
  const currentExercise = sortedExercises[currentExerciseIndex];
  const currentExerciseData = currentExercise ? exercises[currentExercise.exercise_id] : null;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerButton}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.workoutName}>{workout.name}</Text>
          <Text style={styles.timer}>{formatTime(timer)}</Text>
        </View>
        <TouchableOpacity onPress={completeWorkout} style={styles.headerButton}>
          <Ionicons name="checkmark" size={24} color={COLORS.success} />
        </TouchableOpacity>
      </View>

      {isResting && (
        <View style={styles.restBanner}>
          <Ionicons name="time" size={20} color={COLORS.white} />
          <Text style={styles.restText}>Rest Time: {formatTime(restTimer)}</Text>
        </View>
      )}

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.progressSection}>
          <Text style={styles.sectionTitle}>Progress</Text>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${((currentExerciseIndex + 1) / workout.exercises.length) * 100}%`,
                },
              ]}
            />
          </View>
          <Text style={styles.progressText}>
            Exercise {currentExerciseIndex + 1} of {workout.exercises.length}
          </Text>
        </View>

        {currentExerciseData && (
          <View style={styles.currentExerciseSection}>
            <Text style={styles.sectionTitle}>Current Exercise</Text>
            <View style={styles.currentExerciseCard}>
              <Text style={styles.currentExerciseName}>{currentExerciseData.name}</Text>
              <Text style={styles.currentExerciseCategory}>{currentExerciseData.category}</Text>
              
              <View style={styles.exerciseMeta}>
                <Text style={styles.metaText}>
                  Sets: {getCompletedSets(currentExercise.exercise_id)}/{currentExercise.sets}
                </Text>
                {currentExercise.reps && (
                  <Text style={styles.metaText}>Reps: {currentExercise.reps}</Text>
                )}
                {currentExercise.weight && (
                  <Text style={styles.metaText}>Weight: {currentExercise.weight}kg</Text>
                )}
              </View>

              <View style={styles.setsContainer}>
                {Array.from({ length: currentExercise.sets }, (_, index) => {
                  const isCompleted = getCompletedSets(currentExercise.exercise_id) > index;
                  return (
                    <TouchableOpacity
                      key={index}
                      style={[
                        styles.setButton,
                        isCompleted && styles.completedSetButton,
                      ]}
                      onPress={() => openSetModal(currentExercise.exercise_id, index + 1)}
                      disabled={isCompleted}
                    >
                      <Text
                        style={[
                          styles.setButtonText,
                          isCompleted && styles.completedSetButtonText,
                        ]}
                      >
                        {isCompleted ? '✓' : index + 1}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {currentExerciseData.instructions && currentExerciseData.instructions.length > 0 && (
                <View style={styles.instructionsContainer}>
                  <Text style={styles.instructionsTitle}>Instructions:</Text>
                  {currentExerciseData.instructions.map((instruction, index) => (
                    <Text key={index} style={styles.instructionText}>
                      {index + 1}. {instruction}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          </View>
        )}

        <View style={styles.navigationSection}>
          <TouchableOpacity
            style={[
              styles.navigationButton,
              currentExerciseIndex === 0 && styles.disabledButton,
            ]}
            onPress={() => setCurrentExerciseIndex(prev => Math.max(0, prev - 1))}
            disabled={currentExerciseIndex === 0}
          >
            <Ionicons name="chevron-back" size={20} color={COLORS.white} />
            <Text style={styles.navigationButtonText}>Previous</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.navigationButton,
              currentExerciseIndex === workout.exercises.length - 1 && styles.disabledButton,
            ]}
            onPress={() => setCurrentExerciseIndex(prev => Math.min(workout.exercises.length - 1, prev + 1))}
            disabled={currentExerciseIndex === workout.exercises.length - 1}
          >
            <Text style={styles.navigationButtonText}>Next</Text>
            <Ionicons name="chevron-forward" size={20} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Set Modal */}
      <Modal
        visible={showSetModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowSetModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {setModalData?.exerciseName} - Set {setModalData?.setNumber}
            </Text>

            <View style={styles.inputContainer}>
              {setModalData?.plannedReps && (
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Reps</Text>
                  <TextInput
                    style={styles.input}
                    value={setForm.reps}
                    onChangeText={(text) => setSetForm(prev => ({ ...prev, reps: text }))}
                    keyboardType="numeric"
                    placeholder={setModalData.plannedReps.toString()}
                  />
                </View>
              )}

              {setModalData?.plannedWeight && (
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Weight (kg)</Text>
                  <TextInput
                    style={styles.input}
                    value={setForm.weight}
                    onChangeText={(text) => setSetForm(prev => ({ ...prev, weight: text }))}
                    keyboardType="numeric"
                    placeholder={setModalData.plannedWeight.toString()}
                  />
                </View>
              )}

              {setModalData?.plannedDuration && (
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Duration (seconds)</Text>
                  <TextInput
                    style={styles.input}
                    value={setForm.duration}
                    onChangeText={(text) => setSetForm(prev => ({ ...prev, duration: text }))}
                    keyboardType="numeric"
                    placeholder={setModalData.plannedDuration.toString()}
                  />
                </View>
              )}
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setShowSetModal(false)}
              >
                <Text style={styles.modalCancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalCompleteButton}
                onPress={completeSet}
              >
                <Text style={styles.modalCompleteButtonText}>Complete Set</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.background,
  },
  headerButton: {
    padding: 8,
  },
  headerCenter: {
    alignItems: 'center',
  },
  workoutName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    fontFamily: 'Montserrat',
  },
  timer: {
    fontSize: 16,
    color: COLORS.primary,
    fontFamily: 'RobotoMono',
    marginTop: 2,
  },
  restBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.secondary,
    paddingVertical: 12,
  },
  restText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
    fontFamily: 'Montserrat',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: COLORS.textLight,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: 16,
    fontFamily: 'Montserrat',
  },
  backButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 24,
  },
  backButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  progressSection: {
    marginVertical: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 16,
    fontFamily: 'Montserrat',
  },
  progressBar: {
    height: 8,
    backgroundColor: COLORS.background,
    borderRadius: 4,
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 4,
  },
  progressText: {
    fontSize: 14,
    color: COLORS.textLight,
    textAlign: 'center',
  },
  currentExerciseSection: {
    marginBottom: 24,
  },
  currentExerciseCard: {
    backgroundColor: COLORS.white,
    padding: 24,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  currentExerciseName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
    fontFamily: 'Montserrat',
  },
  currentExerciseCategory: {
    fontSize: 16,
    color: COLORS.textLight,
    textTransform: 'capitalize',
    marginBottom: 16,
  },
  exerciseMeta: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
  },
  metaText: {
    fontSize: 14,
    color: COLORS.textLight,
    fontWeight: '500',
  },
  setsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 20,
    gap: 12,
  },
  setButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  completedSetButton: {
    backgroundColor: COLORS.success,
  },
  setButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
  completedSetButtonText: {
    fontSize: 20,
  },
  instructionsContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.background,
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
    fontFamily: 'Montserrat',
  },
  instructionText: {
    fontSize: 14,
    color: COLORS.textLight,
    marginBottom: 4,
    lineHeight: 20,
  },
  navigationSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 40,
  },
  navigationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  disabledButton: {
    backgroundColor: COLORS.textLight,
    opacity: 0.5,
  },
  navigationButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: 'bold',
    marginHorizontal: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 20,
    textAlign: 'center',
    fontFamily: 'Montserrat',
  },
  inputContainer: {
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    color: COLORS.textLight,
    marginBottom: 8,
    fontWeight: '500',
  },
  input: {
    backgroundColor: COLORS.background,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: COLORS.text,
    fontFamily: 'RobotoMono',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
  },
  modalCancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.textLight,
    alignItems: 'center',
  },
  modalCancelButtonText: {
    color: COLORS.textLight,
    fontSize: 16,
    fontWeight: '500',
  },
  modalCompleteButton: {
    flex: 1,
    backgroundColor: COLORS.success,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalCompleteButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
});