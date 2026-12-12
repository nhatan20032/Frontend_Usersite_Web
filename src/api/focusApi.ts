import { apiClient } from './apiClient';

export interface FocusSessionDto {
  id: string;
  taskId?: string | null;
  routineId?: string | null;
  title: string;
  durationMinutes: number;
  startedAt: string;
  completedAt: string;
  wasCompleted: boolean;
}

export interface FocusSessionsResponse {
  sessions: FocusSessionDto[];
  totalMinutesToday: number;
  totalMinutesWeek: number;
  totalSessions: number;
}

export const focusApi = {
  logSession(payload: {
    title: string;
    durationMinutes: number;
    taskId?: string;
    routineId?: string;
    startedAt?: string;
    completedAt?: string;
    wasCompleted?: boolean;
  }) {
    return apiClient.post<FocusSessionDto>('/user/focus/sessions', payload);
  },
  getSessions(days = 30) {
    return apiClient.get<FocusSessionsResponse>(`/user/focus/sessions?days=${days}`);
  },
};
