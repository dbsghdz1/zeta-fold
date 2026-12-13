import { CHAT_HTML } from '../src/zeta/chat-fixture.ts';
import { sleep } from './cdp.mjs';

export const FRAME_HOST = 'frame.pingpong.ai';
export const ZETA_HOST = 'zeta-ai.io';
export const API_HOST = 'api.zeta-ai.io';
export const ZETA_TITLE = '제타';
export const ROOM_TITLE = '동아리방 연습';
export const REPLY_BODY = 'data:{"event":"CHAT_COMPLETE"}\n\n';
export const SEND_PATH = '/v1/rooms/test/messages/stream';
export const REGENERATE_PATH = '/v1/rooms/test/messages/MESSAGE-1/candidates/stream';
const REPLY_TAKES_MS = 1100;

export const FIXTURE_PIECES = 5;
export const FOLDED_FIRST_SENTENCES = [
  '늦은 오후의 동아리방에는 히터 돌아가는 소리만 낮게 깔려 있었다.',
  '서윤은 팔짱을 낀 채 창가에 기대어 있었다.',
  '도현이 의자를 끌어당겨 둘 사이에 앉았다.',
  '하린은 구석 자리에서 이어폰 한쪽을 빼고 세 사람을 번갈아 바라보았다.',
];
const FRAME_URL = `https://${FRAME_HOST}/v2/index.html`;

const FRAME_STYLE = 'body{margin:0;background:#111;color:#fff;font-size:15px}em{font-size:15px;line-height:1.3em}';

export const framePage = () =>
  `<!doctype html><html><head><meta charset="utf-8"><style>${FRAME_STYLE}</style></head>` +
  `<body>${CHAT_HTML}</body></html>`;

export const outerPage = (host) =>
  `<!doctype html><html><head><meta charset="utf-8"><title>${host === ZETA_HOST ? ZETA_TITLE : host}</title></head>` +
  `<body style="margin:0"><iframe src="${FRAME_URL}" style="width:800px;height:600px;border:0"></iframe>` +
  `<button aria-label="Open plot profile">${ROOM_TITLE}</button></body></html>`;

export const pageFor = (host) => (host === FRAME_HOST ? framePage() : outerPage(host));

function serveFakeReply(cdp, params, sessionId, url) {
  const end = url.searchParams.get('end') ?? 'complete';
  const settle = () => {
    if (end === 'drop') {
      return cdp.send(
        'Fetch.failRequest',
        { requestId: params.requestId, errorReason: 'ConnectionAborted' },
        sessionId,
      );
    }
    return cdp.send(
      'Fetch.fulfillRequest',
      {
        requestId: params.requestId,
        responseCode: end === 'limit' ? 429 : 200,
        responseHeaders: [
          { name: 'content-type', value: 'text/event-stream' },
          { name: 'access-control-allow-origin', value: '*' },
        ],
        body: Buffer.from(REPLY_BODY, 'utf8').toString('base64'),
      },
      sessionId,
    );
  };
  const takes = Number(url.searchParams.get('takes') ?? REPLY_TAKES_MS);
  setTimeout(() => settle().catch(() => undefined), takes);
}

export function serveFakePages(cdp, served) {
  cdp.on('Fetch.requestPaused', (params, sessionId) => {
    const url = new URL(params.request.url);
    served.push(url.host + url.pathname);
    if (url.host === API_HOST) {
      serveFakeReply(cdp, params, sessionId, url);
      return;
    }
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

export async function openFakePage(cdp, url) {
  const page = await cdp.openTarget('about:blank');
  await cdp.send('Page.enable', {}, page.sessionId);
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }] }, page.sessionId);
  await cdp.send('Page.navigate', { url }, page.sessionId);
  await sleep(900);
  return page;
}

export async function requestReply(path, abortAfterMs) {
  const controller = new AbortController();
  if (abortAfterMs > 0) setTimeout(() => controller.abort(), abortAfterMs);
  try {
    const response = await fetch(`https://api.zeta-ai.io${path}`, { method: 'POST', signal: controller.signal });
    return { status: response.status, text: await response.text() };
  } catch (error) {
    return { status: 0, text: error.name };
  }
}

