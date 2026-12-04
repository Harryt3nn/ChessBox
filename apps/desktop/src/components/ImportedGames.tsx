/* apps/desktop/src/components/ImportedGames.tsx */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  accountLabel, confirmText, describeGame, gameCount, mainErrorText, pageCount, pageOf, playedOn,
  type DeleteTarget, type GamesApi,
} from '../settings/importedGames';
import type { AccountSummary, GameRow } from '../Storage/GameStore';
import styles from './ImportedGames.module.css';

type Note = { kind: 'ok' | 'error'; text: string } | null;

// the Settings "Imported games" section (T44): accounts with counts, one account's games 50 a page,
// and a confirmation that names what goes before anything is deleted (D49)
export function ImportedGames({ api }: { api: GamesApi }) {
  const [accounts, setAccounts] = useState<AccountSummary[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [games, setGames] = useState<GameRow[] | null>(null);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<DeleteTarget | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);

  const loadAccounts = useCallback(() => {
    api.listGameAccounts()
      .then(setAccounts)
      .catch(err => setNote({ kind: 'error', text: mainErrorText(err, "Couldn't load your imported games.") }));
  }, [api]);
  useEffect(loadAccounts, [loadAccounts]);

  async function showGames(account: string) {
    setSelected(new Set());
    setPage(0);
    if (open === account) {
      setOpen(null);
      return;
    }
    setOpen(account);
    setGames(null);
    try {
      setGames(await api.listAccountGames(account));
    } catch (err) {
      setNote({ kind: 'error', text: mainErrorText(err, "Couldn't load that account's games.") });
    }
  }

  async function runDelete(target: DeleteTarget) {
    setConfirm(null);
    setBusy(true);
    setNote(null);
    try {
      const deleted = target.kind === 'account'
        ? (await api.deleteAccount(target.account)).deleted
        : (await api.deleteGames(target.games.map(g => g.key))).deleted;
      setNote({ kind: 'ok', text: `Deleted ${gameCount(deleted)}.` });
      setSelected(new Set());
      if (target.kind === 'account') {
        if (open === target.account) setOpen(null);
      } else {
        const gone = new Set(target.games.map(g => g.key));
        const left = (games ?? []).filter(g => !gone.has(g.key));
        setGames(left);
        setPage(p => Math.min(p, pageCount(left.length) - 1));
      }
      loadAccounts();
    } catch (err) {
      setNote({ kind: 'error', text: mainErrorText(err, "Couldn't delete those games.") });
    } finally {
      setBusy(false);
    }
  }

  function toggle(keys: string[], on: boolean) {
    setSelected(prev => {
      const next = new Set(prev);
      for (const key of keys) {
        if (on) next.add(key);
        else next.delete(key);
      }
      return next;
    });
  }

  if (!accounts) {
    return note ? <NoteLine note={note} /> : <p className={styles.muted}>Loading your imported games…</p>;
  }

  const shown = games ? pageOf(games, page) : [];
  const pageKeys = shown.map(g => g.key);
  const allOnPage = pageKeys.length > 0 && pageKeys.every(k => selected.has(k));

  return (
    <>
      <p className={styles.hint}>
        Games imported for the Novelty Finder, stored on this computer. Deleting a game also removes it from your Novelty Finder results.
      </p>

      {accounts.length === 0 && <p className={styles.muted}>No imported games yet. Import them from the Novelty Finder.</p>}

      {accounts.map(({ account, count }) => {
        const { site, username } = accountLabel(account);
        const isOpen = open === account;
        return (
          <div key={account} className={styles.account}>
            <div className={styles.accountRow}>
              <span className={styles.site}>{site}</span>
              <span className={styles.username}>{username}</span>
              <span className={styles.count}>{gameCount(count)}</span>
              <button className={styles.btn} onClick={() => showGames(account)} aria-expanded={isOpen} disabled={busy}>
                {isOpen ? 'Hide games' : 'Show games'}
              </button>
              <button className={`${styles.btn} ${styles.danger}`} disabled={busy}
                onClick={() => setConfirm({ kind: 'account', account, count })}>
                Delete all…
              </button>
            </div>

            {isOpen && (games === null ? <p className={styles.muted}>Loading games…</p> : (
              <div className={styles.games}>
                <div className={styles.toolbar}>
                  <label className={styles.check}>
                    <input type="checkbox" checked={allOnPage} disabled={busy || shown.length === 0}
                      onChange={e => toggle(pageKeys, e.target.checked)} />
                    Select this page
                  </label>
                  <button className={`${styles.btn} ${styles.danger}`} disabled={busy || selected.size === 0}
                    onClick={() => setConfirm({ kind: 'games', account, games: games.filter(g => selected.has(g.key)) })}>
                    Delete selected ({selected.size})
                  </button>
                </div>

                <table className={styles.table}>
                  <thead>
                    <tr><th aria-label="Selected" /><th>Played</th><th>Players</th><th>Result</th><th aria-label="Actions" /></tr>
                  </thead>
                  <tbody>
                    {shown.map(game => (
                      <tr key={game.key} className={selected.has(game.key) ? styles.picked : undefined}>
                        <td>
                          <input type="checkbox" checked={selected.has(game.key)} disabled={busy}
                            aria-label={`Select ${describeGame(game)}`} onChange={e => toggle([game.key], e.target.checked)} />
                        </td>
                        <td className={styles.date}>{playedOn(game.playedAt)}</td>
                        <td className={styles.players} title={`${game.white} vs ${game.black}`}>{game.white} vs {game.black}</td>
                        <td className={styles.result}>{game.result}</td>
                        <td>
                          <button className={styles.rowDelete} disabled={busy}
                            aria-label={`Delete ${describeGame(game)}`}
                            onClick={() => setConfirm({ kind: 'games', account, games: [game] })}>
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {games.length > shown.length && (
                  <div className={styles.pager}>
                    <button className={styles.btn} disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button>
                    <span className={styles.muted}>Page {page + 1} of {pageCount(games.length)}</span>
                    <button className={styles.btn} disabled={page >= pageCount(games.length) - 1} onClick={() => setPage(p => p + 1)}>Next</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        );
      })}

      <NoteLine note={note} />

      {confirm && <ConfirmDelete target={confirm} onCancel={() => setConfirm(null)} onConfirm={() => runDelete(confirm)} />}
    </>
  );
}

const NoteLine = ({ note }: { note: Note }) =>
  note && <p className={note.kind === 'ok' ? styles.ok : styles.error} role={note.kind === 'error' ? 'alert' : 'status'}>{note.text}</p>;

// a native modal dialog traps focus and closes on Escape; Cancel takes focus so Enter never deletes by accident (D49)
function ConfirmDelete({ target, onCancel, onConfirm }: { target: DeleteTarget; onCancel: () => void; onConfirm: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  const { title, items, more, note } = confirmText(target);

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby="delete-games-title" onCancel={onCancel}>
      <h2 id="delete-games-title" className={styles.dialogTitle}>{title}</h2>
      {items.length > 0 && (
        <ul className={styles.dialogList}>
          {/* two games can share players, date and result, so the index is the key */}
          {items.map((item, i) => <li key={i}>{item}</li>)}
          {more > 0 && <li className={styles.muted}>and {gameCount(more)} more</li>}
        </ul>
      )}
      <p className={styles.hint}>{note}</p>
      <div className={styles.dialogActions}>
        <button className={styles.btn} onClick={onCancel} autoFocus>Cancel</button>
        <button className={`${styles.btn} ${styles.dangerFill}`} onClick={onConfirm}>Delete</button>
      </div>
    </dialog>
  );
}
