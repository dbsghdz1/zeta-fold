import { CHAT_HTML } from '../src/zeta/chat-fixture.ts';
import { sleep } from './cdp.mjs';

export const FRAME_HOST = 'frame.pingpong.ai';
const FRAME_URL = `https://${FRAME_HOST}/v2/index.html`;

const FRAME_STYLE = 'body{margin:0;background:#111;color:#fff;font-size:15px}em{font-size:15px;line-height:1.3em}';

export const framePage = () =>
  `<!doctype html><html><head><meta charset="utf-8"><style>${FRAME_STYLE}</style></head>` +
  `<body>${CHAT_HTML}</body></html>`;

export const outerPage = (host) =>
  `<!doctype html><html><head><meta charset="utf-8"><title>${host}</title></head>` +
  `<body style="margin:0"><iframe src="${FRAME_URL}" style="width:800px;height:600px;border:0"></iframe></body></html>`;

export const pageFor = (host) => (host === FRAME_HOST ? framePage() : outerPage(host));

export function serveFakePages(cdp, served) {
  cdp.on('Fetch.requestPaused', (params, sessionId) => {
    const url = new URL(params.request.url);
    served.push(url.host + url.pathname);
    cdp
      .send(
        'Fetch.fulfillRequest',
        {
          requestId: params.requestId,
          responseCode: 200,
          responseHeaders: [{ name: 'content-type', value: 'text/html; charset=utf-8' }],
          body: Buffer.from(pageFor(url.host), 'utf8').toString('base64'),
        },
        sessionId,
      )
      .catch((error) => console.log(`FULFILL_FAIL ${error.message}`));
  });
}

async function findNewFrameTarget(cdp, knownIds) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const found = (await cdp.targets()).find(
      (target) =>
        target.type === 'iframe' && target.url.includes(FRAME_HOST) && !knownIds.has(target.targetId),
    );
    if (found) return found;
    await sleep(150);
  }
  return null;
}

async function enterFrameByIsolatedWorld(cdp, sessionId) {
  const { frameTree } = await cdp.send('Page.getFrameTree', {}, sessionId);
  const child = (frameTree.childFrames || [])[0];
  if (!child) return null;
  const { executionContextId } = await cdp.send(
    'Page.createIsolatedWorld',
    { frameId: child.frame.id, worldName: 'check' },
    sessionId,
  );
  await sleep(900);
  return { sessionId, contextId: executionContextId, how: 'isolated world' };
}

export async function openFakeZeta(cdp, url) {
  const known = new Set(
    (await cdp.targets()).filter((target) => target.type === 'iframe').map((target) => target.targetId),
  );
  const { sessionId } = await cdp.openTarget('about:blank');
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }] }, sessionId);
  await cdp.send('Page.navigate', { url }, sessionId);

  const frameTarget = await findNewFrameTarget(cdp, known);
  if (frameTarget) {
    await sleep(900);
    return { sessionId: await cdp.attach(frameTarget.targetId), how: 'own target' };
  }
  return enterFrameByIsolatedWorld(cdp, sessionId);
}

export const inFrame = (fn, ...args) =>
  `(${fn.toString()})(${args.map((arg) => JSON.stringify(arg)).join(', ')})`;

export function readFrameState() {
  const firstSentence = (text) => {
    const match = text.match(/^.*?[.!?…]+(?=\s|$)/s);
    return match ? match[0] : text;
  };
  const count = (selector) => document.querySelectorAll(selector).length;
  const all = [...document.querySelectorAll('em')];
  const theirs = all.filter((em) => !em.closest('.bg-bubble-user'));
  const mine = all.filter((em) => em.closest('.bg-bubble-user'));
  const marked = theirs.filter((em) => em.hasAttribute('data-zf-first'));
  const hasRest = (em) => em.textContent.slice(firstSentence(em.textContent).length).trim() !== '';
  const sample = marked[0];
  const first = theirs[0];
  return {
    origins: [...location.ancestorOrigins],
    on: document.documentElement.hasAttribute('data-zf-on'),
    pieces: theirs.length,
    expected: theirs.filter(hasRest).length,
    marked: marked.length,
    mineMarked: mine.filter((em) => em.hasAttribute('data-zf-first')).length,
    zf: count('[data-zf-first],[data-zf-last],[data-zf-open],[data-zf-on]'),
    open: count('[data-zf-open]'),
    sampleFontSize: sample ? getComputedStyle(sample).fontSize : null,
    sampleBefore: sample ? getComputedStyle(sample, '::before').content : null,
    sampleBeforeSize: sample ? getComputedStyle(sample, '::before').fontSize : null,
    plainFontSize: first ? getComputedStyle(first).fontSize : null,
    nodes: document.body.querySelectorAll('*').length,
    text: document.body.textContent.length,
  };
}

