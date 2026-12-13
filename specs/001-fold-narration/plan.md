# plan 001: 지문 접기

상태: 확정. 2026-12-13에 타입, 경계, 계약을 사람이 확정했다. 구현하다 어긋나면 이 문서를 먼저 고친다.
spec: [spec.md](spec.md)

## 관측한 사실

2026-12-13에 제타 웹에서 읽기만 하며 확인했다. 자세한 기록은 [docs/research.md](../../docs/research.md)의 「화면 구조」에 있다.

- 채팅 화면은 `https://frame.pingpong.ai/v2/index.html` iframe 안에 있다. 그 안에서 `location.ancestorOrigins`는 `https://zeta-ai.io` 하나다.
- 메시지 하나는 `message-context-menu-trigger` 클래스가 붙은 말풍선 요소다. 인물의 말풍선은 `self-start`, 내 메시지는 `self-end`, 내레이션 블록은 `bg-gray-main` 클래스가 있다. 방 6곳의 메시지 190개에서 이 셋 말고 다른 종류는 없었다.
- 지문은 말풍선 안의 `em`이고 글자 노드 하나만 가진다. 내 메시지 안에도 `em`이 있을 수 있다.
- 대화 목록은 화면에 보이는 묶음만 그린다. 묶음을 새로 그리면 확장이 붙인 속성이 없는 새 요소가 온다.
- `em`에 속성을 붙이고 스타일로 첫 문장만 보이게 해도 목록이 높이를 다시 재어 자리를 잡는다. 겹침과 빈틈은 0건이었다.
- 전체를 접으면 보고 있던 자리가 움직인다. 속성을 직접 붙여 본 첫 시험에서 기준 요소가 267px 움직였고, 스크롤을 그만큼 옮기자 돌아왔다.
- 말풍선 하나를 펼치면 그 말풍선이 늘어난 높이만큼 위로 올라간다. 시험에서는 높이가 21px 늘고 위쪽이 20px 올라갔다. 스크롤 영역이 아래쪽을 기준으로 쌓이기 때문으로 본다. 첫 시험에서는 위쪽 위치가 그대로라고 적었는데, 화면 갱신마다 다시 재 보니 목록이 자리를 다시 잡은 뒤에는 올라가 있었다.
- 목록은 요소의 크기 변화를 `ResizeObserver`로 듣고, 같은 화면 갱신 안에서 자리를 다시 잡는다. 그래서 다음 화면 갱신에 스크롤을 고치면 어긋난 모습이 한 번 그려진다. 시험에서 그 한 번이 기록됐다.
- 스크롤 영역에는 `overflow-anchor: none`이 걸려 있어 브라우저가 보던 자리를 대신 지켜 주지 않는다.
- 스크롤 영역은 아래에서 위로 쌓인다. 가장 최근 메시지를 보고 있을 때 스크롤 위치가 0이고, 위로 올리면 음수가 된다.
- 가장 최근 메시지를 보고 있을 때 마지막 말풍선을 펼치고 누른 줄을 제자리에 두었더니 스크롤 위치가 0에서 -20.5가 됐다. 최신 글의 끝이 그만큼 화면 아래로 내려간다.
- 인물의 지문과 내레이션 블록의 지문은 글자 크기와 줄 높이가 같다. 둘 다 15.008px, 19.5104px였다.
- 접힌 `em`의 사각형은 높이가 0이고 글줄의 기준선에 놓인다. 펼친 `em`의 사각형은 글자의 위쪽에서 시작한다. 같은 줄인데 위쪽 값이 14.5px 다르다.
- 접힌 첫 문장이 여러 줄로 넘어가면 `em`의 사각형이 줄마다 하나씩 생긴다. 이때 `getBoundingClientRect`의 위쪽 값은 첫 줄이 아니라 마지막 줄의 것이었다. 첫 줄은 `getClientRects`의 첫 사각형에서 읽어야 한다.
- 조각이 둘인 말풍선에서 아래 조각을 눌러 펼치면, 위 조각이 늘어난 만큼 누른 줄이 아래로 밀린다. 말풍선의 위쪽을 붙잡아 두었을 때 19.5px 밀렸다.
- 위로 4,000px쯤 올렸다 내려오는 동안, 화면이 그려진 620번 가운데 접히지 않은 조각이 화면에 보인 것은 0번이었다. 목록은 화면 밖에서 묶음을 먼저 그린다.
- 말풍선을 왼쪽 버튼으로 눌러도 제타의 메뉴는 열리지 않았다. 오른쪽 버튼으로 누르면 열린다. 다만 누른 곳의 요소에 `role="button"`이 붙어 있으면 열리지 않는다. `tabindex`만 붙은 요소 위에서는 열린다.

