// D54: Electron grants every permission by default; Copy FEN / PGN (navigator.clipboard.writeText) needs only this one
const ALLOWED_PERMISSIONS = new Set(["clipboard-sanitized-write"]);

export function isAllowedPermission(permission: string): boolean {
  return ALLOWED_PERMISSIONS.has(permission);
}

// D54: only the app's own page may call IPC. The app has no router, so protocol + host + path is exact;
// a missing url (destroyed or navigated frame) fails closed. `file:` urls have origin "null", hence no origin compare
export function isAppPage(senderUrl: string | undefined, appEntry: string): boolean {
  if (!senderUrl) return false;
  try {
    const sender = new URL(senderUrl);
    const app = new URL(appEntry);
    return sender.protocol === app.protocol && sender.host === app.host && sender.pathname === app.pathname;
  } catch {
    return false;
  }
}
