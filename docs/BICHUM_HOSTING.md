# 비춤 독립 도메인과 Firebase Hosting

이 문서는 `https://bichum.net` 통합 호스팅, 대용량 영상 R2 분리, 장애 복구, ChatGPT Codex와 같이 작업할 때의 주의사항을 정리합니다.

공식 주소는 https://bichum.net/ 입니다. 기존 GitHub Pages는 이전 링크와 기기에 남은 기록을 위해 유지합니다. 두 서비스가 함께 읽는 `/picbook/cutover.json`에서 `enabled`와 `redirect`를 켜면 일반 접속은 같은 경로로 이동합니다. 이전 주소의 `/picbook/migrate/`는 항상 열립니다. 아직 동기화되지 않은 회원 기록은 먼저 원래 주소에서 저장하고, 비회원 기록은 동의 후 옮깁니다. 새 주소의 확인 이미지나 전환 설정을 받지 못한 경우 기존 서비스를 엽니다.

## 경로

| 주소 | 내용 |
| --- | --- |
| `/` | 비춤 연구소 홈 |
| `/playground/`, `/playground` | 비춤 놀이터. 동네방네에서 지역별 게임을 열거나 같은 링크의 QR 코드를 공유한다. |
| `/stories/`, `/stories/<slug>/` | 비춤 연구소 이야기 게시판. 그림은 `/lab/bichum-story/`에서 제공한다. |
| `/tools/`, `/tools` | 비춤 도구모음. 선생님이 쓰는 도구를 원래 주소로 연다. |
| `/apps/`, `/apps` | 쨈 쌤의 스마트 문방구 안드로이드 앱 모음 |
| `/number/`, `/number` | 비춤 수학. `hosting/number/`의 정적 수업 파일을 복사한다. 진도는 브라우저에 저장하며 수업 지도에서 파일로 옮길 수 있다. |
| `/picbook/`, `/picbook/**` | 비춤 픽쳐북 |
| `/wordverse/`, `/wordverse/**` | 비춤 어휘 |
| `/admin/` | `/picbook/members/` 회원 관리로 이동 |
| `/picbook/stats/` | 마스터만 여는 비춤넷 통계 |
| `/picbook/migrate/` | 비회원 학습 기록 동의 이전 |
| `/api/commerce/**` | `commerce` Cloud Function (`asia-northeast3`). 함수가 배포된 뒤에만 Hosting 리라이트에 포함 |
| `/lens/`, `/hunter/` | 공개하지 않음 |

Firebase 프로젝트는 기존 `picbook-app-f0ce0`을 유지합니다. Auth·Firestore 데이터를 삭제하거나 초기화하지 않습니다.

## 유료 정책

- 비춤 어휘: 99일 차까지 무료, 100일 차부터 이용권
- 픽쳐북: 비춤 동화를 제외한 일반 도서는 무료
- 함수 환경: `STORE_MODE=test`, `STORE_LIVE_APPROVED=no`, `SMARTSTORE_ENABLED=no`
- GitHub Pages에서는 카드 결제창을 열지 않습니다. `bichum.net`에서도 `VITE_STORE_ORIGIN`이 현재 출처와 같고 상점 설정이 준비된 경우에만 결제 화면이 열립니다. 이 저장소는 실판매를 켜지 않습니다.

## 필요한 GitHub Secrets / Variables

| 이름 | 종류 | 용도 |
| --- | --- | --- |
| `FIREBASE_SERVICE_ACCOUNT_PICBOOK` | Secret | Hosting 배포용 서비스 계정 JSON |
| `FIREBASE_PROJECT_ID` | Variable | 기본값 `picbook-app-f0ce0` |
| `VITE_STORE_ORIGIN` | Variable | 결제 Hosting origin. 비우면 카드 결제를 열지 않음 |
| `VITE_MEDIA_ORIGIN` | Variable | 예: `https://media.bichum.net`. 있으면 1080p 원본 2개를 Hosting에서 제외 |
| `VITE_PAGES_CUTOVER` | Variable | Pages 전환. 비워 두면 cutover.json을 따릅니다. `banner` 또는 `redirect` |
| `VITE_COMMERCE_REWRITE` | Variable | `true`일 때만 Hosting에 `/api/commerce/**` 리라이트를 넣음. Spark 기본값은 비움 |