2026-12-13 낮에 인물이 여럿 나오는 방 한 곳에서 메시지를 두 번 보내고 답변을 한 번 재생성하며 확인했다. 기록은 [docs/research.md](../../docs/research.md)의 「답변이 나오는 동안」에 있다.

- 나오고 있는 말풍선은 `.chat` 안에 글자 노드 하나만 있다. `p`도 `em`도 없고 별표가 글자 그대로다. `findPieces`는 이 말풍선에서 아무것도 찾지 않는다.
- 말풍선 하나가 다 나오면 제타가 그 말풍선을 새 요소로 바꾼다. 새 요소에는 `p`와 `em`이 있다. 이 바뀜은 화면 갱신과 화면 갱신 사이에 일어났고, 다음 화면이 그려지기 전에 `sync`가 돌았다.
- 메시지를 보내 받은 답변이 끝나면 그려져 있던 말풍선이 모두 새 요소로 바뀐다. 펼쳐 둔 말풍선의 `data-zf-open`도 그때 사라진다. 재생성에서는 새로 나온 말풍선만 바뀌었고 펼쳐 둔 말풍선은 그대로였다.
- 목록의 묶음 하나가 답변 하나다. 묶음에는 `data-index`와 `data-key`가 있고 그 안에 말풍선이 여럿 든다.
- 재생성한 답변의 묶음에는 이전 답변의 말풍선도 남아 있다. 옆으로 넘기는 틀 안에서 화면 왼쪽 밖에 놓이고, 세로 위치는 보이는 답변과 겹친다. 확장은 이 말풍선의 지문도 접는다.
- 이전 답변이 있는 묶음에서 말풍선을 펼치면 틀의 높이가 따라 늘었다. 382px에서 403px가 됐고 글이 잘리지 않았다.
- 화면 가운데에 가장 가까운 말풍선을 세로 위치로만 고르면 화면 밖의 이전 답변 말풍선이 뽑힌다. 스크롤 위치 여덟 곳 가운데 네 곳에서 그랬다. 그때는 뽑힌 말풍선과 보이는 말풍선의 위쪽이 같아서 켜고 꺼도 화면이 움직이지 않았다.

## 접는 방법

제타의 글과 노드는 건드리지 않는다. 속성과 스타일 변수만 붙인다.

1. 접을 수 있는 `em`에 첫 문장을 담은 속성을 붙인다.
2. 확장의 스타일 파일이 그 `em`의 글자 크기를 0으로 만들고, `::before`에 속성에 담긴 첫 문장과 말줄임표를 보여 준다.
3. 말풍선을 펼칠 때는 말풍선에 속성 하나를 붙인다. 스타일은 그 말풍선 안에는 적용되지 않는다.
4. 「접기」는 펼친 말풍선의 마지막 지문 `em`에 `::after`로 그린다.
5. 지문 접기를 끄면 붙인 속성을 모두 뗀다.

이 방식의 불변 조건은 하나다. 확장이 제타의 화면에 노드를 넣거나 빼지 않고 글자를 바꾸지 않는다. 제타가 자기 요소를 고치거나 지울 때 확장 때문에 실패할 일이 없다.

## 구조

```mermaid
flowchart LR
  subgraph frame["frame.pingpong.ai iframe"]
    fold["fold<br/>content script<br/>표시를 붙이고 누름을 처리한다"]
    css["fold.css<br/>속성에 따라 접힌 모습을 그린다"]
  end
  bg["background<br/>service worker<br/>단축키를 받고 아이콘 표시를 바꾼다"]
  popup["popup<br/>스위치와 단축키 안내"]
  store[("chrome.storage.local")]
  bg -- "Settings" --> store
  popup -- "Settings" --> store
  store -- "Settings" --> fold
  store -- "Settings" --> bg
  fold -- "속성" --> css
```

흐름은 한 방향이다. 단축키와 팝업은 설정을 저장소에 쓰기만 한다. fold와 background는 저장소가 바뀐 것을 듣고 따른다. 모듈끼리 직접 주고받는 메시지는 없다.

## 모듈 경계

