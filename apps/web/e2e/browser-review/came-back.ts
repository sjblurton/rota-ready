export function sayTheTabCameBack() {
  document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
}
