# plan 002: 답변 완료 알림

상태: 초안. 2026-12-12에 이 기능이 하나뿐일 때 쓴 것이다. 001이 끝난 뒤 「다시 볼 것」을 반영해 고치고, 타입, 경계, 계약을 사람이 확정한 뒤에 tasks와 구현으로 넘어간다.
spec: [spec.md](spec.md)

## 관측한 사실

2026-12-12에 제타 웹에서 직접 확인했다. 자세한 기록은 [docs/research.md](../../docs/research.md)의 「스트림 형식」에 있다.

- 답변 요청은 메인 페이지 `zeta-ai.io`에서 `fetch`로 나간다. 채팅 화면은 출처가 다른 iframe `frame.pingpong.ai` 안에 있다.
- 보내기는 `POST /v1/rooms/<방 ID>/messages/stream`, 재생성은 `POST /v1/rooms/<방 ID>/messages/<메시지 ID>/candidates/stream`이다. 호스트는 `api.zeta-ai.io`다.
- 응답은 `text/event-stream`이다. `IN_PROGRESS` 이벤트가 0.5초 간격으로 오고, 마지막에 `CHAT_COMPLETE`나 `CANDIDATE_COMPLETE`가 한 번 온다. 10초마다 `:keepalive` 주석 줄이 온다.
- 탭 제목은 항상 「제타」이고, 스크립트로 바꾼 제목은 유지됐다.
- 방 제목은 메인 페이지 헤더의 `button[aria-label="Open plot profile"]`에 글자로 있다.

## 구조

```mermaid
flowchart LR
  subgraph tab["zeta-ai.io 탭"]
    tap["tap<br/>MAIN world<br/>fetch를 감싸 응답 사본을 읽는다"]
    bridge["bridge<br/>content script<br/>보고 있는지 판단하고 탭 제목에 표시한다"]
  end
  bg["background<br/>service worker<br/>알림을 만들고 클릭하면 탭으로 옮긴다"]
  popup["popup<br/>설정 화면"]
  store[("chrome.storage.local")]
  tap -- "TapSignal<br/>window.postMessage" --> bridge
  bridge -- "RuntimeMessage<br/>chrome.runtime.sendMessage" --> bg
  popup -- "Settings" --> store
  store -- "Settings" --> bridge
```

흐름은 한 방향이다. tap은 스트림에서 완료를 알아내고, bridge는 알릴지 정하고, background는 알림을 띄운다.

## 모듈 경계

| 모듈 | 실행 위치 | 하는 일 | 모르는 것 |
|---|---|---|---|
| `src/core/sse.ts` | 어디서나 | 글자 조각을 SSE 블록으로 나눈다 | 제타, 브라우저 |
| `src/core/zeta-stream.ts` | 어디서나 | 요청 주소가 답변 스트림인지 가리고, SSE 블록을 제타 이벤트로 바꾼다. 제타 API의 모양을 아는 유일한 곳이다 | 브라우저, 알림 |
| `src/core/reply-tracker.ts` | 어디서나 | 이벤트 순서를 받아 답변 하나의 결과를 한 번만 낸다 | 제타 API의 모양, 현재 시각 |
| `src/core/alert-policy.ts` | 어디서나 | 결과, 보고 있는지, 설정을 받아 알릴지 정하고 알림 문구를 만든다 | 브라우저 |
| `src/core/title-badge.ts` | 어디서나 | 제목 문자열에 표시를 붙이고 뗀다 | 브라우저 |
| `src/tap` | 페이지 MAIN world | `fetch`를 감싸 스트림 응답의 사본을 읽고 `TapSignal`을 보낸다 | `chrome` API, 설정, 알림. 답변 글을 밖으로 내보내지 않는다 |
| `src/bridge` | content script | `TapSignal`을 검증하고, 보고 있는지와 설정으로 알릴지 정하고, 탭 제목을 바꾸고, background에 요청한다 | 스트림 형식 |
| `src/background` | service worker | 알림을 만들고 닫는다. 알림을 누르면 탭과 창을 앞으로 옮긴다 | 제타 페이지와 스트림 |
| `src/popup` | 팝업 | 설정을 읽고 쓴다 | 나머지 전부 |
| `src/shared/contracts.ts` | 어디서나 | 경계를 넘는 타입과 기본 설정 | 구현 |

## 계약

경계를 넘는 것은 아래 셋뿐이다.