| 모듈 | 실행 위치 | 하는 일 | 모르는 것 |
|---|---|---|---|
| `src/core/sentence.ts` | 어디서나 | 글에서 첫 문장을 찾고, 조각을 접을지 정한다 | 제타, 브라우저 |
| `src/core/settings.ts` | 어디서나 | 저장된 값을 설정으로 읽고, 켜짐을 뒤집는다 | 브라우저 |
| `src/core/geometry.ts` | 어디서나 | 누른 자리가 「접기」 위인지, 스크롤을 얼마나 옮길지, 누른 조각의 첫 줄이 어디인지, 말풍선이 화면 가운데에서 얼마나 먼지 계산한다 | 제타, 브라우저 |
| `src/zeta/chat-dom.ts` | iframe | 제타 화면에서 말풍선, 지문, 스크롤 영역을 찾는다. 제타의 클래스 이름을 아는 유일한 곳이다 | 설정, 접는 규칙 |
| `src/fold/marks.ts` | iframe | 속성을 붙이고 뗀다. 속성 이름을 아는 유일한 TypeScript 파일이다 | 제타의 클래스 이름 |
| `src/fold/index.ts` | iframe | 설정을 따르고, 화면이 바뀌면 표시를 다시 붙인다. 오류가 나면 표시를 모두 떼고 멈춘다 | 제타의 클래스 이름, 속성 이름 |
| `src/fold/press.ts` | iframe | 누름과 키를 받아 말풍선을 펴고 접는다. 누른 조각의 첫 줄을 기준으로 삼는다 | 제타의 클래스 이름, 속성 이름, 설정 |
| `src/fold/place.ts` | iframe | 화면을 바꾸는 동안 기준으로 삼은 높이가 제자리에 있도록 스크롤을 옮긴다. 한 번에 하나만 돈다 | 제타, 접는 규칙 |
| `src/fold/guard.ts` | iframe | 확장이 거는 콜백을 감싼다. 오류가 나면 밖으로 내보내지 않고 등록된 처리 함수에 넘긴다 | 나머지 전부 |
| `src/fold/fold.css` | iframe | 속성에 따라 접힌 모습, 펼친 모습, 「접기」를 그린다 | 나머지 전부 |
| `src/background/index.ts` | service worker | 단축키를 받으면 설정을 뒤집어 저장하고, 설정에 맞춰 아이콘 표시를 바꾼다 | 제타 화면 |
| `src/popup` | 팝업 | 스위치로 설정을 바꾸고, 지금의 단축키를 보여 준다 | 제타 화면 |
| `src/shared/contracts.ts` | 어디서나 | 경계를 넘는 타입과 이름, 기본 설정 | 구현 |

## 계약

경계를 넘는 것은 설정 하나와 단축키 이름 하나다.

```ts
export const STORAGE_KEY = 'settings';
export const TOGGLE_FOLD_COMMAND = 'toggle-fold';
export const ZETA_ORIGIN = 'https://zeta-ai.io';

export interface Settings {
  foldEnabled: boolean;
}

export const DEFAULT_SETTINGS: Settings = { foldEnabled: false };
```

- `Settings`는 `chrome.storage.local`의 `settings` 키에 둔다. 저장된 값이 없거나 모양이 다르면 기본값을 쓴다.
- 쓰는 곳은 background와 popup이다. fold는 읽기만 한다.
- 002에서 알림 설정이 `Settings`에 더해진다. 그래서 값 하나짜리지만 객체로 둔다.

확장이 제타 화면에 붙이는 것도 계약이다. `marks.ts`와 `fold.css`가 같은 이름을 쓴다.

| 붙는 곳 | 이름 | 뜻 |
|---|---|---|
| `html` | `data-zf-on` | 지문 접기가 켜져 있다 |
| `html`의 스타일 변수 | `--zf-font-size`, `--zf-line-height` | 지문의 원래 글자 크기와 줄 높이 |
| 지문 `em` | `data-zf-first` | 첫 문장. 이 속성이 있으면 접을 수 있는 조각이다 |
| 지문 `em` | `data-zf-last` | 말풍선 안의 마지막 접을 수 있는 조각. 펼쳤을 때 「접기」가 여기에 그려진다 |
| 지문 `em` | `tabindex="0"` | 키보드로 조각에 갈 수 있다. `role="button"`은 붙이지 않는다. 제타의 메시지 메뉴를 막기 때문이다 |
| 말풍선 | `data-zf-open` | 이 말풍선의 지문은 펼쳐져 있다 |

## core 함수

```ts
export function firstSentence(text: string): string;

export type PieceFold =
  | { kind: 'keep' }
  | { kind: 'fold'; first: string };
export function foldPiece(text: string): PieceFold;

export function parseSettings(raw: unknown): Settings;
export function toggleFold(settings: Settings): Settings;

export interface Point {
  x: number;
  y: number;
}
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export function isOnRefold(point: Point, lastTextLine: Box, piece: Box): boolean;
export function scrollCorrection(topBefore: number, topAfter: number): number;
export function pieceLineTop(holderTop: number, firstPieceTop: number, pieceTop: number): number;
export function distanceFromCenter(box: Box, view: Box): number;
```

