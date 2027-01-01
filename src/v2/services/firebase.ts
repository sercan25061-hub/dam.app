import type { DsmStoreData } from '../types';
import { normalizeBackupJson } from './storage';

const RTDB_URL = 'https://dsm-aydin-default-rtdb.firebaseio.com/dsm.json';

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
