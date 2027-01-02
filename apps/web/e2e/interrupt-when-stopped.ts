export function interruptWhenStopped() {
  for (const signal of ['SIGTERM', 'SIGHUP'] as const) {
    process.on(signal, () => process.kill(process.pid, 'SIGINT'));
  }
}