export const inFrame = (fn, ...args) =>
  `(${fn.toString()})(${args.map((arg) => JSON.stringify(arg)).join(', ')})`;

export function readFrameState() {
  const count = (selector) => document.querySelectorAll(selector).length;
  const all = [...document.querySelectorAll('em')];
  const theirs = all.filter((em) => !em.closest('.bg-bubble-user'));
  const mine = all.filter((em) => em.closest('.bg-bubble-user'));
  const marked = theirs.filter((em) => em.hasAttribute('data-zf-first'));
  const sample = marked[0];
  const first = theirs[0];
  return {
    origins: [...location.ancestorOrigins],
    on: document.documentElement.hasAttribute('data-zf-on'),
    pieces: theirs.length,
    marked: marked.length,
    firstSentences: marked.map((em) => em.getAttribute('data-zf-first')),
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

export function readActionOnlyBubble() {
  const bubble = [...document.querySelectorAll('.message-context-menu-trigger')].find((candidate) => {
    const chat = candidate.querySelector('.chat');
    const pieces = [...candidate.querySelectorAll('em')];
    const name = candidate.closest('.flex-row')?.querySelector('span');
    const onlyPieces = pieces.map((em) => em.textContent).join('') === chat?.textContent;
    return Boolean(name) && pieces.length > 0 && onlyPieces;
  });
  if (!bubble) return { found: false };
  const piece = bubble.querySelector('em');
  const name = bubble.closest('.flex-row').querySelector('span');
  return {
    found: true,
    folded: getComputedStyle(piece).fontSize === '0px',
    shown: getComputedStyle(piece, '::before').content,
    bubbleHeight: bubble.getBoundingClientRect().height,
    nameHeight: name.getBoundingClientRect().height,
  };
}

export async function breakContentScript(cdp, frame, extensionName) {
  const contexts = [];
  const warnings = [];
  cdp.on('Runtime.executionContextCreated', (params, sessionId) => {
    if (sessionId === frame.sessionId) contexts.push(params.context);
  });
  cdp.on('Runtime.consoleAPICalled', (params, sessionId) => {
    if (sessionId === frame.sessionId && params.type === 'warning') {
      warnings.push(params.args.map((arg) => String(arg.value)).join(' '));
    }
  });
  await cdp.send('Runtime.enable', {}, frame.sessionId);
  await sleep(300);
  const ours = contexts.find(
    (context) => context.auxData?.type === 'isolated' && context.name === extensionName,
  );
  if (!ours) return { broken: false, warnings };
  await cdp.evaluate(
    { sessionId: frame.sessionId, contextId: ours.id },
    `(() => { Element.prototype.setAttribute = () => { throw new TypeError('broken on purpose'); }; return true; })()`,
  );
  return { broken: true, warnings };
}

export async function readSpokenTexts(cdp, frame) {
  await cdp.send('Accessibility.enable', {}, frame.sessionId);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree', {}, frame.sessionId);
  return nodes
    .filter((node) => node.role?.value === 'StaticText' && !node.ignored)
    .map((node) => node.name?.value ?? '');
}

export function appendLateBubble() {
  const row = document.querySelector('.self-start em[data-zf-first]').closest('.flex-row');
  const copy = row.cloneNode(true);
  for (const node of [copy, ...copy.querySelectorAll('*')]) {
    for (const attribute of [...node.attributes]) {
      if (attribute.name !== 'class') node.removeAttribute(attribute.name);
    }
  }
  copy.id = 'late';
  row.parentElement.appendChild(copy);
}

export function readLateBubble() {
  const em = document.querySelector('#late em');
  const bubble = em.closest('.message-context-menu-trigger');
  return {
    marked: em.hasAttribute('data-zf-first'),
    lastCount: bubble.querySelectorAll('em[data-zf-last]').length,
    bubbleIsNew: document.getElementById('late').contains(bubble),
  };
}

export async function streamLateBubble() {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const em = document.querySelector('#late em');
  const node = em.firstChild;
  const startedFolded = em.hasAttribute('data-zf-first');

  node.nodeValue = '문장이 아직 끝나지 않은';
  await wait(250);
  const foldedMidSentence = em.hasAttribute('data-zf-first');

  node.nodeValue = '문장이 끝났다. 다음 문장이 나오는 중';
  await wait(250);
  return { startedFolded, foldedMidSentence, end: em.getAttribute('data-zf-first') };
}

export async function streamRawBubble() {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const row = document.querySelector('.self-start em[data-zf-first]').closest('.flex-row');
  const copy = row.cloneNode(true);
  for (const node of [copy, ...copy.querySelectorAll('*')]) {
    for (const attribute of [...node.attributes]) {
      if (attribute.name !== 'class') node.removeAttribute(attribute.name);
    }
  }
  copy.id = 'streaming';
  const bubble = copy.querySelector('.message-context-menu-trigger');
  const text = document.createTextNode('');
  bubble.querySelector('.chat').replaceChildren(text);
  row.parentElement.appendChild(copy);

  const full = '*도현이 대본을 집어 든다. 한 장을 넘긴다.* 그럼 처음부터';
  let touched = 0;
  for (const end of [6, 16, 27, full.length]) {
    text.nodeValue = full.slice(0, end);
    await wait(120);
    touched += copy.querySelectorAll('[data-zf-first],[data-zf-last],[data-zf-open],[tabindex]').length;
  }
  return { touched, text: bubble.querySelector('.chat').textContent, nodes: bubble.querySelector('.chat').childNodes.length };
}

export async function finishRawBubble() {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const old = document.querySelector('#streaming .message-context-menu-trigger');
  const done = old.cloneNode(false);
  done.innerHTML =
    '<div class="text-white chat"><p><em class="pr-1">도현이 대본을 집어 든다. 한 장을 넘긴다.</em></p><p>그럼 처음부터</p></div>';
  old.replaceWith(done);
  await wait(250);
  const em = done.querySelector('em');
  return { first: em.getAttribute('data-zf-first'), isNew: done !== old, text: em.textContent };
}

export function removeStreamedBubble() {
  document.getElementById('streaming').remove();
}

export async function pressSecondPieceInScroller() {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const style = document.createElement('style');
  style.textContent =
    '.overflow-y-auto{display:flex;flex-direction:column-reverse;overflow-y:auto;overflow-anchor:none;height:260px}' +
    '.message-context-menu-trigger{max-width:230px}';
  document.head.appendChild(style);

  const bubble = [...document.querySelectorAll('.message-context-menu-trigger')].find(
    (candidate) => candidate.querySelectorAll('em').length === 2,
  );
  const [first, second] = bubble.querySelectorAll('em');
  second.firstChild.nodeValue =
    '그러고는 슬쩍 서윤의 눈치를 살폈다. 아무도 웃지 않았다. 도현은 머쓱하게 대본을 내려놓고 자리에 앉았다.';
  await wait(300);
  bubble.scrollIntoView({ block: 'center' });
  await wait(200);

  const scroller = bubble.closest('.overflow-y-auto');
  const top = (element) => element.getClientRects()[0].top;
  const before = { bubble: top(bubble), first: top(first), second: top(second) };
  const bothFolded = first.hasAttribute('data-zf-first') && second.hasAttribute('data-zf-first');
  second.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 0, clientY: 0 }));
  await wait(400);
  const after = { bubble: top(bubble), first: top(first), second: top(second) };

  const ascent = before.first - before.bubble - (after.first - after.bubble);
  return {
    scrollable: scroller.scrollHeight > scroller.clientHeight,
    bothFolded,
    open: bubble.hasAttribute('data-zf-open'),
    grewAbove: after.second + ascent - after.bubble - (before.second - before.bubble),
    pressedLineMoved: after.second + ascent - before.second,
  };
}

export function removeLateBubble() {
  document.getElementById('late').remove();
}
