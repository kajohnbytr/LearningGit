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
import { router } from 'expo-router';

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
  exercises: Exercise[];
  image_url?: string;
  is_template: boolean;
}

export default function WorkoutsScreen() {
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');

  const categories = [
    { id: 'all', name: 'All', icon: 'grid' },
    { id: 'strength', name: 'Strength', icon: 'barbell' },
    { id: 'cardio', name: 'Cardio', icon: 'heart' },
    { id: 'flexibility', name: 'Flexibility', icon: 'body' },
    { id: 'mixed', name: 'Mixed', icon: 'fitness' },
  ];

  useEffect(() => {
    loadWorkouts();
  }, []);

  const loadWorkouts = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/workouts`, {
        credentials: 'include',
      });

      if (response.ok) {
        const workoutsData = await response.json();
        setWorkouts(workoutsData);
      } else if (response.status === 401) {
        Alert.alert('Authentication Required', 'Please log in to view workouts');
        router.replace('/');
      }
    } catch (error) {
      console.error('Failed to load workouts:', error);
      Alert.alert('Error', 'Failed to load workouts');
    } finally {
      setIsLoading(false);
    }
  };

  const startWorkout = async (workout: Workout) => {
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

  const filteredWorkouts = activeCategory === 'all' 
    ? workouts 
    : workouts.filter(workout => workout.category === activeCategory);

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'beginner': return COLORS.success;
      case 'intermediate': return COLORS.secondary;
      case 'advanced': return COLORS.primary;
      default: return COLORS.textLight;
    }
  };

  const WorkoutCard = ({ workout }: { workout: Workout }) => (
    <TouchableOpacity
      style={styles.workoutCard}
      onPress={() => router.push({
        pathname: '/workout-detail',
        params: { workoutId: workout.id },
      })}
    >
      <Image
        source={{ uri: workout.image_url || 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b' }}
        style={styles.workoutImage}
      />
      <View style={styles.workoutInfo}>
        <View style={styles.workoutHeader}>
          <Text style={styles.workoutName}>{workout.name}</Text>
          <View style={[styles.difficultyBadge, { backgroundColor: getDifficultyColor(workout.difficulty) }]}>
            <Text style={styles.difficultyText}>{workout.difficulty}</Text>
          </View>
        </View>
        
        <Text style={styles.workoutDescription} numberOfLines={2}>
          {workout.description || 'Complete workout routine'}
        </Text>
        
        <View style={styles.workoutMeta}>
          <View style={styles.metaItem}>
            <Ionicons name="time-outline" size={16} color={COLORS.textLight} />
            <Text style={styles.metaText}>{workout.duration || 30} min</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="list-outline" size={16} color={COLORS.textLight} />
            <Text style={styles.metaText}>{workout.exercises.length} exercises</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="fitness-outline" size={16} color={COLORS.textLight} />
            <Text style={styles.metaText}>{workout.category}</Text>
          </View>
        </View>
        
        <TouchableOpacity
          style={styles.startButton}
          onPress={() => startWorkout(workout)}
        >
          <Ionicons name="play" size={20} color={COLORS.white} />
          <Text style={styles.startButtonText}>Start Workout</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Workouts</Text>
        <TouchableOpacity
          onPress={() => router.push('/create-workout')}
          style={styles.addButton}
        >
          <Ionicons name="add" size={24} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoriesContainer}
        contentContainerStyle={styles.categoriesContent}
      >
        {categories.map((category) => (
          <TouchableOpacity
            key={category.id}
            style={[
              styles.categoryButton,
              activeCategory === category.id && styles.activeCategoryButton,
            ]}
            onPress={() => setActiveCategory(category.id)}
          >
            <Ionicons
              name={category.icon as any}
              size={20}
              color={activeCategory === category.id ? COLORS.white : COLORS.textLight}
            />
            <Text
              style={[
                styles.categoryText,
                activeCategory === category.id && styles.activeCategoryText,
              ]}
            >
              {category.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading workouts...</Text>
        </View>
      ) : (
        <ScrollView style={styles.workoutsList} showsVerticalScrollIndicator={false}>
          {filteredWorkouts.length > 0 ? (
            filteredWorkouts.map((workout) => (
              <WorkoutCard key={workout.id} workout={workout} />
            ))
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="barbell-outline" size={64} color={COLORS.textLight} />
              <Text style={styles.emptyTitle}>No workouts found</Text>
              <Text style={styles.emptyDescription}>
                {activeCategory === 'all'
                  ? 'Create your first workout to get started'
                  : 'No workouts in this category yet'}
              </Text>
              <TouchableOpacity
                style={styles.createButton}
                onPress={() => router.push('/create-workout')}
              >
                <Text style={styles.createButtonText}>Create Workout</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      )}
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
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    fontFamily: 'Montserrat',
  },
  addButton: {
    padding: 8,
  },
  categoriesContainer: {
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.background,
  },
  categoriesContent: {
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  categoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.background,
    marginRight: 12,
  },
  activeCategoryButton: {
    backgroundColor: COLORS.primary,
  },
  categoryText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textLight,
  },
  activeCategoryText: {
    color: COLORS.white,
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
  workoutsList: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  workoutCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  workoutImage: {
    width: '100%',
    height: 160,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  workoutInfo: {
    padding: 20,
  },
  workoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  workoutName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
    flex: 1,
    fontFamily: 'Montserrat',
  },
  difficultyBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  difficultyText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  workoutDescription: {
    fontSize: 14,
    color: COLORS.textLight,
    marginBottom: 16,
    lineHeight: 20,
  },
  workoutMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    marginLeft: 4,
    fontSize: 12,
    color: COLORS.textLight,
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
  },
  startButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
    fontFamily: 'Montserrat',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: 16,
    fontFamily: 'Montserrat',
  },
  emptyDescription: {
    fontSize: 16,
    color: COLORS.textLight,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 40,
  },
  createButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 24,
  },
  createButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'Montserrat',
  },
});