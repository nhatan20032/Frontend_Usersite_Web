import { ReferralPanel } from './ReferralPanel';
import { usePreferences } from '../../context/PreferencesContext';
import { downloadReceipt } from '../../api/downloads';
import { BrowserPushSettings } from '../notifications/BrowserPushSettings';
import { HolidayRegionSettings } from './HolidayRegionSettings';
import { IcsSyncCard } from './IcsSyncCard';
import { authApi } from '../../api/authApi';
import { syncHubClient } from '../../services/syncHubClient';
import { getAssetUrl } from '../../config/apiConfig';
import { subscriptionApi } from '../../api/subscriptionApi';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Switch } from '../ui/Switch';
import { DatePicker, type DatePickerValue } from '../ui/DatePicker';
import type { ThemeName } from '../../types';
import {
  X,
  Settings,
  User,
  Palette,
  Globe,
  Bell,
  Volume2,
  Clock,
  Smartphone,
  Monitor,
  LogOut,
  Loader2,
  CreditCard,
  Check,
  Crown,
  Camera,
  Lock,
  Trash2,
} from 'lucide-react';

export const SettingsModal: React.FC = () => {
  const { preferences, save: savePreferences } = usePreferences();
  const { currentUser, isPremium, updateProfile, logout } = useAuth();
  const { activeModal, closeModal, currentTheme, setTheme, showToast, openModal, triggerPremiumFeature, settingsInitialTab } = useApp();
  const { language, setLanguage, t } = useLanguage();

  const [activeTab, setActiveTab] = useState<'profile' | 'appearance' | 'language' | 'notifications' | 'devices' | 'billing'>('profile');
  const [name, setName] = useState<string>(currentUser?.name || '');
  const [email, setEmail] = useState<string>(currentUser?.email || '');
  const [phone, setPhone] = useState<string>(currentUser?.phone || '');
  const [birthday, setBirthday] = useState<string>(currentUser?.birthday || '');
  const [avatarUrl, setAvatarUrl] = useState<string>(currentUser?.avatarUrl || '');
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);

  const parsedBirthday = React.useMemo<DatePickerValue>(() => {
    if (birthday) {
      const parts = birthday.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
          return { day: d, month: m, year: y };
        }
      }
    }
    const now = new Date();
    return { day: now.getDate(), month: now.getMonth(), year: now.getFullYear() - 20 };
  }, [birthday]);

  const handleBirthdayChange = (val: DatePickerValue) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    setBirthday(`${val.year}-${pad(val.month + 1)}-${pad(val.day)}`);
  };

  const [devices, setDevices] = useState<Array<{ deviceId: string; deviceName: string; platform: string; ipAddress?: string; lastActiveAt: string }>>([]);
  const [revokingDeviceId, setRevokingDeviceId] = useState<string | null>(null);
  const [revokingOthers, setRevokingOthers] = useState(false);
  const currentDeviceId = localStorage.getItem('web_device_id');
  const [transactions, setTransactions] = useState<Array<{ transactionCode: string; planName: string; amount: number; status: string; createdAt: string }>>([]);
  const [reminderDefaults, setReminderDefaults] = useState<{ leadMinutes: string; channels: string[]; habitReminder: boolean; birthdayReminder: boolean }>(() => {
    try {
      const raw = localStorage.getItem('rp_reminder_defaults');
      if (raw) return { leadMinutes: String(preferences.defaultReminderMinutes ?? 15), channels: preferences.defaultReminderChannels ?? ['PUSH'], habitReminder: true, birthdayReminder: false, ...JSON.parse(raw) };
    } catch { /* ignore malformed storage */ }
    return { leadMinutes: String(preferences.defaultReminderMinutes ?? 15), channels: preferences.defaultReminderChannels ?? ['PUSH'], habitReminder: true, birthdayReminder: false };
  });
  useEffect(() => {
    setReminderDefaults(prev => ({
      ...prev,
      leadMinutes: String(preferences.defaultReminderMinutes ?? 15),
      channels: preferences.defaultReminderChannels?.length ? preferences.defaultReminderChannels : ['PUSH'],
    }));
  }, [preferences.defaultReminderMinutes, preferences.defaultReminderChannels]);
  const [notifSaved, setNotifSaved] = useState(false);
  const saveTimerRef = React.useRef<number | null>(null);

  const markNotifSaved = () => {
    setNotifSaved(true);
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setNotifSaved(false), 1500);
  };

  const updateReminderDefaults = (patch: Partial<typeof reminderDefaults>) => {
    const next = { ...reminderDefaults, ...patch };
    setReminderDefaults(next);
    localStorage.setItem('rp_reminder_defaults', JSON.stringify(next));
    if (patch.leadMinutes !== undefined || patch.channels !== undefined) {
      void savePreferences({
        defaultReminderMinutes: Number(next.leadMinutes) || 0,
        defaultReminderChannels: next.channels,
      });
    }
    markNotifSaved();
  };
  useEffect(() => {
    if (!currentUser || !activeModal) return;
    if (activeTab === 'devices') {
      const loadDevices = () => {
        authApi.getDevices().then(setDevices).catch((e: Error) => showToast('Lỗi thiết bị', e.message, 'error'));
      };
      loadDevices();
      return syncHubClient.onDataChanged(event => {
        if (event.entityType === 'devices') loadDevices();
      });
    }
    if (activeTab === 'billing') subscriptionApi.getTransactions().then(setTransactions).catch((e: Error) => showToast('Lỗi giao dịch', e.message, 'error'));
  }, [activeTab, activeModal, currentUser?.id]);

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name || '');
      setEmail(currentUser.email || '');
      setPhone(currentUser.phone || '');
      setBirthday(currentUser.birthday || '');
      setAvatarUrl(currentUser.avatarUrl || '');
    }
  }, [currentUser, activeModal]);

  useEffect(() => {
    if (settingsInitialTab && ['profile', 'appearance', 'language', 'notifications', 'devices', 'billing'].includes(settingsInitialTab)) {
      setActiveTab(settingsInitialTab as any);
    }
  }, [settingsInitialTab, activeModal]);

  useEffect(() => {
    if (activeModal !== 'settings') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeModal, closeModal]);

  if (activeModal !== 'settings') return null;

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      if (!await updateProfile(name, email, phone, birthday, avatarUrl)) {
        showToast('Không thể lưu hồ sơ', 'Vui lòng thử lại', 'error');
        return;
      }
      closeModal();
      showToast(t('toasts.profileSavedTitle'), t('toasts.profileSavedDesc'), 'success');
    } finally {
      setProfileSaving(false);
    }
  };

  const themes: { id: ThemeName; name: string; desc: string; previewClass: string }[] = [
    { id: 'default', name: 'Default Dark Studio', desc: 'Google Material 3 Dark Canvas tiêu chuẩn', previewClass: 'bg-[var(--surface-canvas)] border-[var(--border-subtle)]' },
    { id: 'dark', name: 'Dark Obsidian OLED', desc: 'Đen OLED sâu tuyệt đối & viền khói', previewClass: 'bg-[#050505] border-[#2a2c30]' },
    { id: 'tet', name: 'Tết Cổ Truyền 2026', desc: 'Nền tối trung tính với điểm nhấn đỏ son', previewClass: 'bg-[var(--surface-canvas)] border-[#d32f2f]/60' },
    { id: 'christmas', name: 'Giáng Sinh Tuyết', desc: 'Nền tối trung tính với điểm nhấn xanh ngọc', previewClass: 'bg-[var(--surface-canvas)] border-[#2e7d32]/60' },
    { id: 'sakura', name: 'Anime Sakura', desc: 'Nền tối trung tính với điểm nhấn hồng anh đào', previewClass: 'bg-[var(--surface-canvas)] border-[#c2185b]/60' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 select-none animate-in fade-in duration-150">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('modals.settings.title')}
        className="bg-[var(--surface-container)] border border-[var(--border-subtle)] max-w-3xl lg:max-w-4xl w-full rounded-2xl overflow-hidden relative shadow-2xl flex flex-col md:flex-row h-[560px] md:h-[580px] max-h-[90vh] text-[var(--text-primary)]"
      >
        <button
          onClick={closeModal}
          aria-label={language === 'vi' ? 'Đóng cài đặt' : 'Close settings'}
          className="absolute top-4 right-4 text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1.5 rounded-full hover:bg-[var(--surface-container-high)] z-20 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Settings Left Tabs */}
        <div className="w-full md:w-56 bg-[#18191B] border-b md:border-b-0 md:border-r border-[var(--border-grid)] p-3.5 sm:p-4 space-y-2 flex-shrink-0 md:h-full">
          <div className="flex items-center gap-2 pb-2 md:pb-2.5 border-b border-[var(--border-grid)]">
            <Settings className="w-4 h-4 text-[var(--google-blue)]" />
            <h3 className="font-semibold text-sm text-[var(--text-primary)]">{t('modals.settings.title')}</h3>
          </div>

          <nav className="flex flex-row md:flex-col gap-1 overflow-x-auto no-scrollbar text-xs">
            <button
              onClick={() => setActiveTab('profile')}
              className={`w-auto md:w-full text-left px-3 py-2 md:p-2 rounded-lg flex items-center gap-2 border transition-colors cursor-pointer font-medium whitespace-nowrap shrink-0 md:shrink ${
                activeTab === 'profile'
                  ? 'bg-[var(--surface-container-high)] text-[var(--google-blue)] border-[#3A3B3D]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[#202123] border-transparent'
              }`}
            >
              <User className="w-4 h-4 shrink-0" />
              <span className="truncate">{t('modals.settings.tabProfile')}</span>
            </button>

            <button
              onClick={() => setActiveTab('appearance')}
              className={`w-auto md:w-full text-left px-3 py-2 md:p-2 rounded-lg flex items-center gap-2 border transition-colors cursor-pointer font-medium whitespace-nowrap shrink-0 md:shrink ${
                activeTab === 'appearance'
                  ? 'bg-[var(--surface-container-high)] text-[var(--google-blue)] border-[#3A3B3D]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[#202123] border-transparent'
              }`}
            >
              <Palette className="w-4 h-4 shrink-0" />
              <span className="truncate">{t('modals.settings.tabAppearance')}</span>
            </button>

            <button
              onClick={() => setActiveTab('language')}
              className={`w-auto md:w-full text-left px-3 py-2 md:p-2 rounded-lg flex items-center gap-2 border transition-colors cursor-pointer font-medium whitespace-nowrap shrink-0 md:shrink ${
                activeTab === 'language'
                  ? 'bg-[var(--surface-container-high)] text-[var(--google-blue)] border-[#3A3B3D]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[#202123] border-transparent'
              }`}
            >
              <Globe className="w-4 h-4 shrink-0" />
              <span className="truncate">{t('modals.settings.tabLanguage')}</span>
            </button>

            <button
              onClick={() => setActiveTab('notifications')}
              className={`w-auto md:w-full text-left px-3 py-2 md:p-2 rounded-lg flex items-center gap-2 border transition-colors cursor-pointer font-medium whitespace-nowrap shrink-0 md:shrink ${
                activeTab === 'notifications'
                  ? 'bg-[var(--surface-container-high)] text-[var(--google-blue)] border-[#3A3B3D]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[#202123] border-transparent'
              }`}
            >
              <Bell className="w-4 h-4 shrink-0" />
              <span className="truncate">{t('modals.settings.tabNotifications')}</span>
            </button>

            <button
              onClick={() => setActiveTab('devices')}
              className={`w-auto md:w-full text-left px-3 py-2 md:p-2 rounded-lg flex items-center gap-2 border transition-colors cursor-pointer font-medium whitespace-nowrap shrink-0 md:shrink ${
                activeTab === 'devices'
                  ? 'bg-[var(--surface-container-high)] text-[var(--google-blue)] border-[#3A3B3D]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[#202123] border-transparent'
              }`}
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span className="truncate">{t('modals.settings.tabDevices')}</span>
            </button>

            <button
              onClick={() => setActiveTab('billing')}
              className={`w-auto md:w-full text-left px-3 py-2 md:p-2 rounded-lg flex items-center gap-2 border transition-colors cursor-pointer font-medium whitespace-nowrap shrink-0 md:shrink ${
                activeTab === 'billing'
                  ? 'bg-[var(--surface-container-high)] text-[var(--google-blue)] border-[#3A3B3D]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[#202123] border-transparent'
              }`}
            >
              <CreditCard className="w-4 h-4 shrink-0" />
              <span className="truncate">{t('modals.settings.tabBilling')}</span>
            </button>
          </nav>
        </div>

        {/* Settings Right Content Viewport */}
        <div className="flex-1 min-h-0 md:h-full p-5 sm:p-6 overflow-y-auto bg-[var(--surface-container)] text-[var(--text-primary)] custom-scrollbar [scrollbar-gutter:stable]">
          {/* Tab 1: Profile */}
          {activeTab === 'profile' && (
            <div className="space-y-4 text-xs">
              <div className="pr-10">
                <h4 className="text-base font-semibold text-[var(--text-primary)]">{t('modals.settings.profileTitle')}</h4>
                <p className="text-xs text-[var(--text-secondary)]">{t('modals.settings.profileSubtitle')}</p>
              </div>

              {/* Identity Header Card */}
              <div className="rounded-xl border border-[var(--border-grid)] bg-[var(--surface-container-low)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-16 h-16 rounded-full bg-[var(--google-blue-primary)] text-white text-lg font-bold flex items-center justify-center overflow-hidden shrink-0 ring-2 ring-[var(--border-subtle)]">
                    {avatarUrl ? (
                      <img src={getAssetUrl(avatarUrl)} alt={name || 'Avatar'} className="w-full h-full object-cover" />
                    ) : (
                      <span>{currentUser?.avatarInitial || 'AN'}</span>
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {name || currentUser?.name || 'Người dùng'}
                      </p>
                      {isPremium ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--google-amber)]/15 text-[var(--google-amber)] border border-[var(--google-amber)]/30">
                          <Crown className="w-3 h-3" aria-hidden="true" />
                          Premium
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--surface-container-high)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                          Miễn phí
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] truncate">{email}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{t('modals.settings.avatarNote')}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-container)] hover:bg-[var(--surface-container-high)] cursor-pointer font-medium text-[var(--text-primary)] transition-colors">
                    {avatarBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Camera className="w-3.5 h-3.5 text-[var(--google-blue)]" aria-hidden="true" />
                    )}
                    <span>{avatarBusy ? 'Đang tải...' : t('modals.settings.avatarChange')}</span>
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp"
                      disabled={avatarBusy}
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 5 * 1024 * 1024) {
                          showToast('Ảnh quá lớn', t('modals.settings.avatarNote'), 'error');
                          return;
                        }
                        setAvatarBusy(true);
                        try {
                          const res = await authApi.uploadAsset(file);
                          setAvatarUrl(res.url);
                        } catch (err) {
                          showToast('Upload thất bại', (err as Error).message, 'error');
                        } finally {
                          setAvatarBusy(false);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={() => setAvatarUrl('')}
                      aria-label="Xóa ảnh đại diện"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--google-rose)] hover:bg-[var(--google-rose)]/10 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Xóa</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Personal Info Form Card */}
              <form
                onSubmit={handleProfileSubmit}
                className="rounded-xl border border-[var(--border-grid)] bg-[var(--surface-container-low)] p-4 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[var(--border-grid)] pb-2.5">
                  <h5 className="text-xs font-semibold text-[var(--text-primary)]">Thông tin cá nhân</h5>
                  <span className="text-[11px] text-[var(--text-muted)]">Cập nhật hồ sơ hiển thị</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label htmlFor="profile-name" className="block font-medium text-[var(--text-secondary)]">
                      {t('modals.settings.nameLabel')}
                    </label>
                    <Input
                      id="profile-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="profile-email" className="block font-medium text-[var(--text-secondary)]">
                        {t('modals.settings.emailLabel')}
                      </label>
                      <span className="text-[11px] text-[var(--text-muted)]">Chỉ đọc</span>
                    </div>
                    <Input
                      id="profile-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      readOnly
                      rightElement={<Lock className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />}
                      className="opacity-75 cursor-not-allowed"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="profile-phone" className="block font-medium text-[var(--text-secondary)]">
                      {t('modals.settings.phoneLabel')}
                    </label>
                    <Input
                      id="profile-phone"
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block font-medium text-[var(--text-secondary)]">
                        {t('modals.settings.birthdayLabel')}
                      </label>
                      <span className="text-[11px] text-[var(--google-blue)]">
                        Tự động đồng bộ Lịch
                      </span>
                    </div>
                    <DatePicker
                      value={parsedBirthday}
                      onChange={handleBirthdayChange}
                      className="w-full"
                      buttonClassName="w-full justify-between"
                    />
                    <p className="text-[11px] text-[var(--text-muted)] leading-tight">
                      {t('modals.settings.birthdayHint')}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-grid)] flex items-center justify-end">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="inline-flex items-center gap-1.5 bg-[var(--google-blue-primary)] hover:bg-[#1B66CA] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold px-4 py-2 rounded-lg text-xs transition-colors cursor-pointer"
                  >
                    {profileSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                    <span>{profileSaving ? 'Đang lưu...' : t('modals.settings.saveProfile')}</span>
                  </button>
                </div>
              </form>

              <HolidayRegionSettings />
            </div>
          )}

          {/* Tab 2: Appearance */}
          {activeTab === 'appearance' && (
            <div className="space-y-4">
              <div className="pr-10">
                <h4 className="text-base font-semibold text-[var(--text-primary)]">{t('modals.settings.themeTitle')}</h4>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {t('modals.settings.themeSubtitle')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                {[...themes, ...preferences.availableThemes.map(th => ({ id: th.code, name: th.name, desc: 'Giao diện từ kho Admin', previewClass: 'bg-[var(--surface-container-high)] border-[var(--border-subtle)]' }))].map((th) => {
                  const isCurrent = currentTheme === th.id;
                  const isVipTheme = th.id !== 'default' && th.id !== 'dark';
                  const remote = preferences.availableThemes.find(t => t.code === th.id);
                  const isLocked = remote ? remote.isLocked : isVipTheme && !isPremium;

                  return (
                    <div
                      key={th.id}
                      onClick={async () => {
                        if (isLocked) {
                          triggerPremiumFeature(`Giao diện ${th.name}`);
                          return;
                        }
                        if (await setTheme(th.id)) showToast(t('toasts.themeChangedTitle'), t('toasts.themeChangedDesc'), 'success');
                      }}
                      className={`p-3.5 rounded-xl border cursor-pointer transition-colors flex items-start gap-3 relative ${
                        isCurrent
                          ? 'border-[var(--google-blue)] bg-[var(--google-blue-primary)]/10'
                          : isLocked
                          ? 'bg-[var(--surface-container-low)] border-[var(--border-grid)] opacity-75 hover:opacity-100 hover:border-[var(--border-subtle)]'
                          : 'bg-[var(--surface-container-low)] border-[var(--border-grid)] hover:border-[var(--border-subtle)]'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-lg ${th.previewClass} border flex items-center justify-center shrink-0 relative`}
                      >
                        {isCurrent && <Check className="w-4 h-4 text-[var(--google-blue)]" strokeWidth={1.5} />}
                        {isLocked && !isCurrent && <Crown className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.5} />}
                      </div>
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1.5 min-w-0">
                          <span className="font-medium text-[var(--text-primary)] truncate text-xs sm:text-[13px]" title={th.name}>
                            {th.name}
                          </span>
                          {isVipTheme && (
                            <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">
                              {isLocked ? 'Pro' : 'VIP'}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed line-clamp-2">{th.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tab 3: Language & Region */}
          {activeTab === 'language' && (
            <div className="space-y-5 text-xs">

              <div className="pr-10 space-y-1">
                <h4 className="text-base font-semibold text-[var(--text-primary)]">{t('modals.settings.langTitle')}</h4>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{t('modals.settings.langSubtitle')}</p>
              </div>

              <div className="space-y-3">
                <label className="font-medium text-[var(--text-secondary)] block">{t('modals.settings.selectLang')}</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div
                    onClick={() => {
                      setLanguage('vi');
                      showToast('Ngôn ngữ', 'Giao diện đã chuyển sang Tiếng Việt.', 'success');
                    }}
                    className={`p-4 rounded-xl border cursor-pointer transition-colors flex items-center justify-between ${
                      language === 'vi'
                        ? 'border-[var(--google-blue)] bg-[var(--google-blue-primary)]/15 shadow-xs'
                        : 'bg-[#18191B] border-[var(--border-grid)] hover:border-[#3A3B3D]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="text-2xl select-none">🇻🇳</span>
                      <div className="space-y-0.5">
                        <div className="font-semibold text-sm text-[var(--text-primary)]">Tiếng Việt</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">Mặc định (Vietnamese)</div>
                      </div>
                    </div>
                    {language === 'vi' && <Check className="w-5 h-5 text-[var(--google-blue)] shrink-0" />}
                  </div>

                  <div
                    onClick={() => {
                      setLanguage('en');
                      showToast('Language', 'Interface language changed to English.', 'success');
                    }}
                    className={`p-4 rounded-xl border cursor-pointer transition-colors flex items-center justify-between ${
                      language === 'en'
                        ? 'border-[var(--google-blue)] bg-[var(--google-blue-primary)]/15 shadow-xs'
                        : 'bg-[#18191B] border-[var(--border-grid)] hover:border-[#3A3B3D]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="text-2xl select-none">🇬🇧</span>
                      <div className="space-y-0.5">
                        <div className="font-semibold text-sm text-[var(--text-primary)]">English</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">International English</div>
                      </div>
                    </div>
                    {language === 'en' && <Check className="w-5 h-5 text-[var(--google-blue)] shrink-0" />}
                  </div>
                </div>
              </div>

              <IcsSyncCard />
            </div>
          )}

          {/* Tab 4: Notifications */}
          {activeTab === 'notifications' && (
            <div className="space-y-4 overflow-y-auto pr-1 max-h-[460px] custom-scrollbar">
              <div className="pr-10">
                <div className="flex items-center gap-2.5">
                  <h4 className="text-base font-semibold text-[var(--text-primary)]">Thông báo &amp; Nhắc</h4>
                  {notifSaved && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/20" aria-live="polite">
                      <Check className="w-3 h-3" />
                      Đã lưu
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Quản lý âm thanh, thông báo đẩy khi chạy nền và lịch nhắc mặc định cho công việc.
                </p>
              </div>

              {/* Card 1: Sound */}
              <section className="rounded-xl bg-[#18191B] border border-[var(--border-grid)] p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/20 text-[var(--google-blue)] shrink-0">
                      <Volume2 className="w-4 h-4" />
                    </div>
                    <label htmlFor="sound-notif-switch" className="text-sm font-medium text-[var(--text-primary)] cursor-pointer">
                      Âm thanh thông báo
                    </label>
                  </div>
                  <Switch
                    id="sound-notif-switch"
                    checked={preferences.enableSound}
                    onChange={(checked) => {
                      void savePreferences({ enableSound: checked }).then(ok => { if (ok) markNotifSaved(); });
                    }}
                    aria-label="Âm thanh thông báo"
                  />
                </div>
              </section>

              {/* Card 2: Browser Push */}
              <BrowserPushSettings />

              {/* Card 3: Default Reminders */}
              <section className="rounded-xl bg-[#18191B] border border-[var(--border-grid)] p-4">
                <div className="flex items-center gap-2.5 mb-3">
                  <Clock className="w-4 h-4 text-emerald-400" />
                  <h5 className="text-sm font-medium text-[var(--text-primary)]">Nhắc nhở mặc định</h5>
                </div>

                <div className="divide-y divide-[var(--border-grid)]">
                  <div className="py-3 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[var(--text-primary)]">Nhắc trước Sự kiện &amp; Deadline</div>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        Áp dụng cho lịch Sự kiện &amp; Hội thảo, Nhiệm vụ &amp; Deadline mới tạo.
                      </p>
                    </div>
                    <Select
                      value={reminderDefaults.leadMinutes}
                      onChange={(val) => updateReminderDefaults({ leadMinutes: val })}
                      options={[
                        { value: '0', label: 'Đúng giờ' },
                        { value: '5', label: '5 phút trước' },
                        { value: '15', label: '15 phút trước' },
                        { value: '30', label: '30 phút trước' },
                        { value: '60', label: '1 giờ trước' },
                      ]}
                      className="w-full sm:w-44"
                      aria-label="Thời gian nhắc trước Sự kiện và Deadline"
                    />
                  </div>

                  <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[var(--text-primary)]">Kênh nhắc nhở mặc định</div>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        Chọn các kênh nhận thông báo khi tạo công việc mới.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {[
                        { id: 'PUSH', label: 'Push' },
                        { id: 'EMAIL', label: 'Email' },
                        { id: 'IN_APP', label: 'In-App' },
                      ].map((ch) => {
                        const active = reminderDefaults.channels.includes(ch.id);
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => {
                              const next = active
                                ? (reminderDefaults.channels.length > 1 ? reminderDefaults.channels.filter(c => c !== ch.id) : reminderDefaults.channels)
                                : [...reminderDefaults.channels, ch.id];
                              updateReminderDefaults({ channels: next });
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--google-blue)]/15 border-[var(--google-blue)] text-[var(--google-blue)]'
                                : 'bg-transparent border-[var(--border-grid)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {ch.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <label htmlFor="habit-reminder-switch" className="text-sm font-medium text-[var(--text-primary)] cursor-pointer">
                        Nhắc Thói quen hằng ngày
                      </label>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        Gửi nhắc nhở vào khung giờ cố định của từng thói quen.
                      </p>
                    </div>
                    <Switch
                      id="habit-reminder-switch"
                      checked={reminderDefaults.habitReminder}
                      onChange={(habitReminder) => updateReminderDefaults({ habitReminder })}
                      aria-label="Nhắc Thói quen hằng ngày"
                    />
                  </div>

                  <div className="py-3 last:pb-0 flex items-center justify-between gap-4">
                    <div>
                      <label htmlFor="birthday-reminder-switch" className="text-sm font-medium text-[var(--text-primary)] cursor-pointer">
                        Nhắc Sinh nhật &amp; Ngày lễ
                      </label>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        Thông báo vào buổi sáng (08:00) trong ngày diễn ra sự kiện.
                      </p>
                    </div>
                    <Switch
                      id="birthday-reminder-switch"
                      checked={reminderDefaults.birthdayReminder}
                      onChange={(birthdayReminder) => updateReminderDefaults({ birthdayReminder })}
                      aria-label="Nhắc Sinh nhật và Ngày lễ"
                    />
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* Tab 5: Devices */}
          {activeTab === 'devices' && (() => {
            const otherDevicesCount = devices.filter(d => d.deviceId !== currentDeviceId).length;
            return (
              <div className="space-y-4 text-xs">
                <div className="pr-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h4 className="text-base font-semibold text-[var(--text-primary)]">{t('modals.settings.devicesTitle')}</h4>
                    <p className="text-xs text-[var(--text-secondary)]">{t('modals.settings.devicesSubtitle')}</p>
                  </div>
                  {otherDevicesCount > 0 && (
                    <button
                      type="button"
                      disabled={revokingOthers}
                      onClick={async () => {
                        setRevokingOthers(true);
                        try {
                          await authApi.revokeOtherDevices(currentDeviceId ?? undefined);
                          setDevices(prev => prev.filter(d => d.deviceId === currentDeviceId));
                          showToast('Đã đăng xuất thiết bị khác', `Đã thu hồi ${otherDevicesCount} phiên đăng nhập khác.`, 'success');
                        } catch (e) {
                          showToast('Không thể thu hồi phiên', (e as Error).message, 'error');
                        } finally {
                          setRevokingOthers(false);
                        }
                      }}
                      className="self-start sm:self-auto min-h-[32px] px-3 py-1.5 rounded-lg border border-[var(--google-rose)]/30 bg-[var(--google-rose)]/10 text-[var(--google-rose)] hover:bg-[var(--google-rose)]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer font-medium transition-colors inline-flex items-center gap-1.5 shrink-0"
                    >
                      {revokingOthers ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
                      <span>Đăng xuất thiết bị khác</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2.5 max-h-[390px] overflow-y-auto pr-1 custom-scrollbar">
                  {devices.length === 0 && (
                    <div className="p-6 text-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-container-low)] text-[var(--text-secondary)]">
                      Không có phiên đăng nhập nào đang hoạt động.
                    </div>
                  )}
                  {devices.map((device, index) => {
                    const isCurrent = Boolean(currentDeviceId && device.deviceId === currentDeviceId);
                    const isBusy = revokingDeviceId === device.deviceId || revokingOthers;
                    const isWeb = device.platform?.toUpperCase() === 'WEB';
                    return (
                      <div
                        key={`${device.deviceId}-${index}`}
                        className="p-3.5 bg-[var(--surface-container-low)] border border-[var(--border-subtle)] rounded-xl flex items-center justify-between gap-3 transition-colors hover:border-[var(--border-grid)]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-[var(--surface-container-high)] border border-[var(--border-grid)] flex items-center justify-center shrink-0 text-[var(--google-blue)]">
                            {isWeb ? <Monitor className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium text-sm text-[var(--text-primary)] truncate">
                                {device.deviceName || device.platform}
                              </span>
                              {isCurrent && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--google-blue-primary)]/20 text-[var(--google-blue)] border border-[var(--google-blue)]/30 shrink-0">
                                  Thiết bị này
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[var(--text-secondary)] truncate">
                              {device.ipAddress ? `${device.ipAddress} · ` : ''}{new Date(device.lastActiveAt).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setRevokingDeviceId(device.deviceId);
                            try {
                              await authApi.revokeDevice(device.deviceId);
                              setDevices(prev => prev.filter(d => d.deviceId !== device.deviceId));
                              if (isCurrent) {
                                closeModal();
                                await logout();
                              }
                            } catch (e) {
                              showToast('Không thể thu hồi phiên', (e as Error).message, 'error');
                            } finally {
                              setRevokingDeviceId(null);
                            }
                          }}
                          className="min-h-[32px] px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-container-high)]/60 text-[var(--text-secondary)] hover:text-[var(--google-rose)] hover:border-[var(--google-rose)]/40 hover:bg-[var(--google-rose)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer font-medium transition-colors inline-flex items-center gap-1.5 shrink-0"
                        >
                          {revokingDeviceId === device.deviceId ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
                          <span>Đăng xuất</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Tab 6: Billing */}
          {activeTab === 'billing' && (
            <div className="space-y-4 text-xs overflow-y-auto pr-1 max-h-[460px] custom-scrollbar">
              <div className="pr-10">
                <h4 className="text-base font-semibold text-[var(--text-primary)]">{t('modals.settings.billingTitle')}</h4>
                <p className="text-xs text-[var(--text-secondary)]">{t('modals.settings.billingSubtitle')}</p>
              </div>

              {/* Current Plan Banner */}
              <div className="bg-[#18191B] border border-[var(--border-grid)] p-4 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider">{language === 'vi' ? 'Gói hiện tại' : 'Current Tier'}</span>
                    <h5 className="text-sm font-bold text-[var(--google-blue)]">
                      {currentUser?.planName || 'Gói Miễn Phí'}
                    </h5>
                  </div>
                  <button
                    onClick={() => {
                      closeModal();
                      openModal('checkout');
                    }}
                    className="bg-[var(--google-blue-primary)] hover:bg-[#1B66CA] text-white font-semibold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>{t('sidebar.upgradeBtn')}</span>
                  </button>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">{currentUser?.planExpiresAt ? `Hết hạn: ${new Date(currentUser.planExpiresAt).toLocaleDateString()}` : ''}</p>
              </div>

              <div className="space-y-2">
                <ReferralPanel />
                <h5>Lịch sử giao dịch</h5>
                {transactions.length === 0 && <p>Chưa có giao dịch.</p>}
                {transactions.map(tx => <div key={tx.transactionCode} className="p-3 border border-[var(--border-subtle)] rounded-xl">
                  <p>{tx.transactionCode} · {tx.planName}</p>{tx.status === 'SUCCESS' && <button onClick={() => downloadReceipt(tx.transactionCode).catch((e: Error) => showToast('Không tải được chứng từ', e.message, 'error'))}>Tải chứng từ PDF</button>}<p>{tx.amount.toLocaleString('vi-VN')} đ · {tx.status} · {new Date(tx.createdAt).toLocaleDateString()}</p>
                </div>)}
                <p className="text-[var(--text-secondary)]">Chứng từ thanh toán không thay thế hóa đơn điện tử thuế.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
