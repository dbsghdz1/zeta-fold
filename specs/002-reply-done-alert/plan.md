# plan 002: 답변 완료 알림

상태: 확정. 2026-12-12에 쓴 것을 2026-12-13에 다시 썼고 같은 날 사람이 확정했다. 확정 뒤에 바뀐 것은 맨 아래 「확정 뒤에 바뀐 것」에 적는다. 이전 초안은 커밋 `1c34b24`에 있다.
spec: [spec.md](spec.md)

## 관측한 사실

2026-12-12에 제타 웹에서 직접 확인했다. 자세한 기록은 [docs/research.md](../../docs/research.md)의 「스트림 형식」에 있다.

- 답변 요청은 메인 페이지 `zeta-ai.io`에서 `fetch`로 나간다. 채팅 화면은 출처가 다른 iframe `frame.pingpong.ai` 안에 있다.
- 보내기는 `POST /v1/rooms/<방 ID>/messages/stream`, 재생성은 `POST /v1/rooms/<방 ID>/messages/<메시지 ID>/candidates/stream`이다. 호스트는 `api.zeta-ai.io`다.
- 응답은 `text/event-stream`이다. `IN_PROGRESS` 이벤트가 0.5초 간격으로 오고, 마지막에 `CHAT_COMPLETE`나 `CANDIDATE_COMPLETE`가 한 번 온다.
- 탭 제목은 항상 「제타」이고, 스크립트로 바꾼 제목은 유지됐다.
- 방 제목은 메인 페이지 헤더의 `button[aria-label="Open plot profile"]`에 글자로 있다.

2026-12-13에 12일의 측정 원자료 106건을 다시 셌다. 보내기 90건, 재생성 16건이다.

- 106건 모두 응답이 정상으로 닫혔고 마지막 이벤트가 완료 이벤트였다. 완료 이벤트 없이 닫힌 것은 0건이었다.
- 응답은 마지막 조각 바로 뒤에 닫혔다. 첫 조각부터 0.5초 간격으로 온 조각 수로 셈한 끝과 응답이 실제로 닫힌 때의 차이는 가장 클 때 1.8초였다.
- 답변이 나오는 동안 보내기 버튼과 추천 답변 버튼은 꺼져 있었다. 130번 본 가운데 117번이 그랬다.

2026-12-13에 `chrome.webRequest`가 스트림 응답의 끝을 알려 주는지 시험했다. 조건은 Chrome for Testing 151, 내 컴퓨터에 띄운 시험 서버, 시험용 Manifest V3 확장이다. 제타 서버에는 닿지 않았다.

| 상황 | 확장이 받은 것 |
|---|---|
| 3초짜리 스트림이 완료 이벤트로 끝났다 | `onCompleted`, 상태 200. 페이지가 끝을 읽은 때와 같은 때였다 |
| 완료 이벤트 없이 서버가 응답을 정상으로 닫았다 | `onCompleted`, 상태 200. 위와 구분되지 않는다 |
| 서버가 도중에 연결을 끊었다 | `onErrorOccurred`, `net::ERR_INCOMPLETE_CHUNKED_ENCODING` |
| 오류 응답 429가 왔다 | `onCompleted`, 상태 429 |
| 페이지가 요청을 취소했다 | `onErrorOccurred`, `net::ERR_FAILED` |
| 45초짜리 스트림 | 도중에 service worker가 내려갔고 `onCompleted`가 다시 띄웠다. `chrome.storage.session`에 적어 둔 시작 시각으로 걸린 시간 45,083ms를 계산했다 |

- 이벤트에는 요청을 보낸 탭의 번호가 들어 있었다.
- 요청을 보낸 페이지의 호스트 권한도 있어야 이벤트가 온다. 페이지와 요청 주소의 호스트를 다르게 두고 확장 둘을 함께 올렸다. 요청 주소의 호스트 권한만 가진 확장은 이벤트를 하나도 받지 못했고, 두 호스트의 권한을 모두 가진 확장은 받았다.
- 창을 띄우지 않고 실행한 브라우저에서도 `chrome.notifications.create`로 만든 알림이 `chrome.notifications.getAll`에 나왔다. 통합 시험에서 알림을 이것으로 확인할 수 있다.
- `tabs` 권한 없이 `chrome.tabs.get`으로 탭이 활성인지, `chrome.windows.get`으로 창에 포커스가 있는지 읽혔다.

