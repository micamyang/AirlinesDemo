# Infobip Airlines demo

## 구조

```text
./
├── ./app/
│   ├── ./app/common.js
│   ├── ./app/home.js
│   ├── ./app/booking.js
│   ├── ./app/mypage.js
│   ├── ./app/auth.js
│   ├── ./app/events.js
│   ├── ./app/flightinfo.js
│   └── ./app/service.js
├── ./api/
│   ├── ./api/getBooking.json
│   ├── ./api/getFlightStatus.json
│   ├── ./api/getFlightSchedule.json
│   ├── ./api/getMemberBenefits.json
│   └── ./api/getPromotions.json
├── ./server/
│   ├── ./server/server.js
│   ├── ./server/infobip.js
│   ├── ./server/livechat.js
│   ├── ./server/store.js
│   ├── ./server/flights.data.js
│   ├── ./server/events.config.js
│   └── ./server/README.md
├── ./index.html
├── ./login.html
├── ./mypage.html
├── ./events.html
├── ./flightinfo.html
└── ./service.html
```

## 로컬 실행

서버는 `./server/server.js` 를 실행합니다.

```bash
cd ./server
node ./server.js
```

브라우저는 루트 HTML 파일들을 열면 됩니다.

## API

프론트가 사용하는 주요 경로는 모두 서버의 `/api/*` 엔드포인트입니다.

- `GET /api/routes`
- `GET /api/flights`
- `GET /api/flight-status/:flightNo`
- `POST /api/bookings`
- `GET /api/me`
- `GET /api/me/bookings`
- `POST /api/track`
- `GET /api/config`
- `GET /api/livechat-token`

## Live Chat

- 위젯 ID는 `INFOBIP_LIVECHAT_WIDGET_ID`
- 개인화 JWT는 `INFOBIP_LIVECHAT_SECRET_KEY_ID` / `INFOBIP_LIVECHAT_SECRET`
- 위젯은 `./app/common.js` 에서 로드

## Infobip People

- `INFOBIP_BASE_URL`
- `INFOBIP_API_KEY`
- `INFOBIP_MODE=strict`

## 메모

- 이제부터 파일 경로는 전부 `./` 기준으로만 보면 됩니다.
- 옛 `site/` 구조 설명은 제거했습니다.
