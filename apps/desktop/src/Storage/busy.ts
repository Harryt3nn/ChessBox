/*apps/desktop/src/Storage/busy.ts*/

// what main is doing right now that a delete must not interleave with (D49): a novelty run, an import
// or another delete. Each job reads the games folder and later writes results, so a delete in between
// would leave deleted games in those results
const running = new Map<string, number>();

export async function track<T>(job: string, work: () => Promise<T>): Promise<T> {
  running.set(job, (running.get(job) ?? 0) + 1);
  try {
    return await work();
  } finally {
    const left = (running.get(job) ?? 1) - 1;
    if (left > 0) running.set(job, left);
    else running.delete(job);
  }
}

/** the first job still running, or null when main is idle */
export function busyWith(): string | null {
  return running.keys().next().value ?? null;
}
