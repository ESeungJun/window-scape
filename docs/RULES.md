# 코드 규칙표

이 저장소의 코드 규칙마다 무엇이 막는지 적는다. 장치가 없으면 `글` 이라고 그대로 적는다.
`scripts/harness/check-rules.sh` 가 적힌 장치·시험 파일이 실제로 있는지, 장치에 시험이 있는지 확인한다(CI 에서도 돈다).

규칙이 생기는 곳은 세 군데다.
- **설계서**: `docs/설계서.md` "구조 규칙" 표(`S1`, `S2` …: 의존 방향, 모듈 경계, 금지 API). 출처 칸에 `설계서 S1` 처럼 ID 를 적는다. 빠진 ID 가 있으면 check-rules 가 실패한다. 구현 하네스를 깔 때 몇 개를 바로 장치로 만든다.
- **리뷰 지적**: review-all·사람 리뷰에서 같은 지적이 두 번 나오면 여기에 올린다.
- **사용자 지적**: 사용자가 같은 실수를 두 번 짚으면 여기에 올린다.

경로는 백틱으로 감싸고 `/` 나 `.` 이 들어가게 쓴다(예: `lint.config.js`, `tests/rule1.test.ts`). 칸 안에 세로선을 쓰려면 `\|`.

장치로 만드는 순서: 코드 구조·타입으로 아예 못 하게 → 린트 규칙 → 테스트 → CI → 그래도 판단이 필요하면 글.
새 장치는 **과거 실수를 시험으로 먼저 넣어 실패하는 것을 확인한 뒤** 만든다.

| 번호 | 규칙 | 출처 | 장치 | 시험 | 메모 |
|---|---|---|---|---|---|
| 1 | `src/data/` 는 `scene/`·`ui/`·`main.ts`·`widget.ts` 를 가져오지 않는다 | 설계서 S1 | `test/structure.test.ts` | `test/structure.test.ts` | 시험 파일이 곧 장치(import 를 읽어 검사). `npm test` 로 CI 에서 돈다. 확장자(`.js`)·폴더(`'../ui'`)·백틱 동적 import 로 비켜 가는 꼴도 시험 데이터로 막는다(#11) |
| 2 | 색은 디자인 토큰으로만 쓴다(하드코딩 금지) | design-system 4절 | `scripts/harness/check-tokens.sh` | `scripts/harness/tests/check-tokens.test.sh` | 2026-12-16 기준선: 파일 15개 129곳(`src/style.css`, `src/util.ts`, `src/scene/*` 의 Three.js 재질·하늘 색), 이슈 #9. 토큰 원본·기준선은 `scripts/harness/tokens.allow`(기존 위반은 `check-tokens.sh --baseline` 으로 옮김). 화면이 없는 저장소는 이 줄, CI 단계, `check-tokens.sh`·`tokens.allow`·`tests/check-tokens.test.sh` 를 지운다 |
| 3 | 기능 지도의 코드·확인 스크립트·시나리오가 실제로 있다 | qa-check | `scripts/harness/check-map.sh` | `scripts/harness/tests/check-map.test.sh` | 지도는 `docs/기능지도.md`, 확인 스크립트는 `scripts/verify/` |
| 4 | 문서가 코드 전환을 따라오고, 실수 기록이 멈추지 않는다(경고) | keel #108·#110 | `scripts/harness/check-drift.sh` | `scripts/harness/tests/check-drift.test.sh` | 문서를 고친 뒤 새 폴더, 규칙표 뒤 fix 커밋 10개 초과, 같은 범위 fix 3번을 알림. 관계없는 폴더는 `scripts/harness/drift.ignore`. review-all 이 리뷰 시작 때 돌림 |
| 5 | `src/scene/` 는 `ui/`·`main.ts`·`widget.ts` 를 가져오지 않는다 | 설계서 S2 | `test/structure.test.ts` | `test/structure.test.ts` | 장면과 패널은 `src/main.ts` 가 잇는다 |
| 6 | `@tauri-apps/*` 는 `src/widget.ts`·`src/ui/desktop-settings.ts` 에서만 가져온다 | 설계서 S3 | `test/structure.test.ts` | `test/structure.test.ts` | 웹 버전이 Tauri 없이 돈다 |
| 7 | CI 자리가 하네스 검사·시험을 다 부른다 | keel #121 | `scripts/harness/check-ci.sh` | `scripts/harness/tests/check-ci.test.sh` | CI 자리는 `.github/workflows/ci.yml`. 검사를 더하거나 CI 를 옮기면 같은 PR 에서 고친다 |

## keel 과 다른 점

- CI: 공개 저장소라 GitHub Actions `ci.yml` 을 쓴다(기본 러너 ubuntu-latest 만, artifact·로그 보관 1일). push·PR 마다 `npx tsc --noEmit`·`npm test`(1·5·6번 포함)·하네스 검사를 돈다. Rust/Tauri 빌드는 무거워 `release.yml`(태그)에만 둔다. 비공개 저장소의 `scripts/ci-local.sh` 는 두지 않는다.
- 린트: 린터(ESLint 등)는 아직 없다. 타입 검사(`strict`, `noUnusedLocals`)가 그 자리를 맡는다. 두 번 나온 실수가 타입으로 안 막히면 그때 린터를 정한다(`docs/도구.md`).
- 색 토큰: 3D 장면 색(Three.js 재질·하늘·안개)은 화면 토큰이 아니라 장면 팔레트라 지금은 기준선으로 둔다. 화면을 M 이상 고칠 때 `design-system` 으로 토큰을 정하며 줄인다.

## 실수 기록

`mistake-guard` 스킬로 적는다. 같은 꼴이면 횟수만 올린다. 횟수가 2 이상이면 표 번호(위 표의 번호)나 `보류: 이유` 를 적는다. 비면 `check-rules.sh` 가 실패한다.

| 날짜 | 실수 | 어디서 발견 | 횟수 | 표 번호 |
|---|---|---|---|---|
