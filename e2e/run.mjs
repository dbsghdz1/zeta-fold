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
const TIME_LIMIT_MS = 90000;
const ROOM_URL = 'https://zeta-ai.io/ko/rooms/test';
const OTHER_SITE_URL = 'https://not-zeta.test/';
const ALLOWED_HOSTS = ['zeta-ai.io', 'frame.pingpong.ai', 'not-zeta.test'];
const EXTENSION_NAME = '제타 접어 읽기';
const KNOWN_URLS = ['https://zeta-ai.io', 'https://api.zeta-ai.io/v1/rooms/*'];
const PERMISSIONS = ['storage', 'notifications', 'webRequest'];
const HOST_PERMISSIONS = ['https://api.zeta-ai.io/*', 'https://zeta-ai.io/*'];

const BADGE = 'chrome.action.getBadgeText({})';
const STORED = 'chrome.storage.local.get(null)';
const TOGGLE_CHECKED = 'document.getElementById("fold-toggle").checked';
const SHORTCUT_HINT = 'document.getElementById("shortcut-hint").textContent';
const CLICK_TOGGLE = 'document.getElementById("fold-toggle").click()';
const PRESS_SHORTCUT = "chrome.commands.onCommand.dispatch('toggle-fold')";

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

async function findOurWorker(cdp) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const workers = (await cdp.targets()).filter(
      (target) => target.type === 'service_worker' && target.url.endsWith('/background.js'),
    );
    for (const worker of workers) {
      try {
        const sessionId = await cdp.attach(worker.targetId);
        const name = await cdp.evaluate({ sessionId }, 'chrome.runtime.getManifest().name');
        if (name === EXTENSION_NAME) return { url: worker.url, sessionId };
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

function checkOnlyThreeHostsWereServed(served) {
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
    cdp = await checkSettingsSurviveRestart(cdp, profileDir, served);
    checkOnlyThreeHostsWereServed(served);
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