```ts
export const SIGNAL_SOURCE = 'zeta-fold';

export type ReplyKind = 'send' | 'regenerate';
export type ReplyOutcome = 'complete' | 'incomplete' | 'aborted';

export interface ReplyEndedSignal {
  source: typeof SIGNAL_SOURCE;
  version: 1;
  type: 'reply-ended';
  roomId: string;
  kind: ReplyKind;
  outcome: ReplyOutcome;
  durationMs: number;
}

export type TapSignal = ReplyEndedSignal;

export type RuntimeMessage =
  | { type: 'show-reply-done'; roomTitle: string | null; durationMs: number }
  | { type: 'clear-reply-done' };

export interface Settings {
  enabled: boolean;
  showRoomTitle: boolean;
}

export const DEFAULT_SETTINGS: Settings = { enabled: true, showRoomTitle: true };
```

- `TapSignal`은 tap이 bridge에게 `window.postMessage`로 보낸다. bridge는 보낸 창이 자기 창인지, 출처가 같은지, `source`와 `version`이 맞는지 확인하고 아니면 버린다.
- `RuntimeMessage`는 bridge가 background에게 `chrome.runtime.sendMessage`로 보낸다. background는 보낸 탭의 번호를 메시지가 아니라 `sender.tab.id`에서 읽는다.
- `Settings`는 `chrome.storage.local`의 `settings` 키에 둔다. 저장된 값이 없거나 모양이 다르면 기본값을 쓴다.
- `outcome`의 뜻: `complete`는 완료 이벤트를 받았다. `incomplete`는 완료 이벤트 없이 스트림이 닫혔다. `aborted`는 읽는 중에 오류가 났거나 요청이 취소됐다.
- `durationMs`는 확장이 `fetch` 호출을 본 때부터 완료 이벤트를 받은 때까지다.

## core 함수

```ts
export interface SseBlock {
  data: string | null;
  comment: string | null;
}
export function createSseParser(): { push(text: string): SseBlock[] };

export interface StreamTarget {
  roomId: string;
  kind: ReplyKind;
}
export function matchStreamRequest(url: string, method: string): StreamTarget | null;

export type ZetaEvent =
  | { type: 'progress' }
  | { type: 'complete' }
  | { type: 'keepalive' }
  | { type: 'unknown' };
export function toZetaEvent(block: SseBlock): ZetaEvent;

export interface ReplyResult {
  outcome: ReplyOutcome;
  durationMs: number;
}
export function createReplyTracker(startedAt: number): {
  push(event: ZetaEvent, now: number): ReplyResult | null;
  close(now: number): ReplyResult | null;
  abort(now: number): ReplyResult | null;
};

export interface ViewState {
  visible: boolean;
  focused: boolean;
}
export function shouldAlert(outcome: ReplyOutcome, view: ViewState, settings: Settings): boolean;
export function formatAlert(roomTitle: string | null, durationMs: number): { title: string; message: string };

export function addBadge(title: string): string;
export function removeBadge(title: string): string;
```

- `createReplyTracker`는 결과를 한 번만 돌려준다. 완료 이벤트를 받으면 그때 `complete`를 내고, 그 뒤의 `close`는 `null`이다. 완료 없이 `close`가 오면 `incomplete`, `abort`가 오면 `aborted`를 낸다.
- `toZetaEvent`는 이벤트 이름이 `_COMPLETE`로 끝나면 `complete`로 본다. 모르는 이름과 깨진 JSON은 `unknown`이고 오류를 던지지 않는다.

## 상태가 사는 곳

| 상태 | 사는 곳 | 이유 |
|---|---|---|
| 진행 중인 답변의 추적기 | tap, 요청마다 하나 | 스트림을 읽는 곳에서만 필요하다 |
| 탭 제목에 표시를 붙였는지 | bridge, 탭마다 | 돌아왔을 때 떼는 곳이 bridge다 |
| 알림과 탭의 연결 | 알림 ID 문자열 `reply-done:<탭 번호>` | service worker는 언제든 내려갈 수 있어 메모리에 두지 않는다 |
| 설정 | `chrome.storage.local` | 팝업과 bridge가 함께 읽는다 |

## 기술 선택

