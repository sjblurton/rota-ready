import { describe, expect, it } from 'vitest';
import { appLettersFor, appNameFor } from './app-name.js';

describe("when a Venue's app gets its letters from the Venue's name", () => {
  it.each([
    ['Ye Old White Hart', 'WH'],
    ['The Red Lion', 'RL'],
    ['The Old Mill', 'OM'],
    ['The Fox and Hounds', 'FH'],
    ["Nando's", 'N'],
    ['The Old Red Lion', 'RL'],
    ['Ye Olde Tavern', 'OT'],
    ['The Rose & Crown', 'RC'],
    ["'the old crown'", 'OC'],
    ['Coach-and-Horses', 'CH'],
  ])('gives %s the letters %s', (venueName, letters) => {
    expect(appLettersFor(venueName)).toBe(letters);
  });

  it('takes the left-out words themselves when the name has no others', () => {
    expect(appLettersFor('The Old')).toBe('TO');
  });
});

describe("when a Venue's app gets its name from the Venue's name", () => {
  it.each([
    ['The Red Lion', 'The Red Lion'],
    ['Ye Old White Hart', 'White Hart'],
    ['The Rose & Crown', 'Rose Crown'],
    ['The Duke of Wellington', 'Duke'],
    ['The Llanfairpwllgwyngyll Arms', 'Llanfairpwll'],
    ['The Old and the Olde', 'The Old and'],
  ])('shortens %s to %s when it is over 12 characters', (venueName, name) => {
    expect(appNameFor(venueName)).toBe(name);
  });
});
