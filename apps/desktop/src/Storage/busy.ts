/*apps/desktop/src/Storage/busy.ts*/

// D57: a delete runs alone. Imports, novelty runs and verdict saves read games or novelty results and
// write later, so one interleaved with a delete could write deleted games back; they don't block each other
const running = new Map<string, number>();
let deleting = false;

const busy = (job: string) => new Error(`ChessBox is busy: ${job}, try again when it finishes.`);

/** imports, novelty runs, verdict saves: refused only while a delete is going */
export async function alongside<T>(job: string, work: () => Promise<T>): Promise<T> {
  if (deleting) throw busy("a delete");
  running.set(job, (running.get(job) ?? 0) + 1);
  try {
    return await work();
  } finally {
    const left = (running.get(job) ?? 1) - 1;
    if (left > 0) running.set(job, left);
    else running.delete(job);
  }
}

/** a delete: refused while anything else is going */
export async function alone<T>(work: () => Promise<T>): Promise<T> {
  const job = deleting ? "a delete" : running.keys().next().value;
  if (job) throw busy(job);
  deleting = true;
  try {
    return await work();
  } finally {
    deleting = false;
  }
}