2026-12-13에 실제 제타의 방 페이지 하나에서 묶은 `dist/page.js`를 돌려 봤다. 조건은 macOS, Chromium 159 기반 브라우저다. 읽기만 했고 메시지는 보내지 않았다. `chrome`은 흉내 낸 것을 넘겼고, 보고 있지 않은 상태는 `document.hasFocus`를 잠깐 바꿔 만들었다.

- 탭 제목은 「제타」였고, 헤더의 버튼에서 방 제목이 읽혔다.
- 보고 있지 않은 상태에서 답변이 끝났다는 메시지를 주자 알리기로 답했고 탭 제목에 표시가 붙었다. 3.5초 동안 제목이 바뀐 것은 확장이 붙인 한 번뿐이었다. 제타가 제목을 다시 쓰지 않았다.
- 보고 있는 상태로 돌리자 1.6초 안에 제목이 「제타」로 돌아갔고 `ReplySeen`이 한 번 나갔다.
- 채팅 입력 칸을 눌러 포커스를 iframe 안에 두어도 최상위 문서의 `document.hasFocus()`는 참이었다. 그때 최상위 창에는 `focus`가 아니라 `blur` 이벤트가 왔다. 포커스 이벤트만으로는 돌아온 것을 알 수 없다.

2026-12-13 20:47에서 20:53에 사람이 확장을 올린 브라우저에서 실제 답변을 받았다. 조건은 macOS, Chromium 159 기반 브라우저, 무료 zeta 모델, 방 하나, 메시지 1개와 재생성 1번이다. 자세한 것은 [checks.md](checks.md)에 있다.

- 확장은 실제 보내기 요청과 재생성 요청을 각각 그 종류로 알아보고 적어 두었다. 보내기는 누른 지 0.3초 뒤의 읽기에 이미 있었다.
- 응답이 닫힌 때와 화면에서 답변이 다 나온 때는 0.5초쯤인 읽는 간격 안에서 같았다. 답변은 38.8초와 39.9초가 걸렸다.
- 실제로 가려진 탭에서 재생성한 답변이 끝나자 알림이 만들어졌고 탭 제목에 표시가 붙었다. 돌아온 지 0.5초 뒤에는 둘 다 정리돼 있었다.
- 브라우저 자동화 도구가 연 탭은 다른 탭을 앞에 두어도 보이고 포커스가 있는 것으로 읽혔다. 그 탭에서 보낸 메시지의 답변이 끝났을 때는 알리지 않았다.
- macOS의 기록으로는 재생성 버튼을 누른 지 39.5초 뒤에 알림이 운영체제에 전달됐고, 돌아온 때에 지워졌다. 그때는 배너가 뜨지 않았다. 알림 센터가 이 알림을 보여 줄 곳 없이 적었다. 사람이 시스템 설정의 알림에서 이 브라우저 항목을 본 뒤인 21:07에는 배너가 떴고, 사람이 누르자 브라우저가 앞으로 오고 알림이 지워졌다.

2026-12-13에 실제 방에서 답변을 받으며 본 것은 [001의 plan](../001-fold-narration/plan.md) 「관측한 사실」에 있다. 채팅 iframe 안에서는 나오고 있는 말풍선이 글자 노드 하나로 그려진다.

## 구조

```mermaid
flowchart LR
  subgraph tab["zeta-ai.io 탭"]
    page["page<br/>content script<br/>알릴지 정하고 탭 제목에 표시한다"]
  end
  bg["background<br/>service worker<br/>답변 요청의 끝을 듣고 알림을 만든다"]
  popup["popup<br/>설정 화면"]
  store[("chrome.storage.local")]
  session[("chrome.storage.session")]
  bg -- "ReplyEnded" --> page
  page -- "AlertDecision, ReplySeen" --> bg
  bg -- "PendingReply" --> session
  popup -- "Settings" --> store
  store -- "Settings" --> page
```

