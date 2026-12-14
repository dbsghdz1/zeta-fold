import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { connect, launchBrowser, sleep, stopBrowser } from './cdp.mjs';
import {
  FIXTURE_PIECES,
  FOLDED_FIRST_SENTENCES,
  appendLateBubble,
  breakContentScript,
  clickFirstFolded,
  clickTextThenFoldChip,
  inFrame,
  openFakePage,
  openFakeZeta,
  pressEnterThenSpace,
  pressSecondPieceInScroller,
  readActionOnlyBubble,
  readFirstFolded,
  readFrameState,
  readLateBubble,
  readSpokenTexts,
  removeLateBubble,
  serveFakePages,
  streamLateBubble,
  streamRawBubble,
  finishRawBubble,
  removeStreamedBubble,
  requestReply,
  REGENERATE_PATH,
  REPLY_BODY,
  ROOM_TITLE,
  SEND_PATH,
  ZETA_TITLE,
} from './fake-zeta.mjs';

const MISSING_CHROME_MESSAGE =
  'CHROME_FOR_TESTING에 Chrome for Testing 실행 파일의 경로를 넣어 주세요. ' +
  '일반 Chrome은 --load-extension을 막아 쓸 수 없습니다. ' +
  '받는 방법: npx @puppeteer/browsers install chrome@stable';

const CHROME = process.env.CHROME_FOR_TESTING;
if (!CHROME) {
  console.error(MISSING_CHROME_MESSAGE);
  process.exit(2);
}

const DIST = fileURLToPath(new URL('../dist', import.meta.url));
const TIME_LIMIT_MS = 180000;
const ROOM_URL = 'https://zeta-ai.io/ko/rooms/test';
const OTHER_SITE_URL = 'https://not-zeta.test/';
const SECOND_ROOM_URL = 'https://zeta-ai.io/ko/rooms/second';
const ALLOWED_HOSTS = ['zeta-ai.io', 'frame.pingpong.ai', 'not-zeta.test', 'api.zeta-ai.io'];
const EXTENSION_NAME = '제타 단짝';
const KNOWN_URLS = ['https://zeta-ai.io', 'https://api.zeta-ai.io/v1/rooms/*'];
const PERMISSIONS = ['storage', 'notifications', 'webRequest'];
const HOST_PERMISSIONS = ['https://api.zeta-ai.io/*', 'https://zeta-ai.io/*'];

const BADGE = 'chrome.action.getBadgeText({})';
const STORED = 'chrome.storage.local.get(null)';
const TOGGLE_CHECKED = 'document.getElementById("fold-toggle").checked';
const SHORTCUT_HINT = 'document.getElementById("shortcut-hint").textContent';
const CLICK_TOGGLE = 'document.getElementById("fold-toggle").click()';
const PRESS_SHORTCUT = "chrome.commands.onCommand.dispatch('toggle-fold')";
const CLICK_ALERT_TOGGLE = 'document.getElementById("alert-toggle").click()';
const CLICK_ROOM_TITLE_TOGGLE = 'document.getElementById("room-title-toggle").click()';
const ROOM_TITLE_TOGGLE_DISABLED = 'document.getElementById("room-title-toggle").disabled';
const SESSION_STORED = 'chrome.storage.session.get(null)';
const SHOWN_ALERTS = 'chrome.notifications.getAll().then((all) => Object.keys(all))';
const MADE_ALERTS = 'globalThis.__madeAlerts';
const FOCUSED_WINDOWS = 'globalThis.__focusedWindows';
const RECORD_MADE_ALERTS = `(() => {
  if (globalThis.__madeAlerts) return;
  globalThis.__madeAlerts = [];
  globalThis.__focusedWindows = [];
  globalThis.__makeAlertsSlowlyMs = 0;
  const create = chrome.notifications.create.bind(chrome.notifications);
  chrome.notifications.create = async (id, options) => {
    globalThis.__madeAlerts.push({ id, title: options.title, message: options.message });
    if (globalThis.__makeAlertsSlowlyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, globalThis.__makeAlertsSlowlyMs));
    }
    return create(id, options);
  };
  const update = chrome.windows.update.bind(chrome.windows);
  chrome.windows.update = (windowId, info) => {
    if (info.focused) globalThis.__focusedWindows.push(windowId);
    return update(windowId, info);
  };
})()`;
const ALERT_TITLE = '답변이 끝났어요';
const BADGED_TITLE = `● 답변 도착 | ${ZETA_TITLE}`;
const TOOK_ONLY = /^\d+초 걸렸어요$/;
const ROOM_AND_TOOK = new RegExp(`^${ROOM_TITLE}, \\d+초 걸렸어요$`);