- `firstSentence`는 처음 나오는 마침표, 물음표, 느낌표, 말줄임표 묶음까지를 돌려준다. 그 뒤가 공백이거나 글의 끝일 때만 문장의 끝으로 본다. 그런 곳이 없으면 글 전체를 돌려준다.
- `foldPiece`는 첫 문장 뒤에 공백 말고 남는 글이 없으면 `keep`이다. 문장이 하나뿐인 조각과, 아직 첫 문장이 끝나지 않은 나오는 중의 조각이 여기에 든다.
- `isOnRefold`는 누른 자리가 조각 상자 안이면서, 마지막 글자 줄의 오른쪽이거나 마지막 글자 줄보다 아래이면 참이다. 「접기」는 `::after`라서 누른 대상으로는 가릴 수 없다. 자리가 모자라면 「접기」가 다음 줄로 넘어가므로 아래쪽도 본다.
- `scrollCorrection`은 기준으로 삼은 높이가 움직인 만큼을 돌려준다. fold가 그 값을 스크롤 위치에 더한다.
- `pieceLineTop`은 누른 조각의 첫 줄을 따라 움직이는 높이를 돌려준다. 말풍선의 위쪽에, 말풍선의 첫 조각과 누른 조각 사이의 거리를 더한 값이다. 조각의 위쪽 값을 그대로 쓰지 않는 까닭은 접힌 사각형과 펼친 사각형이 같은 줄에서도 다른 높이에 놓이기 때문이다. 두 조각은 같은 말풍선에 있어 늘 같은 상태이므로, 둘 사이의 거리에서는 그 차이가 지워진다.
- `distanceFromCenter`는 상자의 가운데와 화면 가운데 사이의 세로 거리다. 화면에 걸치지 않은 상자는 `Infinity`다. 옆으로 벗어난 상자도 그렇다. 재생성한 답변의 묶음에는 화면 밖에 놓인 이전 답변의 말풍선이 있고, 보이지 않는 말풍선을 기준으로 삼으면 보이는 글의 자리를 지킬 수 없다.

## chat-dom 함수

```ts
export function isZetaChatFrame(origins: readonly string[]): boolean;
export function findScroller(root: ParentNode): HTMLElement | null;
export function isAtLatest(scroller: HTMLElement): boolean;
export function findScrollerOffLatest(root: ParentNode): HTMLElement | null;
export function findPieces(root: ParentNode): HTMLElement[];
export function holderOf(piece: Element): HTMLElement | null;
```

- `findPieces`는 인물의 말풍선과 내레이션 블록 안의 `em`만 돌려준다. 내 메시지와, 이 둘이 아닌 메시지의 `em`은 돌려주지 않는다.
- 아는 것만 고른다. 2026-12-13에 고친 것이다. 처음에는 내 메시지의 클래스 이름과 맞는 것만 뺐는데, 그러면 제타가 그 이름을 바꿨을 때 내 메시지까지 접힌다. 고른 방식에서는 이름이 바뀌면 덜 접힌다.
- `holderOf`는 조각이 든 말풍선이나 내레이션 블록을 돌려준다. spec에서 말한 펴는 단위다.
- `isAtLatest`는 가장 최근 메시지를 보고 있는지 알려 준다. 스크롤 위치가 0이면 참이다.
- `findScrollerOffLatest`는 가장 최근 메시지를 보고 있지 않을 때만 스크롤 영역을 돌려준다. fold는 이것으로 스크롤을 옮겨도 되는지 정한다.
- 찾지 못하면 `null`이나 빈 배열을 돌려준다. 오류를 던지지 않는다.

## marks 함수

```ts
export interface PieceMetrics {
  fontSize: string;
  lineHeight: string;
}
export interface PieceMark {
  piece: HTMLElement;
  first: string | null;
}

export function markRoot(html: HTMLElement, metrics: PieceMetrics | null): void;
export function unmarkRoot(html: HTMLElement): void;
export function syncHolder(holder: HTMLElement, marks: readonly PieceMark[]): void;
export function setOpen(holder: HTMLElement, open: boolean): void;
export function isOpen(holder: HTMLElement): boolean;
export function markedPieceFrom(target: EventTarget | null): HTMLElement | null;
export function firstMarkedIn(holder: HTMLElement): HTMLElement | null;
export function isLastMarked(piece: HTMLElement): boolean;
export function clearAll(doc: Document): void;
```

- `syncHolder`는 말풍선 하나의 조각들에 표시를 맞춘다. `first`가 `null`인 조각에서는 표시를 뗀다. 값이 이미 같으면 다시 쓰지 않는다.
- 요소는 인자로 받는다. 제타의 클래스 이름을 쓰지 않는다.
- `clearAll`은 확장이 붙인 것을 모두 뗀다. 지문 접기를 끄거나 오류가 났을 때 부른다.

## place와 guard 함수

