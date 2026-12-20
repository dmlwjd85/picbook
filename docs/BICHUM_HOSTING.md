# 비춤 독립 도메인과 Firebase Hosting

이 문서는 `https://bichum.net` 통합 호스팅, 대용량 영상 R2 분리, 장애 복구, ChatGPT Codex와 같이 작업할 때의 주의사항을 정리합니다.

기존 GitHub Pages(`https://dmlwjd85.github.io/picbook/`, `/wordverse/`)는 새 주소를 확인하기 전까지 유지합니다. `public/cutover.json`의 `enabled`는 기본값 `false`입니다.

## 경로

| 주소 | 내용 |
| --- | --- |
| `/` | 비춤 통합 홈(`/picbook/together/`)으로 이동 |
| `/picbook/`, `/picbook/**` | 비춤 픽쳐북 |
| `/wordverse/`, `/wordverse/**` | 비춤 어휘 |
| `/admin/` | `/picbook/members/` 회원 관리로 이동 |
| `/picbook/migrate/` | 비회원 학습 기록 동의 이전 |
| `/api/commerce/**` | 기존 `commerce` Cloud Function (`asia-northeast3`) |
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
| `VITE_PAGES_CUTOVER` | Variable | Pages 전환. 기본 비활성. `banner` 또는 `redirect` |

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
