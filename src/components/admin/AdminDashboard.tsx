import React, { useEffect, useState } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  auth,
  googleProvider,
  OWNER_ADMIN_EMAIL,
  slugifyId,
} from '../../lib/firebase';
import {
  changeAdminPassword,
  getAdminAuthStatus,
  loginAdminWithPassword,
  logoutAdminSession,
  setupAdminPassword,
  verifyAdminSession,
} from '../../lib/adminAuthApi';
import {
  fetchAdminsList,
  removeOffer,
  saveOffer,
  saveSiteSettings,
  syncOfficialMenuToCloud,
} from '../../lib/menuService';
import { uploadCafeImage } from '../../lib/storage';
import { AdminMenuTab } from './AdminMenuTab';
import { AdminMusicTab } from './AdminMusicTab';
import type {
  AdminUserRecord,
  Category,
  MenuItem,
  MusicTrack,
  Offer,
  SiteSettings,
} from '../../types/menu';

type AdminTab = 'overview' | 'menu' | 'specials' | 'music' | 'website' | 'security';

interface AdminDashboardProps {
  user: User | null;
  isAuthorizedAdmin: boolean;
  sessionToken: string | null;
  authMode: 'env' | 'claimed' | null;
  onSessionChange: (token: string | null, mode: 'env' | 'claimed' | null) => void;
  settings: SiteSettings;
  categories: Category[];
  items: MenuItem[];
  offers: Offer[];
  tracks: MusicTrack[];
  usingCloudData: boolean;
  onDataChanged: () => Promise<void>;
  onClose: () => void;
}