```ts
export interface Anchor {
  element: HTMLElement;
  top: () => number;
}
export function topOf(element: HTMLElement): Anchor;
export function keepInPlace(anchor: Anchor | null, scroller: HTMLElement | null, change: () => void): void;
export function stopKeepingInPlace(): void;

export function onGuardedFailure(handler: (error: unknown) => void): void;
export function guarded<Args extends unknown[]>(callback: (...args: Args) => void): (...args: Args) => void;
```

- `Anchor`는 제자리에 두려는 높이를 읽는 함수와, 크기 변화를 들을 요소다. 켜고 끌 때는 화면 가운데에 가장 가까운 말풍선의 위쪽이고, 조각을 누를 때는 누른 조각의 첫 줄이다.
- `keepInPlace`는 `change`를 부르기 전의 높이를 기억하고, 그 뒤 화면 갱신 10번 동안 그 높이로 되돌린다. 새로 부르면 앞서 돌던 것은 멈춘다. 서로 다른 기준이 한 화면 갱신 안에서 다투지 않게 하려는 것이다.
- 기준이나 스크롤 영역이 `null`이면 `change`만 부르고 스크롤은 건드리지 않는다. 가장 최근 메시지를 보고 있을 때가 여기에 든다.
- `guarded`로 감싸는 것은 확장이 거는 모든 콜백이다. 누름과 키, 저장소 변화, 화면 변화, 화면 갱신, 크기 변화를 듣는 콜백이 여기에 든다. 처리 함수는 fold가 등록하고, 표시를 모두 떼고 멈춘다.

## 상태가 사는 곳

| 상태 | 사는 곳 | 이유 |
|---|---|---|
| 지문 접기가 켜졌는지 | `chrome.storage.local` | 단축키, 팝업, 화면이 함께 본다. 브라우저를 닫아도 남는다 |
| 어느 말풍선을 펼쳤는지 | 말풍선의 `data-zf-open` 속성 | 따로 기억하지 않는다. 목록이 말풍선을 새로 그리면 접힌 모습으로 돌아간다. spec에서 펼친 상태를 저장하지 않기로 했다 |
| 조각의 첫 문장 | `em`의 `data-zf-first` 속성 | 스타일이 속성에서 읽어 그린다 |
| 아이콘 표시 | background가 설정에서 다시 계산 | service worker는 언제든 내려갈 수 있어 메모리에 두지 않는다 |

## 동작 순서

방을 열었을 때

1. fold가 `isZetaChatFrame`을 확인한다. 아니면 아무것도 하지 않는다.
2. 설정을 읽는다. 꺼져 있으면 저장소가 바뀌기를 기다리기만 한다.
3. 켜져 있으면 `html`에 `data-zf-on`과 스타일 변수를 붙이고, `findPieces`로 찾은 조각마다 `foldPiece`의 결과대로 표시를 붙인다.
4. 문서 본문의 변화를 지켜본다. 요소가 새로 그려지거나 글자가 바뀌면 다음 화면 갱신 때 한 번만 표시를 다시 붙인다. 속성의 변화는 지켜보지 않으므로 확장이 붙인 표시가 다시 일을 일으키지 않는다.

단축키를 눌렀을 때

1. background가 설정을 읽어 `toggleFold`로 뒤집고 저장한다.
2. background가 저장소 변화를 듣고 아이콘 표시를 바꾼다.
3. fold가 저장소 변화를 듣는다. 화면 가운데에 가장 가까운 말풍선의 위치를 재고, 표시를 붙이거나 모두 뗀 뒤, 목록이 자리를 다시 잡을 때마다 `scrollCorrection`만큼 스크롤을 옮긴다. 가장 최근 메시지를 보고 있으면 스크롤을 옮기지 않는다.

조각을 눌렀을 때

1. fold가 누른 대상에서 가장 가까운 `em[data-zf-first]`와 그 말풍선을 찾는다.
2. 말풍선이 접혀 있으면 `data-zf-open`을 붙인다.
3. 펼쳐져 있고 `isOnRefold`가 참이면 `data-zf-open`을 뗀다. 키보드의 Enter와 Space는 접힘과 펼침을 뒤집는다.
4. 펴거나 접기 전에 누른 조각의 첫 줄 높이를 `pieceLineTop`으로 재 두고, 목록이 자리를 다시 잡을 때마다 `scrollCorrection`만큼 스크롤을 옮긴다. 말풍선의 위쪽을 기준으로 삼지 않는 까닭은 위의 조각이 늘어나면 누른 줄이 그만큼 밀리기 때문이다. 가장 최근 메시지를 보고 있으면 스크롤을 옮기지 않는다. 글을 드래그해 고른 뒤의 누름은 무시한다.

## 기술 선택

