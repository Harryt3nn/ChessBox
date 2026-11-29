/*apps/desktop/src/Storage/busy.ts*/

// one job at a time across imports, novelty runs, verdict saves and deletes (D57). Each reads games or
// novelty results and writes later, so two interleaved would let the later write undo the earlier one
let running: string | null = null;

export async function exclusive<T>(job: string, work: () => Promise<T>): Promise<T> {
  if (running) throw new Error(`ChessBox is busy: ${running}, try again when it finishes.`);
  running = job;
  try {
    return await work();
  } finally {
    running = null;
  }
}
