import { apiClient } from './apiClient';

export interface SmartSchedulePreviewRequest {
  days?: number;
  workStart?: string;
  workEnd?: string;
  avoidLunchBreak?: boolean;
  lunchStart?: string;
  lunchEnd?: string;
  timeZoneId?: string;
  taskIds?: string[];
  forceRefresh?: boolean;
}

export interface ScheduledBlockDto {
  taskId: string;
  taskTitle: string;
  priority: number; // 0=LOW, 1=MEDIUM, 2=HIGH, 3=URGENT
  startTimeUtc: string;
  endTimeUtc: string;
  durationMinutes: number;
  reason: string;
  suggestedColorTag: string;
}

export interface UnscheduledTaskDto {
  taskId: string;
  taskTitle: string;
  reason: string;
}

export interface SmartSchedulePreviewResponse {
  blocks: ScheduledBlockDto[];
  unscheduledTasks: UnscheduledTaskDto[];
  engine: string;
  fromCache: boolean;
  summary: string;
  quotaUsedToday?: number | null;
  quotaLimitPerDay?: number | null;
}

export interface ApplyScheduleBlockRequest {
  taskId: string;
  title: string;
  startTimeUtc: string;
  endTimeUtc: string;
  priority: number;
  colorTag?: string;
  reason?: string;
}

export interface ApplySmartScheduleResponse {
  createdCount: number;
  skippedCount: number;
  createdEvents: Array<{
    id: string;
    title: string;
    startTime: string;
    endTime: string;
  }>;
}

export const aiScheduleApi = {
  preview(payload: SmartSchedulePreviewRequest) {
    return apiClient.post<SmartSchedulePreviewResponse>('/user/ai/smart-schedule/preview', payload);
  },
  apply(payload: { clientRequestId: string; blocks: ApplyScheduleBlockRequest[] }) {
    return apiClient.post<ApplySmartScheduleResponse>('/user/ai/smart-schedule/apply', payload);
  },
};
