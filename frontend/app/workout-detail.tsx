import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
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
};

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Exercise {
  id: string;
  name: string;
  category: string;
  muscle_groups: string[];
  equipment: string[];
  instructions: string[];
  difficulty: string;
  image_url?: string;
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
  description?: string;
  category: string;
  difficulty: string;
  duration?: number;
  exercises: WorkoutExercise[];
  image_url?: string;
  is_template: boolean;
}

export default function WorkoutDetailScreen() {
  const { workoutId } = useLocalSearchParams<{ workoutId: string }>();
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [exercises, setExercises] = useState<{ [key: string]: Exercise }>({});
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (workoutId) {
      loadWorkoutDetail();
    }
  }, [workoutId]);

  const loadWorkoutDetail = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/workouts/${workoutId}`, {
        credentials: 'include',
      });

      if (response.ok) {
        const workoutData = await response.json();
        setWorkout(workoutData);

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
      } else if (response.status === 401) {
        Alert.alert('Authentication Required', 'Please log in to view workout details');
        router.replace('/');
      } else {
        Alert.alert('Error', 'Failed to load workout details');
        router.back();
      }
    } catch (error) {
      console.error('Failed to load workout detail:', error);
      Alert.alert('Error', 'Failed to load workout details');
      router.back();
    } finally {
      setIsLoading(false);
    }
  };

  const startWorkout = async () => {
    if (!workout) return;

    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/workout-sessions/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ workout_id: workout.id }),
      });

      if (response.ok) {
        const session = await response.json();
        router.push({
          pathname: '/workout-session',
          params: { sessionId: session.id, workoutId: workout.id },
        });
      } else {
        Alert.alert('Error', 'Failed to start workout session');
      }
    } catch (error) {
      console.error('Failed to start workout:', error);
      Alert.alert('Error', 'Failed to start workout');
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'beginner': return COLORS.success;
      case 'intermediate': return COLORS.secondary;
      case 'advanced': return COLORS.primary;
      default: return COLORS.textLight;
    }
  };

  const ExerciseCard = ({ workoutExercise, exercise }: { workoutExercise: WorkoutExercise; exercise: Exercise }) => (
    <View style={styles.exerciseCard}>
      <Image
        source={{ uri: exercise.image_url || 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b' }}
        style={styles.exerciseImage}
      />
      <View style={styles.exerciseInfo}>
        <Text style={styles.exerciseName}>{exercise.name}</Text>
        <Text style={styles.exerciseCategory}>{exercise.category}</Text>
        
        <View style={styles.exerciseMeta}>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Sets:</Text>
            <Text style={styles.metaValue}>{workoutExercise.sets}</Text>
          </View>
          {workoutExercise.reps && (
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Reps:</Text>
              <Text style={styles.metaValue}>{workoutExercise.reps}</Text>
            </View>
          )}
          {workoutExercise.duration && (
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Duration:</Text>
              <Text style={styles.metaValue}>{workoutExercise.duration}s</Text>
            </View>
          )}
          {workoutExercise.weight && (
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Weight:</Text>
              <Text style={styles.metaValue}>{workoutExercise.weight}kg</Text>
            </View>
          )}
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Rest:</Text>
            <Text style={styles.metaValue}>{workoutExercise.rest_time || 60}s</Text>
          </View>
        </View>

        <View style={styles.muscleGroups}>
          {exercise.muscle_groups.map((muscle, index) => (
            <View key={index} style={styles.muscleTag}>
              <Text style={styles.muscleText}>{muscle}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Workout Details</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading workout...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!workout) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Workout Details</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={64} color={COLORS.textLight} />
          <Text style={styles.errorTitle}>Workout not found</Text>
          <Text style={styles.errorDescription}>This workout may have been deleted or you don't have access to it.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const sortedExercises = workout.exercises.sort((a, b) => a.order - b.order);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Workout Details</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.workoutHeader}>
          <Image
            source={{ uri: workout.image_url || 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b' }}
            style={styles.workoutImage}
          />
          <View style={styles.workoutInfo}>
            <View style={styles.workoutTitleRow}>
              <Text style={styles.workoutName}>{workout.name}</Text>
              <View style={[styles.difficultyBadge, { backgroundColor: getDifficultyColor(workout.difficulty) }]}>
                <Text style={styles.difficultyText}>{workout.difficulty}</Text>
              </View>
            </View>
            
            {workout.description && (
              <Text style={styles.workoutDescription}>{workout.description}</Text>
            )}
            
            <View style={styles.workoutMeta}>
              <View style={styles.metaItem}>
                <Ionicons name="time-outline" size={20} color={COLORS.textLight} />
                <Text style={styles.metaText}>{workout.duration || 30} min</Text>
              </View>
              <View style={styles.metaItem}>
                <Ionicons name="list-outline" size={20} color={COLORS.textLight} />
                <Text style={styles.metaText}>{workout.exercises.length} exercises</Text>
              </View>
              <View style={styles.metaItem}>
                <Ionicons name="fitness-outline" size={20} color={COLORS.textLight} />
                <Text style={styles.metaText}>{workout.category}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Exercises ({workout.exercises.length})</Text>
          {sortedExercises.map((workoutExercise, index) => {
            const exercise = exercises[workoutExercise.exercise_id];
            if (!exercise) return null;
            
            return (
              <View key={workoutExercise.exercise_id} style={styles.exerciseContainer}>
                <View style={styles.exerciseNumber}>
                  <Text style={styles.exerciseNumberText}>{index + 1}</Text>
                </View>
                <ExerciseCard workoutExercise={workoutExercise} exercise={exercise} />
              </View>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.startWorkoutButton} onPress={startWorkout}>
          <Ionicons name="play" size={24} color={COLORS.white} />
          <Text style={styles.startWorkoutButtonText}>Start Workout</Text>
        </TouchableOpacity>
      </View>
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
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
    fontFamily: 'Montserrat',
  },
  placeholder: {
    width: 40,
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
  errorDescription: {
    fontSize: 16,
    color: COLORS.textLight,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 24,
  },
  content: {
    flex: 1,
  },
  workoutHeader: {
    backgroundColor: COLORS.white,
    marginBottom: 24,
  },
  workoutImage: {
    width: '100%',
    height: 200,
  },
  workoutInfo: {
    padding: 24,
  },
  workoutTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  workoutName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.text,
    flex: 1,
    fontFamily: 'Montserrat',
  },
  difficultyBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  difficultyText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  workoutDescription: {
    fontSize: 16,
    color: COLORS.textLight,
    marginBottom: 20,
    lineHeight: 24,
  },
  workoutMeta: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    marginLeft: 8,
    fontSize: 14,
    color: COLORS.textLight,
    fontWeight: '500',
  },
  section: {
    paddingHorizontal: 24,
    marginBottom: 100, // Space for fixed footer
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 20,
    fontFamily: 'Montserrat',
  },
  exerciseContainer: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  exerciseNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    marginTop: 12,
  },
  exerciseNumberText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
  exerciseCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  exerciseImage: {
    width: '100%',
    height: 120,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  exerciseInfo: {
    padding: 16,
  },
  exerciseName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
    fontFamily: 'Montserrat',
  },
  exerciseCategory: {
    fontSize: 14,
    color: COLORS.textLight,
    textTransform: 'capitalize',
    marginBottom: 12,
  },
  exerciseMeta: {
    marginBottom: 12,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  metaLabel: {
    fontSize: 14,
    color: COLORS.textLight,
  },
  metaValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.text,
    fontFamily: 'RobotoMono',
  },
  muscleGroups: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  muscleTag: {
    backgroundColor: COLORS.background,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  muscleText: {
    fontSize: 12,
    color: COLORS.textLight,
    textTransform: 'capitalize',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.white,
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderTopWidth: 1,
    borderTopColor: COLORS.background,
  },
  startWorkoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 16,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  startWorkoutButtonText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 8,
    fontFamily: 'Montserrat',
  },
});