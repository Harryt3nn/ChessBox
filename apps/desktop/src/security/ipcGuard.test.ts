import { describe, expect, it } from 'vitest';
import { isAllowedPermission, isAppPage } from './ipcGuard';

describe('isAllowedPermission', () => {
  it('allows clipboard write, which Copy FEN / PGN needs', () => {
    expect(isAllowedPermission('clipboard-sanitized-write')).toBe(true);
  });

  it.each(['clipboard-read', 'media', 'geolocation', 'notifications', 'openExternal', 'fileSystem', 'unknown', ''])(
    'denies %s', permission => {
      expect(isAllowedPermission(permission)).toBe(false);
    });
});

describe('isAppPage', () => {
  const dev = 'http://localhost:3000/main_window';
  const packaged = 'file:///C:/Program%20Files/ChessBox/resources/app.asar/.webpack/renderer/main_window/index.html';

  it('accepts the app page in dev and packaged builds, ignoring query and hash', () => {
    expect(isAppPage(dev, dev)).toBe(true);
    expect(isAppPage(`${dev}?x=1#board`, dev)).toBe(true);
    expect(isAppPage(packaged, packaged)).toBe(true);
  });

  it('fails closed when the frame has no url', () => {
    expect(isAppPage(undefined, dev)).toBe(false);
    expect(isAppPage('', dev)).toBe(false);
  });

  it('rejects another host, port, protocol or path', () => {
    for (const url of [
      'http://evil.example/main_window',
      'http://localhost:3001/main_window',
      'https://localhost:3000/main_window',
      'http://localhost:3000/other',
      'file:///C:/Users/evil/index.html',
      'about:blank',
      'not a url',
    ]) expect(isAppPage(url, url.startsWith('file') ? packaged : dev)).toBe(false);
  });
});
