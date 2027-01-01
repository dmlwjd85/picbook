# 비춤 픽쳐북

그림책을 보며 문장을 따라 읽고 타이핑하는 학습용 웹앱입니다. 첫 고객은 **학교**이며, 수익 모델은 **기본 앱 무료 + 추가팩(이용권) 유료**입니다. 기존 **제품키** 입력은 추가팩 잠금 해제 경로로 계속 유지합니다.

- [통합 홈](https://bichum.net/) · [비춤 픽쳐북](https://bichum.net/picbook/) · [비춤 어휘](https://bichum.net/wordverse/)
- [이전 주소에서 비회원 학습 기록 옮기기](https://dmlwjd85.github.io/picbook/migrate/) · [호스팅 운영 안내](docs/BICHUM_HOSTING.md)
- 기술 스택: React 19, TypeScript, Vite 6, Tailwind CSS 3, zustand 5, react-router 7, Firebase(Auth·Firestore·Storage)

회원이 되면 책장·마이페이지·랭킹을 쓸 수 있고, 이용권으로 분류별 책을 엽니다. 관리자는 검수 편집창에서 문장과 그림을 고치고, 편집창에는 되돌리기·다시 실행이 있습니다. 로그인하지 않아도 책의 앞부분 몇 문장은 체험할 수 있습니다.

## 실행·빌드·배포

```bash
npm ci            # 의존성 설치 (Node 20 권장)
npm run dev       # 개발 서버 (http://localhost:5173/picbook/) — Firebase 없이 이 기기 체험 모드
npm run lint      # ESLint
npm run build     # 팩 검증 → tsc -b → vite build → 속담 이미지 최적화 → dist/
npm run preview   # 빌드 결과 미리보기
npm run verify:picbooks   # 새 픽쳐북 JSON·그림 검증
npm run test:rules        # Firestore 규칙 테스트
```

- `prebuild`는 `scripts/sync-editor-workspace.mjs`, `scripts/fix-proverb-panels-3x2.mjs`, `scripts/verify-proverbs-pack.mjs`, `scripts/verify-picbooks.mjs`를 자동 실행합니다. 팩 검증에 실패하면 빌드가 멈춥니다.
- 속담 30편의 새 삽화는 `public/demo/proverbs/v44/`에 3:2 WebP로 저장합니다. 검수 화면과 재생 화면에서 같은 그림을 사용합니다. `npm run verify:proverbs`로 파일 누락, 비율, 디코딩 오류와 중복을 검사합니다. 기존 PNG 원본과 편집 키는 유지하고, `npm run build`가 구버전 주소용 호환본도 만듭니다.
- **웹앱 배포**: `main`에 푸시하면 `.github/workflows/deploy-pages.yml`이 빌드 후 GitHub Pages로 배포합니다. `vite.config.ts`의 `base`는 `/picbook/`입니다.
- Firebase 프로젝트 준비와 관리자 지정은 `docs/FIREBASE_SETUP.md`, 새 책 대량 제작은 `docs/CONTENT_PIPELINE.md`, 시각 사전은 `docs/VISUAL_DICTIONARY.md`를 참고하세요.
- 비밀번호를 잊은 회원 처리는 `docs/ACCOUNT-RECOVERY.md`, 판매 전에 채워야 하는 약관·개인정보 처리방침·환불 안내 초안은 `docs/legal/`에 있습니다.

개발 서버(`npm run dev`)는 환경 변수가 없으면 Firebase를 쓰지 않고 이 기기에만 저장합니다. 배포 빌드(`npm run build`)는 환경 변수가 없어도 비춤 픽쳐북 전용 Firebase 프로젝트에 연결됩니다.

## 환경변수 (이름만, 값은 절대 커밋하지 않음)

`.env.example`을 `.env.local`로 복사해 채웁니다. 비워 두면 위 기본 규칙을 따릅니다. 에뮬레이터나 다른 프로젝트를 시험할 때만 채우면 됩니다.

| 이름 | 용도 |
| --- | --- |
| `VITE_FIREBASE_CONFIG` | Firebase 설정 JSON 한 줄 (권장) |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` | `VITE_FIREBASE_CONFIG` 대신 개별 지정 |
| `VITE_FIREBASE_EMULATOR` | `1`이면 로컬 에뮬레이터에 연결 (`npx firebase-tools emulators:start`) |

> `VITE_` 변수는 빌드 결과물(공개 JS)에 그대로 들어갑니다. 진짜 비밀값을 넣지 마세요. Firebase 웹 설정값(apiKey 등)은 공개 값이며, 실제 접근 통제는 `firestore.rules`와 `storage.rules`가 합니다.

## 아키텍처

```
src/
  pages/       화면(홈, 회원가입·로그인, 서재, 플레이, 이용권, 마이페이지, 랭킹,
               관리자 검수 편집창, 마스터 에디터)
  components/  재생 무대, 타이핑 패널, 사이트 헤더, 검수 문장 편집 등 UI
  content/     새 픽쳐북 원고(JSON). 그림은 public/picbooks/
  lib/         엔진 로직(큐 엔진, 타이핑 매칭, 팩 파싱, 이용권, 동기화 …)
  data/        팩 데이터, 카탈로그, 분류, 이용권 상품
  state/       zustand 스토어(대부분 localStorage에 persist)
  types/       공용 타입(pack, timeline, customPicbook, picbookManifest …)
public/        정적 에셋(demo/ 팩 이미지, picbooks/, visual-dictionary/, manifest, sw.js)
scripts/       팩 이미지 처리·검증 스크립트
docs/          Firebase 설정, 콘텐츠 파이프라인, 시각 사전
```

- **엔진**: `src/lib`의 `cueEngine`, `typingMatch`, `typingStats`, `parsePack`, `loadCatalogPack`, `packCache` 등. 팩 데이터와 분리되어 어떤 팩이든 같은 방식으로 재생합니다.
- **책 접근**: `src/lib/bookAccess.ts`와 이용권(`src/lib/passes.ts`, `src/data/passProducts.ts`). 무료 책·보유 이용권·관리자/마스터는 전체, 그 외는 앞부분만 체험합니다.
- **팩**: 기존 `src/data`의 `*Pack.ts`와 카탈로그(`picbookCatalog.ts`)에 더해, 새 책은 `src/content/picbooks/*.json`으로 넣습니다. 마스터가 만든 커스텀 팩과 검수 수정본은 각각 `customPicbookStore`, `bookEditStore`와 Firestore에 저장됩니다.

주요 화면 경로: `/` 홈, `/signup` 회원가입, `/login` 로그인, `/bookshelf` 서재, `/play/:bookId` 연습, `/passes` 이용권, `/mypage` 마이페이지, `/ranking` 랭킹, `/admin` 검수 편집창(관리자), `/editor` 마스터 에디터.

## 팩 추가 절차

새 책은 `docs/CONTENT_PIPELINE.md`를 따릅니다.

1. `src/content/picbooks/{id}.json`에 원고를 작성하고, 그림은 `public/picbooks/{id}/`에 둡니다. 형식은 `src/types/picbookManifest.ts`와 `src/content/picbooks/_example.json`을 참고하세요.
2. 문장마다 그림 4~8장, `id`는 영문 소문자·숫자·하이픈이며 한 번 배포한 id는 바꾸지 않습니다.
3. `npm run verify:picbooks`와 `npm run build`로 검증합니다.
4. 관리자가 `/admin` 검수 편집창에서 확인하고, 필요하면 문장·그림을 고친 뒤 배포합니다. 고친 내용은 원본 파일을 덮지 않고 `picbook_book_edits`에 덧씌웁니다. 편집창에서는 되돌리기·다시 실행을 쓸 수 있습니다.

기존 `src/data/<이름>Pack.ts` + `picbookCatalog.ts` + `packContentVersions.ts` 방식의 팩도 그대로 동작합니다. 팩 본문·연출·이미지를 수정할 때는 `packContentVersions`의 버전을 올려야 이미 받은 사용자에게 최신 내용이 적용됩니다.

## 저장 구조

### localStorage (zustand persist)

| 키 | 스토어 | 내용 |
| --- | --- | --- |
| `picbook.accounts.v2` | `userAccountStore` | 회원 목록(uid, 아이디, 닉네임, 잠금 해제 목록, 세션). 관리자 여부와 이용권은 저장하지 않고 로그인할 때마다 서버에서 읽습니다 |
| `picbook.master.password.v1` | `masterAuthStore` | 마스터 비밀번호 |
| `picbook.editor.pack.v1` | `packEditorStore` | 에디터에서 편집 중인 팩 |
| `picbook.editor.workspace.v1` | `editorWorkspaceStore` | 에디터 작업공간 |
| `picbook.master.timeline.v2` | `picbookTimelineStore` | 마스터 연출 타임라인(책·문장별) |
| `picbook.master.scene-edits.v1` | `picbookSceneEditStore` | 장면 편집 |
| `picbook.custom-books.v1` | `customPicbookStore` | 커스텀 그림책 |
| `picbook.pack-sentence-overrides.v1` | `packSentenceOverrideStore` | 팩 문장 덮어쓰기 |
| `picbook.book-edits.v1` | `bookEditStore` | 검수 편집창에서 고친 문장·그림(아직 배포 전인 수정도 포함) |
| `picbook.typing-records.v1` | `typingRecordStore` | 회원별 최근 타자 기록 |

앱을 열면 `picbook.accounts.v1`(이름+6자리 비밀번호 계정)에만 있던 기기 안 계정을 `picbook.accounts.v2` 형태로 복사합니다. v1 원본은 롤백을 위해 지우지 않습니다. 비밀번호는 평문으로 옮기지 않고 솔트를 붙인 해시로만 저장합니다. 같은 아이디가 이미 v2에 있으면 덮어쓰지 않습니다.

레거시 키(예전 앱이 쓰던 값, 아직 자동으로 옮기지 않음): `picbook.user.profile.v1`, `picbook.library.unlocks.v1`.
sessionStorage: 마스터 로그인 여부(탭 단위).

예전 회원의 클라우드 기록은 이전 Firebase 프로젝트의 `picbook_accounts`에 남아 있고, 지금 비춤 픽쳐북 전용 프로젝트로 옮겨지지 않습니다. 다른 기기에서 쓰려면 새로 가입해야 합니다. 같은 기기에 저장된 로컬 계정은 위에서 설명한 대로 이어집니다.

### IndexedDB

- DB `picbook-timeline-media`(버전 1), 오브젝트 스토어 `images`, `audio` — 타임라인 커스텀 이미지·오디오(`src/lib/timelineMediaDb.ts`). 키는 `bookId/sentenceId/suffix`.

### 클라우드 (비춤 픽쳐북 전용 Firebase)

- `users/{uid}` 회원 정보·연출 동기화, `users/{uid}/records` 타자 기록, `users/{uid}/passes/{분류}` 이용권
- `admins/{uid}` 관리자 표시(콘솔에서만 생성)
- `picbook_custom_books`, `picbook_book_edits`, `picbook_published_timelines`, `visual_dictionary*` 책 내용
- `rankings/{bookId}/entries` 책별 랭킹, 이용권 코드 컬렉션은 `src/lib/passes.ts`와 `firestore.rules` 참고
- 규칙은 `firestore.rules`, `storage.rules`. `docs/FIREBASE_SETUP.md`에 정리되어 있습니다.

`workers/account-sync`(Cloudflare Worker)는 저장소에 남아 있지만 앱에서는 더 이상 쓰지 않습니다.

### 마이그레이션 원칙

1. **데이터는 절대 잃지 않는다.** 저장 형태를 바꿀 때는 기존 데이터를 읽어 새 형태로 변환하는 `migrate`를 반드시 함께 작성합니다.
2. **localStorage 키 이름을 바꾸지 않는다.** 바꿔야 한다면 옛 키를 읽어 옮긴 뒤에만 정리합니다.
3. persist 스토어는 `version`을 올리고 `migrate(persisted, fromVersion)`에서 이전 버전을 단계별로 변환합니다. 모르는 필드는 버리지 않고 보존합니다.
4. 변환 전 형태의 샘플 데이터로 "그대로 복원된다/올바르게 변환된다" 테스트를 추가합니다.
5. IndexedDB는 `DB_VERSION`을 올리고 `onupgradeneeded`에서 기존 오브젝트 스토어를 지우지 않습니다.
6. 클라우드 문서 구조 변경은 구버전 앱이 읽어도 깨지지 않게(필드 추가 위주) 진행합니다.

## 보안 메모

회원가입·로그인은 Firebase Authentication(이메일/비밀번호)을 씁니다. 배포 환경에서는 비밀번호를 앱 저장소에 남기지 않습니다. Firebase 없이 돌아가는 체험 모드만 이 기기에 비밀번호 해시(SHA-256)를 저장합니다.

마스터 비밀번호와 이용권·제품키 처리는 아직 클라이언트에도 남아 있을 수 있습니다. 해시 처리·서버 검증으로 단계적으로 개선 중입니다. 새 코드에서는 비밀번호 원문을 저장·전송하지 마세요.

## 픽쳐북 환영 인사와 따라 읽기

- 환영 인사는 ElevenLabs의 한국어 Luna 음성으로 제작했습니다. 새 탭에서 픽쳐북에 처음 들어갈 때 한 번 재생합니다. 브라우저가 소리를 차단하면 ‘인사 듣기’로 재생할 수 있습니다. ‘인사 멈추기’를 누르면 다음 방문부터 자동 재생이 꺼지고 직접 들으면 다시 켜집니다.
- ‘따라 읽기’는 일반 화면과 학교용 화면 모두 기본으로 켜집니다. 두 화면은 같은 브라우저에 저장된 설정을 공유하며 사용자가 직접 끄면 다음 방문에도 꺼진 상태를 유지합니다.
- 한글 조합이 끝나 정답과 일치하는 낱말이 완성되면 그 낱말을 읽습니다. 문장을 다 쓰면 마지막 낱말에 이어 문장 전체를 한 번 읽고 그림은 계속 반복합니다. 개념 정리나 교훈, 대화 등을 열면 해당 내용을 읽습니다. ‘다시 듣기’로 현재 문장이나 설명을 재생할 수 있습니다.
- 출간된 책과 별빛 호수 체험의 낱말과 문장, 책의 마무리 설명은 환영 인사와 같은 ElevenLabs Luna 목소리로 미리 녹음했습니다. 입력한 글을 음성 서비스로 전송하지 않습니다. 직접 편집한 내용처럼 녹음이 없는 경우에는 기기에 설치된 한국어 음성을 사용합니다.
- `src/assets/readings/<책 ID>.mp3`와 같은 이름의 JSON에 소리와 재생 위치를 저장합니다. 각 항목은 밀리초 단위로 `[시작 시각, 재생 길이]`를 기록합니다. 본문은 세 번째 값에 문장 안에서 각 어절이 시작되는 시각을 배열로 담아 그림을 맞춥니다. 책을 열고 따라 읽기가 켜져 있을 때만 해당 책의 음성과 색인을 불러옵니다.

## 모바일에서 따라 쓰기

일반·학교용 픽쳐북과 별빛 호수 체험에서 ‘전체화면’을 누르면 그림과 글자를 크게 볼 수 있습니다. 전체화면을 지원하지 않는 브라우저는 창 크기에 맞춥니다. 가상 키보드가 열리면 세로 화면에서는 입력칸을 키보드 위에 두고, 가로 화면에서는 그림을 왼쪽에, 원문과 입력칸을 오른쪽에 배치합니다. 키보드를 내리면 원래 배치로 돌아옵니다.

## 이어 쓰기

책의 문장을 정확히 마치면 같은 브라우저에서 다음 문장부터 이어 쓸 수 있습니다. 책갈피는 계정과 선택한 아이, 책별로 구분하며 비회원은 같은 브라우저에서 공유합니다. 책갈피에는 책 버전과 다음 문장의 ID만 저장합니다(`localStorage`의 `picbook.place.v1:` 키). ‘처음부터 쓰기’를 누르거나 마지막 문장을 완성하면 해당 책갈피만 지웁니다. 두 문장 체험은 항상 처음부터 시작합니다.

## 비춤 연구소에 앱 등록하기

공개할 앱의 이름과 설명, 실행 주소, 그림을 [src/lab/apps.ts](src/lab/apps.ts)에 등록합니다. 새 프로젝트를 공개할 때도 이 목록을 함께 갱신합니다.

- 모든 항목이 [비춤 앱](https://bichum.net/#apps)에 표시됩니다. 각 항목은 고유한 영문 키와 `name`, `href`, `summary`, `image` 또는 `icon`을 사용합니다. 주소는 같은 도메인의 절대 경로 또는 공개 HTTPS 주소로 지정합니다.
- 게임은 `game`에 분류(`category`), 표지(`cover`), 버튼 문구(`action`), 설명(`description`), 공유 안내(`share`)를 넣습니다. [놀이터](https://bichum.net/playground/)에 시작 버튼과 수업용 QR이 함께 생깁니다.
- 선생님용 도구는 `tool`에 분류, 표지, 버튼 문구, 설명과 필요하면 연습 주소(`practice`)를 넣습니다. [도구모음](https://bichum.net/tools/)에 카드가 생깁니다. 학생 명단처럼 기기에 저장하는 도구는 원래 주소를 새 창으로 엽니다. 파일을 이 저장소로 복사하거나 프레임에 넣으면 이미 저장한 내용이 보이지 않습니다.
- 지역 선택처럼 준비 화면이 필요한 경우 연구소 카드의 연결 주소만 `labHref`로 지정합니다. 게임 QR은 해당 게임의 공개 주소로 연결합니다. 학생 이름, 계정 정보, 방 번호를 주소에 넣지 않습니다.
- 등록은 이미 배포된 앱으로 가는 길을 추가합니다. 새 웹앱의 호스팅이 필요하면 해당 프로젝트에서 먼저 배포하고, 통합 사이트 경로를 쓰는 경우 `scripts/build-hosting.mjs`에도 반영합니다.
- 배포 전 `npx vitest run src/lab/apps.test.ts`를 실행합니다. 배포 후 휴대폰과 태블릿에서 연구소 카드와 게임 시작 버튼을 열고 QR로 같은 게임이 열리는지 확인합니다.

## 나만의 복습 그림책과 기억 확인 그림책

- 일반 책장과 내 보관함의 `/review`, 학교 책장의 `/school/review`에서 엽니다. 복습 목록이 비어 있으면 두 쪽짜리 체험을 제공합니다.
- 일반 그림책의 문장을 완성할 때 확정된 입력에서 고쳐 쓴 위치만 집계합니다. 한글 조합 중인 글자와 단순 삭제는 제외합니다. 같은 문장에서 자주 고친 낱말을 강조하며, 고쳐 쓴 횟수가 많은 문장부터 한 번에 최대 세 쪽을 보여 줍니다.
- 기존 브라우저에 저장된 개인 타자 기록은 정확도 100% 미만인 문장을 가져옵니다. 이후에 같은 문장을 한 번에 썼다면 제외합니다. 이전 기록에는 오답 위치가 없어 임의로 낱말을 표시하지 않습니다.
- 원래 책의 권한, 사전 색, 장면, 녹음 파일을 그대로 씁니다. 한 번에 다시 쓴 문장은 목록에서 빠집니다. 복습은 원래 책의 책갈피나 랭킹을 바꾸지 않습니다.
- 기억 확인 그림책은 위 두 주소에 `?mode=memory`를 붙여 엽니다. 복습을 한 번에 통과한 문장이 한국 날짜 기준 사흘 뒤에 나오고, 첫 확인에 성공하면 나흘 뒤에 다시 나옵니다. 두 번 모두 통과하면 졸업합니다. 고쳐 쓴 문장은 복습으로 돌아갑니다. 날짜가 지나도 확인 기회는 남습니다.
- 집에서는 통합 계정으로 로그인하고 학교에 등록한 아이를 선택합니다. 가족 공용과 각 아이의 목록은 따로 관리합니다. 학교에서는 학급 등록 시 선택한 아이로 연결됩니다. 비회원과 기기 전용 계정은 동기화하지 않습니다.
- 브라우저의 `picbook.review.v2:` 뒤에 독자 키를 붙입니다. 온라인 회원은 `users/{uid}` 문서의 `picbookReviewV2` 안에 아이 ID 또는 `family`별로 저장합니다. 복습에는 책과 판본, 문장 ID, 수정 위치별 횟수, 단계와 변경 시각만 남기며 입력한 문자열은 저장하지 않습니다. 연결이 돌아오면 문장마다 최신 변경을 반영합니다. 졸업한 문장도 포함해 독자별로 최근 512개까지 보관합니다.
- 이전 v1 목록은 원래 사용한 브라우저에서 엽니다. 속담은 이전의 임시 문장 ID를 대신해 고정 ID를 씁니다. 기존 속담은 해당 판본의 원문과 일치하는 개인 타자 기록으로 복원할 수 있는 경우에만 가져옵니다.
