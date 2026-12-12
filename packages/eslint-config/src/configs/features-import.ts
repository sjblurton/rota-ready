export const noFeaturesImport = {
  regex: '(^@/|/)features/',
  message: 'components/ and lib/ hold app-wide code with no glossary concept, so they cannot import from features/.',
};
