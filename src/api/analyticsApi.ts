import { apiClient } from './apiClient';

export interface PersonalAnalyticsSummary {
  tasks: {
    total: number;
    completed: number;
    pending: number;
    completionRate: number;
    completedLast7Days: number;
  };
  routines: {
    activeCount: number;
    maxStreak: number;
    avgStreak: number;
    checkedInToday: number;
  };
  focus: {
    totalMinutes: number;
    sessionsCount: number;
    minutesLast7Days: number;
  };
  eventsByCategory: Array<{
    categoryId: string;
    count: number;
    totalHours: number;
  }>;
  heatmap: Array<{
    date: string;
    count: number;
  }>;
  weeklyReview: {
    weekStart: string;
    weekEnd: string;
    tasksCompleted: number;
    focusMinutes: number;
    eventsCount: number;
    activeDays: number;
  };
}

export const analyticsApi = {
  getSummary(days = 30) {
    return apiClient.get<PersonalAnalyticsSummary>(`/user/analytics/summary?days=${days}`);
  },
};
