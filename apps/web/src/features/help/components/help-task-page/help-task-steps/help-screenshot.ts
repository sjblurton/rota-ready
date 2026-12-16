const screenshots = import.meta.glob<string>('/e2e/__screens__/help/**/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});

export function helpScreenshotUrl(task: string, stepNumber: number) {
  return screenshots[`/e2e/__screens__/help/${task}/${task}-step-${stepNumber}.png`];
}

export function helpOverviewUrl(task: string) {
  return screenshots[`/e2e/__screens__/help/${task}/${task}-overview.png`];
}
