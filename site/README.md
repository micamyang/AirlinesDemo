# Infobip Airlines — 데모 웹사이트 (홈페이지 + mock API)

미팅 시연용 가짜 항공사 웹사이트입니다. 보이는 홈페이지 + 챗봇이 호출할 mock API를 함께 담았습니다.

## 구조
```
site/
├── index.html      홈페이지 (검색바 + 기능 버튼 + 챗봇 위젯)
├── styles.css      스타일
├── app.js          데모 챗봇 동작 + mock API 호출 로직
└── api/            챗봇 Tool이 호출할 JSON 엔드포인트 (mock)
    ├── getBooking.json          예약 조회
    ├── getFlightStatus.json     운항 상태(지연 예시)
    ├── getFlightSchedule.json   스케줄
    ├── getMemberBenefits.json   마일리지/혜택
    └── getPromotions.json       이벤트/특가
```

## 로컬에서 열어보기
정적 파일이라 브라우저로 바로 열어도 홈페이지는 보이지만, **챗봇의 API 호출(fetch)은 로컬 서버가 있어야** 동작합니다. 다음 중 하나로 실행하세요:

```bash
cd site
# Python 3이 있으면
python -m http.server 8000
# 그 후 브라우저에서 http://localhost:8000
```

- 우측 하단 💬 버튼 → 챗봇 열림
- 홈 화면 버튼(예약 조회, 출도착 현황 등)을 누르면 챗봇이 열리며 해당 mock API 응답을 보여줍니다.

## 챗봇 Tool 연결 (Infobip AI Agent)
Infobip 에이전트의 Component(HTTP) / MCP Tool에서 아래 URL을 호출하도록 설정합니다.
(배포 후 실제 도메인으로 교체)

| Tool | 메서드 | URL |
|------|--------|-----|
| getBooking | GET | `{BASE}/api/getBooking.json` |
| getFlightStatus | GET | `{BASE}/api/getFlightStatus.json` |
| getFlightSchedule | GET | `{BASE}/api/getFlightSchedule.json` |
| getMemberBenefits | GET | `{BASE}/api/getMemberBenefits.json` |
| getPromotions | GET | `{BASE}/api/getPromotions.json` |

> 이 mock은 파라미터와 무관하게 고정 JSON을 반환합니다(데모용). 실제 구축 시 이 자리에
> 진짜 예약/운항 API를 연결하면 됩니다.

## 배포 (사내 호스팅)
공개 플랫폼(Vercel/Netlify 등) 게시는 조직 보안정책상 허용되지 않습니다. 내부 대안:
- **HTML/대시보드/웹앱** → Atlas: https://atlas.ib-inet.com/ (Atlas MCP 사용)
- **복잡한 앱(백엔드/DB/인프라)** → `/deploy-intent` 실행

이 사이트는 정적(HTML/CSS/JS + JSON)이라 **Atlas** 에 올리기 적합합니다.
배포 후 나온 도메인을 위 `{BASE}` 자리에 넣어 챗봇 Tool에 연결하세요.

## 주의
- 모든 데이터(예약, 마일, 요금)는 데모용 가짜 값입니다. 실제 항공사/개인정보 아님.
- Infobip 챗봇 위젯을 실제로 임베드하려면 `index.html`의 `<!-- 챗봇 위젯 자리 -->` 부분을
  Infobip이 제공하는 임베드 스니펫으로 교체하면 됩니다.
