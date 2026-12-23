import { apiClient } from './apiClient';
import type { AvailabilityStatus, EventRsvpStatus, PriorityLevel } from '../constants/enums';

export interface EventDto {
  id: string;
  categoryId?: string;
  attendees?: string[];
  priority?: PriorityLevel | number;
  availabilityStatus?: AvailabilityStatus;
  visibility?: 'private' | 'friends' | 'public';
  alertTime?: string;
  title: string;
  description?: string;
  locationText?: string;
  latitude?: number;
  longitude?: number;
  travelTimeText?: string;
  startTime: string;
  endTime: string;
  recurrenceRule?: string;
  colorTag?: string;
  seriesId?: string;
  isMasked?: boolean;
  ownerId?: string;
  ownerName?: string;
  attendeeResponses?: Record<string, EventRsvpStatus>;
  isInvited?: boolean;
  myResponseStatus?: EventRsvpStatus;
  organizerEmail?: string;
  organizerName?: string;
  occurrenceCount?: number;
  replayed?: boolean;
  isDeleted?: boolean;
  deletedAt?: string;
}

export interface FreeBusySlotDto {
  startTime: string;
  endTime: string;
  title: string;
  isPrivate: boolean;
}

export interface FreeBusyUserDto {
  email: string;
  fullName?: string;
  exists: boolean;
  busySlots: FreeBusySlotDto[];
}

export interface ConnectedFriendDto {
  id: string;
  friendUserId: string;
  name: string;
  email: string;
  avatarBg: string;
}

export const eventApi = {
  getEvents(year?: number, month?: number, timeZoneId?: string) {
    return apiClient.get<EventDto[]>('/user/events', { year, month, timeZoneId });
  },
  createEvent(data: {
    title: string;
    description?: string;
    locationText?: string;
    latitude?: number;
    longitude?: number;
    startTime: string;
    endTime: string;
    recurrenceRule?: string;
    colorTag?: string;
    seriesId?: string;
    visibility?: string;
    categoryId?: string;
    attendees?: string[];
    priority?: PriorityLevel;
    availabilityStatus?: AvailabilityStatus;
    reminderMinutesBefore?: number;
    timeZoneId?: string;
    clientRequestId?: string;
  }) {
    return apiClient.post<EventDto>('/user/events', data);
  },
  updateEvent(id: string, data: any) {
    return apiClient.put<EventDto>(`/user/events/${id}`, data);
  },
  deleteEvent(id: string, deleteAllSeries = false) {
    return apiClient.delete<{ message: string }>(`/user/events/${id}${deleteAllSeries ? '?deleteAllSeries=true' : ''}`);
  },
  configureTravelAlert(id: string, alertMinutesBefore: number) {
    return apiClient.post<{ eventId: string; alertTime: string; travelEstimate: string; message: string }>(
      `/user/events/${id}/travel-alert`,
      alertMinutesBefore
    );
  },
  getConnectedFriends() {
    return apiClient.get<ConnectedFriendDto[]>('/user/events/friends');
  },
  getSharedFriendEvents(friendUserId: string, year?: number, month?: number, timeZoneId?: string) {
    return apiClient.get<EventDto[]>('/user/events/shared', { friendUserId, year, month, timeZoneId });
  },
  getFreeBusy(emails: string[], date: string) {
    return apiClient.get<FreeBusyUserDto[]>('/user/events/free-busy', {
      emails: emails.join(','),
      date,
    });
  },
  respondToEvent(id: string, status: EventRsvpStatus) {
    return apiClient.post<{
      message: string;
      status: EventRsvpStatus;
      attendeeResponses: Record<string, EventRsvpStatus>;
    }>(`/user/events/${id}/respond`, { status });
  },
};