1. background가 `chrome.webRequest.onBeforeRequest`로 답변 요청의 시작을 듣고, 시작 시각을 `chrome.storage.session`에 요청 ID로 적는다.
2. `onCompleted`가 상태 200으로 오면 걸린 시간을 계산해 그 탭의 page에 `ReplyEnded`를 보낸다. 다른 상태와 `onErrorOccurred`에서는 적어 둔 것만 지운다.
3. page가 보고 있는지와 설정으로 알릴지 정한다. 알리기로 하면 탭 제목에 표시를 붙이고, 방 제목과 함께 `AlertDecision`으로 답한다.
4. background가 답을 받아 알림을 만든다.
5. 사용자가 탭으로 돌아오면 page가 표시를 떼고 `ReplySeen`을 보낸다. background가 그 탭의 알림을 닫는다. 페이지가 새로 열린 뒤 처음 보고 있을 때에도 `ReplySeen`을 한 번 보낸다. 새로 고치기 전에 떠 있던 알림을 닫기 위해서다.
6. 알림을 누르면 background가 그 탭과 창을 앞으로 옮기고 알림을 닫는다.

확장은 제타의 요청과 응답을 읽지도 바꾸지도 않는다. 요청이 시작되고 끝났다는 것만 브라우저에게서 듣는다.

## 모듈 경계

001의 모듈은 그대로 둔다. 더하거나 고치는 것만 적는다.

| 모듈 | 실행 위치 | 하는 일 | 모르는 것 |
|---|---|---|---|
| `src/zeta/reply-request.ts` | 어디서나 | 요청의 주소와 방식이 답변 요청인지 가린다. 제타 API 주소의 모양을 아는 유일한 곳이다 | 브라우저, 알림 |
| `src/zeta/page-dom.ts` | zeta-ai.io 탭 | 메인 페이지에서 방 제목을 읽는다. 메인 페이지의 구조를 아는 유일한 곳이다 | 채팅 iframe 안, 알림 |
| `src/core/reply-outcome.ts` | 어디서나 | 요청이 끝난 상태로 답변이 끝났는지 가리고, 걸린 시간을 계산한다 | 제타, 브라우저 |
| `src/core/messages.ts` | 어디서나 | 경계를 넘어온 값을 계약의 타입으로 읽는다. 저장소 키와 알림 ID를 만들고 푼다 | 브라우저 |
| `src/core/alert-policy.ts` | 어디서나 | 보고 있는지와 설정으로 알릴지 정하고 알림 문구를 만든다 | 브라우저 |
| `src/core/title-badge.ts` | 어디서나 | 제목 문자열에 표시를 붙이고 뗀다 | 브라우저 |
| `src/core/settings.ts` | 어디서나 | 고친다. 알림 설정 둘을 더하고, 값마다 따로 기본값을 쓴다 | 브라우저 |
| `src/background/settings-store.ts` | service worker | 저장소에서 설정을 읽는다. 001의 background에 있던 것을 옮긴다 | 요청, 알림 |
| `src/background/replies.ts` | service worker | 요청의 시작과 끝을 듣고 page에 알린다 | 제타 페이지의 구조 |
| `src/background/alerts.ts` | service worker | 알림을 만들고 닫는다. 누르면 탭과 창을 앞으로 옮긴다 | 요청 |
| `src/page` | content script, zeta-ai.io의 최상위 문서 | 알릴지 정하고, 탭 제목을 바꾸고, 돌아오면 정리한다 | 요청, 알림 만들기 |
| `src/popup` | 팝업 | 고친다. 지문 접기 스위치 아래에 알림 스위치 둘을 더한다 | 나머지 전부 |
| `src/shared/contracts.ts` | 어디서나 | 고친다. 아래 계약을 더한다 | 구현 |

## 계약

```ts
export interface Settings {
  foldEnabled: boolean;
  alertEnabled: boolean;
  alertShowsRoomTitle: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  foldEnabled: false,
  alertEnabled: true,
  alertShowsRoomTitle: true,
};

export type ReplyKind = 'send' | 'regenerate';

export interface ReplyEnded {
  type: 'reply-ended';
  kind: ReplyKind;
  durationMs: number | null;
}

export interface AlertDecision {
  alert: boolean;
  roomTitle: string | null;
}

export interface ReplySeen {
  type: 'reply-seen';
}

export interface PendingReply {
  kind: ReplyKind;
  startedAt: number;
}

export const PENDING_REPLY_PREFIX = 'reply:';
export const REPLY_NOTIFICATION_PREFIX = 'reply-done:';
```

