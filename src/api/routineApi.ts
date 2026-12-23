import { apiClient } from './apiClient';
import type { FrequencyType } from '../constants/enums';

export interface RoutineFrequencyConfigDto {
  daysOfWeek?: number[];
  intervalDays?: number | null;
}

export interface RoutineDto {
  id: string;
  targetTime?: string;
  completedToday?: boolean;
  subroutines?: Array<{ id: number; title: string; completed: boolean }>;
  title: string;
  frequencyType: FrequencyType | number | string;
  frequencyConfig?: RoutineFrequencyConfigDto | null;
  frequencyValue?: string;
  createdAt?: string;
  streakCount: number;
  maxStreak: number;
  isActive: boolean;
}

export const routineApi = {
  updateRoutine: (id: string, data: any) => apiClient.put<RoutineDto>(`/user/routines/${id}`, data),
  addSubroutine: (id: string, title: string) => apiClient.post(`/user/routines/${id}/subroutines`, { title }),
  toggleSubroutine: (id: string, subId: number) => apiClient.patch(`/user/routines/${id}/subroutines/${subId}/toggle`),
  deleteSubroutine: (id: string, subId: number) => apiClient.delete(`/user/routines/${id}/subroutines/${subId}`),
  getRoutines() {
    return apiClient.get<RoutineDto[]>('/user/routines');
  },
  createRoutine(data: { title: string; frequencyType: FrequencyType; frequencyValue?: string; targetTime?: string; subroutines?: Array<{ id: number; title: string; completed: boolean }> }) {
    return apiClient.post<RoutineDto>('/user/routines', data);
  },
  checkIn(id: string) {
    return apiClient.post<{ id: string; title: string; streakCount: number; maxStreak: number; message: string }>(
      `/user/routines/${id}/checkin`
    );
  },
  deleteRoutine(id: string) {
    return apiClient.delete<{ message: string }>(`/user/routines/${id}`);
  },
  getTemplates() {
    return apiClient.get<any[]>('/user/routines/templates');
  },
  applyTemplate(id: string) {
    return apiClient.post<{ message: string; usageCount: number; routines: RoutineDto[] }>(`/user/routines/templates/${id}/apply`);
  },
  createPremiumRoutine(routineConfig: string) {
    return apiClient.post<{ message: string; config: string }>('/user/routines/premium-routine', routineConfig);
  },
};
