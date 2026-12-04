import { describe, expect, it } from 'vitest';
import { accountLabel, confirmText, gameCount, mainErrorText, PAGE_SIZE, pageCount, pageOf, playedOn } from './importedGames';
import type { GameRow } from '../Storage/GameStore';

const game = (i: number, overrides: Partial<GameRow> = {}): GameRow => ({
  key: `lichess:g${i}`, white: 'harryt3nn', black: `opp${i}`, result: '1-0', playedAt: Date.UTC(2026, 10, 12), ...overrides,
});

describe('paging (D49: 50 a page, done in the renderer per D56)', () => {
  it('splits a list into pages of PAGE_SIZE and keeps the last partial page', () => {
    const rows = Array.from({ length: 120 }, (_, i) => i);
    expect(PAGE_SIZE).toBe(50);
    expect(pageCount(rows.length)).toBe(3);
    expect(pageOf(rows, 0)).toHaveLength(50);
    expect(pageOf(rows, 2)).toEqual(rows.slice(100));
  });

  it('counts an empty account as one (empty) page, so the pager never says "page 1 of 0"', () => {
    expect(pageCount(0)).toBe(1);
    expect(pageOf([], 0)).toEqual([]);
  });

  it('gives exactly one page at the boundary', () => {
    expect(pageCount(50)).toBe(1);
    expect(pageCount(51)).toBe(2);
  });
});

describe('labels', () => {
  it('spells out the site and keeps the username as typed', () => {
    expect(accountLabel('chesscom/Harry_Tennant')).toEqual({ site: 'Chess.com', username: 'Harry_Tennant' });
    expect(accountLabel('lichess/harryt3nn')).toEqual({ site: 'Lichess', username: 'harryt3nn' });
  });

  it('counts games with a thousands separator and the right plural', () => {
    expect(gameCount(1)).toBe('1 game');
    expect(gameCount(8332)).toBe('8,332 games');
    expect(gameCount(0)).toBe('0 games');
  });

  it('says so when a game has no date instead of showing 1970', () => {
    expect(playedOn(0)).toBe('Date unknown');
    expect(playedOn(Date.UTC(2026, 10, 12))).toBe('12 Nov 2026');
  });
});

describe('confirmText (D49: the confirmation names exactly what goes)', () => {
  it('names the single game being deleted', () => {
    const text = confirmText({ kind: 'games', account: 'lichess/harryt3nn', games: [game(1)] });
    expect(text.title).toBe('Delete this game?');
    expect(text.items).toEqual(['harryt3nn vs opp1, 12 Nov 2026, 1-0']);
    expect(text.more).toBe(0);
    expect(text.note).toMatch(/^Its Novelty Finder results go with it\./);
  });

  it('lists the first five of a selection and counts the rest', () => {
    const games = Array.from({ length: 12 }, (_, i) => game(i));
    const text = confirmText({ kind: 'games', account: 'lichess/harryt3nn', games });
    expect(text.title).toBe('Delete these 12 games?');
    expect(text.items).toHaveLength(5);
    expect(text.more).toBe(7);
  });

  it('names the site, the account and the count for a whole-account delete', () => {
    const text = confirmText({ kind: 'account', account: 'chesscom/Harry_Tennant', count: 8332 });
    expect(text.title).toBe('Delete all 8,332 games imported from Chess.com account Harry_Tennant?');
    expect(text.items).toEqual([]);
  });

  it('says the Novelty Finder results go and WeakPoints drills stay (D49 b, c)', () => {
    const { note } = confirmText({ kind: 'account', account: 'lichess/harryt3nn', count: 3 });
    expect(note).toContain('Novelty Finder results go');
    expect(note).toContain('WeakPoints drills');
    expect(note).toContain("can't be undone");
  });
});

describe('mainErrorText', () => {
  it("strips Electron's wrapper so main's own message shows", () => {
    const err = new Error("Error invoking remote method 'games:deleteGames': Error: ChessBox is busy: an import, try again when it finishes.");
    expect(mainErrorText(err, 'fallback')).toBe('ChessBox is busy: an import, try again when it finishes.');
  });

  it('keeps a message that has no wrapper', () => {
    expect(mainErrorText(new Error('Invalid game'), 'fallback')).toBe('Invalid game');
  });

  it('falls back when there is nothing readable', () => {
    expect(mainErrorText('boom', 'Couldn\'t delete those games.')).toBe("Couldn't delete those games.");
    expect(mainErrorText(new Error(''), 'fallback')).toBe('fallback');
  });
});