| 결정 | 고른 것 | 이유 | 버린 대안 |
|---|---|---|---|
| 완료를 아는 방법 | MAIN world에서 `fetch`를 감싸고 `response.clone()`으로 사본을 읽는다 | 완료 이벤트를 사실로 받는다. 원래 응답 객체를 그대로 돌려주므로 제타 코드가 받는 것이 바뀌지 않는다 | `chrome.webRequest`: 요청의 시작과 끝만 알고 조각을 볼 수 없다. DOM 관찰: 채팅이 다른 출처의 iframe 안에 있고, 버튼 상태로 추정해야 해서 화면이 바뀌면 깨진다 |
| 알림 | service worker의 `chrome.notifications` | 확장 권한으로 뜬다. 탭이 백그라운드여도 동작한다 | 페이지의 Notification API: 제타 사이트 이름으로 권한 창이 떠서 사용자가 제타의 요청으로 오해한다 |
| 언어와 빌드 | TypeScript, esbuild로 진입점 넷을 묶는다 | content script는 정적 import를 못 쓰므로 묶어야 한다. 설정 파일 하나로 끝난다 | WXT, Vite 플러그인: 편하지만 감춰진 동작이 많아 면접에서 고칠 때 설명할 것이 늘어난다 |
| 화면 | 프레임워크 없이 HTML과 TypeScript | 팝업에 스위치가 둘뿐이다 | React: 이 크기에는 묶음만 커진다 |
| 테스트 | Vitest로 `src/core` 전부 | 판단이 전부 순수 함수에 있어 브라우저 없이 검증된다 | |
| 권한 | `notifications`, `storage`, 그리고 content script 대상 `https://zeta-ai.io/*` | 기능에 필요한 최소다. `tabs` 권한 없이도 보낸 탭 번호로 탭을 앞으로 옮길 수 있다 | |

## 수용 기준을 확인하는 방법

| 수용 기준 | 자동 테스트 | 실제 제타에서 확인 |
|---|---|---|
| AC-1, AC-6 | `zeta-stream`: 두 주소와 두 완료 이벤트. `reply-tracker`: 완료 시 결과 한 번. `alert-policy`: 문구 | 백그라운드 탭에서 보내기와 재생성 |
| AC-2, AC-5 | `title-badge`: 붙이기, 떼기, 두 번 붙여도 하나 | 탭 제목 눈으로 확인 |
| AC-3, AC-7 | `alert-policy`: 보고 있으면 거짓, 꺼져 있으면 거짓 | 보고 있는 상태에서 보내기 |
| AC-4, AC-9 | 없음 | 탭 두 개로 확인 |
| AC-8 | `alert-policy`: 방 제목이 `null`일 때 문구 | 팝업에서 끄고 확인 |
| AC-10 | `reply-tracker`: 완료 없이 닫힘, 취소. `alert-policy`: `complete`가 아니면 거짓 | 답변 중에 방 나가기 |
| AC-11 | `sse`: 조각이 이벤트 중간에서 잘려도 같은 결과 | 확장을 켜고 끈 상태에서 같은 방 비교 |
| AC-12 | 없음 | 개발자 도구 네트워크 탭에서 확장이 보낸 요청이 없는지, 저장소에 설정만 있는지 확인 |

## 위험

| 위험 | 대응 |
|---|---|
| 제타가 주소나 이벤트 이름을 바꾼다 | 감지만 멈추고 화면은 그대로다. 아는 곳이 `zeta-stream.ts` 하나라 고칠 곳도 하나다 |
| 감싼 `fetch`에서 오류가 난다 | 감싼 코드는 전부 `try` 안에 두고, 어떤 경우에도 원래 `fetch`의 결과를 그대로 돌려준다 |
| 사본을 읽지 않으면 메모리에 쌓인다 | 스트림 주소일 때만 사본을 만들고 끝까지 읽는다 |
| 방 제목을 읽는 선택자가 바뀐다 | 못 읽으면 `null`로 두고 걸린 시간만 알린다 |
| 다른 스크립트가 가짜 `TapSignal`을 보낸다 | 보낸 창과 출처를 확인한다. 뚫려도 결과는 알림 하나다 |

## 다시 볼 것

001을 만든 뒤 이 문서를 고칠 때 볼 것이다.

- 완료를 아는 방법. 멈춤 감지를 하지 않기로 했으므로 조각이 온 시각이 필요 없다. 페이지의 `fetch`를 감싸지 않는 `chrome.webRequest`로 충분한지 다시 따진다. 요청이 정상으로 끝난 것과 완료 이벤트를 받은 것이 같은지가 관건이다.
- 설정과 팝업. 001의 지문 접기 스위치와 한 팝업, 한 설정 타입에 들어간다.
- 빌드와 테스트, 권한. 001에서 정한 것을 따른다.

## 확정이 필요한 것

1. 완료를 아는 방법: `fetch` 감싸기와 `response.clone()`.
2. 모듈 경계: tap, bridge, background, popup, core.
3. 계약: `TapSignal`, `RuntimeMessage`, `Settings`.
4. 「보고 있다」의 기준: 탭이 보이고 창에 포커스가 있다.
5. 기술: TypeScript, esbuild, Vitest, 화면 프레임워크 없음.
