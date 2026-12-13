# tasks 001: 지문 접기

상태: plan은 2026-12-13에 확정됐고, 같은 날 T1부터 T14까지 끝났다. 확인한 결과는 [checks.md](checks.md)에 있다.
plan: [plan.md](plan.md)

각 작업은 커밋 하나다. 작업마다 만지는 파일이 겹치지 않게 나눴다. core와 zeta, marks 작업은 테스트를 먼저 쓴다.

| 번호 | 작업 | 만지는 파일 | 끝났다는 증거 |
|---|---|---|---|
| T1 | 뼈대 | `package.json`, `tsconfig.json`, `build.mjs`, `vitest.config.ts`, `manifest.json`, `icons/`, `.gitignore`, 빈 진입점 셋 | `npm run build`가 `dist`를 만든다. `npm run typecheck`와 `npm test`가 통과한다. manifest에 단축키, content script, 권한이 plan대로 들어 있다 |
| T2 | 계약과 설정 | `src/shared/contracts.ts`, `src/core/settings.ts`와 테스트 | 값이 없을 때, 모양이 다를 때 기본값을 쓰는 테스트와 뒤집기 테스트 통과 |
| T3 | 첫 문장 | `src/core/sentence.ts`와 테스트 | 문장 둘, 문장 하나, 문장 부호 없음, 물음표와 느낌표, 말줄임표, 끝의 공백, 빈 글, 끝나지 않은 첫 문장 테스트 통과 |
| T4 | 위치 계산 | `src/core/geometry.ts`와 테스트 | 「접기」 위와 밖, 스크롤 보정 값 테스트 통과 |
| T5 | 제타 화면 읽기 | `src/zeta/chat-dom.ts`, 테스트, 테스트용 화면 조각 | 관측한 구조를 본뜬 화면 조각에서 인물 말풍선과 내레이션 블록의 지문만 찾고 내 메시지의 지문은 빼는 테스트 통과. 구조가 다르면 빈 결과를 돌려주는 테스트 통과. 화면 조각의 글은 지어낸 것이다 |
| T6 | 표시 붙이기와 스타일 | `src/fold/marks.ts`, `src/fold/fold.css`, 테스트 | 붙였다 떼면 속성이 0개이고, 붙이는 동안 노드 수와 글자가 그대로라는 테스트 통과 |
| T7 | 접기 동작 | `src/fold/index.ts`, `src/fold/press.ts`, `src/fold/place.ts` | 답변이 이미 있는 방에서 AC-2, AC-3, AC-6, AC-7, AC-8, AC-11, AC-12, AC-13, AC-14, AC-16 확인 |
| T8 | 단축키와 아이콘 표시 | `src/background/index.ts` | 단축키로 설정이 바뀌고 아이콘 표시가 따라 바뀐다 |
| T9 | 팝업 | `src/popup/` | AC-4, AC-5 확인. 팝업에 지금의 단축키가 보인다 |
| T10 | 답변이 나오는 동안 확인 | 필요하면 `spec.md`, `plan.md`, `src/fold/`, `src/zeta/` | 메시지를 보내고 재생성하며 AC-9, AC-10을 확인한다. 구조가 다르면 문서를 먼저 고친다 |
| T11 | 실제 제타 확인표 | `specs/001-fold-narration/checks.md` | 수용 기준 19개의 결과와 확인한 날짜, 방법을 적는다 |
| T12 | README | `README.md` | 저장소만 보고 설치해 쓸 수 있다. 한계가 적혀 있다 |
| T13 | 통합 시험 | `e2e/`, `package.json` | `npm run e2e`가 통과한다. 끝난 뒤 시험용 브라우저 프로세스가 남지 않는다 |
| T14 | 검토에서 나온 것 고치기 | `src/zeta/chat-dom.ts`, `src/fold/`, `src/core/geometry.ts`, `e2e/`, 테스트 | 구현을 만들지 않은 세션이 읽고 찾은 것을 고친다. 내 메시지의 클래스 이름이 바뀌어도 내 메시지가 접히지 않는다. 조각이 둘인 말풍선에서 아래 조각을 눌러도 누른 줄이 제자리에 있다. 늦게 도는 콜백에서 오류가 나도 표시를 모두 뗀다 |

## 순서와 묶음

- T1이 먼저다. T2, T3, T4는 서로 기대지 않는다. T5와 T6은 T2 뒤, T7은 T3부터 T6까지가 끝난 뒤다. T8과 T9는 T2 뒤면 된다.
- T13은 T7부터 T9까지가 끝난 뒤면 된다. T11보다 먼저 해서 확인표에 결과를 적는다.
- T14는 T13 뒤다. 고친 뒤 통합 시험과 실제 방 확인을 다시 한다.
- T10은 제타 웹의 하루 한도가 풀린 뒤에 한다. 나머지보다 먼저 확인할 수 있으면 먼저 한다.
- 실제 제타에서 확인할 때 확장은 제타의 버튼을 대신 누르지 않는다. 메시지를 보내는 것은 확인하는 사람이다.
