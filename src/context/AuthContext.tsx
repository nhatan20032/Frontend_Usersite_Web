import { syncHubClient } from '../services/syncHubClient';
import { disableBrowserPush } from '../services/browserPush';
import React, { createContext, useContext, useState, useEffect } from 'react';
import type { User, SubscriptionTier, AccountRole } from '../types';
import { authApi } from '../api/authApi';

interface AuthContextType {
  currentUser: User | null;
  currentRole: AccountRole;
  subscriptionTier: SubscriptionTier;
  isPremium: boolean;
  isLoggedIn: boolean;
  isAuthLoading: boolean;
  loginWithApi: (email: string, password: string) => Promise<boolean>;
  registerWithApi: (email: string, password: string, fullName: string, phone?: string, referralCode?: string) => Promise<boolean>;
  logout: () => void;
  updateProfile: (name: string, email: string, phone: string, birthday?: string, avatarUrl?: string) => Promise<boolean>;
  refreshProfile: () => Promise<void>;
  hasFeature: (featureCode: string) => boolean;
}

function getAvatarInitial(fullName?: string | null): string {
  const parts = (fullName || 'User').trim().split(/\s+/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1].substring(0, 2).toUpperCase() : 'RP';
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);

  const subscriptionTier: SubscriptionTier = currentUser?.subscriptionTier || 'FREE';
  const isPremium = subscriptionTier === 'PRO' || subscriptionTier === 'VIP' || Boolean(currentUser?.isPremium);
  const currentRole: AccountRole = isPremium ? 'PREMIUM_USER' : 'FREE_USER';
  const isLoggedIn = Boolean(currentUser && currentUser.isLoggedIn);

  // Auto fetch latest profile from backend using HttpOnly session cookie
  useEffect(() => {
    authApi.getProfile()
      .then((resUser) => {
        if (resUser) {
          const updated: User = {
            phone: resUser.phone,
            birthday: resUser.birthday,
            id: resUser.id,
            isLoggedIn: true,
            name: resUser.fullName,
            email: resUser.email,
            role: resUser.isPremium ? 'PREMIUM_USER' : 'FREE_USER',
            subscriptionTier: resUser.subscriptionTier as SubscriptionTier,
            isPremium: resUser.isPremium,
            planName: resUser.planName,
            planExpiresAt: resUser.planExpiresAt,
            features: resUser.features,
            avatarInitial: getAvatarInitial(resUser.fullName),
            avatarUrl: resUser.avatarUrl,
          };
          setCurrentUser(updated);
        }
      })
      .catch(() => {
        setCurrentUser(null);
      })
      .finally(() => {
        setIsAuthLoading(false);
      });

    const handleAuthExpired = () => {
      setCurrentUser(null);
    };
    window.addEventListener('app:auth-expired', handleAuthExpired);
    return () => window.removeEventListener('app:auth-expired', handleAuthExpired);
  }, []);


  const loginWithApi = async (email: string, password: string): Promise<boolean> => {
    const res = await authApi.login({ email, password });
    const user: User = {
      id: res.user.id,
      isLoggedIn: true,
      name: res.user.fullName,
      email: res.user.email,
      role: res.user.isPremium ? 'PREMIUM_USER' : 'FREE_USER',
      subscriptionTier: res.user.subscriptionTier as SubscriptionTier,
      isPremium: res.user.isPremium,
      planName: res.user.planName,
      planExpiresAt: res.user.planExpiresAt,
      features: res.user.features,
      avatarInitial: getAvatarInitial(res.user.fullName),
      avatarUrl: res.user.avatarUrl,
    };
    setCurrentUser(user);
    return true;
  };

  const registerWithApi = async (email: string, password: string, fullName: string, phone?: string, referralCode?: string): Promise<boolean> => {
    const res = await authApi.register({ email, password, fullName, phone, referralCode });
    const user: User = {
      id: res.user.id,
      isLoggedIn: true,
      name: res.user.fullName,
      email: res.user.email,
      role: 'FREE_USER',
      subscriptionTier: 'FREE',
      isPremium: false,
      avatarInitial: getAvatarInitial(res.user.fullName),
      features: [],
    };
    setCurrentUser(user);
    return true;
  };

  const logout = async () => {
    try { await disableBrowserPush(); } catch { /* Session revocation still prevents delivery to this device. */ }
    try { await authApi.logout(undefined, localStorage.getItem('web_device_id') || undefined); } catch { /* Report offline logout limit in notification settings. */ }
    setCurrentUser(null);
  };
  const updateProfile = async (name: string, _email: string, phone: string, birthday?: string, avatarUrl?: string) => {
    try {
      await authApi.updateProfile({ fullName: name, phone, birthday, avatarUrl });
      await refreshProfile(); return true;
    } catch { return false; }
  };
  const refreshProfile = async () => {
    const expectedId = currentUser?.id;
    const user = await authApi.getProfile();
    setCurrentUser(previous => previous?.id !== expectedId ? previous : ({ id: user.id, isLoggedIn: true, name: user.fullName, email: user.email,
      phone: user.phone, birthday: user.birthday, role: user.isPremium ? 'PREMIUM_USER' : 'FREE_USER',
      subscriptionTier: user.subscriptionTier, isPremium: user.isPremium, planName: user.planName,
      planExpiresAt: user.planExpiresAt, features: user.features, avatarInitial: getAvatarInitial(user.fullName), avatarUrl: user.avatarUrl }));
  };
  useEffect(() => {
    if (!currentUser) return;
    return syncHubClient.onDataChanged(event => { if (event.entityType === 'subscription') void refreshProfile().catch(() => {}); });
  }, [currentUser?.id]);


  const hasFeature = (featureCode: string): boolean => {
    if (isPremium) return true;
    return currentUser?.features?.includes(featureCode) ?? false;
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        currentRole,
        subscriptionTier,
        isPremium,
        isLoggedIn,
        isAuthLoading,
        loginWithApi,
        registerWithApi,
        logout,
        updateProfile,
        refreshProfile,
        hasFeature,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
