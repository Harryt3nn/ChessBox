import fs from 'fs';
import path from 'path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

// MainStorage reads app.getPath at import time, so the temp folder must exist before the mock runs
const dataDir = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('fs');
  const { tmpdir } = await import('os');
  return mkdtempSync(`${tmpdir()}/chessbox-games-`);
});

vi.mock('electron', () => ({ app: { getPath: () => dataDir }, safeStorage: {} }));

import { deleteAccount, deleteGames, listAccountGames, listGameAccounts, MAX_KEYS_PER_DELETE } from './GameStore';
import { loadNovelty, runNovelty, updateFinding } from './NoveltyRunner';
import { saveNodes, saveRepertoires } from './MainStorage';
import { alone, alongside } from './busy';

const DATA = path.join(dataDir, 'ChessBox-data');
const GAMES = path.join(DATA, 'games');
const pgn = (white: string, black: string, date: string, moves: string) =>
  `[White "${white}"]\n[Black "${black}"]\n[Result "1-0"]\n[UTCDate "${date}"]\n[UTCTime "12:00:00"]\n\n${moves} *\n`;
const gamePath = (site: string, user: string, id: string) => path.join(GAMES, site, user, `${id}.pgn`);

function writeGame(site: string, user: string, id: string, text: string) {
  fs.mkdirSync(path.join(GAMES, site, user), { recursive: true });
  fs.writeFileSync(gamePath(site, user, id), text);
}

beforeEach(async () => {
  fs.rmSync(DATA, { recursive: true, force: true });
  // white repertoire: 1.e4 e5 2.Nf3
  await saveNodes({
    root: { id: 'root', parentId: null, move: null, childIDs: ['e4'] },
    e4: { id: 'e4', parentId: 'root', move: 'e4', childIDs: ['e5'] },
    e5: { id: 'e5', parentId: 'e4', move: 'e5', childIDs: ['Nf3'] },
    Nf3: { id: 'Nf3', parentId: 'e5', move: 'Nf3', childIDs: [] },
  });
  await saveRepertoires([{ id: 'rep', name: 'e4', side: 'white', rootNodeId: 'root', folderId: null, createdAt: 0, updatedAt: 0 }]);
  // g1 and g2 both deviate with 2.Bc4; g3 plays 1...d5; g1 was also imported under a second account
  writeGame('lichess', 'harry', 'g1', pgn('harry', 'x', '2026.11.01', '1. e4 e5 2. Bc4'));
  writeGame('lichess', 'harry', 'g2', pgn('harry', 'y', '2026.11.03', '1. e4 e5 2. Bc4'));
  writeGame('lichess', 'harry', 'g3', pgn('harry', 'z', '2026.11.02', '1. e4 d5'));
  writeGame('lichess', 'friend', 'g1', pgn('harry', 'x', '2026.11.01', '1. e4 e5 2. Bc4'));
  writeGame('chesscom', 'harry', 'c1', pgn('harry', 'w', '2026.10.01', '1. e4 e5 2. Bc4'));
});
afterAll(() => fs.rmSync(dataDir, { recursive: true, force: true }));

describe('listing', () => {
  it('counts games per account', async () => {
    expect(await listGameAccounts()).toEqual([
      { account: 'chesscom/harry', count: 1 },
      { account: 'lichess/friend', count: 1 },
      { account: 'lichess/harry', count: 3 },
    ]);
  });

  it('lists one account\'s games from their headers, newest first', async () => {
    expect(await listAccountGames('lichess/harry')).toEqual([
      { key: 'lichess:g2', white: 'harry', black: 'y', result: '1-0', playedAt: Date.UTC(2026, 10, 3, 12) },
      { key: 'lichess:g3', white: 'harry', black: 'z', result: '1-0', playedAt: Date.UTC(2026, 10, 2, 12) },
      { key: 'lichess:g1', white: 'harry', black: 'x', result: '1-0', playedAt: Date.UTC(2026, 10, 1, 12) },
    ]);
  });

  it.each([undefined, 42, 'lichess', 'lichess/../chesscom', 'lichess/a/b', 'other/harry', 'lichess/' + 'a'.repeat(51)])(
    'refuses to list account %s', async account => {
      await expect(listAccountGames(account)).rejects.toThrow('Invalid account');
    });
});

