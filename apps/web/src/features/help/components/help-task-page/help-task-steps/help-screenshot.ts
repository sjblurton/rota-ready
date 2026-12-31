const screenshots = import.meta.glob<string>('/e2e/__screens__/help/**/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});

type HelpPictureLayout = 'computer' | 'phone';

type HelpPictureArguments = { task: string; layout: HelpPictureLayout };

function helpPictureUrl(name: string, { task, layout }: HelpPictureArguments) {
  const file = layout === 'phone' ? `${task}-phone-${name}` : `${task}-${name}`;
  return screenshots[`/e2e/__screens__/help/${task}/${file}.png`];
}

export function helpScreenshotUrl(stepNumber: number, picture: HelpPictureArguments) {
  return helpPictureUrl(`step-${stepNumber}`, picture);
}

export function helpOverviewUrl(picture: HelpPictureArguments) {
  return helpPictureUrl('overview', picture);
}
