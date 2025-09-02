import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LineChart, BarChart } from 'react-native-gifted-charts';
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
const { width } = Dimensions.get('window');

interface DailyStats {
  date: string;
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

export default function ProgressScreen() {
  const [dailyStats, setDailyStats] = useState<DailyStats[]>([]);
  const [progressSummary, setProgressSummary] = useState<ProgressSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('week');

  const tabs = [
    { id: 'week', name: '7 Days', days: 7 },
    { id: 'month', name: '30 Days', days: 30 },
  ];

  useEffect(() => {
    loadProgressData();
  }, [activeTab]);

  const loadProgressData = async () => {
    try {
      const currentTab = tabs.find(t => t.id === activeTab);
      const days = currentTab?.days || 7;

      const [dailyResponse, summaryResponse] = await Promise.all([
        fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/progress/daily?days=${days}`, {
          credentials: 'include',
        }),
        fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/progress/summary`, {
          credentials: 'include',
        })
      ]);

      if (dailyResponse.ok && summaryResponse.ok) {
        const dailyData = await dailyResponse.json();
        const summaryData = await summaryResponse.json();
        
        setDailyStats(dailyData);
        setProgressSummary(summaryData);
      } else if (dailyResponse.status === 401 || summaryResponse.status === 401) {
        Alert.alert('Authentication Required', 'Please log in to view progress');
        router.replace('/');
      }
    } catch (error) {
      console.error('Failed to load progress data:', error);
      Alert.alert('Error', 'Failed to load progress data');
    } finally {
      setIsLoading(false);
    }
  };

  const formatChartData = (data: DailyStats[], key: keyof DailyStats) => {
    return data.map((item, index) => ({
      value: Number(item[key]) || 0,
      label: new Date(item.date).getDate().toString(),
      labelTextStyle: { color: COLORS.textLight, fontSize: 10 },
    }));
  };

  const StatCard = ({ title, value, unit, icon, color, trend }: any) => (
    <View style={[styles.statCard, { borderLeftColor: color }]}>
      <View style={styles.statHeader}>
        <View style={styles.statTitleContainer}>
          <Ionicons name={icon} size={20} color={color} />
          <Text style={styles.statTitle}>{title}</Text>
        </View>
        {trend && (
          <View style={[styles.trendContainer, { backgroundColor: trend > 0 ? COLORS.success : COLORS.secondary }]}>
            <Ionicons 
              name={trend > 0 ? 'trending-up' : 'trending-down'} 
              size={12} 
              color={COLORS.white} 
            />
            <Text style={styles.trendText}>{Math.abs(trend)}%</Text>
          </View>
        )}
      </View>
      <Text style={styles.statValue}>
        {value} <Text style={styles.statUnit}>{unit}</Text>
      </Text>
    </View>
  );

