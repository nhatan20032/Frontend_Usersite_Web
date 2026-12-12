import { apiClient } from './apiClient';

export interface IcsFeedUrlResponse {
  token: string;
  feedUrl: string;
}

export interface IcsImportResponse {
  importedCount: number;
  skippedCount: number;
}

export const icsApi = {
  getFeedUrl() {
    return apiClient.get<IcsFeedUrlResponse>('/user/calendar/ics/feed-url');
  },
  regenerateFeedUrl() {
    return apiClient.post<IcsFeedUrlResponse>('/user/calendar/ics/feed-url/regenerate');
  },
  importIcs(icsContent: string) {
    return apiClient.post<IcsImportResponse>('/user/calendar/ics/import', { icsContent });
  },
};
