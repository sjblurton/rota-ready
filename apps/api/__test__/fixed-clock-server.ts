import { startServer } from '#src/start-server.js';

const fixedNow = new Date(process.env.FIXED_NOW ?? '');
if (Number.isNaN(fixedNow.getTime())) {
  throw new TypeError('FIXED_NOW must be an ISO instant, such as 2026-11-18T10:00:00Z');
}

startServer({ now: () => fixedNow });
