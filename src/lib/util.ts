/** Random id from an unambiguous alphabet (no 0/O/1/I/L). */
const ROOM_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function randomChars(len: number, alphabet: string): string {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

/** 8-char pairing code shown to humans / encoded in the QR URL. */
export function genRoomId(): string {
  return randomChars(8, ROOM_ALPHABET);
}

/** Internal peer / transfer ids. */
export function genId(): string {
  return randomChars(20, 'abcdefghijklmnopqrstuvwxyz0123456789');
}

export function isValidRoomId(code: string): boolean {
  return /^[A-HJ-NP-Z2-9]{8}$/.test(code);
}

/** Extract a pairing code from scanned QR text: a full share URL or a bare code. */
export function parseQrPairing(text: string): string | null {
  const trimmed = text.trim();
  if (isValidRoomId(trimmed.toUpperCase())) return trimmed.toUpperCase();
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const id = url.searchParams.get('id');
    if (id && isValidRoomId(id.toUpperCase())) return id.toUpperCase();
  } catch {
    /* not a URL */
  }
  return null;
}

/** Friendly label like "Chrome · Windows", works on iOS-webkit UAs too. */
export function deviceLabel(): string {
  const ua = navigator.userAgent;
  let os = 'Web';
  if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/mac os x/i.test(ua)) os = 'macOS';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/edg(e|a|ios)?\//i.test(ua)) browser = 'Edge';
  else if (/opr\//i.test(ua)) browser = 'Opera';
  else if (/samsungbrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/crios|chrome\//i.test(ua)) browser = 'Chrome';
  else if (/safari/i.test(ua)) browser = 'Safari';

  return `${browser} · ${os}`;
}

export function isMobileDevice(device: string): boolean {
  return /android|ios/i.test(device);
}

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '0 B';
  if (n < 1024) return `${Math.round(n)} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = n;
  let u = -1;
  do {
    v /= 1024;
    u++;
  } while (v >= 1024 && u < units.length - 1);
  return `${v >= 100 ? Math.round(v) : v.toFixed(1)} ${units[u]}`;
}

export function formatSpeed(bytesPerSec: number): string {
  return `${formatBytes(Math.max(0, bytesPerSec))}/s`;
}

/** 65 -> "1:05", 3672 -> "1:01:12". */
export function formatEta(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '';
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function sanitizeName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'file';
  const clean = base.replace(/[\u0000-\u001f<>:"|?*]/g, '_').trim();
  return clean.length > 0 ? clean : 'file';
}

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => window.setTimeout(r, ms));
}

export function roomUrl(code: string): string {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('id', code);
  return url.toString();
}
