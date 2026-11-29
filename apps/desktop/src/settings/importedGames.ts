/* apps/desktop/src/settings/importedGames.ts */

// the Settings "Imported games" section (T44, D49 + D56): main hands over a whole account's list,
// this side does the paging, the labels and the wording of each confirmation

import type { GameRow } from '../Storage/GameStore';

export const PAGE_SIZE = 50; // (TUNE) D49

/** the four window.api calls the section needs, so a test or a preview can pass its own */
export type GamesApi = Pick<Window['api'], 'listGameAccounts' | 'listAccountGames' | 'deleteGames' | 'deleteAccount'>;

/** what is about to be deleted, so the confirmation can name it exactly */
export type DeleteTarget =
  | { kind: 'games'; account: string; games: GameRow[] }
  | { kind: 'account'; account: string; count: number };

const SITE_NAMES: Record<string, string> = { lichess: 'Lichess', chesscom: 'Chess.com' };

export function accountLabel(account: string): { site: string; username: string } {
  const [site, username] = account.split('/');
  return { site: SITE_NAMES[site] ?? site, username };
}

export const pageCount = (total: number) => Math.max(1, Math.ceil(total / PAGE_SIZE));

export const pageOf = <T>(rows: T[], page: number) => rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

export const gameCount = (n: number) => `${n.toLocaleString('en-GB')} ${n === 1 ? 'game' : 'games'}`;

export const playedOn = (ms: number) =>
  ms ? new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Date unknown';

export const describeGame = (g: GameRow) => `${g.white} vs ${g.black}, ${playedOn(g.playedAt)}, ${g.result}`;

// a long list in a dialog stops being read; past this, the rest is a count
const NAMED_IN_CONFIRM = 5;

export function confirmText(target: DeleteTarget): { title: string; items: string[]; more: number; note: string } {
  const { site, username } = accountLabel(target.account);
  const one = target.kind === 'games' && target.games.length === 1;
  const note = `${one ? 'Its Novelty Finder results go with it' : 'Their Novelty Finder results go with them'}. WeakPoints drills you've already made stay. This can't be undone.`;
  if (target.kind === 'account') {
    return { title: `Delete all ${gameCount(target.count)} imported from ${site} account ${username}?`, items: [], more: 0, note };
  }
  const { games } = target;
  return {
    title: games.length === 1 ? 'Delete this game?' : `Delete these ${gameCount(games.length)}?`,
    items: games.slice(0, NAMED_IN_CONFIRM).map(describeGame),
    more: Math.max(0, games.length - NAMED_IN_CONFIRM),
    note,
  };
}

/** main's own message without Electron's "Error invoking remote method '…': Error: " wrapper */
export function mainErrorText(err: unknown, fallback: string): string {
  const message = err instanceof Error ? err.message : '';
  return message.replace(/^Error invoking remote method '[^']*': (?:\w*Error: )?/, '') || fallback;
}