| 결정 | 고른 것 | 이유 | 버린 대안 |
|---|---|---|---|
| 첫 문장만 보이게 하는 방법 | 속성과 `::before` | 노드와 글자를 건드리지 않는다. 답변이 나오는 동안 제타가 글자를 고쳐도 부딪히지 않는다. 끄면 속성만 떼면 된다 | 글을 `span` 둘로 쪼개기: 제타가 쥐고 있는 글자 노드가 바뀌어, 제타가 그 노드를 고치거나 지울 때 실패할 수 있다. 스타일만으로 폭 자르기: 처음 초안의 방식이고 문장 끝에서 자를 수 없다 |
| 「접기」 | `em`의 `::after` | 같은 이유로 버튼 노드를 넣지 않는다 | 버튼 넣기: 시험에서는 버텼지만, 답변이 나오는 중에 제타가 그 문단에 글을 덧붙이면 버튼이 글 사이에 낀다 |
| 스타일 넣기 | manifest의 content script `css` | 스크립트가 `style` 노드를 넣지 않아도 된다. 켜고 끄는 것은 `html`의 속성 하나다 | 스크립트로 `style` 넣기 |
| 켜고 끄는 신호 | `chrome.storage.local`과 변화 듣기 | 팝업, 단축키, 여러 탭이 같은 길로 간다. 메시지 타입이 필요 없다 | `chrome.tabs.sendMessage`: iframe을 골라 보내야 하고 `tabs` 권한이 든다 |
| 단축키 | manifest의 `commands` | 포커스가 iframe 안에 있어도 동작한다. 사용자가 크롬 설정에서 바꿀 수 있다 | content script에서 키 듣기: 바깥 페이지와 iframe에 따로 달아야 하고, 글을 입력하는 중의 키와 부딪힌다 |
| 아이콘 표시 | `chrome.action`의 배지 글자 | 권한이 들지 않는다 | 화면 안에 표시 띄우기: 제타 화면에 노드를 넣어야 한다 |
| 화면 변화 듣기 | 문서 본문에 `MutationObserver` 하나, 화면 갱신마다 한 번으로 묶음 | 목록이 묶음을 새로 그리는 것과 답변이 나오는 것을 한 길로 처리한다. 방을 막 열어 스크롤 영역이 아직 없을 때도 놓치지 않는다 | 스크롤 영역만 지켜보기: 영역이 그려지기 전에는 걸 곳이 없다. 주기적으로 다시 훑기: 접히기 전 모습이 잠깐 보인다 |
| 자리 지키기 | 기준 요소에 `ResizeObserver`를 걸어, 목록이 자리를 다시 잡은 바로 뒤이자 화면이 그려지기 전에 스크롤을 옮긴다. 화면 갱신 10번 동안 갱신마다 다시 건다 | 목록이 같은 화면 갱신 안에서 자리를 옮기므로 그 안에서 고쳐야 어긋난 모습이 그려지지 않는다. 뒤에 만든 `ResizeObserver`가 뒤에 불리는 순서에 기댄다 | `requestAnimationFrame`만 쓰기: 시험에서 20px 어긋난 모습이 한 번 그려졌다. 브라우저의 `overflow-anchor`: 제타가 꺼 두었다 |
| 가장 최근 메시지를 보고 있을 때 | 스크롤을 옮기지 않는다. 목록이 아래쪽을 기준으로 다시 쌓이게 둔다 | 스크롤을 옮기면 맨 아래에서 떨어져 최신 글의 끝이 화면 아래로 내려간다. 맨 아래에 붙어 있는 상태는 제타의 것이라 확장이 풀지 않는다. 대신 누른 줄은 그 조각이 늘어난 만큼 위로 올라간다 | 언제나 누른 줄을 제자리에 두기: 시험에서 스크롤 위치가 0에서 -20.5가 됐다 |
| 글자 크기 | 접혀 보이지 않는 지문 하나에서 읽어 `html`의 스타일 변수에 둔다. 변수가 없으면 스타일의 기본값 15px, 1.3으로 그린다 | 접힌 `em`은 글자 크기가 0이라 `::before`가 원래 크기를 물려받지 못한다. 인물의 지문과 내레이션 블록의 지문은 크기가 같았다 | 크기를 스타일에 고정하기: 제타의 글자 크기 설정을 따라가지 못한다 |
| 언어와 빌드 | TypeScript, esbuild로 진입점 셋을 묶는다 | content script는 정적 import를 못 쓰므로 묶어야 한다. 설정 파일 하나로 끝난다 | WXT, Vite 플러그인: 편하지만 감춰진 동작이 많아 면접에서 고칠 때 설명할 것이 늘어난다 |
| 화면 | 프레임워크 없이 HTML과 TypeScript | 팝업에 스위치가 하나다 | React |
| 테스트 | Vitest로 `src/core` 전부, 화면 조각으로 `src/zeta`와 `src/fold/marks.ts` | 판단이 순수 함수에 있어 브라우저 없이 검증된다 | |
| 통합 시험 | `e2e/run.mjs`. Chrome for Testing에 묶은 확장을 설치하고, 디버깅 프로토콜로 요청을 가로채 제타를 흉내 낸 페이지를 연다 | manifest, iframe 주입, 팝업, 배지, 저장이 맞물리는 것은 단위 테스트로 볼 수 없다. 제타 서버에 닿지 않아 로그인과 하루 한도 없이 되풀이할 수 있다. Node에 든 WebSocket만 써서 의존성이 늘지 않는다 | Playwright: 의존성과 브라우저 내려받기가 는다. 실제 제타에서만 확인하기: 되풀이하기 어렵다 |
| 권한 | `storage`, content script 대상 `https://frame.pingpong.ai/*` | 기능에 필요한 최소다. 제타 페이지 자체의 권한은 001에서 필요 없다 | |

