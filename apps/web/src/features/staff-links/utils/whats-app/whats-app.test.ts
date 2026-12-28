import { describe, expect, it } from 'vitest';
import { whatsAppChatUrl, whatsAppShareUrl } from './whats-app';

describe.each([
  ['07700 900108', '447700900108'],
  ['07700-900108', '447700900108'],
  ['(07700) 900108', '447700900108'],
  ['+44 7700 900108', '447700900108'],
  ['+44 (0)7700 900108', '447700900108'],
  ['+44 07700 900108', '447700900108'],
  ['0044 7700 900108', '447700900108'],
  ['44 7700 900108', '447700900108'],
  ['07624 900108', '447624900108'],
  ['+353 85 123 4567', '353851234567'],
  ['+353 085 123 4567', '353851234567'],
  ['+353 (085) 123 4567', '353851234567'],
  ['+353 (0)85 123 4567', '353851234567'],
  ['00353 085 123 4567', '353851234567'],
  ['+3530851234567', '353851234567'],
  ['+1 (202) 555-0143', '12025550143'],
])('when the phone number is %s', (phone, number) => {
  it('opens the chat for that number with the message written', () => {
    expect(whatsAppChatUrl({ phone, text: 'Hi Sam & Jo' })).toBe(`https://wa.me/${number}?text=Hi%20Sam%20%26%20Jo`);
  });
});

describe.each([
  null,
  '',
  '020 7946 0958',
  '+44 20 7946 0958',
  '01632 960108',
  '070 1234 5678',
  '07600 900108',
  '07700 90010',
  '07700 9001089',
  '7700 900108',
  '900108',
  '+12345',
  '+33 06 12 34 56 78',
  '+61 (0412) 345 678',
])('when the phone number is %s', (phone) => {
  it('offers no chat', () => {
    expect(whatsAppChatUrl({ phone, text: 'Hi Sam' })).toBeNull();
  });
});

describe('when a message is shared with no number', () => {
  it('leaves WhatsApp to ask who gets it', () => {
    expect(whatsAppShareUrl('The Rota is out')).toBe('https://wa.me/?text=The%20Rota%20is%20out');
  });
});
