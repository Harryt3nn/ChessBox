/*apps/desktop/src/Storage/GameStore.ts*/

import fs from "fs";
import path from "path";
import { GAMES_DIR } from "./MainStorage";
import { listGames, readTags, scrubNovelty, type GameFile } from "./NoveltyRunner";
import { gameInfo, type GameRecord } from "../novelty/results";
import { alone } from "./busy";

// imported games: list them, and delete one, a selection or a whole account (D49). Everything that
// arrives here comes from the renderer, so every key and account is checked before any path is built

const GAME_KEY = /^(lichess|chesscom):[A-Za-z0-9_-]{1,64}$/;
const ACCOUNT = /^(lichess|chesscom)\/[A-Za-z0-9_-]{1,50}$/;
// (TUNE) D49
export const MAX_KEYS_PER_DELETE = 10_000;
// (TUNE) files read at once by games:list: all 8,332 of a real account at once fails with EMFILE on Windows
const READ_AT_ONCE = 64;

export interface AccountSummary {
  account: string; // "<site>/<username>"
  count: number;
}

export type GameRow = { key: string } & Pick<GameRecord, "white" | "black" | "result" | "playedAt">;

export async function listGameAccounts(): Promise<AccountSummary[]> {
  const counts = new Map<string, number>();
  for (const game of await listGames()) counts.set(game.account, (counts.get(game.account) ?? 0) + 1);
  return [...counts].map(([account, count]) => ({ account, count })).sort((a, b) => a.account.localeCompare(b.account));
}

/** one account's games from their PGN headers, newest first */
export async function listAccountGames(account: unknown): Promise<GameRow[]> {
  const name = checkAccount(account);
  const games = (await listGames()).filter(g => g.account === name);
  const rows: GameRow[] = [];
  for (let i = 0; i < games.length; i += READ_AT_ONCE) {
    rows.push(...await Promise.all(games.slice(i, i + READ_AT_ONCE).map(async game => {
      const { white, black, result, playedAt } = gameInfo(readTags(await fs.promises.readFile(game.file, "utf8")));
      return { key: game.key, white, black, result, playedAt };
    })));
  }
  return rows.sort((a, b) => b.playedAt - a.playedAt);
}

/** deletes every copy of each game; one bad key and nothing is touched */
export async function deleteGames(keys: unknown): Promise<{ deleted: number; notFound: number }> {
  if (!Array.isArray(keys) || keys.length > MAX_KEYS_PER_DELETE || !keys.every(k => typeof k === "string" && GAME_KEY.test(k))) {
    throw new Error("Invalid game");
  }
  const wanted = new Set<string>(keys);

  return alone(async () => {
    const files: GameFile[] = [];
    for (const g of await listGames()) {
      // listGames follows links; a linked account folder points outside games/, so its files are never ours to delete
      if (wanted.has(g.key) && !(await fs.promises.lstat(path.dirname(g.file))).isSymbolicLink()) files.push(g);
    }
    // results first: a crash between the two steps leaves games with no results, which a re-run rebuilds
    await scrubNovelty(key => wanted.has(key));
    await Promise.all(files.map(g => fs.promises.rm(g.file, { force: true })));

    const deleted = new Set(files.map(g => g.key)).size;
    return { deleted, notFound: wanted.size - deleted };
  });
}

/** deletes one account's folder; the same game imported under another account keeps that copy */
export async function deleteAccount(account: unknown): Promise<{ deleted: number }> {
  const name = checkAccount(account);
  const [site, username] = name.split("/");
  const dir = path.resolve(GAMES_DIR, site, username);
  if (path.dirname(path.dirname(dir)) !== path.resolve(GAMES_DIR)) throw new Error("Invalid account");

  return alone(async () => {
    // exact names only: on Windows "Harry" would also open the "harry" folder, which isn't this account
    const siteDir = path.dirname(dir);
    if (!fs.existsSync(siteDir) || !(await fs.promises.readdir(siteDir)).includes(username)) return { deleted: 0 };
    // a link would be followed into whatever it points at, which is never ours to delete
    if (!(await fs.promises.lstat(dir)).isDirectory()) throw new Error("Invalid account");

    const own = new Set<string>();
    const otherCopies = new Map<string, string[]>();
    for (const g of await listGames()) {
      if (g.account === name) own.add(g.key);
      else otherCopies.set(g.key, [...(otherCopies.get(g.key) ?? []), g.account]);
    }
    await scrubNovelty((key, file) => {
      if (!own.has(key)) return false;
      // keep a result another copy still produces: that copy's account must still count for this repertoire
      return !(otherCopies.get(key) ?? []).some(a => !file.accounts || file.accounts.includes(a));
    }, name);
    await fs.promises.rm(dir, { recursive: true, force: true });
    return { deleted: own.size };
  });
}

function checkAccount(account: unknown): string {
  if (typeof account !== "string" || !ACCOUNT.test(account)) throw new Error("Invalid account");
  return account;
}