## 수용 기준을 확인하는 방법

| 수용 기준 | 자동 테스트 | 실제 제타에서 확인 |
|---|---|---|
| AC-1, AC-5 | `settings`: 값이 없을 때, 모양이 다를 때 기본값 | 새로 설치하고 방 열기. 브라우저를 닫았다 열기 |
| AC-2, AC-3, AC-4 | `settings`: 뒤집기. `sentence`: 첫 문장 | 방을 연 채 단축키와 팝업으로 켜고 끄기. 끈 뒤 붙인 속성이 0개인지 확인 |
| AC-6, AC-12 | `sentence`: 문장 하나, 문장 부호 없음, 끝의 공백 | 문장이 하나뿐인 지문과 지문만 있는 말풍선 보기 |
| AC-7, AC-8 | `geometry`: 「접기」 위와 밖 | 조각 누르기, 「접기」 누르기 |
| AC-9, AC-10 | `chat-dom`: 나오고 있는 말풍선에서는 조각을 찾지 않는다. `sentence`: 첫 문장이 아직 끝나지 않은 글 | 메시지를 보내고 재생성하며, 화면이 그려지기 직전의 상태를 화면 갱신마다 읽는다 |
| AC-11 | 없음 | 위로 올려 예전 답변 보기 |
| AC-13 | `chat-dom`: 내 메시지의 클래스 이름이 바뀌어도 내 메시지의 `em`은 고르지 않는다 | 별표로 감싼 글을 넣어 보낸 내 메시지 보기 |
| AC-14 | `geometry`: 스크롤 보정 값, 누른 조각의 첫 줄 높이, 화면 밖 상자의 거리 | 켜고 끌 때와 펴고 접을 때 겹침, 빈틈, 기준으로 삼은 높이를 화면 갱신마다 잰다 |
| AC-15, AC-17 | 없음 | 확장을 켠 상태와 끈 상태에서 메시지 메뉴, 보내기, 재생성, 추천 답변 비교 |
| AC-16 | 없음 | Tab, Enter, Space로 펴고 접기. 접근성 트리에 원래 글 전체가 한 번만 있는지 확인 |
| AC-18 | `sentence`와 `geometry`는 빈 글과 빈 상자를 받아도 오류를 던지지 않는다. `chat-dom`: 클래스 이름이 다르면 빈 결과. `guard`: 던진 오류를 처리 함수에 넘긴다 | 통합 시험에서 확장 코드 안에 오류를 일으켜 본다 |
| AC-19 | 없음 | 개발자 도구에서 확장이 보낸 요청이 없는지, 저장소에 설정만 있는지 확인 |

통합 시험 `npm run e2e`는 AC-1부터 AC-8, AC-11부터 AC-13, AC-16, AC-18, AC-19를 제타를 흉내 낸 페이지에서 확인한다. 흉내 낸 페이지는 관측한 구조를 본뜬 것이다. 다음은 통합 시험만으로는 확인되지 않는다.

- AC-9: 관측한 구조를 흉내 낸다. 글자 노드 하나짜리 말풍선에 글이 이어 붙는 동안에는 아무것도 붙이지 않고, 그 말풍선이 `em`이 있는 새 요소로 바뀌면 접는지 본다. 제타가 실제로 바꾸는 때와 화면이 그려지는 순서는 실제 제타에서 본다.
- AC-14: 스크롤 영역 하나를 흉내 내어 누른 줄이 제자리에 있는지 본다. 제타의 목록이 자리를 다시 잡는 것과 겹침, 빈틈은 실제 제타에서 잰다.
- AC-15: 조각에 `role`이 없다는 전제만 본다. 메뉴가 열리는지는 실제 제타에서 본다.
- AC-10, AC-17: 실제 제타에서만 본다.
- 단축키는 명령 이벤트를 직접 일으켜 확인한다. 실제 키 누름은 사람이 확인한다.

