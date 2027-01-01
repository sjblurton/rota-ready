const OWN_SIDEWAYS_CONTROLS = 'input, textarea, select, [contenteditable="true"], [role="tablist"], [role="slider"]';
const SCROLLING_OVERFLOW = new Set(['auto', 'scroll']);

function scrollsSideways(element: Element) {
  return element.scrollWidth > element.clientWidth && SCROLLING_OVERFLOW.has(getComputedStyle(element).overflowX);
}

type StartsOnSidewaysControlArguments = { target: Element; area: Element };

export function startsOnSidewaysControl({ target, area }: StartsOnSidewaysControlArguments) {
  for (let element: Element | null = target; element && element !== area; element = element.parentElement) {
    if (element.matches(OWN_SIDEWAYS_CONTROLS) || scrollsSideways(element)) {
      return true;
    }
  }
  return false;
}
