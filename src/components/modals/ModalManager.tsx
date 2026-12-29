import React, { Suspense, useEffect } from 'react';
import { useUIState } from '../../context/AppContext';

const CreateEventModal = React.lazy(() =>
  import('./CreateEventModal').then((m) => ({ default: m.CreateEventModal }))
);
const EventDetailModal = React.lazy(() =>
  import('./EventDetailModal').then((m) => ({ default: m.EventDetailModal }))
);
const CheckoutModal = React.lazy(() =>
  import('./CheckoutModal').then((m) => ({ default: m.CheckoutModal }))
);
const LimitModal = React.lazy(() =>
  import('./LimitModal').then((m) => ({ default: m.LimitModal }))
);
const SettingsModal = React.lazy(() =>
  import('./SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const RecurringActionModal = React.lazy(() =>
  import('./RecurringActionModal').then((m) => ({ default: m.RecurringActionModal }))
);
const AppointmentScheduleModal = React.lazy(() =>
  import('./AppointmentScheduleModal').then((m) => ({ default: m.AppointmentScheduleModal }))
);
const SmartScheduleModal = React.lazy(() =>
  import('./SmartScheduleModal').then((m) => ({ default: m.SmartScheduleModal }))
);
const FocusTimerModal = React.lazy(() =>
  import('./FocusTimerModal').then((m) => ({ default: m.FocusTimerModal }))
);
const PersonalAnalyticsModal = React.lazy(() =>
  import('./PersonalAnalyticsModal').then((m) => ({ default: m.PersonalAnalyticsModal }))
);
const FeedbackModal = React.lazy(() =>
  import('./FeedbackModal').then((m) => ({ default: m.FeedbackModal }))
);
const SubscriptionRevokedModal = React.lazy(() =>
  import('./SubscriptionRevokedModal').then((m) => ({ default: m.SubscriptionRevokedModal }))
);

export const ModalManager: React.FC = () => {
  const { activeModal, openModal } = useUIState();

  useEffect(() => {
    const onUpgradeRequired = () => openModal('upgrade');
    window.addEventListener('app:upgrade-required', onUpgradeRequired);
    return () => window.removeEventListener('app:upgrade-required', onUpgradeRequired);
  }, [openModal]);

  return (
    <Suspense fallback={null}>
      {(activeModal === 'create' || activeModal === 'edit') && <CreateEventModal />}
      {activeModal === 'detail' && <EventDetailModal />}
      {activeModal === 'checkout' && <CheckoutModal />}
      {(activeModal === 'limit' || activeModal === 'upgrade') && <LimitModal />}
      {activeModal === 'settings' && <SettingsModal />}
      {activeModal === 'recurring-action' && <RecurringActionModal />}
      {activeModal === 'appointment-schedule' && <AppointmentScheduleModal />}
      {activeModal === 'smart-schedule' && <SmartScheduleModal />}
      {activeModal === 'focus' && <FocusTimerModal />}
      {activeModal === 'analytics' && <PersonalAnalyticsModal />}
      {activeModal === 'feedback' && <FeedbackModal />}
      <SubscriptionRevokedModal />
    </Suspense>
  );
};
