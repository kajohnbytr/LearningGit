import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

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
  equipment: string[];
  difficulty: string;
  image_url?: string;
}

interface WorkoutExercise {
  exercise_id: string;
  sets: number;
  reps?: number;
  duration?: number;
  weight?: number;
  rest_time: number;
  order: number;
}

interface WorkoutForm {
  name: string;
  description: string;
  category: string;
  difficulty: string;
  exercises: WorkoutExercise[];
}

export default function CreateWorkoutScreen() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selectedExercises, setSelectedExercises] = useState<WorkoutExercise[]>([]);
  const [workoutForm, setWorkoutForm] = useState<WorkoutForm>({
    name: '',
    description: '',
    category: 'strength',
    difficulty: 'beginner',
    exercises: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('info');

  const categories = ['strength', 'cardio', 'flexibility', 'mixed'];
  const difficulties = ['beginner', 'intermediate', 'advanced'];

  useEffect(() => {
    loadExercises();
  }, []);

  const loadExercises = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/exercises`, {
        credentials: 'include',
      });

      if (response.ok) {
        const exercisesData = await response.json();
        setExercises(exercisesData);
      } else if (response.status === 401) {
        Alert.alert('Authentication Required', 'Please log in to create workouts');
        router.replace('/');
      }
    } catch (error) {
      console.error('Failed to load exercises:', error);
      Alert.alert('Error', 'Failed to load exercises');
    } finally {
      setIsLoading(false);
    }
  };

  const addExercise = (exercise: Exercise) => {
    const newWorkoutExercise: WorkoutExercise = {
      exercise_id: exercise.id,
      sets: 3,
      reps: 10,
      rest_time: 60,
      order: selectedExercises.length + 1,
    };

    const isAlreadyAdded = selectedExercises.some(we => we.exercise_id === exercise.id);
    if (isAlreadyAdded) {
      Alert.alert('Already Added', 'This exercise is already in your workout');
      return;
    }

    setSelectedExercises([...selectedExercises, newWorkoutExercise]);
  };

  const removeExercise = (exerciseId: string) => {
    const updatedExercises = selectedExercises
      .filter(we => we.exercise_id !== exerciseId)
      .map((we, index) => ({ ...we, order: index + 1 }));
    setSelectedExercises(updatedExercises);
  };

  const updateExercise = (exerciseId: string, field: keyof WorkoutExercise, value: any) => {
    setSelectedExercises(prev =>
      prev.map(we =>
        we.exercise_id === exerciseId ? { ...we, [field]: value } : we
      )
    );
  };

  const saveWorkout = async () => {
    if (!workoutForm.name.trim()) {
      Alert.alert('Validation Error', 'Please enter a workout name');
      return;
    }

    if (selectedExercises.length === 0) {
      Alert.alert('Validation Error', 'Please add at least one exercise');
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/workouts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          ...workoutForm,
          exercises: selectedExercises,
        }),
      });

      if (response.ok) {
        Alert.alert('Success', 'Workout created successfully!', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      } else {
        const error = await response.json();
        Alert.alert('Error', error.detail || 'Failed to create workout');
      }
    } catch (error) {
      console.error('Failed to save workout:', error);
      Alert.alert('Error', 'Failed to create workout');
    } finally {
      setIsSaving(false);
    }
  };

  const ExerciseCard = ({ exercise }: { exercise: Exercise }) => {
    const isSelected = selectedExercises.some(we => we.exercise_id === exercise.id);
    
    return (
      <TouchableOpacity
        style={[styles.exerciseCard, isSelected && styles.selectedExerciseCard]}
        onPress={() => addExercise(exercise)}
        disabled={isSelected}
      >
        <View style={styles.exerciseInfo}>
          <Text style={styles.exerciseName}>{exercise.name}</Text>
          <Text style={styles.exerciseCategory}>{exercise.category}</Text>
          <View style={styles.muscleGroups}>
            {exercise.muscle_groups.slice(0, 3).map((muscle, index) => (
              <View key={index} style={styles.muscleTag}>
                <Text style={styles.muscleText}>{muscle}</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={styles.exerciseAction}>
          {isSelected ? (
            <Ionicons name="checkmark-circle" size={24} color={COLORS.success} />
          ) : (
            <Ionicons name="add-circle-outline" size={24} color={COLORS.primary} />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const SelectedExerciseCard = ({ workoutExercise, exercise }: { workoutExercise: WorkoutExercise; exercise: Exercise }) => (
    <View style={styles.selectedExercise}>
      <View style={styles.selectedExerciseHeader}>
        <Text style={styles.selectedExerciseName}>{exercise.name}</Text>
        <TouchableOpacity onPress={() => removeExercise(workoutExercise.exercise_id)}>
          <Ionicons name="close-circle" size={24} color={COLORS.error} />
        </TouchableOpacity>
      </View>
      
      <View style={styles.exerciseInputs}>
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Sets</Text>
          <TextInput
            style={styles.input}
            value={workoutExercise.sets.toString()}
            onChangeText={(text) => updateExercise(workoutExercise.exercise_id, 'sets', parseInt(text) || 1)}
            keyboardType="numeric"
            maxLength={2}
          />
        </View>
        
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Reps</Text>
          <TextInput
            style={styles.input}
            value={workoutExercise.reps?.toString() || ''}
            onChangeText={(text) => updateExercise(workoutExercise.exercise_id, 'reps', parseInt(text) || undefined)}
            keyboardType="numeric"
            maxLength={3}
            placeholder="0"
          />
        </View>
        
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Weight (kg)</Text>
          <TextInput
            style={styles.input}
            value={workoutExercise.weight?.toString() || ''}
            onChangeText={(text) => updateExercise(workoutExercise.exercise_id, 'weight', parseFloat(text) || undefined)}
            keyboardType="numeric"
            placeholder="0"
          />
        </View>
        
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Rest (s)</Text>
          <TextInput
            style={styles.input}
            value={workoutExercise.rest_time.toString()}
            onChangeText={(text) => updateExercise(workoutExercise.exercise_id, 'rest_time', parseInt(text) || 60)}
            keyboardType="numeric"
            maxLength={3}
          />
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
          <Text style={styles.headerTitle}>Create Workout</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading exercises...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create Workout</Text>
        <TouchableOpacity
          onPress={saveWorkout}
          disabled={isSaving}
          style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <Text style={styles.saveButtonText}>Save</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'info' && styles.activeTabButton]}
          onPress={() => setActiveTab('info')}
        >
          <Text style={[styles.tabText, activeTab === 'info' && styles.activeTabText]}>
            Info
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'exercises' && styles.activeTabButton]}
          onPress={() => setActiveTab('exercises')}
        >
          <Text style={[styles.tabText, activeTab === 'exercises' && styles.activeTabText]}>
            Exercises ({selectedExercises.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {activeTab === 'info' ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Workout Information</Text>
            
            <View style={styles.formGroup}>
              <Text style={styles.label}>Name *</Text>
              <TextInput
                style={styles.textInput}
                value={workoutForm.name}
                onChangeText={(text) => setWorkoutForm(prev => ({ ...prev, name: text }))}
                placeholder="Enter workout name"
                maxLength={50}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                value={workoutForm.description}
                onChangeText={(text) => setWorkoutForm(prev => ({ ...prev, description: text }))}
                placeholder="Describe your workout"
                multiline
                numberOfLines={3}
                maxLength={200}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Category</Text>
              <View style={styles.optionGrid}>
                {categories.map((category) => (
                  <TouchableOpacity
                    key={category}
                    style={[
                      styles.optionButton,
                      workoutForm.category === category && styles.selectedOptionButton,
                    ]}
                    onPress={() => setWorkoutForm(prev => ({ ...prev, category }))}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        workoutForm.category === category && styles.selectedOptionText,
                      ]}
                    >
                      {category}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Difficulty</Text>
              <View style={styles.optionGrid}>
                {difficulties.map((difficulty) => (
                  <TouchableOpacity
                    key={difficulty}
                    style={[
                      styles.optionButton,
                      workoutForm.difficulty === difficulty && styles.selectedOptionButton,
                    ]}
                    onPress={() => setWorkoutForm(prev => ({ ...prev, difficulty }))}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        workoutForm.difficulty === difficulty && styles.selectedOptionText,
                      ]}
                    >
                      {difficulty}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.section}>
            {selectedExercises.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Selected Exercises ({selectedExercises.length})</Text>
                {selectedExercises.map((workoutExercise) => {
                  const exercise = exercises.find(e => e.id === workoutExercise.exercise_id);
                  if (!exercise) return null;
                  return (
                    <SelectedExerciseCard
                      key={workoutExercise.exercise_id}
                      workoutExercise={workoutExercise}
                      exercise={exercise}
                    />
                  );
                })}
              </>
            )}

            <Text style={styles.sectionTitle}>Available Exercises</Text>
            {exercises.map((exercise) => (
              <ExerciseCard key={exercise.id} exercise={exercise} />
            ))}
          </View>
        )}
      </ScrollView>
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
  saveButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
  placeholder: {
    width: 60,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.background,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTabButton: {
    borderBottomColor: COLORS.primary,
  },
  tabText: {
    fontSize: 16,
    color: COLORS.textLight,
    fontWeight: '500',
  },
  activeTabText: {
    color: COLORS.primary,
    fontWeight: 'bold',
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
  content: {
    flex: 1,
  },
  section: {
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 20,
    fontFamily: 'Montserrat',
  },
  formGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
    fontFamily: 'Montserrat',
  },
  textInput: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.background,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: COLORS.text,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  optionButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.background,
  },
  selectedOptionButton: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  optionText: {
    fontSize: 14,
    color: COLORS.textLight,
    textTransform: 'capitalize',
  },
  selectedOptionText: {
    color: COLORS.white,
    fontWeight: 'bold',
  },
  exerciseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  selectedExerciseCard: {
    borderWidth: 2,
    borderColor: COLORS.success,
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
    fontFamily: 'Montserrat',
  },
  exerciseCategory: {
    fontSize: 14,
    color: COLORS.textLight,
    textTransform: 'capitalize',
    marginBottom: 8,
  },
  muscleGroups: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  muscleTag: {
    backgroundColor: COLORS.background,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  muscleText: {
    fontSize: 10,
    color: COLORS.textLight,
    textTransform: 'capitalize',
  },
  exerciseAction: {
    marginLeft: 12,
  },
  selectedExercise: {
    backgroundColor: COLORS.white,
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  selectedExerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  selectedExerciseName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    fontFamily: 'Montserrat',
  },
  exerciseInputs: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  inputGroup: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 12,
    color: COLORS.textLight,
    marginBottom: 4,
    textAlign: 'center',
  },
  input: {
    backgroundColor: COLORS.background,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 8,
    fontSize: 14,
    textAlign: 'center',
    fontFamily: 'RobotoMono',
  },
});