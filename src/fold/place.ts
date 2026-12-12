import { scrollCorrection } from '../core/geometry';

const SETTLE_FRAMES = 10;

export function keepInPlace(
  element: HTMLElement | null,
  scroller: HTMLElement | null,
  action: () => void,
): void {
  if (element === null || scroller === null) {
    action();
    return;
  }
  const topBefore = element.getBoundingClientRect().top;
  const correct = (): void => {
    if (element.isConnected) {
      scroller.scrollTop += scrollCorrection(topBefore, element.getBoundingClientRect().top);
    }
  };
  const afterListLayout = new ResizeObserver(correct);
  let frames = 0;
  const eachFrame = (): void => {
    correct();
    afterListLayout.disconnect();
    frames += 1;
    if (frames < SETTLE_FRAMES) {
      afterListLayout.observe(element);
      requestAnimationFrame(eachFrame);
    }
  };
  action();
  afterListLayout.observe(element);
  requestAnimationFrame(eachFrame);
}
