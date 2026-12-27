/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, OWNER_ADMIN_EMAIL, testConnection } from './lib/firebase';
import { checkIsAdminUid, fetchMenuSnapshot, getBundledSnapshot } from './lib/menuService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingScreen } from './components/LandingScreen';
import { MenuView } from './components/MenuView';
import { MusicPlayer } from './components/MusicPlayer';
import { AdminDashboard } from './components/admin/AdminDashboard';
import type { MenuSnapshot } from './types/menu';

type ViewMode = 'landing' | 'menu' | 'admin';

function getInitialView(): ViewMode {
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
    return 'admin';
  }
  return 'landing';
}

export default function App() {
  const [view, setView] = useState<ViewMode>(getInitialView);
  const [snapshot, setSnapshot] = useState<MenuSnapshot>(() => getBundledSnapshot());
  const [focusItemId, setFocusItemId] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);

  // Strictly in-memory session token (never stored in localStorage/sessionStorage)
  const [adminSessionToken, setAdminSessionToken] = useState<string | null>(null);
  const [adminAuthMode, setAdminAuthMode] = useState<'env' | 'claimed' | null>(null);
  const [audioMuted, setAudioMuted] = useState(false);

  const navigateView = useCallback((next: ViewMode) => {
    setView(next);
    if (typeof window !== 'undefined') {
      const nextPath = next === 'admin' ? '/admin' : '/';
      if (window.location.pathname !== nextPath) {
        window.history.replaceState(null, '', nextPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const refreshData = useCallback(async () => {
    const next = await fetchMenuSnapshot();
    setSnapshot(next);
  }, []);

  useEffect(() => {
    void testConnection();
    void refreshData();
  }, [refreshData]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser || !currentUser.emailVerified) {
        setIsAuthorizedAdmin(false);
        return;
      }
      if (currentUser.email === OWNER_ADMIN_EMAIL) {
        setIsAuthorizedAdmin(true);
        return;
      }
      const listed = await checkIsAdminUid(currentUser.uid);
      setIsAuthorizedAdmin(listed);
    });
    return unsubscribe;
  }, []);

  const handleSessionChange = useCallback(
    (token: string | null, mode: 'env' | 'claimed' | null) => {
      setAdminSessionToken(token);
      setAdminAuthMode(mode);
    },
    []
  );

  const handleOpenMenu = () => {
    navigateView('menu');
  };

  const handleOpenSpecial = () => {
    setFocusItemId(snapshot.settings.todaySpecialItemId || null);
    navigateView('menu');
  };

  return (
    <ErrorBoundary>
      {view === 'landing' && (
        <LandingScreen
          settings={snapshot.settings}
          audioMuted={audioMuted}
          onToggleMute={() => setAudioMuted((prev) => !prev)}
          onOpenMenu={handleOpenMenu}
          onOpenSpecial={handleOpenSpecial}
          onOpenAdmin={() => navigateView('admin')}
        />
      )}

      {view === 'menu' && (
        <MenuView
          settings={snapshot.settings}
          categories={snapshot.categories}
          items={snapshot.items}
          offers={snapshot.offers}
          audioMuted={audioMuted}
          onToggleMute={() => setAudioMuted((prev) => !prev)}
          initialFocusItemId={focusItemId}
          onClearFocusItem={() => setFocusItemId(null)}
          onBackToWelcome={() => navigateView('landing')}
          onOpenAdmin={() => navigateView('admin')}
        />
      )}

      {view === 'admin' && (
        <AdminDashboard
          user={user}
          isAuthorizedAdmin={isAuthorizedAdmin}
          sessionToken={adminSessionToken}
          authMode={adminAuthMode}
          onSessionChange={handleSessionChange}
          settings={snapshot.settings}
          categories={snapshot.categories}
          items={snapshot.items}
          offers={snapshot.offers}
          tracks={snapshot.tracks}
          usingCloudData={snapshot.usingCloudData}
          onDataChanged={refreshData}
          onClose={() => navigateView('menu')}
        />
      )}

      {/* Automatic café background sound (attempts instant autoplay, unlocks on first tap, no bottom icon clutter) */}
      {view !== 'admin' && (
        <MusicPlayer
          tracks={snapshot.tracks}
          activeTrackId={snapshot.settings.activeTrackId}
          enabled={snapshot.settings.musicEnabled}
          muted={audioMuted}
        />
      )}
    </ErrorBoundary>
  );
}
