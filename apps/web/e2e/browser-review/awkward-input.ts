export const AWKWARD = {
  spaces: '     ',
  long: 'Wolfeschlegelsteinhausen '.repeat(12).trim(),
  very_long: 'A very long note that goes on and on. '.repeat(80).trim(),
  markup: '<b>Bob</b><script>alert(1)</script>',
  accents_and_emoji: "Zoë O'Brien-Smith 👩‍🍳",
  right_to_left: 'مرحبا שלום',
  negative_number: '-5',
  huge_number: '99999999999999999999',
  decimal_number: '7.5555',
  number_in_words: 'twelve',
  almost_an_email: 'megan@',
  almost_a_phone_number: 'call me maybe',
} as const;