- `ReplyEnded`는 background가 `chrome.tabs.sendMessage`로 그 탭의 최상위 문서에 보낸다. page는 `AlertDecision`으로 답한다. 답이 없으면 알리지 않는다. 확장을 설치한 뒤 새로 고치지 않은 탭이 그렇다.
- `ReplySeen`은 page가 `chrome.runtime.sendMessage`로 보낸다. background는 탭 번호를 메시지가 아니라 `sender.tab.id`에서 읽는다.
- `PendingReply`는 `chrome.storage.session`의 `reply:<요청 ID>` 키에 둔다. 요청이 끝나면 지운다.
- 알림 ID는 `reply-done:<탭 번호>`다. 탭마다 알림은 하나다.
- `Settings`는 001과 같은 `settings` 키에 둔다. 값마다 따로 읽어서, 001에서 저장된 `{ foldEnabled: true }`는 접기 값을 지키고 알림 값만 기본값을 받는다.
- `durationMs`가 `null`인 것은 시작 시각을 읽지 못한 경우다. 그때는 걸린 시간 없이 알린다.
- 답변 글은 어느 계약에도 없다. 확장은 응답의 내용을 읽지 않는다.

## core 함수

```ts
export function matchReplyRequest(url: string, method: string): ReplyKind | null;

export function replyCompleted(statusCode: number): boolean;
export function elapsedMs(startedAt: number | undefined, endedAt: number): number | null;

export interface ViewState {
  visible: boolean;
  focused: boolean;
}
export function shouldAlert(view: ViewState, settings: Settings): boolean;
export function formatAlert(
  roomTitle: string | null,
  durationMs: number | null,
  settings: Settings,
): { title: string; message: string };

export function addBadge(title: string): string;
export function removeBadge(title: string): string;
export function hasBadge(title: string): boolean;

export function parseReplyEnded(raw: unknown): ReplyEnded | null;
export function isReplySeen(raw: unknown): raw is ReplySeen;
export function parseAlertDecision(raw: unknown): AlertDecision | null;
export function parsePendingReply(raw: unknown): PendingReply | null;
export function pendingReplyKey(requestId: string): string;
export function replyNotificationId(tabId: number): string;
export function tabIdOfReplyNotification(id: string): number | null;
```

- `matchReplyRequest`는 방식이 `POST`이고 호스트가 `api.zeta-ai.io`이고 경로가 관측한 두 모양 가운데 하나일 때만 종류를 돌려준다. 깨진 주소에도 오류를 던지지 않고 `null`을 돌려준다.
- `replyCompleted`는 상태가 200일 때만 참이다.
- `shouldAlert`는 알림이 켜져 있고, 탭이 보이지 않거나 창에 포커스가 없을 때 참이다.
- `formatAlert`의 제목은 늘 「답변이 끝났어요」다. 본문은 「방 제목, 31초 걸렸어요」다. 방 제목이 `null`이거나 방 제목 표시가 꺼져 있으면 걸린 시간만 넣는다. 걸린 시간도 없으면 본문은 「제타 탭에서 확인해 보세요」다. 알림은 본문이 있어야 만들어지기 때문이다. 60초부터는 「1분 12초」처럼 쓴다. 방 제목이 30자를 넘으면 자르고 말줄임표를 붙인다.
- `parse`로 시작하는 함수는 모양이 다르면 `null`을 돌려준다. 메시지와 저장소에서 읽은 값은 이 함수들을 거쳐서만 쓴다.
- `addBadge`는 이미 표시가 있으면 그대로 돌려준다. `removeBadge`는 표시가 없으면 그대로 돌려준다.

## 상태가 사는 곳

| 상태 | 사는 곳 | 이유 |
|---|---|---|
| 진행 중인 요청의 시작 시각 | `chrome.storage.session`, 요청마다 | 답변은 30초를 넘기는 일이 많고 service worker는 그 사이에 내려간다. 시험에서 45초짜리 요청 도중에 내려갔다 |
| 알림과 탭의 연결 | 알림 ID 문자열 | 같은 이유로 메모리에 두지 않는다 |
| 탭 제목에 표시를 붙였는지 | page, 탭마다 메모리 | 돌아왔을 때 떼는 곳이 page다. 페이지를 새로 열면 제목도 처음으로 돌아간다. 표시가 붙어 있는 동안에는 1초마다 보고 있는지 확인한다. 채팅 iframe을 눌러 돌아오면 최상위 문서에 포커스 이벤트가 오지 않을 수 있어서다 |
| 만들고 있는 알림 | background의 메모리, 만드는 동안만 | 알림을 만드는 사이에 사용자가 돌아오면 닫기가 만들기보다 먼저 처리되어 알림이 남는다. 닫기가 만들기를 기다리게 한다 |
| 설정 | `chrome.storage.local` | 001과 같다 |

