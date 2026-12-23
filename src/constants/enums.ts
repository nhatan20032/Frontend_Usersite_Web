// Single Source of Truth mirroring App_Backend Domain.Enums (UPPER_SNAKE_CASE)
// Uses `as const` + union type to satisfy TypeScript `erasableSyntaxOnly: true`.

export const UserStatus = {
  ACTIVE: 'ACTIVE',
  BANNED: 'BANNED',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

export const UserRole = {
  FREE_USER: 'FREE_USER',
  PREMIUM_USER: 'PREMIUM_USER',
  SUPER_ADMIN: 'SUPER_ADMIN',
  SUPPORT_ADMIN: 'SUPPORT_ADMIN',
  MARKETING_ADMIN: 'MARKETING_ADMIN',
  FINANCE_ADMIN: 'FINANCE_ADMIN',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const SubscriptionTier = {
  FREE: 'FREE',
  BASIC: 'BASIC',
  PRO: 'PRO',
  VIP: 'VIP',
} as const;
export type SubscriptionTier = (typeof SubscriptionTier)[keyof typeof SubscriptionTier];

export const SubscriptionStatus = {
  ACTIVE: 'ACTIVE',
  EXPIRED: 'EXPIRED',
  CANCELLED: 'CANCELLED',
} as const;
export type SubscriptionStatus = (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus];

export const TaskItemStatus = {
  PENDING: 'PENDING',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type TaskItemStatus = (typeof TaskItemStatus)[keyof typeof TaskItemStatus];

export const PriorityLevel = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  URGENT: 'URGENT',
} as const;
export type PriorityLevel = (typeof PriorityLevel)[keyof typeof PriorityLevel];

export const FrequencyType = {
  DAILY: 'DAILY',
  WEEKLY: 'WEEKLY',
  CUSTOM_DAYS: 'CUSTOM_DAYS',
} as const;
export type FrequencyType = (typeof FrequencyType)[keyof typeof FrequencyType];

export const ReminderChannel = {
  PUSH: 'PUSH',
  SMS: 'SMS',
  EMAIL: 'EMAIL',
  CALL: 'CALL',
  IN_APP: 'IN_APP',
} as const;
export type ReminderChannel = (typeof ReminderChannel)[keyof typeof ReminderChannel];

export const AvailabilityStatus = {
  BUSY: 'BUSY',
  FREE: 'FREE',
} as const;
export type AvailabilityStatus = (typeof AvailabilityStatus)[keyof typeof AvailabilityStatus];

export const EventRsvpStatus = {
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  DECLINED: 'DECLINED',
} as const;
export type EventRsvpStatus = (typeof EventRsvpStatus)[keyof typeof EventRsvpStatus];

export const BookingStatus = {
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  CANCELLED: 'CANCELLED',
  COMPLETED: 'COMPLETED',
} as const;
export type BookingStatus = (typeof BookingStatus)[keyof typeof BookingStatus];

export const ContactPresenceStatus = {
  ONLINE: 'ONLINE',
  BUSY: 'BUSY',
  OFFLINE: 'OFFLINE',
} as const;
export type ContactPresenceStatus =
  (typeof ContactPresenceStatus)[keyof typeof ContactPresenceStatus];

export const ContactConnectionStatus = {
  NONE: 'NONE',
  PENDING: 'PENDING',
  OUTGOING: 'OUTGOING',
  INCOMING: 'INCOMING',
  CONNECTED: 'CONNECTED',
} as const;
export type ContactConnectionStatus =
  (typeof ContactConnectionStatus)[keyof typeof ContactConnectionStatus];

export const TransactionStatus = {
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
  PENDING: 'PENDING',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
} as const;
export type TransactionStatus = (typeof TransactionStatus)[keyof typeof TransactionStatus];

export const ReconciliationStatus = {
  NONE: 'NONE',
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  CLOSED: 'CLOSED',
} as const;
export type ReconciliationStatus = (typeof ReconciliationStatus)[keyof typeof ReconciliationStatus];

export const PaymentGateway = {
  MOMO: 'MOMO',
  VNPAY: 'VNPAY',
  ZALOPAY: 'ZALOPAY',
  BANK: 'BANK',
} as const;
export type PaymentGateway = (typeof PaymentGateway)[keyof typeof PaymentGateway];

export const PlatformType = {
  WEB: 'WEB',
  WEBSITE: 'WEBSITE',
  MOBILE: 'MOBILE',
  EXTENSION: 'EXTENSION',
} as const;
export type PlatformType = (typeof PlatformType)[keyof typeof PlatformType];

export const FeedbackStatus = {
  NEW: 'NEW',
  IN_PROGRESS: 'IN_PROGRESS',
  RESOLVED: 'RESOLVED',
} as const;
export type FeedbackStatus = (typeof FeedbackStatus)[keyof typeof FeedbackStatus];

export const FeedbackCategory = {
  BUG: 'BUG',
  FEATURE: 'FEATURE',
  OTHER: 'OTHER',
} as const;
export type FeedbackCategory = (typeof FeedbackCategory)[keyof typeof FeedbackCategory];

export const ThemeStatus = {
  APPLIED: 'APPLIED',
  HIDDEN: 'HIDDEN',
} as const;
export type ThemeStatus = (typeof ThemeStatus)[keyof typeof ThemeStatus];

export const NotificationType = {
  TASK_REMINDER: 'TASK_REMINDER',
  EVENT_ALERT: 'EVENT_ALERT',
  EVENT_REMINDER: 'EVENT_REMINDER',
  ROUTINE_REMINDER: 'ROUTINE_REMINDER',
  STREAK: 'STREAK',
  PAYMENT: 'PAYMENT',
  PAYMENT_SUCCESS: 'PAYMENT_SUCCESS',
  PAYMENT_RECONCILIATION: 'PAYMENT_RECONCILIATION',
  APPOINTMENT_CANCELLED: 'APPOINTMENT_CANCELLED',
  SYSTEM: 'SYSTEM',
  FEEDBACK_REPLY: 'FEEDBACK_REPLY',
  CAMPAIGN: 'CAMPAIGN',
  WIN_BACK: 'WIN_BACK',
} as const;
export type NotificationType = (typeof NotificationType)[keyof typeof NotificationType];
