import React, { useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { CreateEventModal } from './CreateEventModal';
import { EventDetailModal } from './EventDetailModal';
import { CheckoutModal } from './CheckoutModal';
import { LimitModal } from './LimitModal';
import { SettingsModal } from './SettingsModal';
import { RecurringActionModal } from './RecurringActionModal';
import { AppointmentScheduleModal } from './AppointmentScheduleModal';
import { SmartScheduleModal } from './SmartScheduleModal';
import { FocusTimerModal } from './FocusTimerModal';
import { PersonalAnalyticsModal } from './PersonalAnalyticsModal';
import { FeedbackModal } from './FeedbackModal';
import { SubscriptionRevokedModal } from './SubscriptionRevokedModal';

export const ModalManager: React.FC = () => {
  const { openModal } = useApp();

  useEffect(() => {
    const onUpgradeRequired = () => openModal('upgrade');
    window.addEventListener('app:upgrade-required', onUpgradeRequired);
    return () => window.removeEventListener('app:upgrade-required', onUpgradeRequired);
  }, [openModal]);

  return (
    <>
      <CreateEventModal />
      <EventDetailModal />
      <CheckoutModal />
      <LimitModal />
      <SettingsModal />
      <RecurringActionModal />
      <AppointmentScheduleModal />
      <SmartScheduleModal />
      <FocusTimerModal />
      <PersonalAnalyticsModal />
      <FeedbackModal />
      <SubscriptionRevokedModal />
    </>
  );
};
