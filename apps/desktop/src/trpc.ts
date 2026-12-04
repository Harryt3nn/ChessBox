/* apps/desktop/src/trpc.ts */

import type { AppRouter } from '@chessbox/shared/router';
import type { ChangePasswordInput } from '@chessbox/shared';
import type { inferRouterOutputs } from '@trpc/server';
import { createTRPCClient, httpBatchLink, TRPCClientError } from '@trpc/client';

type User = inferRouterOutputs<AppRouter>['auth']['me'];

declare const __API_URL__: string;

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export const trpc = createTRPCClient<AppRouter>({
  links: [
    httpBatchLink({
      url: __API_URL__,
      // the server refuses batches of more than 10 calls
      maxItems: 10,
      headers: () => (authToken ? { authorization: `Bearer ${authToken}` } : {}),
    }),
  ],
});

const errorCode = (err: unknown) => (err instanceof TRPCClientError ? err.data?.code : undefined);
// D13: a refused token, or an account that no longer exists
const isSessionGone = (err: unknown) => {
  const code = errorCode(err);
  return code === 'UNAUTHORIZED' || code === 'NOT_FOUND';
};

// D52: the server step can't be undone, so a failed save on this device is reported as partial
// success; the token still works for this run, only the next start has to sign in again
export async function adoptToken(token: string): Promise<{ saved: boolean }> {
  setAuthToken(token);
  try {
    await window.storage.saveAuthToken(token);
    return { saved: true };
  } catch {
    return { saved: false };
  }
}

// signs this run out even if the file can't be removed; false tells the caller a still-valid
// token may sign the next start back in (a refused one just gets refused again)
export async function forgetToken(): Promise<boolean> {
  setAuthToken(null);
  try {
    await window.storage.clearAuthToken();
    return true;
  } catch {
    return false;
  }
}

// D43: the change revokes every token, this one included, so the fresh token replaces it in
// memory and on disk; otherwise the next request (or the next start) would sign this device out
export async function changePassword(input: ChangePasswordInput): Promise<{ saved: boolean }> {
  const { token } = await trpc.user.changePassword.mutate(input);
  const result = await adoptToken(token);
  // D52: the old token still on disk is revoked, so drop it rather than restore a dead session
  if (!result.saved) await window.storage.clearAuthToken().catch(() => undefined);
  return result;
}

// D62: once the server has deleted the account this device signs out whatever happens; `saved: false`
// means the token file stayed, which only costs a refused (NOT_FOUND) sign-in at the next start
export async function deleteAccount(password: string): Promise<{ saved: boolean }> {
  await trpc.user.deleteAccount.mutate({ password });
  return { saved: await forgetToken() };
}

// D51: the server answers UNAUTHORIZED for a dead login and for a wrong current password alike,
// so auth.me decides. Only a refused check signs out; an unreachable server keeps the session
export async function sessionEnded(err: unknown): Promise<boolean> {
  if (errorCode(err) !== 'UNAUTHORIZED' || !authToken) return false;
  try {
    await trpc.auth.me.query();
    return false;
  } catch (check) {
    if (!isSessionGone(check)) return false;
    await forgetToken();
    return true;
  }
}

export type RestoredSession =
  | { status: 'signedIn'; user: User }
  | { status: 'signedOut' }
  // a saved token we couldn't check (server unreachable or erroring); kept for next time
  | { status: 'unverified' };

export async function restoreAuthToken(): Promise<RestoredSession> {
  const token = await window.storage.loadAuthToken();
  if (!token) return { status: 'signedOut' };

  setAuthToken(token);

  try {
    return { status: 'signedIn', user: await trpc.auth.me.query() };
  } catch (err) {
    // only the server rejecting the token (or its account being gone) ends the session;
    // the Pi being off says nothing about it
    if (isSessionGone(err)) {
      await forgetToken();
      return { status: 'signedOut' };
    }
    return { status: 'unverified' };
  }
}