Cloudflare R2 업로드용 키는 이 저장소에 두지 않습니다. R2 버킷에 아래 두 파일을 올린 뒤 공개 도메인만 `VITE_MEDIA_ORIGIN`에 넣습니다.

- `films/Bichum-111s-1080p.mp4`
- `films/Bichum-Picturebook-74s-1080p.mp4`

`VITE_MEDIA_ORIGIN`이 없으면 앱과 Hosting 모두 기존 `/picbook/films/` 경로를 사용합니다.

## 로컬에서 통합 산출물 만들기

```sh
npm ci
npm test
npm run build
# 비춤 어휘 저장소를 받은 뒤
npm ci --prefix ../wordverse
npm run build --prefix ../wordverse
WORDVERSE_DIST=../wordverse/dist npm run build:hosting
```

미리보기 확인:

```sh
npx firebase-tools emulators:start --only hosting
```

실서비스 배포는 소유자가 `main`에 반영한 뒤에만 진행합니다. 이 작업 브랜치에서는 프로덕션 배포를 하지 않습니다.

## Spark 무료 프로젝트와 commerce 리라이트

현재 `picbook-app-f0ce0`는 Spark 무료 요금제이며 `commerce` Cloud Function이 아직 배포되어 있지 않습니다. Functions 배포에는 Blaze 요금제가 필요합니다. 이 저장소는 요금제를 바꾸거나 함수를 배포하지 않습니다. `STORE_MODE=test`, `STORE_LIVE_APPROVED=no`, `SMARTSTORE_ENABLED=no`도 유지합니다.

확인한 Firebase CLI 동작(`firebase-tools` 15.40.0):

- Hosting 리라이트가 아직 없는 함수를 가리키면 `Unable to find a valid endpoint for function commerce, but still including it in the config` 경고를 내고 배포는 계속합니다.
- 다만 CLI 11.4.0처럼 같은 상황에서 배포를 실패로 끝낸 버전이 있었고, 함수가 다른 리전에만 있으면 `Unable to find a valid endpoint for function. Functions matching the rewrite are present but in the wrong region.` 오류가 납니다.
- Spark에서는 Functions API 조회가 거부될 수도 있습니다.

그래서 배포 워크플로는 `scripts/prepare-firebase-hosting.mjs`로 `firebase.deploy.json`을 만듭니다.

- 기본값: `/api/commerce/**` 리라이트를 빼고 Hosting만 배포합니다. 프로덕션은 `firebase deploy --only hosting --config firebase.deploy.json`을 사용합니다. 미리보기 채널은 `hosting:channel:deploy --config firebase.deploy.json`을 사용하며, 이 명령의 `--only`는 사이트/타깃 이름이므로 단일 기본 사이트에서는 붙이지 않습니다.
- `commerce` 함수를 배포한 뒤에만 GitHub Variable `VITE_COMMERCE_REWRITE=true`로 바꿉니다. 그때 `firebase.json`의 리라이트가 배포 설정에 다시 들어갑니다.

로컬에서 같은 설정을 만들 때:

```sh
node scripts/prepare-firebase-hosting.mjs
npx firebase-tools emulators:start --only hosting --config firebase.deploy.json
```

## wordverse-updated 연동

`wordverse` 저장소 PR #23의 `notify-hosting.yml`은 `main`에 어휘가 반영되면 picbook으로 `repository_dispatch`를 보냅니다.

- 이벤트 이름: `wordverse-updated`
- payload: `repo`, `sha`, `ref`
- picbook 워크플로 `.github/workflows/deploy-firebase-hosting.yml`이 이 이벤트를 받아 picbook `main`과 해당 wordverse `sha`를 함께 빌드한 뒤 프로덕션 Hosting에 재배포합니다.

GitHub는 `repository_dispatch`를 **기본 브랜치(`main`)에 워크플로 파일이 있을 때만** 실행합니다. 이 PR이 머지되기 전에는 어휘 쪽 dispatch가 picbook 워크플로를 시작하지 않습니다.