  const AchievementBadge = ({ icon, title, description, earned }: any) => (
    <View style={[styles.achievementBadge, !earned && styles.achievementBadgeDisabled]}>
      <View style={[styles.achievementIcon, { backgroundColor: earned ? COLORS.secondary : COLORS.textLight }]}>
        <Ionicons name={icon} size={24} color={COLORS.white} />
      </View>
      <View style={styles.achievementInfo}>
        <Text style={[styles.achievementTitle, !earned && styles.achievementTitleDisabled]}>
          {title}
        </Text>
        <Text style={[styles.achievementDescription, !earned && styles.achievementDescriptionDisabled]}>
          {description}
        </Text>
      </View>
    </View>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading progress...</Text>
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
        <Text style={styles.headerTitle}>Progress</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {progressSummary && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Overview</Text>
            <View style={styles.statsGrid}>
              <StatCard
                title="Streak"
                value={progressSummary.streak}
                unit="days"
                icon="flame"
                color={COLORS.secondary}
              />
              <StatCard
                title="Total Workouts"
                value={progressSummary.total_workouts}
                unit=""
                icon="barbell"
                color={COLORS.primary}
              />
            </View>
            <View style={styles.statsGrid}>
              <StatCard
                title="Today's Time"
                value={progressSummary.today.total_exercise_time}
                unit="min"
                icon="time"
                color={COLORS.success}
              />
              <StatCard
                title="Calories"
                value={progressSummary.today.calories_burned}
                unit="kcal"
                icon="flame"
                color={COLORS.secondary}
              />
            </View>
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Activity Chart</Text>
            <View style={styles.tabContainer}>
              {tabs.map((tab) => (
                <TouchableOpacity
                  key={tab.id}
                  style={[
                    styles.tabButton,
                    activeTab === tab.id && styles.activeTabButton,
                  ]}
                  onPress={() => setActiveTab(tab.id)}
                >
                  <Text
                    style={[
                      styles.tabText,
                      activeTab === tab.id && styles.activeTabText,
                    ]}
                  >
                    {tab.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.chartContainer}>
            <Text style={styles.chartTitle}>Workouts Completed</Text>
            {dailyStats.length > 0 ? (
              <BarChart
                data={formatChartData(dailyStats, 'workouts_completed')}
                width={width - 80}
                height={200}
                barWidth={20}
                spacing={20}
                frontColor={COLORS.primary}
                yAxisThickness={0}
                xAxisThickness={1}
                xAxisColor={COLORS.background}
                hideRules
                noOfSections={3}
                maxValue={Math.max(...dailyStats.map(d => d.workouts_completed)) + 1}
              />
            ) : (
              <View style={styles.noDataContainer}>
                <Text style={styles.noDataText}>No data available</Text>
              </View>
            )}
          </View>

          <View style={styles.chartContainer}>
            <Text style={styles.chartTitle}>Calories Burned</Text>
            {dailyStats.length > 0 ? (
              <LineChart
                data={formatChartData(dailyStats, 'calories_burned')}
                width={width - 80}
                height={200}
                spacing={40}
                color={COLORS.secondary}
                thickness={3}
                dataPointsHeight={6}
                dataPointsWidth={6}
                dataPointsColor={COLORS.secondary}
                yAxisThickness={0}
                xAxisThickness={1}
                xAxisColor={COLORS.background}
                hideRules
                curved
              />
            ) : (
              <View style={styles.noDataContainer}>
                <Text style={styles.noDataText}>No data available</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Achievements</Text>
          <View style={styles.achievementsList}>
            <AchievementBadge
              icon="trophy"
              title="First Workout"
              description="Complete your first workout"
              earned={progressSummary?.total_workouts > 0}
            />
            <AchievementBadge
              icon="flame"
              title="3 Day Streak"
              description="Work out for 3 consecutive days"
              earned={progressSummary?.streak >= 3}
            />
            <AchievementBadge
              icon="ribbon"
              title="Weekly Champion"
              description="Complete 7 workouts in a week"
              earned={progressSummary?.streak >= 7}
            />
            <AchievementBadge
              icon="medal"
              title="Marathon Runner"
              description="Complete 30 workouts total"
              earned={progressSummary?.total_workouts >= 30}
            />
          </View>
        </View>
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
    fontSize: 24,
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
  content: {
    flex: 1,
  },
  section: {
    paddingHorizontal: 24,
    marginBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.text,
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
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statTitle: {
    fontSize: 14,
    color: COLORS.textLight,
    marginLeft: 8,
    fontFamily: 'Roboto',
  },
  trendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  trendText: {
    fontSize: 10,
    color: COLORS.white,
    marginLeft: 2,
    fontWeight: 'bold',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    fontFamily: 'RobotoMono',
  },
  statUnit: {
    fontSize: 14,
    color: COLORS.textLight,
    fontWeight: 'normal',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.background,
    borderRadius: 8,
    padding: 4,
  },
  tabButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  activeTabButton: {
    backgroundColor: COLORS.white,
  },
  tabText: {
    fontSize: 14,
    color: COLORS.textLight,
    fontWeight: '500',
  },
  activeTabText: {
    color: COLORS.text,
  },
  chartContainer: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 16,
    fontFamily: 'Montserrat',
  },
  noDataContainer: {
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
  },
  noDataText: {
    fontSize: 16,
    color: COLORS.textLight,
  },
  achievementsList: {
    gap: 16,
  },
  achievementBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  achievementBadgeDisabled: {
    opacity: 0.6,
  },
  achievementIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  achievementInfo: {
    flex: 1,
  },
  achievementTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    fontFamily: 'Montserrat',
  },
  achievementTitleDisabled: {
    color: COLORS.textLight,
  },
  achievementDescription: {
    fontSize: 14,
    color: COLORS.textLight,
    marginTop: 4,
  },
  achievementDescriptionDisabled: {
    color: COLORS.textLight,
  },
});