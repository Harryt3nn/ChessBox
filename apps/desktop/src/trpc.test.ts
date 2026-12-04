import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adoptToken, changePassword, deleteAccount, forgetToken, restoreAuthToken, sessionEnded, setAuthToken, trpc } from './trpc';

const user = { id: 'u1', username: 'harry', email: 'h@example.com', lichessName: null, chesscomName: null };

// tRPC batch responses, as the server sends them
const ok = () => new Response(JSON.stringify([{ result: { data: user } }]), { status: 200 });
const rejected = () => new Response(
  JSON.stringify([{ error: { message: 'UNAUTHORIZED', code: -32001, data: { code: 'UNAUTHORIZED', httpStatus: 401, path: 'auth.me' } } }]),
  { status: 401 },
);
const deletedAccount = () => new Response(
  JSON.stringify([{ error: { message: 'NOT_FOUND', code: -32004, data: { code: 'NOT_FOUND', httpStatus: 404, path: 'auth.me' } } }]),
  { status: 404 },
);
const serverError = () => new Response(
  JSON.stringify([{ error: { message: 'Something went wrong.', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500, path: 'auth.me' } } }]),
  { status: 500 },
);

// the Authorization header the given request carried
const sentToken = (fetchMock: ReturnType<typeof vi.fn>, call: number) =>
  new Headers((fetchMock.mock.calls[call][1] as RequestInit).headers).get('authorization');

const storage = { loadAuthToken: vi.fn(), clearAuthToken: vi.fn(), saveAuthToken: vi.fn() };

beforeEach(() => {
  storage.loadAuthToken.mockResolvedValue('saved-token');
  // ipcRenderer.invoke always returns a promise
  storage.clearAuthToken.mockReset().mockResolvedValue(undefined);
  storage.saveAuthToken.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal('window', { storage });
});
afterEach(() => vi.unstubAllGlobals());

describe('restoreAuthToken', () => {
  it('signs in with a saved token the server accepts', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ok()));
    expect(await restoreAuthToken()).toEqual({ status: 'signedIn', user });
  });

  it('is signed out when there is no saved token', async () => {
    storage.loadAuthToken.mockResolvedValue(null);
    expect(await restoreAuthToken()).toEqual({ status: 'signedOut' });
  });

  it('forgets the token when the server rejects it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => rejected()));
    expect(await restoreAuthToken()).toEqual({ status: 'signedOut' });
    expect(storage.clearAuthToken).toHaveBeenCalled();
  });

  it('forgets the token when its account no longer exists', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => deletedAccount()));
    expect(await restoreAuthToken()).toEqual({ status: 'signedOut' });
    expect(storage.clearAuthToken).toHaveBeenCalled();
  });

  it('keeps the token when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
    expect(await restoreAuthToken()).toEqual({ status: 'unverified' });
    expect(storage.clearAuthToken).not.toHaveBeenCalled();
  });

  it('keeps the token when the server errors for some other reason', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => serverError()));
    expect(await restoreAuthToken()).toEqual({ status: 'unverified' });
    expect(storage.clearAuthToken).not.toHaveBeenCalled();
  });
});

