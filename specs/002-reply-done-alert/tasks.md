# tasks 002: 답변 완료 알림

상태: 2026-12-13에 plan이 확정된 뒤 다시 썼다. 같은 날 T1부터 T9까지 끝났다. T8에서 사람이 할 확인은 [checks.md](checks.md)에 있다.
plan: [plan.md](plan.md)

각 작업은 커밋 하나다. 순수 함수는 테스트를 먼저 쓴다. 001의 코드와 규칙을 그대로 따른다.

| 번호 | 작업 | 건드리는 곳 | 끝났다는 기준 |
|---|---|---|---|
| T1 | 계약과 설정 | `src/shared/contracts.ts`, `src/core/settings.ts`와 테스트 | `Settings`에 알림 값이 둘 있다. 값마다 따로 기본값을 쓴다. 001에서 저장된 `{ foldEnabled: true }`를 읽어도 접기 값이 그대로다 |
| T2 | 답변 요청 가리기와 끝 판단 | `src/zeta/reply-request.ts`, `src/core/reply-outcome.ts`와 테스트 | 보내기와 재생성 주소, 다른 주소, 다른 방식, 깨진 주소의 테스트가 통과한다. 상태 200만 끝난 것이고, 시작 시각이 없으면 걸린 시간이 `null`이다 |
| T3 | 알릴지 정하기, 문구, 제목 표시 | `src/core/alert-policy.ts`, `src/core/title-badge.ts`와 테스트 | AC-3, AC-7, AC-8에 대응하는 테스트가 통과한다. 표시를 두 번 붙여도 하나다 |
| T4 | background: 요청 듣기와 알림 | `src/background/replies.ts`, `src/background/alerts.ts`, `src/background/index.ts`, `manifest.json` | 빌드와 타입 검사가 통과한다. 권한이 plan에 적은 것과 같다 |
| T5 | page: 알릴지 정하고 제목 바꾸기 | `src/page/index.ts`, `src/zeta/page-dom.ts`와 테스트, `build.mjs`, `manifest.json` | `ReplyEnded`를 받으면 `AlertDecision`으로 답한다. 돌아오면 표시를 떼고 `ReplySeen`을 보낸다 |
| T6 | 팝업 스위치 | `src/popup` | 알림과 방 제목 스위치가 저장소의 값을 따르고 바꾼다. 접기 스위치는 그대로 동작한다 |
| T7 | 통합 시험 | `e2e/` | 흉내 낸 답변 요청으로 AC-1부터 AC-3, AC-5부터 AC-8, AC-10, AC-12를 확인한다. 001의 확인이 그대로 통과한다 |
| T8 | 실제 제타 확인 | `specs/002-reply-done-alert/checks.md` | 실제 메인 페이지에서 방 제목이 읽히고 제목 표시가 붙었다 떼어진다. 설치한 확장으로 하는 확인은 사람이 할 목록으로 적는다 |
| T9 | README | `README.md` | 두 기능의 동작, 권한, 한계가 적혀 있다 |

## 순서와 묶음

- T1이 먼저다. T2와 T3은 서로 기대지 않는다.
- T4와 T5는 T1부터 T3이 끝난 뒤다. `manifest.json`은 T4가 권한을, T5가 content script를 더한다.
- T7은 T4부터 T6이 끝난 뒤다. 요청을 가로채 흉내 낸 응답에도 `webRequest` 이벤트가 오는지를 가장 먼저 본다. 오지 않으면 시험 서버를 띄운다.
- T8에서 설치한 확장을 실제 제타에서 쓰는 확인은 사람이 한다. 압축해제된 확장을 올리는 창은 에이전트가 누를 수 없다.