## 기술 선택

| 결정 | 고른 것 | 이유 | 버린 대안 |
|---|---|---|---|
| 완료를 아는 방법 | `chrome.webRequest`로 답변 요청의 끝을 듣는다 | 제타 페이지의 코드를 건드리지 않는다. 확장이 실패해도 제타의 요청과 응답은 그대로다. 답변 글이 확장을 지나가지 않는다. 원자료 106건에서 응답이 정상으로 닫힌 것과 완료 이벤트를 받은 것이 모두 같았다 | MAIN world에서 `fetch` 감싸기: 완료 이벤트를 사실로 받는다. 그 대신 제타가 쓰는 함수를 바꿔 끼우고, 제타를 깨뜨리지 않는다는 원칙을 코드의 조심성에 맡긴다. 스트림 파서와 추적기도 든다. 채팅 iframe의 DOM 관찰: 나오는 중인 말풍선이 사라지는 것으로 추정해야 하고 취소와 완료를 가를 수 없다 |
| 알릴지 정하는 곳 | page | 보고 있는지는 문서가 안다. `document.visibilityState`와 `document.hasFocus()`를 쓴다. 탭 제목을 바꾸는 곳과 같아서 판단과 표시가 한곳에 있다 | background에서 `chrome.tabs`와 `chrome.windows`로 판단: 시험에서 값은 읽혔다. 판단과 표시가 두 곳으로 갈린다 |
| 알림 | service worker의 `chrome.notifications` | 확장 이름으로 뜬다. 탭이 뒤에 있어도 동작한다 | 페이지의 Notification API: 제타 사이트 이름으로 권한 창이 떠서 제타의 요청으로 오해한다 |
| 권한 | `notifications`, `webRequest`, 호스트 권한 `https://api.zeta-ai.io/*`와 `https://zeta-ai.io/*`, content script 대상 `https://zeta-ai.io/*`를 더한다 | `webRequest`는 요청을 보기만 하고 막거나 고치지 않는다. 요청 주소와 요청을 보낸 페이지의 호스트 권한이 모두 있어야 이벤트가 온다. `tabs` 권한은 필요 없다 | 대가: 설치할 때 제타 사이트에 접근한다는 안내가 더해진다 |
| 빌드와 테스트 | 001과 같다. 진입점에 page가 하나 는다 | 설정 파일과 명령이 그대로다 | |

이 선택으로 잃는 것이 하나 있다. 완료 이벤트 없이 서버가 응답을 정상으로 닫으면 끝난 것으로 알린다. spec의 「답변이 끝났다」와 AC-10을 그에 맞게 고쳤다.

## 수용 기준을 확인하는 방법

| 수용 기준 | 자동 테스트 | 실제 제타에서 확인 |
|---|---|---|
| AC-1, AC-6 | `reply-request`: 두 주소, 다른 주소, 다른 방식. `reply-outcome`: 상태 200과 걸린 시간. `alert-policy`: 문구 | 다른 탭을 보는 동안 보내기와 재생성 |
| AC-2, AC-5 | `title-badge`: 붙이기, 떼기, 두 번 붙여도 하나 | 탭 제목 눈으로 확인 |
| AC-3, AC-7 | `alert-policy`: 보고 있으면 거짓, 꺼져 있으면 거짓 | 보고 있는 상태에서 보내기 |
| AC-4, AC-9 | 없음 | 탭 두 개로 확인 |
| AC-8 | `alert-policy`: 방 제목이 없을 때와 표시가 꺼져 있을 때의 문구 | 팝업에서 끄고 확인 |
| AC-10 | `reply-outcome`: 200이 아닌 상태 | 답변 중에 방 나가기 |
| AC-11 | 없음 | 확장을 켜고 끈 상태에서 같은 방 비교. 개발자 도구에서 요청과 응답이 같은지 확인 |
| AC-12 | `settings`: 값마다 기본값 | 개발자 도구에서 확장이 보낸 요청이 없는지, 저장소에 설정과 진행 중인 요청의 시각만 있는지 확인 |

통합 시험은 001의 `npm run e2e`에 더한다. 시험 서버가 스트림 응답을 흉내 내고, 확장이 알림을 만들었는지와 탭 제목을 확인한다.

## 위험

