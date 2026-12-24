export const en = {
  departments: {
    first: 'Main',
  },
  shiftTimes: {
    untilClose: '{{start}}–close',
  },
  staffLinkEmail: {
    subject: 'Your Shifts at {{venueName}} for the Week of {{week}}',
    body: [
      'Hi {{firstName}},',
      '',
      '{{venueName}} has published the Rota for the Week of {{week}}.',
      '',
      'See your Shifts, and tap Seen all or ask for cover on one, on your Staff Link:',
      '{{staffLinkUrl}}',
      '',
      "This link is just for you, so please don't share it.",
    ].join('\n'),
  },
  shiftUpdatesEmail: {
    subject: 'Changes to your Shifts at {{venueName}} for the Week of {{week}}',
    body: [
      'Hi {{firstName}},',
      '',
      '{{venueName}} has updated your Shifts for the Week of {{week}}:',
      '',
      '{{changes}}',
      '',
      'See what changed, and tap Seen all or ask for cover on one, on your Staff Link:',
      '{{staffLinkUrl}}',
      '',
      "This link is just for you, so please don't share it.",
    ].join('\n'),
    added: '- {{day}}, {{times}}: new',
    changed: '- {{day}}, {{times}}: was {{previousTimes}}',
    removed: "- {{day}}, {{times}}: removed, so you don't need to work it",
  },
};
