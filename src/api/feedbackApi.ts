import { apiClient } from './apiClient';
import type { FeedbackCategory, FeedbackStatus, PlatformType } from '../constants/enums';

export interface UserFeedbackDto {
  id: string;
  category: FeedbackCategory;
  title: string;
  description: string;
  attachmentUrls: string[];
  appVersion?: string | null;
  platform: PlatformType;
  status: FeedbackStatus;
  adminReply?: string | null;
  createdAt: string;
}

export const feedbackApi = {
  create(payload: {
    category: FeedbackCategory;
    title: string;
    description: string;
    attachmentUrls?: string[];
    appVersion?: string;
    platform?: PlatformType;
  }) {
    return apiClient.post<UserFeedbackDto>('/user/feedback', payload);
  },
  getMine() {
    return apiClient.get<UserFeedbackDto[]>('/user/feedback/mine');
  },
};
