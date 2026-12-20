import { multistream, pino } from 'pino';
import pretty from 'pino-pretty';

function prettyStream(destination: 1 | 2) {
  return pretty({ destination, sync: true, colorize: false, ignore: 'time,level,pid,hostname' });
}

export const scriptLog = pino(
  {},
  multistream(
    [
      { level: 'info', stream: prettyStream(1) },
      { level: 'error', stream: prettyStream(2) },
    ],
    { dedupe: true },
  ),
);
