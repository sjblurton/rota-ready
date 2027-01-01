export function scrollIntoViewWhenShown(element: HTMLDivElement | null) {
  element?.scrollIntoView({ block: 'nearest' });
}