| 위험 | 대응 |
|---|---|
| 실제 제타에서 응답이 닫히는 때가 완료보다 늦다 | 설치한 확장으로 쟀다. 읽는 간격 0.5초쯤 안에서 같았다. 답변 둘에서 본 것이다 |
| 완료 이벤트 없이 응답이 정상으로 닫힌다 | 끝난 것으로 알린다. 원자료 106건에서 0건이었다. 돌아와서 보는 제타 화면이 실제 상태를 보여 준다 |
| 제타가 주소를 바꾼다 | 알림만 멈추고 화면은 그대로다. 아는 곳이 `reply-request.ts` 하나다 |
| 이어하기와 요청과 함께 재생성이 다른 주소로 나간다 | 확인하지 못했다. 다르면 `reply-request.ts`에 더한다 |
| service worker가 요청 도중에 내려간다 | 시작 시각을 session 저장소에 둔다. 읽지 못하면 걸린 시간 없이 알린다 |
| 사용자가 채팅 iframe 안에 포커스를 두고 있다 | 실제 제타에서 확인했다. 입력 칸에 포커스가 있어도 최상위 문서의 `document.hasFocus()`는 참이다. 포커스 이벤트는 오지 않을 수 있어 표시가 붙어 있는 동안 1초마다 확인한다 |
| 알림이 떠 있는 탭이 제타 밖의 주소로 간다 | page가 없어 알림을 닫을 곳이 없다. 알림을 누르거나 탭을 닫으면 닫힌다. 한계로 적는다 |
| 알림을 만들지 못한다 | 탭 제목의 표시만 남는다. 돌아오면 떼어진다. background는 실패를 삼키고 다음 요청을 듣는다 |
| 방 제목을 읽는 선택자가 바뀐다 | 못 읽으면 `null`로 두고 걸린 시간만 알린다 |
| 통합 시험에서 가로챈 요청에는 `webRequest` 이벤트가 오지 않을 수 있다 | 001의 통합 시험은 요청을 가로채 흉내 낸다. 오지 않으면 이번 시험처럼 시험 서버를 따로 띄운다 |

## 001에서 달라지는 것

- `Settings`에 값이 둘 는다. `parseSettings`가 값마다 따로 읽도록 바뀐다.
- 팝업에 스위치가 둘 는다.
- 권한이 는다.
- 001에는 모듈끼리 주고받는 메시지가 없었다. background와 page 사이에 메시지가 둘 생긴다.

## 확정이 필요한 것

1. 완료를 아는 방법: `chrome.webRequest`. 잃는 것은 완료 이벤트 없는 정상 닫힘을 가르지 못하는 것이다.
2. 권한: `notifications`, `webRequest`, `api.zeta-ai.io` 호스트 권한, `zeta-ai.io` content script.
3. 모듈 경계: `reply-request`, `page-dom`, `reply-outcome`, `alert-policy`, `title-badge`, background의 `replies`와 `alerts`, `page`.
4. 계약: `Settings`의 새 값 둘, `ReplyEnded`, `AlertDecision`, `ReplySeen`, `PendingReply`.
5. 「보고 있다」의 기준과 판단하는 곳: 탭이 보이고 문서에 포커스가 있다. page가 판단한다.

## 확정 뒤에 바뀐 것

- 2026-12-13: 호스트 권한에 `https://zeta-ai.io/*`를 더했다. 확정한 plan에는 `https://api.zeta-ai.io/*`만 있었다. 시험해 보니 요청을 보낸 페이지의 호스트 권한이 없으면 `webRequest` 이벤트가 오지 않았다. content script 대상으로 이미 들어 있던 사이트라 설치할 때의 안내는 달라지지 않는다.
- 2026-12-13: 경계를 넘어온 값을 읽는 `src/core/messages.ts`와 설정을 읽는 `src/background/settings-store.ts`를 모듈 표에 더했다. 계약은 그대로다.
- 2026-12-13: 걸린 시간도 방 제목도 없을 때의 알림 본문을 정했다.
- 2026-12-13, 검토 뒤: page가 새로 열린 뒤 처음 보고 있을 때에도 `ReplySeen`을 보내게 했다. 알림이 떠 있는 탭을 새로 고치면 알림이 남는다는 지적 때문이다.
- 2026-12-13, 검토 뒤: 알림을 만드는 동안 온 닫기는 만들기가 끝난 뒤에 처리한다. 만드는 사이에 사용자가 돌아오면 알림이 남을 수 있다는 지적 때문이다.
