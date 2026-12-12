import { scrollCorrection } from '../core/geometry';
import { guarded } from './guard';

const SETTLE_FRAMES = 10;

export interface Anchor {
  element: HTMLElement;
  top: () => number;
}

let stopCurrent: () => void = () => undefined;

export function topOf(element: HTMLElement): Anchor {
  return { element, top: () => element.getBoundingClientRect().top };
}

export function stopKeepingInPlace(): void {
  stopCurrent();
}

export function keepInPlace(anchor: Anchor | null, scroller: HTMLElement | null, change: () => void): void {
  stopCurrent();
  if (anchor === null || scroller === null) {
    change();
    return;
  }
  const wantedTop = anchor.top();
  let framesLeft = SETTLE_FRAMES;
  const correct = (): void => {
    if (anchor.element.isConnected) {
      scroller.scrollTop += scrollCorrection(wantedTop, anchor.top());
    }
  };
  const afterListLayout = new ResizeObserver(guarded(correct));
  const hearNextLayout = (): void => {
    afterListLayout.disconnect();
    afterListLayout.observe(anchor.element);
  };
  const eachFrame = guarded((): void => {
    if (framesLeft === 0) {
      return;
    }
    correct();
    framesLeft -= 1;
    if (framesLeft === 0) {
      afterListLayout.disconnect();
      return;
    }
    hearNextLayout();
    requestAnimationFrame(eachFrame);
  });
  stopCurrent = (): void => {
    framesLeft = 0;
    afterListLayout.disconnect();
  };
  change();
  hearNextLayout();
  requestAnimationFrame(eachFrame);
}
