import { createServer, type IncomingMessage } from 'node:http';

const port = Number(process.env.GOV_UK_STUB_PORT ?? 3002);

export interface StubBankHoliday {
  title: string;
  date: string;
}

interface StubBankHolidays {
  englandAndWales: StubBankHoliday[];
  scotland: StubBankHoliday[];
  northernIreland: StubBankHoliday[];
}

const division = (name: string, events: StubBankHoliday[]) => ({
  division: name,
  events: events.map((event) => ({ ...event, notes: '', bunting: true })),
});

function govUkBodyOf({ englandAndWales, scotland, northernIreland }: StubBankHolidays) {
  return {
    'england-and-wales': division('england-and-wales', englandAndWales),
    scotland: division('scotland', scotland),
    'northern-ireland': division('northern-ireland', northernIreland),
  };
}

export async function answerGovUkWith(bankHolidays: StubBankHolidays) {
  const stubPort = process.env.E2E_GOV_UK_STUB_PORT ?? '3002';
  const response = await fetch(`http://localhost:${stubPort}/bank-holidays.json`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(govUkBodyOf(bankHolidays)),
  });
  if (!response.ok) {
    throw new Error(`The gov.uk stub refused the Bank Holidays: ${response.status}`);
  }
}

async function bodyOf(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

if (import.meta.main) {
  let bankHolidaysJson: string | null = null;
  createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      return res.end('ok');
    }
    if (req.url !== '/bank-holidays.json') {
      res.writeHead(404).end();
      return;
    }
    if (req.method === 'PUT') {
      void bodyOf(req).then((body) => {
        bankHolidaysJson = body;
        res.writeHead(204).end();
      });
      return;
    }
    if (bankHolidaysJson === null) {
      res.writeHead(503).end();
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' }).end(bankHolidaysJson);
  }).listen(port);
}
