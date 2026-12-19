import type { Profile } from './types';
import { normalizeProfile } from './profile';

/** Profile → URL-safe base64 for a share link (the data lives in the link itself; nothing is uploaded). */
export function encodeShare(p: Profile): string {
  const bytes = new TextEncoder().encode(JSON.stringify(p));
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeShare(hash: string): Profile | null {
  const h = hash.replace(/^#/, '');
  if (h.length < 24 || !/^[A-Za-z0-9_-]+$/.test(h)) return null;
  try {
    const b64 = h.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return normalizeProfile(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}