describe('deleteGames', () => {
  it('deletes every copy of each game and counts the keys it could not find', async () => {
    expect(await deleteGames(['lichess:g1', 'lichess:g3', 'lichess:g1', 'chesscom:nope'])).toEqual({ deleted: 2, notFound: 1 });
    expect(fs.existsSync(gamePath('lichess', 'harry', 'g1'))).toBe(false);
    expect(fs.existsSync(gamePath('lichess', 'friend', 'g1'))).toBe(false);
    expect(fs.existsSync(gamePath('lichess', 'harry', 'g3'))).toBe(false);
    expect(fs.existsSync(gamePath('lichess', 'harry', 'g2'))).toBe(true);
    expect(fs.existsSync(gamePath('chesscom', 'harry', 'c1'))).toBe(true);
  });

  it('only deletes the site named in the key', async () => {
    writeGame('chesscom', 'harry', 'g2', pgn('harry', 'q', '2026.10.02', '1. e4'));
    await deleteGames(['lichess:g2']);
    expect(fs.existsSync(gamePath('chesscom', 'harry', 'g2'))).toBe(true);
  });

  it.each([
    ['not an array', 'lichess:g1'],
    ['a non-string key', ['lichess:g1', 7]],
    ['an unknown site', ['lichess:g1', 'fics:g1']],
    ['a key that climbs out of the folder', ['lichess:g1', 'lichess:../../nodes']],
    ['a path separator', ['lichess:harry/g1']],
    ['an extension', ['lichess:g1.pgn']],
    ['an empty id', ['lichess:']],
    ['an id over 64 characters', ['lichess:' + 'a'.repeat(65)]],
  ])('refuses %s and touches nothing', async (_why, keys) => {
    await runNovelty('rep', 'all');
    const before = fs.readFileSync(path.join(DATA, 'novelty', 'rep.json'), 'utf8');

    await expect(deleteGames(keys)).rejects.toThrow('Invalid game');
    expect(fs.existsSync(gamePath('lichess', 'harry', 'g1'))).toBe(true);
    expect(fs.readFileSync(path.join(DATA, 'novelty', 'rep.json'), 'utf8')).toBe(before);
  });

  it('never deletes a file reached through a linked account folder', async () => {
    const outside = path.join(dataDir, 'outside-games');
    fs.mkdirSync(outside, { recursive: true });
    fs.writeFileSync(path.join(outside, 'g1.pgn'), 'x');
    fs.writeFileSync(path.join(outside, 'only.pgn'), 'x');
    fs.symlinkSync(outside, path.join(GAMES, 'lichess', 'linked'), 'junction');

    expect(await deleteGames(['lichess:g1', 'lichess:only'])).toEqual({ deleted: 1, notFound: 1 });
    expect(fs.existsSync(path.join(outside, 'g1.pgn'))).toBe(true);
    expect(fs.existsSync(path.join(outside, 'only.pgn'))).toBe(true);
    expect(fs.existsSync(gamePath('lichess', 'harry', 'g1'))).toBe(false);
    fs.unlinkSync(path.join(GAMES, 'lichess', 'linked'));
    fs.rmSync(outside, { recursive: true });
  });

  it(`refuses more than ${MAX_KEYS_PER_DELETE} keys`, async () => {
    await expect(deleteGames(Array(MAX_KEYS_PER_DELETE + 1).fill('lichess:g1'))).rejects.toThrow('Invalid game');
    expect(fs.existsSync(gamePath('lichess', 'harry', 'g1'))).toBe(true);
  });

  it('accepts exactly the limit', async () => {
    expect(await deleteGames(Array(MAX_KEYS_PER_DELETE).fill('lichess:g1'))).toEqual({ deleted: 1, notFound: 0 });
  });

  it('works when nothing was ever imported or checked', async () => {
    fs.rmSync(DATA, { recursive: true, force: true });
    expect(await deleteGames(['lichess:g1'])).toEqual({ deleted: 0, notFound: 1 });
  });
});

