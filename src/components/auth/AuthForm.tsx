import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { authApi } from '../../api/authApi';
import { Eye, EyeOff } from 'lucide-react';

export const AuthForm: React.FC = () => {
  const { loginWithApi, loginWithGoogle, registerWithApi } = useAuth();
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [register, setRegister] = useState(false);
  const [forgotStep, setForgotStep] = useState<'none' | 'email' | 'reset'>('none');
  const [resetOtp, setResetOtp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [referralCode, setReferralCode] = useState(new URLSearchParams(window.location.search).get('ref') || '');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!googleClientId || forgotStep !== 'none' || !googleBtnRef.current) return;
    const initGoogle = () => {
      const g = (window as unknown as { google?: { accounts?: { id?: { initialize: (cfg: unknown) => void; renderButton: (el: HTMLElement, opts: unknown) => void } } } }).google;
      if (!g?.accounts?.id || !googleBtnRef.current) return;
      g.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (resp: { credential?: string }) => {
          if (!resp.credential) return;
          setPending(true);
          setError('');
          try {
            const ok = await loginWithGoogle(resp.credential);
            if (!ok) setError('Đăng nhập Google thất bại.');
          } finally {
            setPending(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      g.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 320,
        text: 'continue_with',
      });
    };

    if ((window as unknown as { google?: unknown }).google) {
      initGoogle();
      return;
    }
    const scriptId = 'google-gis-script';
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initGoogle;
      document.head.appendChild(script);
    }
  }, [googleClientId, forgotStep, loginWithGoogle]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    setInfo('');
    try {
      if (forgotStep === 'email') {
        const res = await authApi.forgotPassword(email.trim());
        setInfo(res.message || 'Mã xác nhận đã được gửi về email của bạn.');
        setForgotStep('reset');
        return;
      }
      if (forgotStep === 'reset') {
        const res = await authApi.resetPassword(email.trim(), resetOtp.trim(), password);
        setInfo(res.message || 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập.');
        setForgotStep('none');
        setPassword('');
        setResetOtp('');
        return;
      }
      const ok = register
        ? await registerWithApi(email, password, fullName, undefined, referralCode || undefined)
        : await loginWithApi(email, password);
      if (!ok) setError('Email hoặc mật khẩu không chính xác.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra, vui lòng thử lại.');
    } finally {
      setPending(false);
    }
  };

  const inputClass =
    'w-full bg-[var(--surface-container-high)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--google-blue)] focus:border-transparent transition-colors';

  return (
    <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center gap-6 bg-[var(--surface-container)] text-[var(--text-primary)]">
      <div className="space-y-1">
        <div className="text-xs text-[var(--google-blue)] font-medium mb-1">
          RoutinePulse
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          {forgotStep !== 'none'
            ? 'Khôi phục mật khẩu'
            : register ? 'Đăng ký tài khoản' : 'Đăng nhập vào hệ thống'}
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          {forgotStep === 'email'
            ? 'Nhập email tài khoản để nhận mã xác thực đặt lại mật khẩu.'
            : forgotStep === 'reset'
              ? 'Nhập mã OTP vừa nhận và mật khẩu mới (tối thiểu 8 ký tự).'
              : register
                ? 'Khởi tạo không gian làm việc cá nhân và quản lý kỷ luật.'
                : 'Chào mừng quay trở lại với lịch trình làm việc của bạn.'}
        </p>
      </div>

      {info && (
        <div role="status" className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300">
          {info}
        </div>
      )}

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={submit} className="space-y-4">
        {register && (
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">Họ và tên</label>
            <div className="relative">
              <input
                required
                autoComplete="name"
                placeholder="Nguyễn Văn A"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        )}

        {register && (
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">Mã giới thiệu (không bắt buộc)</label>
            <input
              placeholder="Nhập mã nếu có"
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value)}
              className={inputClass}
            />
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[var(--text-secondary)]">Địa chỉ Email</label>
          <input
            required
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </div>

        {forgotStep === 'reset' && (
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">Mã xác nhận (OTP)</label>
            <input
              required
              placeholder="Nhập mã OTP từ email"
              value={resetOtp}
              onChange={(e) => setResetOtp(e.target.value)}
              className={inputClass}
            />
          </div>
        )}

        {forgotStep !== 'email' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                {forgotStep === 'reset' ? 'Mật khẩu mới' : 'Mật khẩu'}
              </label>
              {!register && forgotStep === 'none' && (
                <button
                  type="button"
                  onClick={() => {
                    setForgotStep('email');
                    setError('');
                    setInfo('');
                  }}
                  className="text-[11px] text-[var(--google-blue)] hover:underline cursor-pointer"
                >
                  Quên mật khẩu?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                required
                type={showPassword ? 'text' : 'password'}
                minLength={register || forgotStep === 'reset' ? 8 : undefined}
                autoComplete={register || forgotStep === 'reset' ? 'new-password' : 'current-password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputClass} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        <button
          disabled={pending}
          className="w-full rounded-lg bg-[var(--google-blue-primary)] hover:bg-[#1B66CA] text-white font-medium p-3 text-sm transition-colors disabled:opacity-50 cursor-pointer active:scale-[0.99] flex items-center justify-center gap-2"
        >
          {pending ? (
            <span>Đang xử lý…</span>
          ) : (
            <span>
              {forgotStep === 'email'
                ? 'Gửi mã xác nhận'
                : forgotStep === 'reset'
                  ? 'Đặt lại mật khẩu'
                  : register ? 'Đăng ký tài khoản' : 'Đăng nhập'}
            </span>
          )}
        </button>
      </form>

      {googleClientId && forgotStep === 'none' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
            <div className="h-px flex-1 bg-[var(--border-subtle)]" />
            <span>hoặc</span>
            <div className="h-px flex-1 bg-[var(--border-subtle)]" />
          </div>
          <div ref={googleBtnRef} className="flex justify-center" />
        </div>
      )}

      <div className="pt-2 text-center text-xs">
        {forgotStep !== 'none' ? (
          <button
            type="button"
            onClick={() => {
              setForgotStep('none');
              setError('');
              setInfo('');
            }}
            className="text-[var(--google-blue)] hover:underline font-medium cursor-pointer"
          >
            Quay lại đăng nhập
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setRegister(!register);
              setError('');
              setInfo('');
            }}
            className="text-[var(--google-blue)] hover:underline font-medium cursor-pointer"
          >
            {register ? 'Đã có tài khoản? Đăng nhập ngay' : 'Chưa có tài khoản? Tạo tài khoản mới'}
          </button>
        )}
      </div>
    </div>
  );
};
