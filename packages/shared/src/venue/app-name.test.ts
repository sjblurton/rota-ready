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

  it.each([
    ['The Duke of Wellington', 'D'],
    ['The Llanfairpwllgwyngyll Arms', 'L'],
  ])('takes them from the app name when %s is cut to fit, giving %s', (venueName, letters) => {
    expect(appLettersFor(venueName)).toBe(letters);
  });

  it('takes the left-out words themselves when the name has no others', () => {
    expect(appLettersFor('The Old')).toBe('TO');
  });
});

describe("when a Venue's app gets its name from the Venue's name", () => {
  it.each([
    ['The Red Lion', 'Red Lion'],
    ['Old Red Lion', 'Red Lion'],
    ['The Old Red Lion', 'Red Lion'],
    ['Ye Old White Hart', 'White Hart'],
    ['THE CROWN', 'CROWN'],
  ])('drops the opening words of %s, giving %s', (venueName, name) => {
    expect(appNameFor(venueName)).toBe(name);
  });

  it.each([
    ['The Old Mill', 'Old Mill'],
    ['Ye Olde Tavern', 'Olde Tavern'],
  ])('keeps the old of %s, which has one other word, giving %s', (venueName, name) => {
    expect(appNameFor(venueName)).toBe(name);
  });

  it.each([
    ['Fox and Cat', 'Fox and Cat'],
    ['The Rose & Crown', 'Rose & Crown'],
    ['Cat at a Bar', 'Cat at a Bar'],
  ])('keeps the joining words of %s while it fits, giving %s', (venueName, name) => {
    expect(appNameFor(venueName)).toBe(name);
  });

  it.each([
    ['The Fox and Hounds', 'Fox Hounds'],
    ['The Duke of Wellington', 'Duke'],
    ['The Llanfairpwllgwyngyll Arms', 'Llanfairpwll'],
    ['The Old Waterfront', 'Waterfront'],
  ])('shortens %s to %s when it is over 12 characters', (venueName, name) => {
    expect(appNameFor(venueName)).toBe(name);
  });

  it.each([
    ['The Old', 'The Old'],
    ['The Old and the Olde', 'The Old and'],
  ])('keeps something of %s, made only of left-out words, giving %s', (venueName, name) => {
    expect(appNameFor(venueName)).toBe(name);
  });
});