### wordverse에 넣을 `PICBOOK_DISPATCH_TOKEN`

Fine-grained PAT 기준 최소 권한:

1. GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token
2. Resource owner: `dmlwjd85`
3. Repository access: **Only select repositories** → `picbook`만 선택. `wordverse`는 넣지 않습니다.
4. Repository permissions:
   - **Contents: Read and write**  
     `POST /repos/dmlwjd85/picbook/dispatches`에 필요합니다.
   - Metadata: Read-only 는 토큰 생성 시 자동으로 포함됩니다.
5. 다른 권한(Actions, Administration, Workflows, Secrets 등)은 주지 않습니다.
6. 만든 토큰을 **wordverse** 저장소 Secret `PICBOOK_DISPATCH_TOKEN`에 넣습니다. picbook 저장소에는 이 토큰을 넣지 않습니다.

Classic PAT를 쓴다면 `repo` 범위가 필요하지만, 가능하면 위 Fine-grained PAT를 사용합니다.

### 어휘만 갱신했을 때 두 서비스가 함께 재배포되는지 확인

이 확인은 picbook PR #33과 wordverse PR #23이 각각 `main`에 반영된 뒤에만 할 수 있습니다. 그 전에는 아래 “머지 전 검수”를 사용합니다.

1. picbook `main`에 `deploy-firebase-hosting.yml`이 있고, `on.repository_dispatch.types`에 `wordverse-updated`가 있는지 확인합니다.
2. wordverse Secret `PICBOOK_DISPATCH_TOKEN`이 설정되어 있는지 확인합니다.
3. wordverse `main`에 어휘만 반영하거나, wordverse Actions에서 `Notify integrated hosting`을 수동 실행합니다.
4. wordverse 워크플로 로그에 `Request picbook integrated hosting rebuild`가 성공했는지 확인합니다. 토큰이 없으면 건너뛰고 성공으로 끝납니다.
5. picbook Actions에서 `Deploy Bichum to Firebase Hosting`이 `repository_dispatch`로 시작됐는지 확인합니다.
6. 빌드 로그에서 picbook과 `.wordverse`를 모두 checkout·빌드했는지, 프로덕션 작업이 실행됐는지 확인합니다. 미리보기 작업은 이 이벤트에서 실행되지 않아야 합니다.
7. `FIREBASE_SERVICE_ACCOUNT_PICBOOK`이 있으면 `https://bichum.net/picbook/release.json`과 `https://bichum.net/wordverse/release.json`의 `builtAt`이 이번 배포 시각으로 바뀌었는지 확인합니다.
8. 기존 GitHub Pages의 두 서비스 주소에서 비춤넷으로 연결되는지 확인합니다. 기기에 남은 기록이 있으면 동기화 또는 이전 안내가 나타나고, 이전 주소의 `/picbook/migrate/`도 열려야 합니다.

### 머지 전 검수

- picbook PR에서는 통합 빌드와 CI가 실행됩니다. 미리보기 배포는 `FIREBASE_SERVICE_ACCOUNT_PICBOOK`이 있을 때만 수행됩니다.
- 브랜치에서 미리보기 채널을 시험하려면 picbook Actions → `Deploy Bichum to Firebase Hosting` → Run workflow → 해당 브랜치 선택 → `target=preview`를 사용합니다. 필요하면 `wordverse_ref`에 검수할 어휘 브랜치를 넣습니다.
- 같은 화면에서 `target=production`을 골라도, 실행 브랜치가 `main`이 아니면 프로덕션 작업이 실패하고 배포하지 않습니다.
- `wordverse-updated` 수신과 프로덕션 재배포는 picbook 워크플로가 `main`에 들어간 뒤에만 동작합니다.

### 예전 배포본 자동 정리

Firebase Hosting 무료 저장 공간은 10GB이고 배포본 하나가 약 0.55GB입니다. 가득 차면 새 배포가 `429 ... Hosting storage quota` 오류로 막힙니다.

