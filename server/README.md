# Infobip Airlines 데모 — 백엔드 + 멀티페이지 사이트

가짜 항공사 "Infobip Airlines" 데모. Node.js(Express) 백엔드가 정적 사이트(`../site`)를
서빙하고, 회원가입/예매/검색/조회 같은 고객 액션을 **Infobip People(CDP)** 에 프로필·이벤트로 기록합니다.

라이브챗 위젯은 추후 이 사이트 위에 얹습니다. (현재 챗봇은 데모 mock 위젯)

## 구조

```
server/
├── server.js          Express 앱 (정적 서빙 + API 라우트)
├── infobip.js         People API 래퍼 — Infobip 호출은 전부 여기서만
├── events.config.js   이벤트 정의 ID 매핑 (포털 값과 일치시켜야 함)
├── flights.data.js    데모용 운항 스케줄/상태 mock 데이터
├── store.js           로컬 파일 저장(users/bookings) — 데모용
├── .env               실제 설정(키). git 제외.
├── .env.example       설정 템플릿
└── data/              users.json, bookings.json (자동 생성, git 제외)
../
├── index.html         홈 (히어로 검색 → 예약)
├── signup/login.html  회원가입·로그인 (→ People person 생성)
├── booking.html       항공권 검색·예매 (flight_search / flight_booked 이벤트)
├── mypage.html        예매내역 + 변경/취소 (booking_changed / booking_cancelled)
├── events.html        이벤트/특가 (promo_view)
├── flightinfo.html    운항 상태/시간표
├── service.html       FAQ
├── styles.css         공통 스타일
└── app/*.js           페이지별 ES 모듈 (common.js 공용)
```

## 실행

```bash
cd server
npm install
cp .env.example .env      # 이미 있으면 생략
npm start                 # → http://localhost:3000
```

`npm run dev` 는 파일 변경 시 자동 재시작(node --watch).

## .env 설정

| 변수 | 설명 |
|------|------|
| `INFOBIP_BASE_URL` | `16jmn.api.infobip.com` (스킴 없이) |
| `INFOBIP_API_KEY`  | Infobip App API 키 (**서버에서만 사용, 프론트 노출 금지**) |
| `INFOBIP_MODE`     | `strict` = 이벤트 실패 시 액션도 실패 / `off` = Infobip 호출 안 함(로컬만) |
| `INFOBIP_LIVECHAT_WIDGET_ID` | 라이브챗 위젯 ID(**공개 값** — 프론트에 노출돼도 됨). 없으면 데모 mock 챗 위젯 사용 |
| `INFOBIP_LIVECHAT_SECRET_KEY_ID` | 라이브챗 시크릿 키의 **ID**(JWT `ski`). 개인화(로그인 연동)용 |
| `INFOBIP_LIVECHAT_SECRET` | 라이브챗 시크릿 키의 **base64 값**(**비밀! 서버 전용**). JWT 서명에 사용 |
| `INFOBIP_SMS_SENDER` | SMS 발송 번호(sender). 기본값 `15997205` |
| `PORT`             | 기본 3000 |
| `SESSION_SECRET`   | 세션 쿠키 서명 키 (데모용, 변경 권장) |

**키 없이 UI/흐름만 보려면** `INFOBIP_MODE=off` 로 두면 됩니다. (현재 기본값)
실제 CDP 연동 데모는 키를 넣고 `INFOBIP_MODE=strict` 로 바꾸세요.

## ⚠️ Infobip 포털 선행 작업 (이벤트 6개 정의)

이벤트 전송 전에 **포털에서 커스텀 이벤트 정의를 먼저 만들어야** 합니다.
(People → Events → Custom events). 정의가 없으면 이벤트 전송이 거부될 수 있습니다.

`events.config.js` 의 ID와 포털 Event ID를 일치시키세요:

| 상수 | Event ID | 발생 시점 |
|------|----------|-----------|
| FLIGHT_SEARCH     | `flight_search`     | 항공권 검색 |
| FLIGHT_BOOKED     | `flight_booked`     | 예매 완료 |
| BOOKING_CHANGED   | `booking_changed`   | 예약 변경 |
| BOOKING_CANCELLED | `booking_cancelled` | 예약 취소 |
| PAGE_VIEW         | `page_view`         | 페이지 조회 |
| PROMO_VIEW        | `promo_view`        | 특가/이벤트 관심 |

