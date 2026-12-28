export function isIphone() {
  const { userAgent, maxTouchPoints } = navigator;
  const isIpadAskingForTheComputerSite = userAgent.includes('Macintosh') && maxTouchPoints > 1;
  return /iPhone|iPad|iPod/.test(userAgent) || isIpadAskingForTheComputerSite;
}
