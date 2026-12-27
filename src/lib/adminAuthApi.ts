export interface AdminAuthStatus {
  configured: boolean;
  mode: 'env' | 'claimed' | 'setup';
  idleTimeoutSec: number;
  isServerless?: boolean;
  maxServerUploadBytes?: number;
}

export interface AdminSessionPayload {
  token: string;
  idleTimeoutSec: number;
  expiresAt: number;
  mode: 'env' | 'claimed';
}

export interface AdminSessionCheck {
  authenticated: boolean;
  mode: 'env' | 'claimed';
  idleTimeoutSec: number;
  expiresAt: number;
}

export async function getAdminAuthStatus(): Promise<AdminAuthStatus> {
  const res = await fetch('/api/admin/status', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error('Unable to reach authentication service.');
  }
  return res.json();
}

export async function setupAdminPassword(
  password: string,
  confirmPassword: string
): Promise<AdminSessionPayload> {
  const res = await fetch('/api/admin/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ password, confirmPassword }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Could not complete admin setup.');
  }
  return data;
}

export async function loginAdminWithPassword(password: string): Promise<AdminSessionPayload> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Invalid credentials.') as Error & {
      retryAfterSec?: number;
      status?: number;
    };
    err.status = res.status;
    err.retryAfterSec = typeof data.retryAfterSec === 'number' ? data.retryAfterSec : undefined;
    throw err;
  }
  return data;
}

export async function verifyAdminSession(token: string): Promise<AdminSessionCheck | null> {
  const res = await fetch('/api/admin/session', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) return null;
  return res.json();
}

export async function logoutAdminSession(token: string | null): Promise<void> {
  if (!token) return;
  await fetch('/api/admin/logout', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
  }).catch(() => {});
}

export async function changeAdminPassword(
  token: string,
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
): Promise<string> {
  const res = await fetch('/api/admin/change-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Could not update password.');
  }
  return data.message || 'Password updated successfully.';
}
