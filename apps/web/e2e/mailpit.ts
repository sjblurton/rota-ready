const MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';

interface MailpitMessage {
  Text: string;
}

async function getJson<T>(path: string) {
  const response = await fetch(`${MAILPIT_URL}${path}`);
  if (!response.ok) {
    throw new Error(`Mailpit answered ${response.status} for ${path}`);
  }
  return (await response.json()) as T;
}

export async function emailsTo(address: string) {
  const { messages } = await getJson<{ messages: { ID: string }[] }>(
    `/api/v1/search?query=${encodeURIComponent(`to:"${address}"`)}`,
  );
  return Promise.all(messages.map(({ ID }) => getJson<MailpitMessage>(`/api/v1/message/${ID}`)));
}

export async function newestConfirmationLink(address: string) {
  const [newest] = await emailsTo(address);
  if (!newest) {
    throw new Error(`No email has reached ${address}`);
  }
  return confirmationLinkIn(newest);
}

function confirmationLinkIn(email: MailpitMessage) {
  const link = /https?:\/\/[^\s"'<>)\]]+\/auth\/v1\/verify[^\s"'<>)\]]*/.exec(email.Text)?.[0];
  if (!link) {
    throw new Error(`The email has no confirmation link: ${email.Text}`);
  }
  return link.replaceAll('&amp;', '&');
}

export async function newestPasswordResetLink(address: string) {
  const [newest] = await emailsTo(address);
  const link = /https?:\/\/[^\s"'<>()[\]]+\/reset-password#token_hash=[^\s"'<>()[\]]+/.exec(newest?.Text ?? '')?.[0];
  if (!link) {
    throw new Error(`No password reset link has reached ${address}: ${newest?.Text ?? ''}`);
  }
  return link;
}