export function clickFirstFolded() {
  document.querySelector('em[data-zf-first]').click();
}

export function clickTextThenFoldChip() {
  const openCount = () => document.querySelectorAll('[data-zf-open]').length;
  const em = document.querySelector('[data-zf-open] em[data-zf-last]');
  const range = document.createRange();
  range.selectNodeContents(em);
  const lines = range.getClientRects();
  const lastLine = lines[lines.length - 1];
  const box = em.getBoundingClientRect();
  const clickAt = (x, y) => {
    em.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
  };

  clickAt(lastLine.left + 5, lastLine.top + lastLine.height / 2);
  const afterText = openCount();

  const wrapped = box.bottom > lastLine.bottom + 4;
  const chipX = wrapped ? box.left + 5 : Math.min(lastLine.right + 12, box.right - 2);
  const chipY = wrapped ? box.bottom - 3 : lastLine.top + lastLine.height / 2;
  clickAt(chipX, chipY);

  return { afterText, afterChip: openCount(), wrapped, chip: getComputedStyle(em, '::after').content };
}

export function pressEnterThenSpace() {
  const em = document.querySelector('em[data-zf-first]');
  em.focus();
  const openCount = () => document.querySelectorAll('[data-zf-open]').length;
  const press = (key) => em.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

  const enterNotCancelled = press('Enter');
  const openAfterEnter = openCount();
  const spaceNotCancelled = press(' ');

  return {
    openAfterEnter,
    openAfterSpace: openCount(),
    prevented: [!enterNotCancelled, !spaceNotCancelled],
    role: em.getAttribute('role'),
    tabindex: em.getAttribute('tabindex'),
    focused: document.activeElement === em,
  };
}

export function readFirstFolded() {
  const em = document.querySelector('em[data-zf-first]');
  return { whole: em.textContent, firstSentence: em.getAttribute('data-zf-first') };
}

export async function readSpokenTexts(cdp, frame) {
  await cdp.send('Accessibility.enable', {}, frame.sessionId);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree', {}, frame.sessionId);
  return nodes
    .filter((node) => node.role?.value === 'StaticText' && !node.ignored)
    .map((node) => node.name?.value ?? '');
}

export function appendLateBubble() {
  const paragraph = document.querySelector('em[data-zf-first]').closest('p');
  const copy = paragraph.cloneNode(true);
  copy.querySelectorAll('*').forEach((node) => {
    for (const attribute of [...node.attributes]) {
      if (attribute.name !== 'class') node.removeAttribute(attribute.name);
    }
  });
  copy.id = 'late';
  paragraph.parentElement.appendChild(copy);
}

export function readLateBubble() {
  const em = document.querySelector('#late em');
  const bubble = em.closest('.message-context-menu-trigger');
  return {
    marked: em.hasAttribute('data-zf-first'),
    lastCount: bubble.querySelectorAll('em[data-zf-last]').length,
  };
}

export async function streamLateBubble() {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const em = document.querySelector('#late em');
  const node = em.firstChild;

  node.nodeValue = '문장이 아직 끝나지 않은';
  await wait(250);
  const mid = em.hasAttribute('data-zf-first');

  node.nodeValue = '문장이 끝났다. 다음 문장이 나오는 중';
  await wait(250);
  return { mid, end: em.getAttribute('data-zf-first') };
}

export function removeLateBubble() {
  document.getElementById('late').remove();
}