const results = [];
let browser = null;

function check(name, ok, detail) {
  results.push({ name, ok });
  const suffix = detail === undefined ? '' : ` ${JSON.stringify(detail)}`;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${suffix}`);
}

function foldsWhatItShould(state) {
  return (
    state.on &&
    state.pieces === FIXTURE_PIECES &&
    JSON.stringify(state.firstSentences) === JSON.stringify(FOLDED_FIRST_SENTENCES)
  );
}

function startBrowser(profileDir) {
  browser = launchBrowser({ executable: CHROME, extensionDir: DIST, profileDir });
  return connect(browser.port);
}

function killBrowserOnTimeLimit() {
  const timer = setTimeout(() => {
    console.log('TIMEOUT');
    if (browser) browser.child.kill('SIGKILL');
    setTimeout(() => process.exit(1), 500);
  }, TIME_LIMIT_MS);
  timer.unref();
}

async function waitFor(read, accept, limitMs = 2000) {
  const started = Date.now();
  for (;;) {
    const value = await read();
    const ms = Date.now() - started;
    if (accept(value)) return { ok: true, ms, value };
    if (ms > limitMs) return { ok: false, ms, value };
    await sleep(100);
  }
}

async function findOurWorker(cdp) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const workers = (await cdp.targets()).filter(
      (target) => target.type === 'service_worker' && target.url.endsWith('/background.js'),
    );
    for (const worker of workers) {
      try {
        const sessionId = await cdp.attach(worker.targetId);
        const name = await cdp.evaluate({ sessionId }, 'chrome.runtime.getManifest().name');
        if (name === EXTENSION_NAME) return { url: worker.url, sessionId, targetId: worker.targetId };
      } catch {
        continue;
      }
    }
    await sleep(200);
  }
  return null;
}

async function openPopup(cdp, worker) {
  const extensionId = worker.url.split('/')[2];
  const { sessionId } = await cdp.openTarget(`chrome-extension://${extensionId}/popup.html`);
  await sleep(700);
  return { sessionId };
}

