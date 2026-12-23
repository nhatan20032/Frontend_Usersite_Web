import { apiClient } from './apiClient';
import { BookingStatus } from '../constants/enums';

export interface DailyAvailabilitySlotDto {
  dayIndex: number;
  dayName: string;
  isAvailable: boolean;
  startTime: string;
  endTime: string;
}

export interface AvailabilitySettingDto {
  title?: string;
  timezone: string;
  bookingSlug: string;
  defaultDurationMinutes: number;
  slots: DailyAvailabilitySlotDto[];
  publicBookingUrl: string | null;
}

export interface BookingDto {
  id: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  meetingTime: string;
  durationMinutes: number;
  topic?: string;
  meetUrl?: string;
  status: BookingStatus;
}

const BOOKING_STATUS_BY_CODE = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
  BookingStatus.CANCELLED,
  BookingStatus.COMPLETED,
] as const;

function normalizeBookingStatus(status: unknown): BookingStatus {
  if (typeof status === 'number') {
    return BOOKING_STATUS_BY_CODE[status] ?? BookingStatus.PENDING;
  }
  if (typeof status === 'string') {
    const asNumber = Number(status);
    if (status.trim() !== '' && Number.isInteger(asNumber) && asNumber >= 0 && asNumber < BOOKING_STATUS_BY_CODE.length) {
      return BOOKING_STATUS_BY_CODE[asNumber];
    }
    const upper = status.trim().toUpperCase();
    if (upper in BookingStatus) {
      return upper as BookingStatus;
    }
  }
  return BookingStatus.PENDING;
}

export const appointmentApi = {
  getAvailability() {
    return apiClient.get<AvailabilitySettingDto>('/user/appointments/availability');
  },
  saveAvailability(data: {
    title?: string;
    timezone?: string;
    bookingSlug?: string;
    defaultDurationMinutes?: number;
    slots: DailyAvailabilitySlotDto[];
  }) {
    return apiClient.put<{ message: string; title?: string; publicBookingUrl: string }>('/user/appointments/availability', data);
  },
  async getBookings() {
    const rows = await apiClient.get<BookingDto[]>('/user/appointments/bookings');
    return rows.map((b) => ({ ...b, status: normalizeBookingStatus(b.status) }));
  },
  updateBookingStatus(id: string, status: BookingStatus) {
    return apiClient.patch<{ id: string; status: BookingStatus }>(`/user/appointments/bookings/${id}/status`, status);
  },
  cancelBooking(id: string, reason: string) {
    return apiClient.post<{ id: string; status: BookingStatus; reason: string; emailSent: boolean }>(
      `/user/appointments/bookings/${id}/cancel`,
      { reason }
    );
  },
  publicCancelBooking(bookingId: string, reason: string) {
    return apiClient.post<{
      message: string;
      bookingId: string;
      status: BookingStatus;
      reason: string;
      emailSent: boolean;
      notificationSent: boolean;
    }>('/user/appointments/public/cancel', { bookingId, reason });
  },
};