- 운영에 배포할 때마다 올리기 전과 올린 뒤에 `node scripts/hosting-usage.mjs prune`을 실행해, 운영에 최근 올린 3개만 남기고 지웁니다.
- 지금 쓰는 배포본과 미리보기 배포본은 지우지 않습니다. 미리보기는 7일 뒤 저절로 없어집니다.
- 정리에 실패해도 배포는 계속하고, Actions에 경고를 남깁니다.
- 콘솔에서 되돌릴 수 있는 것은 남아 있는 최근 배포본까지입니다. 더 오래된 상태는 저장소의 해당 커밋으로 다시 배포합니다.
- 지울 대상을 미리 보려면 `Run workflow` → `target=usage`를 씁니다. 이때는 아무것도 지우지 않습니다.

## 장애 복구와 롤백

1. **Hosting만 잘못된 경우**  
   Firebase 콘솔 Hosting 기록에서 이전 정상 버전을 롤백합니다.  
   CLI: `npx firebase-tools hosting:rollback --project picbook-app-f0ce0`  
   GitHub Pages는 별도이므로, 독립 도메인에 문제가 있어도 기존 Pages 주소로 안내할 수 있습니다.

2. **미리보기 채널 문제**  
   프로덕션을 건드리지 말고 해당 채널만 다시 배포하거나 만료를 기다립니다.

3. **영상이 재생되지 않는 경우**  
   `VITE_MEDIA_ORIGIN`을 비우고 Hosting을 다시 빌드하면 로컬 `/picbook/films/` 원본으로 돌아갑니다. R2 객체를 지우기 전에 Hosting에 원본이 다시 포함됐는지 확인합니다.

4. **결제 API CORS 문제**  
   `functions/cors.mjs`의 허용 출처는 `https://bichum.net`, `https://www.bichum.net`, `https://dmlwjd85.github.io`입니다. Functions를 되돌릴 때도 이 목록을 유지합니다. Functions 롤백은 Hosting과 별개입니다.

5. **데이터**  
   Firestore·Auth 문서를 지우거나 프로젝트를 초기화하지 않습니다. 학습 기록 이전 페이지는 브라우저 저장소만 다루며 서버로 보내지 않습니다.

6. **Pages 전환을 켠 뒤 되돌려야 할 때**  
   `public/cutover.json`을 `{ "enabled": false, "redirect": false, "origin": "https://bichum.net" }`로 되돌리고 Pages를 다시 배포합니다.

## ChatGPT Codex와 같이 작업할 때

- `src/school/` 및 학습·게임·사전·렌즈 기능은 Codex 작업 범위이므로 이 호스팅 작업에서 수정하지 않습니다.
- `src/lib/appUpdates.ts`, `src/lib/couponClock.ts`, `scripts/check-shared.mjs`는 비춤 어휘 저장소와 내용이 같아야 합니다. 한쪽만 고치지 않습니다.
- `/lens/`, `/hunter/` 경로를 Hosting rewrite나 메뉴에 추가하지 않습니다.
- 공통 파일 확인: `node scripts/check-shared.mjs ../wordverse --warn`
- 도메인·Hosting·R2·이전 페이지 변경은 이 문서와 `firebase.json`, `scripts/build-hosting.mjs`를 기준으로 합니다.

## PWA

- 매니페스트: `/picbook/manifest.webmanifest` (`start_url`: `/picbook/together/`)
- 서비스 워커: `/picbook/sw.js`, 범위 `/picbook/`
- 업데이트 확인: `/picbook/release.json`, `/wordverse/release.json`
- `bichum.net/`은 통합 홈으로 이동한 뒤 같은 매니페스트와 서비스 워커를 사용합니다.

## 콘텐츠 전체화면

통합 빌드가 연구소, 놀이터, 어휘, 픽쳐북, 학교, 사전, 앱 모음, 캐치헌터와 새 콘텐츠의 `index.html`에 `hosting/screens/`의 공통 전체화면 버튼을 한 번씩 넣습니다. 게임을 놀이터에 등록하면 같은 브라우저 창의 버튼을 이용할 수 있습니다. 외부 사이트 자체와 네이티브 앱에는 이 빌드가 적용되지 않습니다.