describe('novelty results after a delete', () => {
  it('drops the games, rebuilds counts, and keeps the verdict and status of a finding that other games still produce', async () => {
    await runNovelty('rep', 'all', undefined, ['lichess/harry']);
    const eval_ = { score: '+0.3', depth: 18, best: 'Nf3' };
    await updateFinding('rep', 'e5|Bc4|deviation', { status: 'dismissed', eval: eval_ });

    await deleteGames(['lichess:g1']);

    const file = await loadNovelty('rep');
    expect(Object.keys(file?.games ?? {}).sort()).toEqual(['lichess:g2', 'lichess:g3']);
    expect(file?.findings['e5|Bc4|deviation']).toMatchObject({ count: 1, games: ['lichess:g2'], status: 'dismissed', eval: eval_ });
    expect(file?.nodeHits.e4.count).toBe(2);
    expect(file?.accounts).toEqual(['lichess/harry']);
  });

  it('removes a finding once no game produces it', async () => {
    await runNovelty('rep', 'all', undefined, ['lichess/harry']);
    await deleteGames(['lichess:g3']);
    const file = await loadNovelty('rep');
    expect(Object.keys(file?.findings ?? {})).toEqual(['e5|Bc4|deviation']);
    expect(file?.nodeHits.e5.count).toBe(2);
  });

  it('scrubs every repertoire\'s results, not just one', async () => {
    await saveRepertoires([{ id: 'rep2', name: 'also e4', side: 'white', rootNodeId: 'root', folderId: null, createdAt: 0, updatedAt: 0 }]);
    await runNovelty('rep', 'all');
    await runNovelty('rep2', 'all');
    await deleteGames(['lichess:g2']);
    for (const id of ['rep', 'rep2']) expect(Object.keys((await loadNovelty(id))?.games ?? {})).not.toContain('lichess:g2');
  });
});

describe('deleteAccount', () => {
  it('deletes only that folder and drops the account from the novelty picks', async () => {
    await runNovelty('rep', 'all', undefined, ['lichess/harry', 'chesscom/harry']);

    expect(await deleteAccount('lichess/harry')).toEqual({ deleted: 3 });
    expect(fs.existsSync(path.join(GAMES, 'lichess', 'harry'))).toBe(false);
    expect(fs.existsSync(gamePath('lichess', 'friend', 'g1'))).toBe(true);

    const file = await loadNovelty('rep');
    expect(file?.accounts).toEqual(['chesscom/harry']);
    // lichess/friend's copy of g1 doesn't count for this repertoire, so g1 goes too
    expect(Object.keys(file?.games ?? {})).toEqual(['chesscom:c1']);
    expect(file?.findings['e5|Bc4|deviation']).toMatchObject({ count: 1, games: ['chesscom:c1'] });
  });

  it('keeps a game whose other copy is in an account that still counts', async () => {
    await runNovelty('rep', 'all'); // no pick: every account counts
    await deleteAccount('lichess/harry');
    const file = await loadNovelty('rep');
    expect(file?.accounts).toBeUndefined();
    expect(Object.keys(file?.games ?? {}).sort()).toEqual(['chesscom:c1', 'lichess:g1']);
  });

  it('leaves the picks empty, not "all accounts", when the only picked account goes', async () => {
    await runNovelty('rep', 'all', undefined, ['lichess/harry']);
    await deleteAccount('lichess/harry');
    expect((await loadNovelty('rep'))?.accounts).toEqual([]);
  });

  it('returns 0 for an account that isn\'t there, including a different letter case', async () => {
    expect(await deleteAccount('lichess/nobody')).toEqual({ deleted: 0 });
    expect(await deleteAccount('lichess/HARRY')).toEqual({ deleted: 0 });
    expect(fs.existsSync(path.join(GAMES, 'lichess', 'harry'))).toBe(true);
  });

  it('returns 0 when that site was never imported', async () => {
    fs.rmSync(path.join(GAMES, 'chesscom'), { recursive: true });
    expect(await deleteAccount('chesscom/harry')).toEqual({ deleted: 0 });
  });

  it.each([undefined, 'lichess/..', 'lichess/../../repertoires', 'lichess', '../lichess/harry', 'lichess/harry/', 'lichess\\harry'])(
    'refuses account %s and touches nothing', async account => {
      await expect(deleteAccount(account)).rejects.toThrow('Invalid account');
      expect(fs.existsSync(path.join(GAMES, 'lichess', 'harry'))).toBe(true);
    });

  it('refuses a folder that is a link to somewhere else, and leaves the target alone', async () => {
    const outside = path.join(dataDir, 'outside');
    fs.mkdirSync(outside, { recursive: true });
    fs.writeFileSync(path.join(outside, 'keep.pgn'), 'x');
    fs.symlinkSync(outside, path.join(GAMES, 'lichess', 'linked'), 'junction');

    await expect(deleteAccount('lichess/linked')).rejects.toThrow('Invalid account');
    expect(fs.existsSync(path.join(outside, 'keep.pgn'))).toBe(true);
    fs.unlinkSync(path.join(GAMES, 'lichess', 'linked'));
  });
});

