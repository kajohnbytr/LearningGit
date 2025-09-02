import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';

const COLORS = {
  primary: '#2563EB',
  secondary: '#F97316',
  background: '#F3F4F6',
  backgroundDark: '#111827',
  white: '#FFFFFF',
  text: '#1F2937',
  textLight: '#6B7280',
  success: '#10B981',
  error: '#EF4444',
};

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface User {
  id: string;
  email: string;
  name: string;
  picture?: string;
}

interface DailyStats {
  workouts_completed: number;
  total_exercise_time: number;
  calories_burned: number;
  steps: number;
}

interface ProgressSummary {
  today: DailyStats;
  streak: number;
  total_workouts: number;
}

export default function Index() {
  const [user, setUser] = useState<User | null>(null);
  const [progressSummary, setProgressSummary] = useState<ProgressSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  useEffect(() => {
    checkAuthAndLoadData();
    
    // Check for auth redirect with session_id
    const handleAuthRedirect = () => {
      const hash = window.location.hash;
      if (hash && hash.includes('session_id=')) {
        const sessionId = hash.split('session_id=')[1].split('&')[0];
        handleLogin(sessionId);
      }
    };

    handleAuthRedirect();
  }, []);

  const checkAuthAndLoadData = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/auth/me`, {
        credentials: 'include',
      });

      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
        await loadProgressSummary();
      }
    } catch (error) {
      console.log('Not authenticated');
    } finally {
      setIsLoading(false);
    }
  };

  const loadProgressSummary = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/progress/summary`, {
        credentials: 'include',
      });

      if (response.ok) {
        const summary = await response.json();
        setProgressSummary(summary);
      }
    } catch (error) {
      console.error('Failed to load progress summary:', error);
    }
  };

  const handleLogin = async (sessionId: string) => {
    setIsAuthenticating(true);
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ session_id: sessionId }),
      });

      const result = await response.json();

      if (result.success) {
        setUser(result.user);
        await loadProgressSummary();
        // Clear the hash from URL
        window.location.hash = '';
        Alert.alert('Success', 'Logged in successfully!');
      } else {
        Alert.alert('Error', result.message || 'Login failed');
      }
    } catch (error) {
      console.error('Login error:', error);
      Alert.alert('Error', 'Login failed. Please try again.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const startLogin = () => {
    const currentUrl = window.location.origin + '/profile';
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(currentUrl)}`;
    window.open(authUrl, '_self');
  };

  const handleLogout = async () => {
    try {
      await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
      
      setUser(null);
      setProgressSummary(null);
      Alert.alert('Success', 'Logged out successfully');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const StatCard = ({ icon, title, value, color }: any) => (
    <View style={[styles.statCard, { borderLeftColor: color }]}>
      <View style={styles.statHeader}>
        <Ionicons name={icon} size={24} color={color} />
        <Text style={styles.statTitle}>{title}</Text>
      </View>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );

  const QuickActionButton = ({ icon, title, onPress, color }: any) => (
    <TouchableOpacity
      style={[styles.actionButton, { backgroundColor: color }]}
      onPress={onPress}
    >
      <Ionicons name={icon} size={32} color={COLORS.white} />
      <Text style={styles.actionButtonText}>{title}</Text>
    </TouchableOpacity>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.welcomeContainer}>
          <View style={styles.welcomeContent}>
            <Ionicons name="fitness" size={80} color={COLORS.primary} />
            <Text style={styles.welcomeTitle}>FitTracker</Text>
            <Text style={styles.welcomeSubtitle}>
              Your personal fitness companion
            </Text>
            <Text style={styles.welcomeDescription}>
              Track your workouts, monitor progress, and achieve your fitness goals with our modern and motivating app.
            </Text>
            
            <TouchableOpacity
              style={[styles.loginButton, isAuthenticating && styles.loginButtonDisabled]}
              onPress={startLogin}
              disabled={isAuthenticating}
            >
              {isAuthenticating ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <>
                  <Ionicons name="log-in" size={24} color={COLORS.white} />
                  <Text style={styles.loginButtonText}>Get Started</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hello, {user.name}!</Text>
            <Text style={styles.date}>
              {new Date().toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </Text>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={24} color={COLORS.textLight} />
          </TouchableOpacity>
        </View>

        {progressSummary && (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Today's Summary</Text>
              <View style={styles.statsGrid}>
                <StatCard
                  icon="barbell"
                  title="Workouts"
                  value={progressSummary.today.workouts_completed}
                  color={COLORS.primary}
                />
                <StatCard
                  icon="flame"
                  title="Calories"
                  value={progressSummary.today.calories_burned}
                  color={COLORS.secondary}
                />
              </View>
              <View style={styles.statsGrid}>
                <StatCard
                  icon="time"
                  title="Exercise Time"
                  value={`${progressSummary.today.total_exercise_time} min`}
                  color={COLORS.success}
                />
                <StatCard
                  icon="trophy"
                  title="Streak"
                  value={`${progressSummary.streak} days`}
                  color={COLORS.primary}
                />
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Quick Actions</Text>
              <View style={styles.actionsGrid}>
                <QuickActionButton
                  icon="play"
                  title="Start Workout"
                  color={COLORS.primary}
                  onPress={() => router.push('/workouts')}
                />
                <QuickActionButton
                  icon="analytics"
                  title="View Progress"
                  color={COLORS.secondary}
                  onPress={() => router.push('/progress')}
                />
              </View>
              <View style={styles.actionsGrid}>
                <QuickActionButton
                  icon="add-circle"
                  title="Create Workout"
                  color={COLORS.success}
                  onPress={() => router.push('/create-workout')}
                />
                <QuickActionButton
                  icon="person"
                  title="Profile"
                  color={COLORS.textLight}
                  onPress={() => router.push('/profile')}
                />
              </View>
            </View>
          </>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: COLORS.textLight,
    fontFamily: 'Roboto',
  },
  welcomeContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  welcomeContent: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  welcomeTitle: {
    fontSize: 36,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: 24,
    fontFamily: 'Montserrat',
  },
  welcomeSubtitle: {
    fontSize: 18,
    color: COLORS.textLight,
    marginTop: 8,
    fontFamily: 'Roboto',
  },
  welcomeDescription: {
    fontSize: 16,
    color: COLORS.textLight,
    textAlign: 'center',
    marginTop: 24,
    lineHeight: 24,
    fontFamily: 'Roboto',
  },
  loginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 16,
    marginTop: 40,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  loginButtonDisabled: {
    opacity: 0.7,
  },
  loginButtonText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 8,
    fontFamily: 'Montserrat',
  },
  content: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 32,
  },
  greeting: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.text,
    fontFamily: 'Montserrat',
  },
  date: {
    fontSize: 16,
    color: COLORS.textLight,
    marginTop: 4,
    fontFamily: 'Roboto',
  },
  logoutButton: {
    padding: 8,
  },
  section: {
    paddingHorizontal: 24,
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 16,
    fontFamily: 'Montserrat',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    padding: 20,
    borderRadius: 16,
    marginHorizontal: 4,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statTitle: {
    fontSize: 14,
    color: COLORS.textLight,
    marginLeft: 8,
    fontFamily: 'Roboto',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    fontFamily: 'RobotoMono',
  },
  actionsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  actionButton: {
    flex: 1,
    alignItems: 'center',
    padding: 20,
    borderRadius: 16,
    marginHorizontal: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  actionButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 8,
    textAlign: 'center',
    fontFamily: 'Montserrat',
  },
});