const formatCountdown = (seconds: number): string => {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  isAuthorizedAdmin,
  sessionToken,
  authMode,
  onSessionChange,
  settings,
  categories,
  items,
  offers,
  tracks,
  usingCloudData,
  onDataChanged,
  onClose,
}) => {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' } | null>(null);

  // Step 1: Private Server Password Auth state
  const [statusLoading, setStatusLoading] = useState(true);
  const [setupMode, setSetupMode] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmSetupInput, setConfirmSetupInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [submittingAuth, setSubmittingAuth] = useState(false);
  const [lockoutSec, setLockoutSec] = useState(0);
  const [idleRemainingSec, setIdleRemainingSec] = useState(15 * 60);

  // Step 2: Owner Google verification for Firestore Security Rules
  const [signingInGoogle, setSigningInGoogle] = useState(false);

  // Password Change state
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmNewPwd, setConfirmNewPwd] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);

  // Dashboard state
  const [syncing, setSyncing] = useState(false);
  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);
  const [draftSettings, setDraftSettings] = useState<SiteSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);

  // Offer draft
  const [offerTitle, setOfferTitle] = useState('');
  const [offerDesc, setOfferDesc] = useState('');
  const [offerLabel, setOfferLabel] = useState('');
  const [offerCode, setOfferCode] = useState('');
  const [savingOffer, setSavingOffer] = useState(false);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  // Check server auth configuration status whenever login screen opens
  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      if (sessionToken) {
        setStatusLoading(false);
        return;
      }
      setStatusLoading(true);
      try {
        const status = await getAdminAuthStatus();
        if (!active) return;
        setSetupMode(status.mode === 'setup');
        setIdleRemainingSec(status.idleTimeoutSec);
      } catch (err) {
        if (!active) return;
        setAuthError(
          err instanceof Error ? err.message : 'Unable to reach authentication service.'
        );
      } finally {
        if (active) setStatusLoading(false);
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, [sessionToken]);

  // Brute-force lockout countdown ticker
  useEffect(() => {
    if (lockoutSec <= 0) return;
    const id = window.setInterval(() => {
      setLockoutSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [lockoutSec]);

  // Live session inactivity timer + periodic server verification
  useEffect(() => {
    if (!sessionToken) return;
    let cancelled = false;

    const resetLocalIdle = () => {
      setIdleRemainingSec(15 * 60);
    };

    const events = ['mousemove', 'keydown', 'touchstart', 'click'] as const;
    events.forEach((ev) => window.addEventListener(ev, resetLocalIdle, { passive: true }));

    const countdownId = window.setInterval(() => {
      setIdleRemainingSec((prev) => {
        if (prev <= 1) {
          void logoutAdminSession(sessionToken);
          void signOut(auth);
          onSessionChange(null, null);
          setAuthError('Session expired due to inactivity. Please sign in again.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const serverCheckId = window.setInterval(async () => {
      const check = await verifyAdminSession(sessionToken);
      if (cancelled) return;
      if (!check) {
        void signOut(auth);
        onSessionChange(null, null);
        setAuthError('Session expired. Please sign in again.');
      }
    }, 60 * 1000);

    return () => {
      cancelled = true;
      events.forEach((ev) => window.removeEventListener(ev, resetLocalIdle));
      window.clearInterval(countdownId);
      window.clearInterval(serverCheckId);
    };
  }, [sessionToken, onSessionChange]);

  useEffect(() => {
    if (sessionToken && isAuthorizedAdmin) {
      void fetchAdminsList().then(setAdmins);
    }
  }, [sessionToken, isAuthorizedAdmin]);

  const notify = (msg: string, tone: 'success' | 'error' = 'success') => {
    setToast({ msg, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3800);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutSec > 0) return;
    setAuthError('');
    setSubmittingAuth(true);

    try {
      if (setupMode) {
        const res = await setupAdminPassword(passwordInput, confirmSetupInput);
        setPasswordInput('');
        setConfirmSetupInput('');
        setIdleRemainingSec(res.idleTimeoutSec);
        onSessionChange(res.token, res.mode);
      } else {
        const res = await loginAdminWithPassword(passwordInput);
        setPasswordInput('');
        setIdleRemainingSec(res.idleTimeoutSec);
        onSessionChange(res.token, res.mode);
      }
    } catch (err) {
      const authErr = err as Error & { retryAfterSec?: number };
      if (authErr.retryAfterSec) {
        setLockoutSec(authErr.retryAfterSec);
      }
      setAuthError(authErr.message || 'Invalid credentials.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setSigningInGoogle(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Sign-in was canceled or blocked by the browser.'
      );
    } finally {
      setSigningInGoogle(false);
    }
  };

  const handleFullLogout = async () => {
    await logoutAdminSession(sessionToken);
    await signOut(auth).catch(() => {});
    onSessionChange(null, null);
    setPasswordInput('');
    setAuthError('');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionToken) return;
    setChangingPwd(true);
    try {
      const msg = await changeAdminPassword(sessionToken, currentPwd, newPwd, confirmNewPwd);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmNewPwd('');
      notify(msg);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not change password.', 'error');
    } finally {
      setChangingPwd(false);
    }
  };

  const handleSyncOfficialMenu = async () => {
    setSyncing(true);
    try {
      await syncOfficialMenuToCloud(draftSettings);
      await onDataChanged();
      notify('Official 22-category menu synced to cloud database.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sync failed.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveSettings = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSavingSettings(true);
    try {
      await saveSiteSettings(draftSettings);
      await onDataChanged();
      notify('Website settings saved.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleHeroUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHero(true);
    try {
      const url = await uploadCafeImage(file, 'branding');
      setDraftSettings((prev) => ({ ...prev, heroImageUrl: url }));
      notify('Hero image uploaded. Click Save Settings to publish.');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Upload failed. Paste an image URL instead.',
        'error'
      );
    } finally {
      setUploadingHero(false);
      e.target.value = '';
    }
  };

  const handleAddOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerTitle.trim()) return;
    setSavingOffer(true);
    try {
      await saveOffer({
        id: `offer-${slugifyId(offerTitle)}-${Date.now().toString(36)}`,
        title: offerTitle.trim(),
        description: offerDesc.trim(),
        discountLabel: offerLabel.trim(),
        code: offerCode.trim().toUpperCase(),
        active: true,
        sortOrder: offers.length + 1,
      });
      await onDataChanged();
      setOfferTitle('');
      setOfferDesc('');
      setOfferLabel('');
      setOfferCode('');
      notify('Offer added.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save offer.', 'error');
    } finally {
      setSavingOffer(false);
    }
  };

  const handleDeleteOffer = async (id: string) => {
    try {
      await removeOffer(id);
      await onDataChanged();
      notify('Offer deleted.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete offer.', 'error');
    }
  };

  const handleDownloadQrSvg = () => {
    const svg = document.getElementById('csb-qr-code-svg');
    if (!svg) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svg);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'chai-sutta-bar-menu-qr.svg';
    link.click();
    URL.revokeObjectURL(url);
  };

  const publicMenuUrl = typeof window !== 'undefined' ? window.location.origin : '';

  // ---- STEP 1 GATE: PRIVATE SERVER PASSWORD AUTHENTICATION ----
  if (!sessionToken) {
    return (
      <div className="min-h-screen bg-[#F6EEDC] text-[#315C43] flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-[2rem] p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#594638] hover:text-[#315C43] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Menu
            </button>
            <Lock className="w-4 h-4 text-[#315C43]" />
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-3xl font-semibold text-[#315C43]">
              {setupMode ? 'Set Admin Password' : 'Private Admin Login'}
            </h1>
            <p className="text-sm text-[#594638] leading-relaxed">
              {setupMode
                ? 'One-time setup for the authorized Chai Sutta Bar administrator. Choose a strong password (minimum 12 characters).'
                : 'Enter the administrator password to access the management dashboard.'}
            </p>
          </div>

          {statusLoading ? (
            <div className="py-6 text-center text-sm text-[#594638]">
              Checking security status...
            </div>
          ) : (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#594638]">
                  {setupMode ? 'New Admin Password' : 'Admin Password'}
                </span>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={setupMode ? 12 : 1}
                    autoComplete={setupMode ? 'new-password' : 'current-password'}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    disabled={lockoutSec > 0 || submittingAuth}
                    placeholder={setupMode ? 'Minimum 12 characters' : 'Enter admin password'}
                    className="w-full h-12 pl-4 pr-11 rounded-2xl bg-[#F6EEDC]/70 text-sm text-[#315C43] outline-none focus:ring-2 focus:ring-[#315C43]/30 disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-[#594638] absolute right-1.5 top-1/2 -translate-y-1/2 hover:bg-[#315C43]/10 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              {setupMode && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#594638]">Confirm Password</span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={12}
                    autoComplete="new-password"
                    value={confirmSetupInput}
                    onChange={(e) => setConfirmSetupInput(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full h-12 px-4 rounded-2xl bg-[#F6EEDC]/70 text-sm text-[#315C43] outline-none focus:ring-2 focus:ring-[#315C43]/30"
                  />
                </label>
              )}

              {authError && (
                <p className="text-xs text-red-800 bg-red-50 rounded-xl px-4 py-2.5" role="alert">
                  {authError}
                  {lockoutSec > 0 ? ` (${formatCountdown(lockoutSec)} remaining)` : ''}
                </p>
              )}

              <button
                type="submit"
                disabled={submittingAuth || lockoutSec > 0}
                className="w-full h-12 rounded-full bg-[#315C43] text-[#F6EEDC] text-sm font-medium hover:bg-[#244532] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {lockoutSec > 0
                  ? `Locked · ${formatCountdown(lockoutSec)}`
                  : submittingAuth
                    ? 'Verifying...'
                    : setupMode
                      ? 'Set Password & Unlock'
                      : 'Sign In'}
              </button>
            </form>
          )}

          <p className="text-[11px] text-center text-[#594638]/75 leading-relaxed">
            Authorized administrator access only. No public registration or password reset is available.
          </p>
        </div>
      </div>
    );
  }

  // ---- STEP 2 GATE: VERIFIED OWNER ACCOUNT FOR DATABASE SECURITY RULES ----
  if (!user || !isAuthorizedAdmin) {
    return (
      <div className="min-h-screen bg-[#F6EEDC] text-[#315C43] flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-[2rem] p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={handleFullLogout}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#594638] hover:text-[#315C43] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Lock & Sign Out
            </button>
            <ShieldCheck className="w-5 h-5 text-[#315C43]" />
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#594638]">
              Step 2 of 2 · Database Authorization
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#315C43]">
              Verify Owner Account
            </h1>
            <p className="text-sm text-[#594638] leading-relaxed">
              Password verified. Complete owner verification with Google to authorize protected database updates for the menu and media library.
            </p>
          </div>

          {user && !isAuthorizedAdmin && (
            <div className="bg-[#D8B96C]/25 rounded-2xl p-4 space-y-2 text-xs text-[#594638]">
              <p className="font-semibold text-[#315C43]">Account not authorized</p>
              <p>
                Signed in as <strong>{user.email}</strong>. Please use the authorized owner account ({OWNER_ADMIN_EMAIL}).
              </p>
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="underline font-medium text-[#315C43] cursor-pointer"
              >
                Switch Google account
              </button>
            </div>
          )}

          {authError && (
            <p className="text-xs text-red-700 bg-red-50 rounded-xl px-4 py-2.5">
              {authError}
            </p>
          )}

          <button
            type="button"
            disabled={signingInGoogle}
            onClick={handleGoogleSignIn}
            className="w-full h-12 rounded-full bg-[#315C43] text-[#F6EEDC] text-sm font-medium hover:bg-[#244532] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {signingInGoogle ? 'Verifying...' : 'Verify with Google'}
          </button>

          <p className="text-[11px] text-center text-[#594638]/75">
            Session auto-locks in {formatCountdown(idleRemainingSec)} of inactivity.
          </p>
        </div>
      </div>
    );
  }

  const availableCount = items.filter((i) => i.available).length;
  const unavailableCount = items.length - availableCount;
  const featuredCount = items.filter((i) => i.featured).length;

  return (
    <div className="min-h-screen bg-[#F6EEDC] text-[#315C43] pb-20">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-[#315C43] text-[#F6EEDC]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/15 transition-colors cursor-pointer shrink-0"
              aria-label="Back to customer menu"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <span className="font-display font-semibold text-base sm:text-lg truncate whitespace-nowrap">
              {settings.cafeName} · Admin
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-[11px] text-[#F6EEDC]/75 tabular-nums whitespace-nowrap">
              Auto-lock {formatCountdown(idleRemainingSec)}
            </span>
            <button
              type="button"
              onClick={handleFullLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/12 hover:bg-white/20 text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Logout
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-6xl mx-auto px-4 sm:px-8 pb-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              ['overview', 'Overview'],
              ['menu', 'Menu'],
              ['specials', 'Specials'],
              ['music', 'Music'],
              ['website', 'Website & QR'],
              ['security', 'Security'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-[#F6EEDC] text-[#315C43]'
                  : 'text-[#F6EEDC]/80 hover:text-[#F6EEDC] hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Feedback Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm">
          <div
            className={`rounded-2xl px-4 py-3 text-xs font-medium shadow-lg ${
              toast.tone === 'error'
                ? 'bg-red-800 text-white'
                : 'bg-[#315C43] text-[#F6EEDC]'
            }`}
          >
            {toast.msg}
          </div>
        </div>
      )}

      <main className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 space-y-6">
        {/* ---- OVERVIEW TAB ---- */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="bg-white rounded-3xl p-5 shadow-sm space-y-1">
                <p className="text-xs text-[#594638]">Categories</p>
                <p className="font-display text-3xl font-semibold text-[#315C43] tabular-nums">
                  {categories.length}
                </p>
              </div>
              <div className="bg-white rounded-3xl p-5 shadow-sm space-y-1">
                <p className="text-xs text-[#594638]">Total Items</p>
                <p className="font-display text-3xl font-semibold text-[#315C43] tabular-nums">
                  {items.length}
                </p>
              </div>
              <div className="bg-white rounded-3xl p-5 shadow-sm space-y-1">
                <p className="text-xs text-[#594638]">Available / Hidden</p>
                <p className="font-display text-3xl font-semibold text-[#315C43] tabular-nums">
                  {availableCount}
                  <span className="text-base text-[#594638]"> / {unavailableCount}</span>
                </p>
              </div>
              <div className="bg-white rounded-3xl p-5 shadow-sm space-y-1">
                <p className="text-xs text-[#594638]">Featured · Tracks</p>
                <p className="font-display text-3xl font-semibold text-[#315C43] tabular-nums">
                  {featuredCount}
                  <span className="text-base text-[#594638]"> · {tracks.length}</span>
                </p>
              </div>
            </div>

            <div className="bg-[#D8B96C]/28 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <h2 className="font-display text-xl font-semibold text-[#315C43]">
                  {usingCloudData && settings.officialMenuSynced
                    ? 'Cloud Menu Active'
                    : 'Publish Official Menu to Cloud'}
                </h2>
                <p className="text-sm text-[#594638] leading-relaxed">
                  {usingCloudData && settings.officialMenuSynced
                    ? 'Your menu, prices, specials, and settings are live in the database. Use the button to restore the default 22-category official menu if needed.'
                    : 'Run this once to write all 22 official categories, 106 items, and default settings into your cloud database so individual edits persist everywhere.'}
                </p>
              </div>
              <button
                type="button"
                disabled={syncing}
                onClick={handleSyncOfficialMenu}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#315C43] text-[#F6EEDC] text-xs font-medium hover:bg-[#244532] disabled:opacity-50 whitespace-nowrap cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                {syncing
                  ? 'Syncing...'
                  : usingCloudData && settings.officialMenuSynced
                    ? 'Restore Official Menu'
                    : 'Publish Menu to Cloud'}
              </button>
            </div>
          </div>
        )}

        {/* ---- MENU TAB ---- */}
        {tab === 'menu' && (
          <AdminMenuTab
            categories={categories}
            items={items}
            onDataChanged={onDataChanged}
            onNotify={notify}
          />
        )}

        {/* ---- SPECIALS & OFFERS TAB ---- */}
        {tab === 'specials' && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveSettings}
              className="bg-white rounded-3xl p-6 space-y-4 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-xl font-semibold text-[#315C43]">
                  Today’s Special Spotlight
                </h3>
                <label className="flex items-center gap-2 text-xs text-[#315C43] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftSettings.todaySpecialEnabled}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        todaySpecialEnabled: e.target.checked,
                      })
                    }
                  />
                  Show on Landing & Menu
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#594638]">Special Title</span>
                  <input
                    value={draftSettings.todaySpecialTitle}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, todaySpecialTitle: e.target.value })
                    }
                    className="w-full h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#594638]">Display Price</span>
                  <input
                    value={draftSettings.todaySpecialPrice}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, todaySpecialPrice: e.target.value })
                    }
                    placeholder="₹159"
                    className="w-full h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm tabular-nums outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#594638]">Short Description</span>
                <input
                  value={draftSettings.todaySpecialDescription}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      todaySpecialDescription: e.target.value,
                    })
                  }
                  className="w-full h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#594638]">Linked Menu Item</span>
                <select
                  value={draftSettings.todaySpecialItemId}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, todaySpecialItemId: e.target.value })
                  }
                  className="w-full h-11 px-3 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                >
                  <option value="">None</option>
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-2.5 rounded-full bg-[#315C43] text-[#F6EEDC] text-xs font-medium hover:bg-[#244532] disabled:opacity-50 cursor-pointer"
              >
                {savingSettings ? 'Saving...' : 'Save Today’s Special'}
              </button>
            </form>

            <div className="bg-white rounded-3xl p-6 space-y-4 shadow-sm">
              <h3 className="font-display text-xl font-semibold text-[#315C43]">
                Special Offers & Discounts
              </h3>
              <form onSubmit={handleAddOffer} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={offerTitle}
                  onChange={(e) => setOfferTitle(e.target.value)}
                  placeholder="Offer title (e.g. Evening Chai Combo)"
                  className="h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                />
                <input
                  value={offerLabel}
                  onChange={(e) => setOfferLabel(e.target.value)}
                  placeholder="Discount note (e.g. 15% Off)"
                  className="h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                />
                <input
                  value={offerDesc}
                  onChange={(e) => setOfferDesc(e.target.value)}
                  placeholder="Short description"
                  className="h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                />
                <div className="flex gap-2">
                  <input
                    value={offerCode}
                    onChange={(e) => setOfferCode(e.target.value)}
                    placeholder="Code (optional)"
                    className="flex-1 h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingOffer}
                    className="px-4 h-11 rounded-xl bg-[#315C43] text-[#F6EEDC] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add
                  </button>
                </div>
              </form>

              <div className="divide-y divide-[#315C43]/10 pt-2">
                {offers.map((o) => (
                  <div key={o.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-sm text-[#315C43]">
                        {o.title}{' '}
                        {o.discountLabel && (
                          <span className="text-xs text-[#594638]">· {o.discountLabel}</span>
                        )}
                      </p>
                      <p className="text-xs text-[#594638]">{o.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteOffer(o.id)}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[#594638] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                      aria-label={`Delete ${o.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {offers.length === 0 && (
                  <p className="py-4 text-xs text-[#594638]">No offers published yet.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ---- MUSIC TAB ---- */}
        {tab === 'music' && (
          <AdminMusicTab
            settings={settings}
            tracks={tracks}
            onDataChanged={onDataChanged}
            onNotify={notify}
          />
        )}

        {/* ---- WEBSITE & QR TAB ---- */}
        {tab === 'website' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSaveSettings}
              className="lg:col-span-7 bg-white rounded-3xl p-6 space-y-4 shadow-sm"
            >
              <h3 className="font-display text-xl font-semibold text-[#315C43]">
                Website Branding & Landing Page
              </h3>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#594638]">Café Name</span>
                <input
                  required
                  value={draftSettings.cafeName}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, cafeName: e.target.value })
                  }
                  className="w-full h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#594638]">Welcome Heading</span>
                <input
                  value={draftSettings.welcomeHeading}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, welcomeHeading: e.target.value })
                  }
                  className="w-full h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#594638]">Tagline</span>
                <input
                  value={draftSettings.tagline}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, tagline: e.target.value })
                  }
                  className="w-full h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#594638]">Welcome Message</span>
                <textarea
                  rows={2}
                  value={draftSettings.welcomeSubtext}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, welcomeSubtext: e.target.value })
                  }
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none resize-none"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#594638]">Landing Hero Image</span>
                <div className="flex gap-2">
                  <input
                    value={draftSettings.heroImageUrl}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, heroImageUrl: e.target.value })
                    }
                    className="flex-1 h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                  />
                  <label className="px-4 h-11 rounded-xl bg-[#A6B58A]/40 text-[#315C43] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingHero ? 'Uploading...' : 'Upload'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleHeroUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#594638]">Café Hours</span>
                  <input
                    value={draftSettings.cafeHours}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, cafeHours: e.target.value })
                    }
                    className="w-full h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#594638]">Phone (optional)</span>
                  <input
                    value={draftSettings.cafePhone}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, cafePhone: e.target.value })
                    }
                    className="w-full h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#594638]">Address / Note</span>
                <input
                  value={draftSettings.cafeAddress}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, cafeAddress: e.target.value })
                  }
                  className="w-full h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                />
              </label>

              <label className="flex items-center gap-2 text-xs text-[#315C43] bg-[#F6EEDC]/60 rounded-xl px-4 py-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftSettings.hideUnavailable}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, hideUnavailable: e.target.checked })
                  }
                />
                Completely hide unavailable items from customers
              </label>

              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-2.5 rounded-full bg-[#315C43] text-[#F6EEDC] text-xs font-medium hover:bg-[#244532] disabled:opacity-50 cursor-pointer"
              >
                {savingSettings ? 'Saving...' : 'Save Website Settings'}
              </button>
            </form>

            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white rounded-3xl p-6 shadow-sm text-center space-y-4">
                <h3 className="font-display text-xl font-semibold text-[#315C43]">
                  Table QR Code
                </h3>
                <p className="text-xs text-[#594638]">
                  Print this QR code for table tents. Customers scan it to open your welcome screen directly.
                </p>
                <div className="inline-flex p-5 rounded-3xl bg-[#F6EEDC]">
                  <QRCodeSVG
                    id="csb-qr-code-svg"
                    value={publicMenuUrl || 'https://chaisuttabar.menu'}
                    size={176}
                    bgColor="#F6EEDC"
                    fgColor="#315C43"
                    level="M"
                  />
                </div>
                <p className="text-[11px] text-[#594638] break-all px-2">{publicMenuUrl}</p>
                <button
                  type="button"
                  onClick={handleDownloadQrSvg}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#315C43] text-[#F6EEDC] text-xs font-medium hover:bg-[#244532] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download QR (SVG)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ---- SECURITY & PASSWORD TAB ---- */}
        {tab === 'security' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-3xl p-6 space-y-4 shadow-sm">
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-5 h-5 text-[#315C43]" />
                <h3 className="font-display text-xl font-semibold text-[#315C43]">
                  Change Admin Password
                </h3>
              </div>

              {authMode === 'env' ? (
                <div className="bg-[#D8B96C]/25 rounded-2xl p-4 text-sm text-[#594638] leading-relaxed space-y-2">
                  <p className="font-medium text-[#315C43]">
                    Managed by environment secret
                  </p>
                  <p>
                    Your admin password is set via <strong>ADMIN_PASSCODE</strong> in Settings → Secrets. To change it permanently, update that secret value and restart the app.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleChangePassword} className="space-y-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#594638]">Current Password</span>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={currentPwd}
                      onChange={(e) => setCurrentPwd(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#594638]">
                      New Password (minimum 12 characters)
                    </span>
                    <input
                      type="password"
                      required
                      minLength={12}
                      autoComplete="new-password"
                      value={newPwd}
                      onChange={(e) => setNewPwd(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#594638]">Confirm New Password</span>
                    <input
                      type="password"
                      required
                      minLength={12}
                      autoComplete="new-password"
                      value={confirmNewPwd}
                      onChange={(e) => setConfirmNewPwd(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl bg-[#F6EEDC]/70 text-sm outline-none"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={changingPwd}
                    className="px-6 py-2.5 rounded-full bg-[#315C43] text-[#F6EEDC] text-xs font-medium hover:bg-[#244532] disabled:opacity-50 cursor-pointer"
                  >
                    {changingPwd ? 'Updating...' : 'Update Password'}
                  </button>
                  <p className="text-[11px] text-[#594638]/80">
                    Updating your password revokes all other active admin sessions automatically.
                  </p>
                </form>
              )}
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white rounded-3xl p-6 shadow-sm space-y-3">
                <h3 className="font-display text-lg font-semibold text-[#315C43]">
                  Active Session
                </h3>
                <div className="text-xs text-[#594638] space-y-1.5">
                  <p>
                    Signed in as <strong className="text-[#315C43]">{user.email}</strong>
                  </p>
                  <p className="tabular-nums">
                    Inactivity auto-lock in: <strong>{formatCountdown(idleRemainingSec)}</strong>
                  </p>
                  <p>Token stored in memory only (cleared on refresh or logout).</p>
                </div>
                <button
                  type="button"
                  onClick={handleFullLogout}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#315C43] text-[#F6EEDC] text-xs font-medium hover:bg-[#244532] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Lock & Sign Out
                </button>
              </div>

              <div className="bg-white rounded-3xl p-6 shadow-sm space-y-3">
                <h3 className="font-display text-lg font-semibold text-[#315C43]">
                  Authorized Administrators
                </h3>
                <div className="space-y-2 text-xs text-[#594638]">
                  <p className="bg-[#F6EEDC]/70 rounded-xl px-3 py-2 text-[#315C43]">
                    {OWNER_ADMIN_EMAIL} · Owner
                  </p>
                  {admins.map((a) => (
                    <p key={a.uid} className="bg-[#F6EEDC]/70 rounded-xl px-3 py-2">
                      {a.email} · Admin
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