## 위험

| 위험 | 대응 |
|---|---|
| 제타가 나오는 중의 글을 그리는 방법을 바꾼다 | 지금은 글자 노드 하나라 확장이 건드리지 않는다. `em`으로 그리기 시작하면 첫 문장이 끝나고 다음 글이 온 조각부터 접힌다. 글이 바뀔 때마다 표시를 다시 맞추므로 낡은 첫 문장이 남지 않는다 |
| 답변이 나오는 동안 펼쳐 둔 말풍선이 답변이 끝날 때 접힌다 | 제타가 그려져 있던 말풍선을 모두 새로 그리기 때문이다. 펼친 상태를 기억하지 않기로 한 것의 결과로 둔다. 고치려면 묶음의 `data-key`와 묶음 안의 순서로 펼친 말풍선을 기억해야 한다 |
| 이전 답변이 있는 답변에서는 화면 밖에 놓인 이전 답변의 조각에도 Tab이 멈춘다 | 제타의 이전 답변 안에 있는 버튼에도 원래 Tab이 멈춘다. 조각이 멈추는 자리를 그만큼 더한다. 화면은 움직이지 않았다. 이전 답변이 왼쪽 밖에 있을 때만 확인했다 |
| 가장 최근 메시지를 보고 있을 때 펼치면 누른 줄이 위로 올라간다 | 올라가는 거리는 그 조각이 늘어난 높이다. 채팅 화면이 새 글을 받을 때와 같은 움직임이고, 맨 아래에 붙어 있는 것을 먼저 지킨다 |
| 문장 부호 바로 뒤에 닫는 따옴표나 괄호가 오면 그곳을 문장의 끝으로 보지 않는다 | 방 6곳의 지문 조각에서 그런 글은 0개였다. 그런 조각은 덜 접히거나 접히지 않을 뿐이라 그대로 둔다 |
| 제타가 클래스 이름이나 구조를 바꾼다 | `chat-dom`이 아무것도 찾지 못하고, 아무것도 접히지 않는다. 고칠 곳은 `chat-dom.ts` 하나다 |
| 제타가 목록이 자리를 다시 잡는 때를 바꾼다 | 화면 갱신마다도 한 번씩 고치므로 자리는 돌아온다. 그때는 어긋난 모습이 한 번 그려질 수 있다 |
| 자리를 지키는 화면 갱신 10번 동안 사용자가 스크롤하면 그 스크롤이 먹히지 않는다 | 60Hz 화면에서 0.17초다. 늘리면 스크롤이 굼떠 보이고 줄이면 늦게 오는 자리 변화를 놓친다. 시험에서는 자리 변화가 첫 화면 갱신에 끝났다. 잇달아 눌러도 한 번에 하나만 돌므로 이 시간이 겹쳐 늘지 않는다 |
| 단축키를 아주 빠르게 두 번 누르면 두 번 다 같은 값을 읽어 한 번만 바뀔 수 있다 | 읽고 쓰는 사이가 짧아 사람의 누름으로는 일어나기 어렵다고 본다. 순서를 세우려면 service worker에 상태를 둬야 해서 그대로 둔다 |
| 글자 크기 0이 화면 읽기 프로그램에 영향을 준다 | 원래 글은 그대로 읽히고 `::before`와 `::after`의 글은 대체 글을 비워 읽히지 않게 한다. Chrome 151의 접근성 트리에서 원래 글 전체가 글자 노드 하나로 드러나는 것을 확인했다. 통합 시험이 이것을 본다 |
| 사용자가 제타의 글자 크기를 바꾼다 | 표시를 다시 붙일 때마다 접혀 보이지 않는 지문에서 글자 크기를 다시 읽는다. 화면의 지문이 모두 접혀 있으면 앞서 읽은 값을 쓴다 |
| 같은 iframe 주소를 다른 서비스가 쓴다 | 바깥 페이지가 제타가 아니면 아무것도 하지 않는다 |
| 제타의 대화 캡처가 접힌 모습을 담는다 | 구현 뒤 확인한다. 담기면 README의 한계에 적는다 |

## 확정한 것

1. 접는 방법: 노드를 넣지 않고 속성과 `::before`, `::after`로 그린다.
2. 모듈 경계: core, zeta, fold, background, popup, shared.
3. 계약: `Settings`와 `TOGGLE_FOLD_COMMAND`, 화면에 붙이는 속성 이름.
4. 신호: 메시지 없이 저장소 변화만 듣는다.
5. 기술: TypeScript, esbuild, Vitest, 화면 프레임워크 없음.
