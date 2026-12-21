// Infobip People 이벤트 정의 ID 매핑
// ⚠️ 여기 값들은 Infobip 포털(People → Events → Custom events)에 미리 생성한
//    "Event ID"와 정확히 일치해야 합니다. 안 그러면 이벤트 전송이 400으로 거부됩니다.
//
// 포털에서 아래 6개 이벤트를 만들고, 각 Event ID를 여기에 맞춰주세요.
// (포털이 이름에서 자동 생성하는 ID가 다르면 그 값으로 교체)

// ⚠️ 포털 definitionId는 언더바(_)를 못 쓰므로 붙여쓰기로 생성함.
//    아래 값 = 포털 Event ID 와 정확히 일치해야 함.
module.exports = {
  FLIGHT_SEARCH: "flightsearch",       // 항공권 검색
  FLIGHT_BOOKED: "flightbooked",       // 항공권 예매 완료
  BOOKING_CHANGED: "bookingchanged",   // 예약 변경
  BOOKING_CANCELLED: "flightcanceled", // 예약 취소 (포털 Event ID: flightcanceled)
  PAGE_VIEW: "pageview",               // 페이지 조회
  PROMO_VIEW: "promoview",             // 이벤트/특가 조회
};
