# tasks 002: 답변 완료 알림

상태: 낡은 초안. 2026-12-12에 쓴 것이고 이전 plan을 따른다. plan은 2026-12-13에 다시 썼다. plan이 확정되면 이 목록을 다시 쓴다.
plan: [plan.md](plan.md)

각 작업은 커밋 하나다. core 작업은 테스트를 먼저 쓴다.

| 번호 | 작업 | 끝났다는 증거 |
|---|---|---|
| T1 | 뼈대: `package.json`, `tsconfig.json`, esbuild 스크립트, `manifest.json`, 아이콘 | `npm run build`가 `dist`를 만들고 크롬이 오류 없이 불러온다 |
| T2 | `src/shared/contracts.ts`와 타입 가드 | 타입 검사 통과, 가드 테스트 통과 |
| T3 | `src/core/sse.ts` | 조각이 이벤트 중간에서 잘리는 경우, 주석 줄, 빈 줄 테스트 통과 |
| T4 | `src/core/zeta-stream.ts` | 보내기와 재생성 주소, 다른 주소, 두 완료 이벤트, 모르는 이벤트, 깨진 JSON 테스트 통과 |
| T5 | `src/core/reply-tracker.ts` | 완료, 완료 없이 닫힘, 취소, 결과가 한 번만 나오는지 테스트 통과 |
| T6 | `src/core/alert-policy.ts`, `src/core/title-badge.ts` | 수용 기준 AC-3, AC-7, AC-8, AC-10에 대응하는 테스트 통과 |
| T7 | `src/tap`: `fetch` 감싸기 | 실제 제타에서 답변이 끝나면 콘솔에 `TapSignal`이 한 번 보인다. 확장을 켜도 답변 글이 같다 |
| T8 | `src/bridge`: 신호 검증, 알릴지 판단, 탭 제목, 돌아오면 정리 | AC-2, AC-3, AC-5 확인 |
| T9 | `src/background`: 알림 만들기, 닫기, 클릭 | AC-1, AC-4, AC-9 확인 |
| T10 | `src/popup`: 스위치 둘 | AC-7, AC-8 확인 |
| T11 | 실제 제타 확인표를 채운다 | plan의 확인 표에 있는 수용 기준 12개의 결과를 `checks.md`에 적는다 |
| T12 | README: 설치, 사용법, 구조, 한계 | 저장소만 보고 설치해 쓸 수 있다 |
