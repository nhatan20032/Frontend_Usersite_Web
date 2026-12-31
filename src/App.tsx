import React, { Suspense, useEffect } from 'react';
import { BrowserPushLifecycle } from './components/notifications/BrowserPushSettings';
import { PreferencesProvider } from './context/PreferencesContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider, useToasts } from './context/AppContext';
import { LanguageProvider } from './context/LanguageContext';

const LoginPage = React.lazy(() =>
  import('./components/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const AppLayout = React.lazy(() =>
  import('./components/layout/AppLayout').then((m) => ({ default: m.AppLayout }))
);
const PublicBookingPage = React.lazy(() =>
  import('./components/appointments/PublicBookingPage').then((m) => ({ default: m.PublicBookingPage }))
);
const PublicCancelBookingPage = React.lazy(() =>
  import('./components/appointments/PublicCancelBookingPage').then((m) => ({ default: m.PublicCancelBookingPage }))
);

const PageFallback = (
  <div className="min-h-screen w-full bg-[var(--surface-canvas)] flex items-center justify-center">
    <div className="w-7 h-7 rounded-full border-2 border-[var(--border-subtle)] border-t-[var(--google-blue)] animate-spin" />
  </div>
);

const MainContent: React.FC = () => {
  const { isLoggedIn, isAuthLoading, refreshProfile } = useAuth();
  const { showToast } = useToasts();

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

  const renderView = () => {
    if (/^\/cancel-booking\/?$/.test(window.location.pathname)) {
      return <PublicCancelBookingPage />;
    }

    const bookingMatch = window.location.pathname.match(/^\/book\/([^/]+)\/?$/);
    if (bookingMatch) return <PublicBookingPage slug={decodeURIComponent(bookingMatch[1])} />;

    if (isAuthLoading) {
      return PageFallback;
    }

    if (!isLoggedIn) {
      return <LoginPage />;
    }

    return <AppLayout />;
  };

  return <Suspense fallback={PageFallback}>{renderView()}</Suspense>;
};

function App() {
  return (
    <AuthProvider>
      <PreferencesProvider>
        <LanguageProvider>
          <AppProvider>
            <BrowserPushLifecycle />
            <MainContent />
          </AppProvider>
        </LanguageProvider>
      </PreferencesProvider>
    </AuthProvider>
  );
}

export default App;
