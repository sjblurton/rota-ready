import { setTimeout as sleep } from 'node:timers/promises';

type WaitForServersArguments = { urls: string[]; timeoutMs: number; intervalMs: number };

async function isReady(url: string) {
  try {
    const response = await fetch(url);
    return response.ok;
  } catch {
    return false;
  }
}

export async function waitForServers({ urls, timeoutMs, intervalMs }: WaitForServersArguments) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ready = await Promise.all(urls.map(isReady));
    if (ready.every(Boolean)) {
      return true;
    }
    await sleep(intervalMs);
  }
  return false;
}
