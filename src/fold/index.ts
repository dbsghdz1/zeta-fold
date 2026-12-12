import { STORAGE_KEY, type Settings } from '../shared/contracts';
import { foldPiece } from '../core/sentence';
import { parseSettings } from '../core/settings';
import { findPieces, findScroller, holderOf, isZetaChatFrame } from '../zeta/chat-dom';
import { clearAll, setRoot, syncHolder, type PieceMark, type PieceMetrics } from './marks';
import { keepInPlace } from './place';
import { onClick, onKeydown } from './press';

type MarksByHolder = Map<HTMLElement, PieceMark[]>;

let enabled = false;
let syncScheduled = false;
let observer: MutationObserver | null = null;

function collectMarks(): MarksByHolder {
  const byHolder: MarksByHolder = new Map();
  for (const piece of findPieces(document)) {
    const holder = holderOf(piece);
    if (holder === null) {
      continue;
    }
    const fold = foldPiece(piece.textContent ?? '');
    const marks = byHolder.get(holder) ?? [];
    marks.push({ piece, first: fold.kind === 'fold' ? fold.first : null });
    byHolder.set(holder, marks);
  }
  return byHolder;
}

function readMetrics(byHolder: MarksByHolder): PieceMetrics | null {
  for (const marks of byHolder.values()) {
    for (const { piece } of marks) {
      const { fontSize, lineHeight } = getComputedStyle(piece);
      if (parseFloat(fontSize) > 0) {
        return { fontSize, lineHeight };
      }
    }
  }
  return null;
}

function sync(): void {
  if (!enabled) {
    return;
  }
  const byHolder = collectMarks();
  setRoot(document.documentElement, true, readMetrics(byHolder));
  for (const [holder, marks] of byHolder) {
    syncHolder(holder, marks);
  }
}

function scheduleSync(): void {
  if (syncScheduled) {
    return;
  }
  syncScheduled = true;
  requestAnimationFrame(
    guarded(() => {
      syncScheduled = false;
      sync();
    }),
  );
}

function distanceFromCenter(holder: HTMLElement, view: DOMRect): number {
  const box = holder.getBoundingClientRect();
  if (box.bottom < view.top || box.top > view.bottom) {
    return Infinity;
  }
  return Math.abs((box.top + box.bottom) / 2 - (view.top + view.bottom) / 2);
}

function holderNearCenter(scroller: HTMLElement): HTMLElement | null {
  const view = scroller.getBoundingClientRect();
  let nearest: HTMLElement | null = null;
  let nearestDistance = Infinity;
  for (const holder of collectMarks().keys()) {
    const distance = distanceFromCenter(holder, view);
    if (distance < nearestDistance) {
      nearest = holder;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function keepViewInPlace(action: () => void): void {
  const scroller = findScroller(document);
  keepInPlace(scroller === null ? null : holderNearCenter(scroller), scroller, action);
}

function turnOn(): void {
  enabled = true;
  keepViewInPlace(sync);
  observer ??= new MutationObserver(guarded(scheduleSync));
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}

function turnOff(): void {
  enabled = false;
  observer?.disconnect();
  keepViewInPlace(() => clearAll(document));
}

function apply(settings: Settings): void {
  if (settings.foldEnabled === enabled) {
    return;
  }
  if (settings.foldEnabled) {
    turnOn();
  } else {
    turnOff();
  }
}

function giveUp(error: unknown): void {
  enabled = false;
  console.warn('zeta-fold stopped:', error instanceof Error ? error.name : 'unknown');
  try {
    observer?.disconnect();
    clearAll(document);
  } catch {
    enabled = false;
  }
}

function guarded<Args extends unknown[]>(callback: (...args: Args) => void): (...args: Args) => void {
  return (...args) => {
    try {
      callback(...args);
    } catch (error) {
      giveUp(error);
    }
  };
}

function start(): void {
  document.addEventListener('click', guarded(onClick));
  document.addEventListener('keydown', guarded(onKeydown));
  chrome.storage.onChanged.addListener(
    guarded((changes, area) => {
      const change = changes[STORAGE_KEY];
      if (area === 'local' && change !== undefined) {
        apply(parseSettings(change.newValue));
      }
    }),
  );
  chrome.storage.local
    .get(STORAGE_KEY)
    .then(guarded((stored) => apply(parseSettings(stored[STORAGE_KEY]))))
    .catch(giveUp);
}

if (isZetaChatFrame(Array.from(location.ancestorOrigins))) {
  start();
}
