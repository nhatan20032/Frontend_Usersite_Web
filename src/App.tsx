import { BrowserPushLifecycle } from './components/notifications/BrowserPushSettings';
import { PreferencesProvider } from './context/PreferencesContext';
import { PublicBookingPage } from './components/appointments/PublicBookingPage';
import { PublicCancelBookingPage } from './components/appointments/PublicCancelBookingPage';
import React, { useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider, useApp } from './context/AppContext';
import { LanguageProvider } from './context/LanguageContext';
import { LoginPage } from './components/auth/LoginPage';
import { AppLayout } from './components/layout/AppLayout';
import { AppVersionGate } from './components/layout/AppVersionGate';

const MainContent: React.FC = () => {
  const { isLoggedIn, refreshProfile } = useAuth();
  const { showToast } = useApp();

  useEffect(() => {
    if (!isLoggedIn) return;
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = params.get('payment');
    if (!paymentStatus) return;

    const tx = params.get('tx');
    window.history.replaceState({}, '', window.location.pathname);

    if (paymentStatus === 'success') {
      refreshProfile().catch(() => {});
      showToast(
        'Thanh toán VNPay thành công',
        tx ? `Đơn hàng ${tx} đã được kích hoạt.` : 'Gói Premium đã được kích hoạt.',
        'success'
      );
    } else {
      showToast('Thanh toán chưa hoàn tất', 'Giao dịch VNPay đã bị hủy hoặc thất bại.', 'error');
    }
  }, [isLoggedIn, refreshProfile, showToast]);

  if (/^\/cancel-booking\/?$/.test(window.location.pathname)) {
    return <PublicCancelBookingPage />;
  }

  const bookingMatch = window.location.pathname.match(/^\/book\/([^/]+)\/?$/);
  if (bookingMatch) return <PublicBookingPage slug={decodeURIComponent(bookingMatch[1])} />;

  if (!isLoggedIn) {
    return <LoginPage />;
  }

  return <AppLayout />;
};

function App() {
  return (
    <AuthProvider>
      <PreferencesProvider>
      <LanguageProvider>
        <AppProvider>
          <BrowserPushLifecycle />
          <AppVersionGate />
          <MainContent />
        </AppProvider>
      </LanguageProvider>
      </PreferencesProvider>
    </AuthProvider>
  );
}

export default App;
