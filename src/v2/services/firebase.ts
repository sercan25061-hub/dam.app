import type { DsmStoreData } from '../types';
import { normalizeBackupJson } from './storage';

export const RTDB_URL = 'https://dsm-aydin-default-rtdb.firebaseio.com/dsm.json';
export const LIVE_URL = 'https://dsm-aydin-default-rtdb.firebaseio.com/dsm_live_timer.json';
const FB_API_KEY = "AIzaSyCmJQUQj0eStf-Y-AlFcBrD6J_5Lf5Y6f0";

export const AUTH_KEY = 'dsm_fb_auth';
export const WRITE_ENABLED_KEY = 'dsm_v2_write_enabled';

export interface FbAuthSession {
  email: string;
  idToken: string;
  refreshToken: string;
  expiresAt: number;
}

export interface LiveTimerPayload {
  active?: boolean;
  paused?: boolean;
  test?: boolean;
  projectId?: number;
  projectName?: string;
  wellIndex?: number;
  phase?: 'down' | 'bottom_mix' | 'wait_up' | 'up' | 'moving' | string;
  depthM?: number;
  maxDepthM?: number;
  elapsedSec?: number;
  targetSec?: number;
  lpm?: number;
  rpm?: number;
  speedMpm?: number;
  workPress?: number;
  crowdPress?: number;
  incX?: number;
  incY?: number;
  operator?: string;
  updatedAt?: number;
}

export function getStoredAuth(): FbAuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw) as Partial<FbAuthSession>;
    if (!obj.email || !obj.refreshToken) return null;
    return {
      email: obj.email,
      idToken: obj.idToken || '',
      refreshToken: obj.refreshToken,
      expiresAt: Number(obj.expiresAt) || 0,
    };
  } catch {
    return null;
  }
}

export function isAdminSession(auth: FbAuthSession | null): boolean {
  if (!auth?.email) return false;
  return auth.email.toLowerCase() !== 'operator@dsm.aydin';
}

export function isLiveWriteEnabled(): boolean {
  try {
    const val = localStorage.getItem(WRITE_ENABLED_KEY);
    return val === null ? true : val === '1';
  } catch {
    return true;
  }
}

export function setLiveWriteEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(WRITE_ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export function signOutFirebase(): void {
  try {
    localStorage.removeItem(AUTH_KEY);
    localStorage.setItem(WRITE_ENABLED_KEY, '0');
  } catch {
    // ignore
  }
}

export async function signInFirebase(
  email: string,
  password: string
): Promise<{ ok: true; session: FbAuthSession } | { ok: false; error: string }> {
  const em = email.trim();
  if (!em || !password) return { ok: false, error: 'E-posta ve şifre girin.' };
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FB_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: em, password, returnSecureToken: true }),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.idToken) {
      const code = String(data?.error?.message || '');
      if (code.includes('INVALID_LOGIN_CREDENTIALS') || code.includes('INVALID_PASSWORD')) {
        return { ok: false, error: 'E-posta veya şifre hatalı.' };
      }
      if (code.includes('TOO_MANY_ATTEMPTS')) {
        return { ok: false, error: 'Çok fazla deneme yapıldı. Lütfen biraz bekleyin.' };
      }
      return { ok: false, error: 'Giriş başarısız. Bilgileri kontrol edin.' };
    }
    const session: FbAuthSession = {
      email: data.email || em,
      idToken: data.idToken,
      refreshToken: data.refreshToken,
      expiresAt: Date.now() + (Number(data.expiresIn) || 3600) * 1000 - 60000,
    };
    localStorage.setItem(AUTH_KEY, JSON.stringify(session));
    return { ok: true, session };
  } catch {
    return { ok: false, error: 'İnternet bağlantısı kontrol edilemedi.' };
  }
}

export async function getValidIdToken(): Promise<string | null> {
  const auth = getStoredAuth();
  if (!auth) return null;
  if (auth.idToken && auth.expiresAt > Date.now()) return auth.idToken;
  try {
    const res = await fetch(
      `https://securetoken.googleapis.com/v1/token?key=${FB_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(auth.refreshToken)}`,
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.id_token) return null;
    const next: FbAuthSession = {
      email: auth.email,
      idToken: data.id_token,
      refreshToken: data.refresh_token || auth.refreshToken,
      expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000 - 60000,
    };
    localStorage.setItem(AUTH_KEY, JSON.stringify(next));
    return next.idToken;
  } catch {
    return null;
  }
}

export async function fetchFirebaseReadOnly(): Promise<DsmStoreData | null> {
  try {
    const res = await fetch(RTDB_URL, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || typeof json !== 'object') return null;
    return normalizeBackupJson(json);
  } catch {
    return null;
  }
}

export async function pushFirebaseStore(
  data: DsmStoreData
): Promise<{ ok: boolean; error?: string }> {
  const auth = getStoredAuth();
  if (!isAdminSession(auth)) {
    return { ok: false, error: 'Yazmak için yönetici girişi gerekli.' };
  }
  if (!isLiveWriteEnabled()) {
    return { ok: false, error: 'Canlı yazma kapalı (güvenli önizleme modu).' };
  }
  const tok = await getValidIdToken();
  if (!tok) return { ok: false, error: 'Oturum süresi doldu, tekrar giriş yapın.' };

  const payload = {
    projects: data.projects,
    records: data.dailyRecords,
    downtime: data.downtimeLogs,
    degisim: data.degisimRecords,
    maint: data.maintSettings,
    santral: data.santralSettings,
    maintHistory: data.maintHistory,
    timerLogs: data.timerLogs || [],
    pdfArchive: data.pdfArchive || [],
    trash: data.trash || [],
    updatedAt: Date.now(),
  };

  try {
    const res = await fetch(`${RTDB_URL}?auth=${encodeURIComponent(tok)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { ok: false, error: `Sunucu hatası (${res.status})` };
    return { ok: true };
  } catch {
    return { ok: false, error: 'Bağlantı hatası — yerel önbelleğe kaydedildi.' };
  }
}

export async function fetchLiveTimer(): Promise<LiveTimerPayload | null> {
  try {
    const res = await fetch(LIVE_URL, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || typeof json !== 'object') return null;
    return json as LiveTimerPayload;
  } catch {
    return null;
  }
}