function checkBundleIsQuiet() {
  const bundle = readdirSync(DIST)
    .filter((file) => file.endsWith('.js'))
    .map((file) => readFileSync(join(DIST, file), 'utf8'))
    .join('\n');
  const forbidden = ['fetch(', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'EventSource', 'importScripts'];
  const network = [...forbidden, 'innerHTML', 'eval('].filter((word) => bundle.includes(word));
  const urls = [...new Set(bundle.match(/https?:\/\/[^'"` )]+/g) || [])];
  check(
    'AC-19 묶은 코드에 요청을 보내는 호출이 없고 주소는 제타의 것뿐이다',
    network.length === 0 && urls.length > 0 && urls.every((url) => KNOWN_URLS.includes(url)),
    { network, urls },
  );
}

async function checkInstall(cdp) {
  const worker = await findOurWorker(cdp);
  check('확장이 설치되고 service worker가 뜬다', worker !== null, worker && worker.url);
  const popup = await openPopup(cdp, worker);
  const ext = (expression) => cdp.evaluate(popup, expression);

  const manifest = await ext('chrome.runtime.getManifest()');
  check(
    '권한은 plan에 적은 것과 같다',
    JSON.stringify(manifest.permissions) === JSON.stringify(PERMISSIONS) &&
      JSON.stringify(manifest.host_permissions) === JSON.stringify(HOST_PERMISSIONS),
    { permissions: manifest.permissions, hosts: manifest.host_permissions },
  );

  const commands = await ext('chrome.commands.getAll()');
  const shortcut = (commands.find((command) => command.name === 'toggle-fold') || {}).shortcut;
  const hint = await ext(SHORTCUT_HINT);
  check(
    '단축키 명령이 등록돼 있고 팝업이 그 단축키를 보여 준다',
    Boolean(shortcut) && hint.includes(shortcut),
    { shortcut, hint },
  );
  return ext;
}

async function checkFreshInstallFoldsNothing(zeta, ext) {
  const state = await zeta.state();
  check(
    'AC-1 처음 설치하면 아무것도 접히지 않는다',
    state.zf === 0 && state.plainFontSize === '15px' && state.origins[0] === 'https://zeta-ai.io',
    { zf: state.zf, origins: state.origins, pieces: state.pieces },
  );
  check(
    'AC-1 처음 설치하면 스위치와 배지가 꺼져 있다',
    (await ext(TOGGLE_CHECKED)) === false && (await ext(BADGE)) === '',
    { stored: await ext(STORED) },
  );
  return { nodes: state.nodes, text: state.text };
}

async function checkTurningOnFolds(zeta, ext, base) {
  await ext(CLICK_TOGGLE);
  await sleep(700);
  const s = await zeta.state();
  check(
    'AC-4 팝업 스위치를 켜면 열려 있는 방이 바로 접힌다',
    foldsWhatItShould(s),
    { pieces: s.pieces, firstSentences: s.firstSentences },
  );
  check('AC-13 내 메시지의 지문은 접히지 않는다', s.mineMarked === 0, { mineMarked: s.mineMarked });
  check(
    'AC-6 문장이 하나뿐인 지문은 접히지 않는다',
    s.marked < s.pieces && s.marked === FOLDED_FIRST_SENTENCES.length,
    { pieces: s.pieces, marked: s.marked },
  );
  check(
    '스타일 파일이 iframe에 들어가 첫 문장과 말줄임표를 그린다',
    s.sampleFontSize === '0px' && s.sampleBeforeSize === '15px' && String(s.sampleBefore).includes('…'),
    { font: s.sampleFontSize, before: s.sampleBefore, beforeSize: s.sampleBeforeSize },
  );
  check(
    '접는 동안 노드 수와 글자 수가 그대로다',
    s.nodes === base.nodes && s.text === base.text,
    { nodes: s.nodes, text: s.text },
  );
  const alone = await zeta.run(readActionOnlyBubble);
  check(
    'AC-12 지문만 있는 말풍선은 이름과 첫 문장을 보이며 남는다',
    alone.found && alone.folded && String(alone.shown).includes('…') && alone.bubbleHeight > 0 && alone.nameHeight > 0,
    alone,
  );
  const stored = await ext(STORED);
  const badge = await ext(BADGE);
  check(
    '켜면 배지가 ON이고 저장소에는 settings만 있다',
    badge === 'ON' && Object.keys(stored).join() === 'settings' && stored.settings.foldEnabled === true,
    { badge, stored },
  );
}

async function checkOpeningAndClosing(zeta) {
  await zeta.run(clickFirstFolded);
  await sleep(300);
  const s = await zeta.state();
  check(
    'AC-7 접힌 지문을 누르면 그 말풍선만 펼쳐진다',
    s.open === 1 && foldsWhatItShould(s),
    { open: s.open },
  );

  const refolded = await zeta.run(clickTextThenFoldChip);
  check(
    'AC-8 펼친 글을 눌러도 그대로이고 「접기」를 누르면 접힌다',
    refolded.afterText === 1 && refolded.afterChip === 0,
    refolded,
  );

  const keys = await zeta.run(pressEnterThenSpace);
  check(
    'AC-16 Tab으로 갈 수 있는 조각을 Enter와 Space로 펴고 접는다',
    keys.openAfterEnter === 1 &&
      keys.openAfterSpace === 0 &&
      keys.tabindex === '0' &&
      keys.focused &&
      keys.prevented.every(Boolean),
    keys,
  );
  check('AC-15의 전제: 제타의 메시지 메뉴를 막는 role을 조각에 붙이지 않는다', keys.role === null, {
    role: keys.role,
  });

  const folded = await zeta.run(readFirstFolded);
  const spoken = await zeta.spokenTexts();
  check(
    'AC-16 화면 읽기 프로그램에는 접힌 지문도 원래 글 전체가 한 번만 드러난다',
    spoken.filter((text) => text === folded.whole).length === 1 &&
      spoken.every((text) => text === folded.whole || !text.startsWith(folded.firstSentence)),
    { firstSentence: folded.firstSentence, spokenCount: spoken.length },
  );
}

async function checkLateAndStreamedBubbles(zeta) {
  await zeta.run(appendLateBubble);
  await sleep(400);
  const late = await zeta.run(readLateBubble);
  check(
    'AC-11 나중에 그려진 말풍선의 지문도 접히고 「접기」 자리는 말풍선에 하나다',
    late.marked && late.lastCount === 1 && late.bubbleIsNew,
    late,
  );

  const streamed = await zeta.run(streamLateBubble);
  check(
    '지문의 글이 바뀌면 표시를 다시 맞춘다. 첫 문장이 끝나고 다음 글이 와야 접힌다',
    streamed.startedFolded && streamed.foldedMidSentence === false && streamed.end === '문장이 끝났다.',
    streamed,
  );
  await zeta.run(removeLateBubble);
  await sleep(250);

  const raw = await zeta.run(streamRawBubble);
  check(
    'AC-9 흉내: 글자 노드 하나로 나오고 있는 말풍선에는 아무것도 붙이지 않는다',
    raw.touched === 0 && raw.nodes === 1 && raw.text === '*도현이 대본을 집어 든다. 한 장을 넘긴다.* 그럼 처음부터',
    raw,
  );
  const finished = await zeta.run(finishRawBubble);
  check(
    'AC-9 흉내: 다 나온 말풍선이 em이 있는 새 요소로 바뀌면 접힌다',
    finished.isNew && finished.first === '도현이 대본을 집어 든다.' && finished.text === '도현이 대본을 집어 든다. 한 장을 넘긴다.',
    finished,
  );
  await zeta.run(removeStreamedBubble);
  await sleep(250);
}

async function checkNonZetaPageIsUntouched(cdp) {
  const other = await openFakeZeta(cdp, OTHER_SITE_URL);
  const state = other ? await cdp.evaluate(other, inFrame(readFrameState)) : null;
  check(
    '제타가 아닌 페이지에 든 같은 iframe은 건드리지 않는다',
    state !== null && state.zf === 0 && state.origins[0] === 'https://not-zeta.test',
    state && { origins: state.origins, zf: state.zf },
  );
}

async function checkPressedLineStaysPut(cdp) {
  const frame = await openFakeZeta(cdp, ROOM_URL);
  const pressed = await cdp.evaluate(frame, inFrame(pressSecondPieceInScroller));
  check(
    'AC-14 조각이 둘인 말풍선에서 아래 조각을 눌러도 누른 줄이 제자리에 있다',
    pressed.scrollable &&
      pressed.bothFolded &&
      pressed.open &&
      pressed.grewAbove > 10 &&
      Math.abs(pressed.pressedLineMoved) < 1,
    pressed,
  );
}

async function checkFailureLeavesZetaClean(cdp) {
  const frame = await openFakeZeta(cdp, ROOM_URL);
  const before = await cdp.evaluate(frame, inFrame(readFrameState));
  const { broken, warnings } = await breakContentScript(cdp, frame, EXTENSION_NAME);
  await cdp.evaluate(frame, inFrame(appendLateBubble));
  await sleep(500);
  const after = await cdp.evaluate(frame, inFrame(readFrameState));
  check(
    'AC-18 확장 코드에서 오류가 나면 붙인 것을 모두 떼고 멈춘다',
    broken && before.marked > 0 && after.zf === 0 && after.plainFontSize === '15px',
    { broken, markedBefore: before.marked, zfAfter: after.zf, font: after.plainFontSize },
  );
  check(
    'AC-19 오류 로그에는 오류의 이름만 남는다',
    warnings.length === 1 && warnings[0] === 'zeta-fold stopped: TypeError',
    { warnings },
  );
}

async function checkShortcutToggles(cdp, zeta, ext, base) {
  const worker = await findOurWorker(cdp);
  const dispatched = await cdp.evaluate(
    worker,
    `(() => { try { ${PRESS_SHORTCUT}; return 'dispatched'; } catch (e) { return String(e); } })()`,
  );
  await sleep(800);
  let s = await zeta.state();
  const off = {
    dispatched,
    stored: await ext(STORED),
    badge: await ext(BADGE),
    zf: s.zf,
    toggle: await ext(TOGGLE_CHECKED),
  };
  check(
    'AC-3 단축키 명령을 받으면 꺼지고 붙인 속성이 0개가 된다',
    off.stored.settings.foldEnabled === false &&
      off.badge === '' &&
      off.zf === 0 &&
      off.toggle === false &&
      s.nodes === base.nodes &&
      s.text === base.text,
    off,
  );

  await cdp.evaluate(await findOurWorker(cdp), PRESS_SHORTCUT);
  await sleep(800);
  s = await zeta.state();
  check(
    'AC-2 단축키 명령을 다시 받으면 켜지고 배지와 팝업 스위치가 따라온다',
    foldsWhatItShould(s) && (await ext(BADGE)) === 'ON' && (await ext(TOGGLE_CHECKED)) === true,
    { marked: s.marked },
  );
}

async function checkSettingsSurviveRestart(cdp, profileDir, served) {
  cdp.close();
  await stopBrowser(browser.child);
  await sleep(800);
  const reopened = await startBrowser(profileDir);
  serveFakePages(reopened, served);

  const room = await openFakeZeta(reopened, ROOM_URL);
  const state = room ? await reopened.evaluate(room, inFrame(readFrameState)) : null;
  const worker = await findOurWorker(reopened);
  const popup = await openPopup(reopened, worker);
  const badge = await reopened.evaluate(popup, BADGE);
  const toggle = await reopened.evaluate(popup, TOGGLE_CHECKED);
  check(
    'AC-5 브라우저를 닫았다 열어도 켜진 채로 방이 접혀 열린다',
    state !== null && foldsWhatItShould(state) && badge === 'ON' && toggle === true,
    state && { marked: state.marked, badge },
  );
  return reopened;
}

async function checkReplyAlerts(cdp, ext) {
  const worker = await findOurWorker(cdp);
  const sw = (expression) => cdp.evaluate(worker, expression);
  await sw(RECORD_MADE_ALERTS);
  const room = await openFakePage(cdp, ROOM_URL);
  const away = await openFakePage(cdp, OTHER_SITE_URL);

  const title = (page = room) => cdp.evaluate(page, 'document.title');
  const ask = (page, path, abortAfterMs = 0) => cdp.evaluate(page, inFrame(requestReply, path, abortAfterMs));
  const made = () => sw(MADE_ALERTS);
  const shown = () => sw(SHOWN_ALERTS);
  const tabIdOf = (id) => Number(id.split(':')[1]);
  const isActive = (id) => sw(`chrome.tabs.get(${tabIdOf(id)}).then((tab) => tab.active)`);
  const pressAlert = (id) => sw(`chrome.notifications.onClicked.dispatch(${JSON.stringify(id)})`);
  const lookAt = async (page) => {
    await cdp.send('Page.bringToFront', {}, page.sessionId);
    await sleep(300);
  };
  const comeBack = async () => {
    await cdp.send('Page.bringToFront', {}, room.sessionId);
    return waitFor(
      async () => ({ title: await title(), shown: await shown() }),
      (now) => now.title === ZETA_TITLE && now.shown.length === 0,
      2500,
    );
  };

  const view = await cdp.evaluate(room, '[document.visibilityState, document.hasFocus()]');
  const reply = await ask(room, SEND_PATH);
  const first = await waitFor(made, (list) => list.length === 1);
  const badged = await waitFor(title, (now) => now === BADGED_TITLE);
  const firstAlert = first.value[0] || {};
  check(
    'AC-1 다른 탭을 보는 동안 답변이 끝나면 2초 안에 알림이 하나 뜬다. 본문은 방 제목과 걸린 시간이다',
    view[0] === 'hidden' &&
      first.ok &&
      firstAlert.title === ALERT_TITLE &&
      ROOM_AND_TOOK.test(firstAlert.message) &&
      (await shown()).length === 1,
    { view, ms: first.ms, alert: firstAlert, shown: await shown() },
  );
  check('AC-2 탭 제목 앞에 표시가 붙는다', badged.ok, { title: badged.value });
  check(
    'AC-11 확장이 켜져 있어도 페이지가 받은 응답은 그대로다',
    reply.status === 200 && reply.text === REPLY_BODY,
    reply,
  );
  const local = await sw(STORED);
  const session = await sw(SESSION_STORED);
  check(
    'AC-12 답변이 끝난 뒤 저장소에는 설정만 있다',
    Object.keys(local).join() === 'settings' && Object.keys(session).length === 0,
    { local, session },
  );

  const back = await comeBack();
  check('AC-5 제타 탭으로 돌아오면 탭 제목이 돌아가고 알림이 닫힌다', back.ok, { ms: back.ms, ...back.value });

  await ask(room, SEND_PATH);
  await sleep(700);
  check(
    'AC-3 보고 있을 때 답변이 끝나면 알림이 뜨지 않고 탭 제목이 그대로다',
    (await made()).length === 1 && (await shown()).length === 0 && (await title()) === ZETA_TITLE,
    { made: (await made()).length, title: await title() },
  );

  await lookAt(away);
  await ask(room, REGENERATE_PATH);
  const second = await waitFor(made, (list) => list.length === 2);
  const secondAlert = second.value[1] || {};
  check(
    'AC-6 재생성한 답변이 끝나도 알림이 뜨고 탭 제목에 표시가 붙는다',
    second.ok && ROOM_AND_TOOK.test(secondAlert.message) && (await title()) === BADGED_TITLE,
    { alert: secondAlert, title: await title() },
  );

  await pressAlert(secondAlert.id);
  const pressed = await waitFor(
    async () => ({ active: await isActive(secondAlert.id), shown: await shown() }),
    (now) => now.active && now.shown.length === 0,
  );
  const roomWindow = await sw(`chrome.tabs.get(${tabIdOf(secondAlert.id)}).then((tab) => tab.windowId)`);
  const focusedWindows = await sw(FOCUSED_WINDOWS);
  check(
    'AC-4 흉내: 알림을 누르면 그 탭이 활성 탭이 되고, 그 창을 앞으로 옮기라고 하고, 알림이 닫힌다',
    pressed.ok && focusedWindows.includes(roomWindow),
    { ...pressed.value, roomWindow, focusedWindows, title: await title() },
  );
  await comeBack();

  await lookAt(away);
  await ext(CLICK_ALERT_TOGGLE);
  await sleep(400);
  const roomTitleLocked = await ext(ROOM_TITLE_TOGGLE_DISABLED);
  await ask(room, SEND_PATH);
  await sleep(700);
  check(
    'AC-7 알림을 끄면 보고 있지 않아도 알림이 뜨지 않고 탭 제목이 그대로다',
    roomTitleLocked && (await made()).length === 2 && (await title()) === ZETA_TITLE,
    { roomTitleLocked, made: (await made()).length, title: await title() },
  );
  await ext(CLICK_ALERT_TOGGLE);
  await sleep(400);

  await ext(CLICK_ROOM_TITLE_TOGGLE);
  await sleep(400);
  await ask(room, SEND_PATH);
  const third = await waitFor(made, (list) => list.length === 3);
  const thirdAlert = third.value[2] || {};
  check(
    'AC-8 방 제목 표시를 끄면 본문에 걸린 시간만 있다',
    third.ok && thirdAlert.title === ALERT_TITLE && TOOK_ONLY.test(thirdAlert.message),
    { alert: thirdAlert },
  );
  await ext(CLICK_ROOM_TITLE_TOGGLE);
  await sleep(400);
  await comeBack();

  await lookAt(away);
  const limited = await ask(room, `${SEND_PATH}?end=limit`);
  const dropped = await ask(room, `${SEND_PATH}?end=drop`);
  const cancelled = await ask(room, `${SEND_PATH}?takes=4000`, 300);
  await sleep(1600);
  const leftover = await sw(SESSION_STORED);
  check(
    'AC-10 오류 응답, 끊긴 연결, 취소한 요청은 알리지 않고 적어 둔 시각도 지운다',
    limited.status === 429 &&
      dropped.status === 0 &&
      cancelled.text === 'AbortError' &&
      (await made()).length === 3 &&
      (await title()) === ZETA_TITLE &&
      Object.keys(leftover).length === 0,
    { limited: limited.status, dropped, cancelled, made: (await made()).length, leftover },
  );

  const secondRoom = await openFakePage(cdp, SECOND_ROOM_URL);
  await lookAt(away);
  await ask(room, SEND_PATH);
  await ask(secondRoom, SEND_PATH);
  const both = await waitFor(shown, (ids) => ids.length === 2);
  const [firstRoomAlert, secondRoomAlert] = (await made()).slice(-2);
  await pressAlert(secondRoomAlert.id);
  const picked = await waitFor(
    async () => ({ active: await isActive(secondRoomAlert.id), shown: await shown() }),
    (now) => now.active && now.shown.length === 1 && now.shown[0] === firstRoomAlert.id,
  );
  check(
    'AC-9 탭 둘에서 답변이 끝나면 알림이 탭마다 하나씩 뜨고, 누른 알림의 탭으로 간다',
    both.ok && firstRoomAlert.id !== secondRoomAlert.id && picked.ok,
    { ids: [firstRoomAlert.id, secondRoomAlert.id], ...picked.value },
  );
  const cleared = await comeBack();
  check('두 번째 방을 본 뒤 첫 번째 방으로 돌아와도 표시와 알림이 정리된다', cleared.ok, cleared.value);

  await lookAt(away);
  await sw('globalThis.__makeAlertsSlowlyMs = 700');
  const madeBefore = (await made()).length;
  await ask(room, SEND_PATH);
  const beingMade = await waitFor(made, (list) => list.length === madeBefore + 1);
  await cdp.send('Page.bringToFront', {}, room.sessionId);
  await sleep(1800);
  await sw('globalThis.__makeAlertsSlowlyMs = 0');
  check(
    'AC-5 알림이 만들어지는 사이에 돌아와도 알림이 남지 않는다',
    beingMade.ok && (await shown()).length === 0 && (await title()) === ZETA_TITLE,
    { shown: await shown(), title: await title() },
  );

  await lookAt(away);
  await ask(room, SEND_PATH);
  const beforeReload = await waitFor(shown, (ids) => ids.length === 1);
  await cdp.send('Page.reload', {}, room.sessionId);
  await cdp.send('Page.bringToFront', {}, room.sessionId);
  const afterReload = await waitFor(
    async () => ({ title: await title(), shown: await shown() }),
    (now) => now.title === ZETA_TITLE && now.shown.length === 0,
    4000,
  );
  check(
    'AC-5 알림이 떠 있는 탭을 새로 고치고 보고 있으면 알림이 닫힌다',
    beforeReload.ok && afterReload.ok,
    { before: beforeReload.value, ms: afterReload.ms, ...afterReload.value },
  );

  await lookAt(away);
  const longReply = ask(room, `${SEND_PATH}?takes=4000`);
  const noted = await waitFor(() => sw(SESSION_STORED), (stored) => Object.keys(stored).length === 1);
  await cdp.send('Target.closeTarget', { targetId: worker.targetId }).catch(() => undefined);
  const stopped = await waitFor(
    async () => (await cdp.targets()).some((target) => target.targetId === worker.targetId),
    (alive) => alive === false,
  );
  const longResult = await longReply;
  const revived = await findOurWorker(cdp);
  const startedAfresh = await cdp.evaluate(revived, `typeof ${MADE_ALERTS} === 'undefined'`);
  const afterRevival = await waitFor(
    async () => ({
      shown: await cdp.evaluate(revived, SHOWN_ALERTS),
      session: await cdp.evaluate(revived, SESSION_STORED),
      title: await title(),
    }),
    (now) => now.shown.length === 1 && Object.keys(now.session).length === 0 && now.title === BADGED_TITLE,
    4000,
  );
  check(
    'service worker가 답변 도중에 내려가도 답변이 끝나면 다시 떠서 알린다',
    noted.ok &&
      stopped.ok &&
      longResult.status === 200 &&
      startedAfresh &&
      afterRevival.ok,
    { noted: noted.value, stopped: stopped.ok, startedAfresh, ...afterRevival.value },
  );
}

function checkOnlyFakeHostsWereServed(served) {
  const hosts = [...new Set(served.map((entry) => entry.split('/')[0]))];
  check(
    '시험에 쓴 주소',
    hosts.length > 0 && hosts.every((host) => ALLOWED_HOSTS.includes(host)),
    [...new Set(served)],
  );
}

async function openRoom(cdp) {
  const frame = await openFakeZeta(cdp, ROOM_URL);
  check('제타 페이지 안의 채팅 iframe에 붙었다', frame !== null, frame && frame.how);
  return {
    state: () => cdp.evaluate(frame, inFrame(readFrameState)),
    run: (fn, ...args) => cdp.evaluate(frame, inFrame(fn, ...args)),
    spokenTexts: () => readSpokenTexts(cdp, frame),
  };
}

async function runChecks(profileDir) {
  let cdp = await startBrowser(profileDir);
  const served = [];
  serveFakePages(cdp, served);
  console.log(`BROWSER ${cdp.version}`);
  try {
    checkBundleIsQuiet();
    const ext = await checkInstall(cdp);
    const zeta = await openRoom(cdp);
    const base = await checkFreshInstallFoldsNothing(zeta, ext);
    await checkTurningOnFolds(zeta, ext, base);
    await checkOpeningAndClosing(zeta);
    await checkLateAndStreamedBubbles(zeta);
    await checkNonZetaPageIsUntouched(cdp);
    await checkPressedLineStaysPut(cdp);
    await checkFailureLeavesZetaClean(cdp);
    await checkShortcutToggles(cdp, zeta, ext, base);
    await checkReplyAlerts(cdp, ext);
    cdp = await checkSettingsSurviveRestart(cdp, profileDir, served);
    checkOnlyFakeHostsWereServed(served);
  } catch (error) {
    check('시험이 끝까지 돈다', false, String((error && error.stack) || error).slice(0, 500));
  } finally {
    cdp.close();
  }
}

async function main() {
  killBrowserOnTimeLimit();
  const profileDir = mkdtempSync(join(tmpdir(), 'zeta-fold-e2e-'));
  try {
    await runChecks(profileDir);
  } finally {
    if (browser) await stopBrowser(browser.child);
    rmSync(profileDir, { recursive: true, force: true });
  }
  const passed = results.filter((result) => result.ok).length;
  console.log(`SUMMARY ${passed}/${results.length}`);
  process.exit(passed === results.length ? 0 : 1);
}

await main();
