const UK_CODE = '44';
// 071 to 075 and 077 to 079, plus Isle of Man's 07624. 070 is personal numbering and 076 is pagers.
const UK_MOBILE = /^7(?:[1-57-9]\d{8}|624\d{6})$/;
const OTHER_COUNTRY = /^[1-9]\d{7,14}$/;
// Country calling codes are one digit (1, 7), one of these two digits, or else three.
const COUNTRY_CODE = /^(?:[17]|2[07]|3[0-469]|4[013-9]|5[1-8]|6[0-6]|8[1246]|9[0-58]|\d{3})/;
const IRISH_CODE = '353';

function internationalDigits(phone: string): string | null {
  const digits = phone.replaceAll('(0)', '').replaceAll(/\D/g, '');
  if (phone.trimStart().startsWith('+')) {
    return digits;
  }
  if (digits.startsWith('00')) {
    return digits.slice(2);
  }
  const written = phone.replaceAll(/\D/g, '');
  if (written.startsWith('0')) {
    return `${UK_CODE}${written.slice(1)}`;
  }
  return written.startsWith(UK_CODE) ? written : null;
}

function otherCountryNumber(digits: string): string | null {
  const code = COUNTRY_CODE.exec(digits)?.[0] ?? '';
  const written = digits.slice(code.length);
  const national = code === IRISH_CODE ? written.replace(/^0/, '') : written;
  if (national.startsWith('0')) {
    return null;
  }
  const number = `${code}${national}`;
  return OTHER_COUNTRY.test(number) ? number : null;
}

function whatsAppNumber(phone: string): string | null {
  const digits = internationalDigits(phone);
  if (!digits) {
    return null;
  }
  if (digits.startsWith(UK_CODE)) {
    const national = digits.slice(UK_CODE.length).replace(/^0/, '');
    return UK_MOBILE.test(national) ? `${UK_CODE}${national}` : null;
  }
  return otherCountryNumber(digits);
}

type WaMeUrlArguments = { path: string; text: string };

function waMeUrl({ path, text }: WaMeUrlArguments) {
  return `https://wa.me/${path}?text=${encodeURIComponent(text)}`;
}

type WhatsAppChatUrlArguments = { phone: string | null; text: string };

export function whatsAppChatUrl({ phone, text }: WhatsAppChatUrlArguments): string | null {
  const number = phone && whatsAppNumber(phone);
  if (!number) {
    return null;
  }
  return waMeUrl({ path: number, text });
}

export function whatsAppShareUrl(text: string) {
  return waMeUrl({ path: '', text });
}
