import { apiClient } from './apiClient';
import type { PriorityLevel, ReminderChannel, TaskItemStatus } from '../constants/enums';

export interface TaskDto {
  id: string;
  title: string;
  description?: string;
  priority: PriorityLevel | number;
  status: TaskItemStatus | number;
  dueDate?: string;
  parentId?: string;
  categoryId?: string;
  colorTag?: string;
  reminderMinutesBefore?: number;
  reminderChannels?: ReminderChannel[];
  reminders?: Array<{ channel: ReminderChannel | number | string }>;
  subTasks?: Array<{ id: string; title: string; status: TaskItemStatus | number }>;
}

export const taskApi = {
  getTasks() {
    return apiClient.get<TaskDto[]>('/user/tasks');
  },
  createTask(data: { title: string; description?: string; priority: PriorityLevel; dueDate?: string; parentId?: string; categoryId?: string; colorTag?: string; reminderMinutesBefore?: number; reminderChannels?: ReminderChannel[] }) {
    return apiClient.post<TaskDto>('/user/tasks', data);
  },
  updateTask(id: string, data: { title: string; description?: string; priority: PriorityLevel; dueDate?: string; status: TaskItemStatus; categoryId?: string; colorTag?: string; reminderMinutesBefore?: number; reminderChannels?: ReminderChannel[] }) {
    return apiClient.put<TaskDto>(`/user/tasks/${id}`, data);
  },
  toggleTask(id: string) {
    return apiClient.patch<{ id: string; status: TaskItemStatus }>(`/user/tasks/${id}/toggle`);
  },
  deleteTask(id: string) {
    return apiClient.delete<{ message: string }>(`/user/tasks/${id}`);
  },
  async getAiSuggestions(goal: string): Promise<{
    goal: string;
    suggestedTasks: Array<{ title: string; priority: PriorityLevel | number; subtasks: string[] }>;
    suggestedRoutine?: { title: string; time: string; subroutines: string[] };
    message: string;
  }> {
    return apiClient.post('/user/tasks/ai-suggest', goal);
  },
};
