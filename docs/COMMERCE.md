# 가족 이용권과 회원 관리

## 운영 화면

- 통합 홈에서 관리자 계정으로 로그인하고 **회원 관리**를 연다. 직접 주소는 `/picbook/members/`이다. 관리자 여부는 Firebase 콘솔에서 만든 `admins/{uid}` 문서로 확인한다. 기기 전용 편집 비밀번호로는 열리지 않는다.
- 최근 가입순으로 40가족씩 불러온다. 전체 가족 수는 서버 집계다. 나머지 수치와 검색은 불러온 범위에 적용한다. 카드 결제, 코드 등록, 초대권, 만료까지 7일 이내, 14일 이상 미학습을 따로 볼 수 있다. 아이의 말빛 진도는 6단계를 마친 날 수를 365로 나눈 값이다. 픽북은 반복 연습도 포함한 문장 완료 수와 평균 정확도를 표시한다. 이 기록은 회원이 저장하는 학습용 자료다.
- 상세에서 7일 또는 30일 초대권을 지급하거나 회수한다. 초대권은 `familyGift`, 구매는 `family30`, 기존 코드는 분류별로 따로 저장한다. 초대권 기간은 기존 이용권과 겹칠 수 있다. 초대권을 회수해도 구매와 코드는 유지된다.
- `/picbook/passes/`에서 가족의 이용권, 구매 내역, 학습 리포트와 코드 등록을 확인한다. 전체 이용권은 모든 픽북을 연다. 말빛의 기존 무료 접근과 신규 회원의 순차 학습은 유지한다. 30일권은 1회 결제로 설계했으며 자동 갱신하지 않는다. 결제 전용 도메인에는 같은 아이디로 다시 로그인한다.
- 주문별 승인 금액과 취소 금액은 서버만 기록한다. 기간은 승인 시각부터 정확히 30일이다. 환불은 토스페이먼츠 상점관리자에서 진행한다. 전액 취소는 해당 주문의 이용권만 회수하며 부분 취소는 이용 기간을 유지한다. 승인 확인 중에는 중복 구매를 막는다. 고객은 주문 내역에서 승인 상태를 재조회할 수 있다. 통신 오류 후 승인 정보를 찾을 수 없을 때 20분 이후 다시 조회한다.

## 배포 준비

GitHub Pages는 학습 화면과 관리 화면에 사용한다. 카드 결제창과 승인 API는 Firebase Hosting과 Cloud Functions 2세대에서 같은 출처로 제공한다. 계정 DB는 기존 `picbook-app-f0ce0`이다. 별도 프로젝트로 인증, 권한, 기록을 복제하지 않는다.

1. 소유자가 판매 기간, 금액, 사업자 표시, 환불 및 개인정보 안내를 확정한다. 결제사 가맹 심사에서 승인된 도메인을 사용한다. Firebase 프로젝트의 Functions 및 Secret Manager 사용 가능 여부, 결제 요금제와 예상 비용, 배포 권한을 확인한다. 이 저장소는 유료 요금제를 자동으로 켜지 않는다.
2. Node 22에서 `npm ci`, `npm ci --prefix functions`를 실행한다. Firebase CLI로 배포 권한이 있는 계정을 연결한다. 배포 중인 보안 규칙의 별도 수정 여부도 확인한다.
3. `functions/.env.example`을 `functions/.env.picbook-app-f0ce0`으로 복사한다. 처음에는 `STORE_MODE=test`, `STORE_LIVE_APPROVED=no`를 유지한다. 가격 예시는 테스트 전용이다. `STORE_PRICE_KRW`는 원 단위 정수다. 토스페이먼츠의 **API 개별 연동** 클라이언트 키, 판매자 정보, 연락처, HTTPS 정책 페이지 주소를 입력한다. 정책 페이지에는 사업자 정보, 서비스 제공 시점과 기간, 환불 및 개인정보 처리 안내를 기재한다. 시크릿 키는 다음 명령의 대화식 입력으로만 등록한다. 소스, VITE 변수, 채팅에 적지 않는다.

```sh
firebase functions:secrets:set TOSS_SECRET_KEY --project picbook-app-f0ce0
```

4. 전용 호스팅을 새로 사용해도 되는지 확인한다. 이미 운영 중인 기본 사이트가 있으면 호스팅 대상을 별도로 설정한다. 아래 주소는 기본 사이트 예시다. Firebase Auth의 승인된 도메인과 결제사 도메인 설정도 맞춘다.

```sh
export VITE_STORE_ORIGIN=https://picbook-app-f0ce0.web.app
npm run build
node scripts/build-store.mjs
firebase deploy --project picbook-app-f0ce0 --only firestore:rules,functions:commerce,hosting
```

5. 토스페이먼츠의 `PAYMENT_STATUS_CHANGED` 웹훅을 `https://picbook-app-f0ce0.web.app/api/commerce/webhook`에 등록한다. 외부 이벤트는 조회 신호로만 사용하고 결제사 API에서 주문과 결제키, 금액, 상태를 다시 확인한다. 웹훅 주소의 도메인은 실제 호스팅에 맞춘다.
6. 전용 사이트의 `/picbook/passes/`에서 관리자 테스트 결제를 진행한다. 테스트 상점은 운영 이용권을 지급하지 않는다. 일반 회원 주문 차단, 승인/취소 동기화, 로그인 유지와 한국 시간 표시를 확인한다. 실판매 시점에만 상점의 라이브 키 두 개와 `STORE_MODE=live`, `STORE_LIVE_APPROVED=yes`, 확정 금액으로 바꾸고 Functions를 다시 배포한다. 테스트와 라이브 상점 키를 섞지 않는다.
7. GitHub 저장소의 Actions 변수 `VITE_STORE_ORIGIN`에 승인한 전용 호스팅 주소를 지정하고 Pages 빌드를 다시 실행한다. 변수나 판매 설정이 없으면 카드 결제를 열지 않는다. 원문 삽화와 학습 파일은 기존 정적 배포 구조다. 원본 파일 자체를 비공개로 판매하려면 별도 인증 저장소로 이전해야 한다.

## 기존 학습 기록과 검증

새 연습은 문장 기록과 집계를 한 번에 저장한다. 과거 픽북 집계가 필요하면 Firebase 관리자 자격이 있는 환경에서 아래 명령을 실행한다. 첫 실행은 읽기 전용이다. 전체 기록 수에 비례해 Firestore 읽기 비용이 발생한다. 실제 적용 시 보호자 문서의 변경 시각을 확인해 동시에 연습 중인 계정은 건너뛴다. 재실행은 반영이 끝난 가족을 건너뛴다. 학습 문장과 아이 이름은 집계 스크립트가 읽지 않는다.

```sh
GCLOUD_PROJECT=picbook-app-f0ce0 node functions/tools/summarize.mjs
GCLOUD_PROJECT=picbook-app-f0ce0 node functions/tools/summarize.mjs --apply
```

로컬에서는 `npm test`, `npm run test:rules`를 사용한다. 주문 통합 시험은 에뮬레이터에서만 실행된다.

```sh
firebase emulators:exec --project demo-wordverse --only firestore 'npm test --prefix functions'
```

[토스페이먼츠 결제창 SDK](https://docs.tosspayments.com/sdk/v2/js) · [결제 승인과 조회 API](https://docs.tosspayments.com/reference)