포털이 자동 생성한 ID가 다르면 `events.config.js` 값을 그 ID로 바꾸면 됩니다.

## API 라우트

| 라우트 | 동작 | Infobip |
|--------|------|---------|
| `POST /auth/signup` | 가입(bcrypt) + 세션 | `POST /people/2/persons` |
| `POST /auth/login`  | 로그인 + 세션 | 로컬 |
| `POST /auth/logout` | 로그아웃 | - |
| `GET  /api/me`      | 내 프로필 | - |
| `GET  /api/flights` | 스케줄 검색 (`track=0` 이면 이벤트 생략) | `flight_search` |
| `GET  /api/flight-status/:no` | 운항 상태 | - |
| `GET  /api/routes`  | 노선 목록 | - |
| `POST /api/bookings`| 예매(PNR 발급) | `flight_booked` |
| `GET  /api/me/bookings` | 내 예매내역 | 로컬이 소스 |
| `PATCH /api/bookings/:pnr` | 변경/취소 | `booking_changed`/`booking_cancelled` |
| `POST /api/track`   | 프론트 이벤트 | `page_view`/`promo_view` |
| `GET  /api/config`  | 프론트 공개 설정(라이브챗 위젯 ID) | - |

## 라이브챗 위젯 붙이기

1. 포털: **Channels and Numbers → Live Chat → Create Widget → Installation & Security** 에서 위젯을 만들고 **위젯 ID**를 복사.
2. `.env` 에 `INFOBIP_LIVECHAT_WIDGET_ID=<위젯ID>` 추가 후 서버 재시작.
3. 그러면 프론트가 `/api/config` 로 위젯 ID를 받아 공식 스니펫
   (`https://livechat.infobip.com/widget.js`)을 자동 로드하고, 위젯 자체 런처(우하단 버튼)를 띄웁니다.
   위젯 ID가 없으면 데모 mock 챗 위젯으로 자동 폴백합니다.

> 위젯 ID는 비밀이 아니라 **공개 식별자**라서 프론트 노출 OK (API 키와 다름).
> 엄격한 CSP를 쓰면 `script-src` 에 `https://*.infobip.com` 을 허용해야 합니다.

### 로그인 유저 개인화(선택)

로그인한 유저를 위젯이 인식하게 하려면 포털 위젯 설정 → **Installation and security → Secret keys → Generate new key** 로
시크릿을 발급하고 `.env` 에 넣습니다:

```
INFOBIP_LIVECHAT_SECRET_KEY_ID=<Key ID>
INFOBIP_LIVECHAT_SECRET=<base64 Secret 값>
```

동작: 프론트가 로그인 상태면 `GET /api/livechat-token` 으로 **서버가 서명한 JWT**(HS256)를 받아
`liveChat('auth', token)` 을 호출 → 위젯/상담원이 해당 유저를 식별.
시크릿은 **서버에서만** JWT 서명에 쓰이고 브라우저에 노출되지 않습니다(`server/livechat.js`).
JWT claim: `iat, exp, iss(위젯ID), jti(고유), ski(Key ID), stp:"email", sub:유저이메일`.

> ⚠️ 시크릿이 대화/기록에 노출됐다면 데모 후 포털에서 **키 삭제 후 재발급**하세요.

## 엄격 모드(strict) 동작

- 이벤트 전송이 실패하면 해당 사용자 액션도 실패로 처리하고 롤백합니다.
  (예: 예매 이벤트 실패 → 예매 미확정) → CDP 기록이 항상 보장됨.
- 실제 키로 첫 호출 시 응답 로그를 보고, 필요하면 이벤트 스키마를 `infobip.js` 한 곳에서 조정하세요.

## 보안

- API 키는 `.env`(`process.env`)로만 읽고 브라우저에 노출하지 않습니다.
- `.env`, `data/` 는 `.gitignore` 처리됨.
- ⚠️ 키가 대화/기록에 노출됐다면 데모 후 **로테이션**하세요.