- 자체 버튼이 있는 웹 콘텐츠는 `button[data-bichum-fullscreen]`과 `aria-pressed`를 쓰면 원래 동작을 유지하면서 강조 표시가 적용됩니다. 어휘와 픽쳐북의 기존 버튼도 인식합니다.
- 별도 프레임에서 자체 버튼을 제공하는 게임은 `bichum:ready`에 `fullscreenControl: true`를 넣으면 공통 버튼이 숨겨집니다. 바깥 창의 상태는 `bichum:enter`의 `fullscreen`으로 확인합니다. 지원 여부를 먼저 확인한 뒤 같은 채널에서 `bichum:screen`으로 사용자가 누른 `toggle` 또는 시작 시점의 `start`를 전달할 수 있습니다. 새 창을 열 때 자동으로 전체화면을 강제하지 않습니다.
- 배포 전에는 휴대폰과 PC에서 첫 화면, 전체화면 전환, 해제, 버튼을 세로로 움직이는 동작을 확인합니다. 새 앱의 버튼이 공통 버튼과 중복되거나 저장 오류와 게임 선택지를 가리지 않는지 살펴봅니다.

## 쨈 교실 시범판

- /diary/는 diary.html의 Vite 산출물과 hosting/diary 정적 파일을 조합한다. 설치 앱은 /diary/?open=today로 들어온다. 범위는 /diary/ 내부로 한정한다.
- 로그인과 가입은 기존 비춤넷에서 처리한다. from=diary인 경우에만 현재 인증 사용자와 프로필이 일치할 때 고정 경로 /diary/로 복귀한다.
- 비춤 회원 문서의 jamClassroomV1에는 무료 시범 등록 여부와 표시용 별명, 학급, 테마, 시간, 단계와 변경 번호만 저장한다. 무료 시범 등록은 상업용 이용권이 아니다. 시범판은 주문이나 결제 내역을 변경하지 않는다. 판매 전에는 별도 결제 서버 승인과 이용권 검증을 적용한다.
- 로그인 없는 체험 기록은 메모리에만 남는다. 개인 기기에 비춤 계정별 IndexedDB를 두며 기기 사본은 로그아웃 후에도 남는다. 학생 실명, 연락처, 건강 정보 등 민감한 정보는 입력하지 않는다.
- 로그인한 본인의 `users/{uid}/jamDiaryV1`만 구독한다. 로그인 시 쓰기가 허용되지 않는 `_ready` 문서 경로로 접근 권한을 확인한다. 연결 실패 시 기기 저장을 유지하며 새로 열 때 다시 확인한다. 최초 연결 시 이전 기기 기록이 있으면 업로드 동의를 받는다. 가져오기는 기존 JSON 백업을 지원한다.
- 기기별 필통과 소리 설정은 별도로 유지한다. 필기 중에는 수신한 내용을 대기시킨다. 직전 동기화 사본을 기준으로 다른 칸과 펜 획을 합치고 같은 칸의 충돌은 양쪽을 비교해 결정한다. 오프라인에서 수정하고 종료한 쪽은 다음 온라인 실행 시 전송한다. 초기 로그인에는 인터넷이 필요하다.
- 페이지별 버전, 서버 시각, 조각 수, 바이너리 본문을 한 트랜잭션으로 갱신한다. 한 조각은 512 KiB이고 페이지당 최대 12조각이다. 초과한 쪽은 기기에 보관하며 동기화 문제를 표시한다. 설정에서 백업한다. 한 기기에서 동기화를 꺼도 이미 동기화한 클라우드 사본은 삭제되지 않는다.
- 호스팅과 보안 규칙은 별도 배포다. 운영 중인 규칙에 `firestore.rules`의 `BEGIN jamDiaryV1`부터 `END jamDiaryV1`까지만 최상위 documents 범위에 추가한다. 다른 규칙과 재귀 허용 범위의 충돌을 확인하고 `npm run test:rules`로 검증한다. 탈퇴 처리 서버에서 `finishClosure`의 다이어리 삭제 지원도 함께 유지한다.
