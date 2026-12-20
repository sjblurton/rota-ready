import { setTimeout as sleep } from 'node:timers/promises';

const ANSWER_TIMEOUT_MS = 1000;

export async function isAddressInUse(url: string) {
  try {
    await fetch(url, { signal: AbortSignal.timeout(ANSWER_TIMEOUT_MS) });
    return true;
  } catch (error) {
    return error instanceof DOMException && error.name === 'TimeoutError';
  }
}

async function isReady({ url, deadline }: { url: string; deadline: number }) {
  try {
    const signal = AbortSignal.timeout(Math.max(deadline - Date.now(), 1));
    const response = await fetch(url, { signal });
    return response.ok;
  } catch {
    return false;
  }
}

type WaitForServersArguments = { urls: string[]; timeoutMs: number; intervalMs: number };

export async function waitForServers({ urls, timeoutMs, intervalMs }: WaitForServersArguments) {
  const deadline = Date.now() + timeoutMs;
  for (const url of urls) {
    while (!(await isReady({ url, deadline }))) {
      if (Date.now() >= deadline) {
        return false;
      }
      await sleep(intervalMs);
    }
  }
  return true;
}
