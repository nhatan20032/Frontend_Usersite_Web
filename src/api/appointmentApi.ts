import { apiClient } from './apiClient';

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
  status: string;
}

const BOOKING_STATUS_BY_CODE = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED'] as const;

function normalizeBookingStatus(status: unknown): string {
  if (typeof status === 'number') {
    return BOOKING_STATUS_BY_CODE[status] ?? String(status);
  }
  if (typeof status === 'string') {
    const asNumber = Number(status);
    if (status.trim() !== '' && Number.isInteger(asNumber) && asNumber >= 0 && asNumber < BOOKING_STATUS_BY_CODE.length) {
      return BOOKING_STATUS_BY_CODE[asNumber];
    }
    return status.toUpperCase();
  }
  return 'PENDING';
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
  updateBookingStatus(id: string, status: number) {
    return apiClient.patch<{ id: string; status: string }>(`/user/appointments/bookings/${id}/status`, status);
  },
  cancelBooking(id: string, reason: string) {
    return apiClient.post<{ id: string; status: string; reason: string; emailSent: boolean }>(
      `/user/appointments/bookings/${id}/cancel`,
      { reason }
    );
  },
  publicCancelBooking(bookingId: string, reason: string) {
    return apiClient.post<{
      message: string;
      bookingId: string;
      status: string;
      reason: string;
      emailSent: boolean;
      notificationSent: boolean;
    }>('/user/appointments/public/cancel', { bookingId, reason });
  },
};