describe('changePassword (D43)', () => {
  const input = { currentPassword: 'correct-horse', newPassword: 'battery-staple' };
  const changed = () => new Response(JSON.stringify([{ result: { data: { ok: true, token: 'fresh-token' } } }]), { status: 200 });
  const wrongPassword = () => new Response(
    JSON.stringify([{ error: { message: 'Current password is incorrect', code: -32001, data: { code: 'UNAUTHORIZED', httpStatus: 401, path: 'user.changePassword' } } }]),
    { status: 401 },
  );

  it('swaps in the fresh token for the next request and saves it', async () => {
    setAuthToken('old-token');
    const fetchMock = vi.fn(async () => changed());
    vi.stubGlobal('fetch', fetchMock);
    await changePassword(input);
    expect(storage.saveAuthToken).toHaveBeenCalledWith('fresh-token');

    fetchMock.mockImplementation(async () => ok());
    await trpc.auth.me.query();
    expect(sentToken(fetchMock, 0)).toBe('Bearer old-token');
    expect(sentToken(fetchMock, 1)).toBe('Bearer fresh-token');
  });

  it('keeps the old token when the current password is wrong', async () => {
    setAuthToken('old-token');
    const fetchMock = vi.fn(async () => wrongPassword());
    vi.stubGlobal('fetch', fetchMock);
    await expect(changePassword(input)).rejects.toMatchObject({ message: 'Current password is incorrect' });
    expect(storage.saveAuthToken).not.toHaveBeenCalled();

    fetchMock.mockImplementation(async () => ok());
    await trpc.auth.me.query();
    expect(sentToken(fetchMock, 1)).toBe('Bearer old-token');
  });

  it('counts as changed when only the save fails, and drops the revoked token from disk (D52)', async () => {
    setAuthToken('old-token');
    storage.saveAuthToken.mockRejectedValue(new Error('safeStorage unavailable'));
    const fetchMock = vi.fn(async () => changed());
    vi.stubGlobal('fetch', fetchMock);
    expect(await changePassword(input)).toEqual({ saved: false });
    expect(storage.clearAuthToken).toHaveBeenCalled();

    fetchMock.mockImplementation(async () => ok());
    await trpc.auth.me.query();
    expect(sentToken(fetchMock, 1)).toBe('Bearer fresh-token');
  });

  it('still reports changed when clearing the stale token fails too', async () => {
    storage.saveAuthToken.mockRejectedValue(new Error('disk full'));
    storage.clearAuthToken.mockRejectedValue(new Error('disk full'));
    vi.stubGlobal('fetch', vi.fn(async () => changed()));
    expect(await changePassword(input)).toEqual({ saved: false });
  });

  it('reports saved when the save works', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => changed()));
    expect(await changePassword(input)).toEqual({ saved: true });
    expect(storage.clearAuthToken).not.toHaveBeenCalled();
  });
});

describe('deleteAccount (D62)', () => {
  const deleted = () => new Response(JSON.stringify([{ result: { data: { ok: true } } }]), { status: 200 });
  const refused = (code: string, httpStatus: number, message: string) => new Response(
    JSON.stringify([{ error: { message, code: -32001, data: { code, httpStatus, path: 'user.deleteAccount' } } }]),
    { status: httpStatus },
  );

  it('sends the password, then forgets the token in memory and on disk', async () => {
    setAuthToken('my-token');
    const fetchMock = vi.fn(async () => deleted());
    vi.stubGlobal('fetch', fetchMock);
    expect(await deleteAccount('correct-horse')).toEqual({ saved: true });
    expect(JSON.stringify(fetchMock.mock.calls[0])).toContain('correct-horse');
    expect(storage.clearAuthToken).toHaveBeenCalledOnce();

    fetchMock.mockImplementation(async () => ok());
    await trpc.auth.me.query();
    expect(sentToken(fetchMock, 1)).toBeNull();
  });

  it('keeps the session when the password is wrong', async () => {
    setAuthToken('my-token');
    vi.stubGlobal('fetch', vi.fn(async () => refused('UNAUTHORIZED', 401, 'Current password is incorrect')));
    await expect(deleteAccount('wrong')).rejects.toMatchObject({ message: 'Current password is incorrect' });
    expect(storage.clearAuthToken).not.toHaveBeenCalled();
  });

  it('passes the rate limit message through and keeps the session', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => refused('TOO_MANY_REQUESTS', 429, 'Too many attempts. Try again in 60 seconds.')));
    await expect(deleteAccount('guess')).rejects.toMatchObject({ message: 'Too many attempts. Try again in 60 seconds.' });
    expect(storage.clearAuthToken).not.toHaveBeenCalled();
  });

  it('still signs out when the token file cannot be removed', async () => {
    setAuthToken('my-token');
    storage.clearAuthToken.mockRejectedValue(new Error('EPERM'));
    vi.stubGlobal('fetch', vi.fn(async () => deleted()));
    expect(await deleteAccount('correct-horse')).toEqual({ saved: false });
  });
});