// D57: index.ts wraps imports, novelty runs and verdict saves in alongside() with these names
describe('a delete runs alone', () => {
  const OTHER_JOBS = ['an import', 'a Novelty run', 'saving a verdict'];

  function hold(job: string) {
    let finish!: () => void;
    const done = alongside(job, () => new Promise<void>(resolve => { finish = resolve; }));
    return { finish, done };
  }

  it.each(OTHER_JOBS)('refuses both deletes while %s is going, touching nothing', async job => {
    const held = hold(job);
    await expect(deleteGames(['lichess:g1'])).rejects.toThrow(`ChessBox is busy: ${job}, try again when it finishes.`);
    await expect(deleteAccount('lichess/harry')).rejects.toThrow(`ChessBox is busy: ${job}`);
    expect(fs.existsSync(gamePath('lichess', 'harry', 'g1'))).toBe(true);

    held.finish();
    await held.done;
    expect(await deleteGames(['lichess:g1'])).toEqual({ deleted: 1, notFound: 0 });
  });

  it.each(OTHER_JOBS)('refuses %s while a delete is going', async job => {
    const deleting = deleteAccount('lichess/harry');
    await expect(alongside(job, async () => 'ran')).rejects.toThrow('ChessBox is busy: a delete');
    await deleting;
    expect(await alongside(job, async () => 'ran')).toBe('ran');
  });

  it('lets imports, runs and verdict saves overlap each other', async () => {
    const held = OTHER_JOBS.map(hold);
    for (const job of OTHER_JOBS) expect(await alongside(job, async () => 'ran')).toBe('ran');
    await expect(alone(async () => 'ran')).rejects.toThrow('ChessBox is busy');
    held.forEach(h => h.finish());
    await Promise.all(held.map(h => h.done));
    expect(await alone(async () => 'ran')).toBe('ran');
  });

  it('stays busy until the last of two overlapping imports finishes', async () => {
    const a = hold('an import');
    const b = hold('an import');
    a.finish();
    await a.done;
    await expect(deleteGames(['lichess:g1'])).rejects.toThrow('ChessBox is busy: an import');
    b.finish();
    await b.done;
    expect(await deleteGames(['lichess:g1'])).toEqual({ deleted: 1, notFound: 0 });
  });

  it('refuses a second delete while one is going', async () => {
    const first = deleteGames(['lichess:g1']);
    await expect(deleteAccount('lichess/harry')).rejects.toThrow('ChessBox is busy: a delete');
    expect(await first).toEqual({ deleted: 1, notFound: 0 });
  });

  it('a verdict saved after a delete does not bring the deleted games back', async () => {
    await runNovelty('rep', 'all', undefined, ['lichess/harry']);
    const deleting = deleteGames(['lichess:g1']);
    await expect(alongside('saving a verdict', () => updateFinding('rep', 'e5|Bc4|deviation', { status: 'dismissed' }))).rejects.toThrow('busy');
    await deleting;
    await alongside('saving a verdict', () => updateFinding('rep', 'e5|Bc4|deviation', { status: 'dismissed' }));
    const file = await loadNovelty('rep');
    expect(Object.keys(file?.games ?? {})).not.toContain('lichess:g1');
    expect(file?.findings['e5|Bc4|deviation']).toMatchObject({ games: ['lichess:g2'], status: 'dismissed' });
  });

  it('is free again after a job throws', async () => {
    await expect(alongside('an import', async () => { throw new Error('offline'); })).rejects.toThrow('offline');
    expect(await deleteGames(['lichess:g3'])).toEqual({ deleted: 1, notFound: 0 });
  });

  it('refuses a delete with bad input before taking the lock', async () => {
    await expect(deleteGames('nope')).rejects.toThrow('Invalid game');
    expect(await alongside('an import', async () => 'ran')).toBe('ran');
  });
});
