const MOST_AT_ONCE = 4;

export async function inParallel<Result>(tasks: (() => Promise<Result>)[]): Promise<Result[]> {
  const settled: PromiseSettledResult<Result>[] = [];
  let next = 0;
  async function work() {
    while (next < tasks.length) {
      const index = next;
      next += 1;
      const task = tasks[index];
      if (task)
        settled[index] = await task().then(
          (value) => ({ status: 'fulfilled', value }),
          (reason: unknown) => ({ status: 'rejected', reason }),
        );
    }
  }
  await Promise.all(Array.from({ length: Math.min(MOST_AT_ONCE, tasks.length) }, work));
  const results: Result[] = [];
  for (const outcome of settled) {
    if (outcome.status === 'rejected') throw outcome.reason;
    results.push(outcome.value);
  }
  return results;
}
