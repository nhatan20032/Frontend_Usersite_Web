import { apiClient } from './apiClient';

export interface UserFeedbackDto {
  id: string;
  category: 'BUG' | 'FEATURE' | 'OTHER';
  title: string;
  description: string;
  attachmentUrls: string[];
  appVersion?: string | null;
  platform: string;
  status: 'NEW' | 'IN_PROGRESS' | 'RESOLVED';
  adminReply?: string | null;
  createdAt: string;
}

export const feedbackApi = {
  create(payload: {
    category: string;
    title: string;
    description: string;
    attachmentUrls?: string[];
    appVersion?: string;
    platform?: string;
  }) {
    return apiClient.post<UserFeedbackDto>('/user/feedback', payload);
  },
  getMine() {
    return apiClient.get<UserFeedbackDto[]>('/user/feedback/mine');
  },
};