describe('adoptToken (D52, login and register)', () => {
  it('uses the token for the next request and reports it saved', async () => {
    expect(await adoptToken('new-token')).toEqual({ saved: true });
    expect(storage.saveAuthToken).toHaveBeenCalledWith('new-token');
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal('fetch', fetchMock);
    await trpc.auth.me.query();
    expect(sentToken(fetchMock, 0)).toBe('Bearer new-token');
  });

  it('keeps the token for this run when the save fails', async () => {
    storage.saveAuthToken.mockRejectedValue(new Error('safeStorage unavailable'));
    expect(await adoptToken('new-token')).toEqual({ saved: false });
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal('fetch', fetchMock);
    await trpc.auth.me.query();
    expect(sentToken(fetchMock, 0)).toBe('Bearer new-token');
  });
});

describe('sessionEnded (D51)', () => {
  // what a Settings call threw: the server's UNAUTHORIZED, whatever the reason
  const unauthorized = async () => {
    vi.stubGlobal('fetch', vi.fn(async () => rejected()));
    return trpc.auth.me.query().catch((err: unknown) => err);
  };

  beforeEach(() => setAuthToken('saved-token'));

  it('stays signed in when auth.me still accepts the token (a wrong current password)', async () => {
    const err = await unauthorized();
    vi.stubGlobal('fetch', vi.fn(async () => ok()));
    expect(await sessionEnded(err)).toBe(false);
    expect(storage.clearAuthToken).not.toHaveBeenCalled();
  });

  it('signs out when auth.me refuses the token too', async () => {
    const err = await unauthorized();
    const fetchMock = vi.fn(async () => rejected());
    vi.stubGlobal('fetch', fetchMock);
    expect(await sessionEnded(err)).toBe(true);
    expect(storage.clearAuthToken).toHaveBeenCalled();

    fetchMock.mockImplementation(async () => ok());
    await trpc.auth.me.query();
    expect(sentToken(fetchMock, 1)).toBeNull();
  });

  it('signs out when the account no longer exists', async () => {
    const err = await unauthorized();
    vi.stubGlobal('fetch', vi.fn(async () => deletedAccount()));
    expect(await sessionEnded(err)).toBe(true);
  });

  it('signs out even if the token file cannot be removed', async () => {
    const err = await unauthorized();
    storage.clearAuthToken.mockRejectedValue(new Error('locked'));
    vi.stubGlobal('fetch', vi.fn(async () => rejected()));
    expect(await sessionEnded(err)).toBe(true);
  });

  it('stays signed in when the check cannot reach the server', async () => {
    const err = await unauthorized();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
    expect(await sessionEnded(err)).toBe(false);
    expect(storage.clearAuthToken).not.toHaveBeenCalled();
  });

  it('stays signed in when the check hits a server error', async () => {
    const err = await unauthorized();
    vi.stubGlobal('fetch', vi.fn(async () => serverError()));
    expect(await sessionEnded(err)).toBe(false);
  });

  it('does not check for other errors or when signed out', async () => {
    const err = await unauthorized();
    const fetchMock = vi.fn(async () => rejected());
    vi.stubGlobal('fetch', fetchMock);
    expect(await sessionEnded(new Error('boom'))).toBe(false);
    expect(await sessionEnded(new TypeError('fetch failed'))).toBe(false);
    setAuthToken(null);
    expect(await sessionEnded(err)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('forgetToken (Settings sign out)', () => {
  it('stops sending the token and reports the file removed', async () => {
    setAuthToken('saved-token');
    expect(await forgetToken()).toBe(true);
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal('fetch', fetchMock);
    await trpc.auth.me.query();
    expect(sentToken(fetchMock, 0)).toBeNull();
  });

  it('still signs this run out when the file cannot be removed, and says so', async () => {
    setAuthToken('saved-token');
    storage.clearAuthToken.mockRejectedValue(new Error('locked'));
    expect(await forgetToken()).toBe(false);
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal('fetch', fetchMock);
    await trpc.auth.me.query();
    expect(sentToken(fetchMock, 0)).toBeNull();
  });
});
