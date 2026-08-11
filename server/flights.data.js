// 데모용 운항 스케줄/상태 mock 데이터 (기존 site/api/*.json 스키마 계승)

// 공항 코드 → 표시명(프론트 select 라벨용)
const AIRPORTS = {
  ICN: "서울/인천 (ICN)",
  GMP: "서울/김포 (GMP)",
  PUS: "부산/김해 (PUS)",
  CJU: "제주 (CJU)",
  NRT: "도쿄/나리타 (NRT)",
  KIX: "오사카/간사이 (KIX)",
  FUK: "후쿠오카 (FUK)",
  BKK: "방콕 (BKK)",
  DAD: "다낭 (DAD)",
  TPE: "타이베이 (TPE)",
};

const SCHEDULE = {
  // ── 인천(ICN) 출발 ──
  "ICN-NRT": [
    { flight_no: "IB123", departure: "09:20", arrival: "11:40", cabin: "이코노미/비즈니스", fare_from: 189000 },
    { flight_no: "IB127", departure: "13:50", arrival: "16:10", cabin: "이코노미/비즈니스", fare_from: 205000 },
    { flight_no: "IB131", departure: "19:05", arrival: "21:25", cabin: "이코노미", fare_from: 168000 },
  ],
  "ICN-KIX": [
    { flight_no: "IB215", departure: "08:10", arrival: "10:05", cabin: "이코노미/비즈니스", fare_from: 178000 },
    { flight_no: "IB219", departure: "15:30", arrival: "17:25", cabin: "이코노미", fare_from: 159000 },
  ],
  "ICN-BKK": [
    { flight_no: "IB402", departure: "10:00", arrival: "13:50", cabin: "이코노미/비즈니스", fare_from: 289000 },
    { flight_no: "IB406", departure: "22:40", arrival: "02:30", cabin: "이코노미", fare_from: 249000 },
  ],
  "ICN-DAD": [
    { flight_no: "IB512", departure: "11:15", arrival: "14:05", cabin: "이코노미/비즈니스", fare_from: 232000 },
    { flight_no: "IB516", departure: "20:30", arrival: "23:20", cabin: "이코노미", fare_from: 205000 },
  ],
  "ICN-TPE": [
    { flight_no: "IB601", departure: "07:40", arrival: "09:20", cabin: "이코노미/비즈니스", fare_from: 172000 },
    { flight_no: "IB605", departure: "16:10", arrival: "17:50", cabin: "이코노미", fare_from: 151000 },
  ],

  // ── 김포(GMP) 출발 ──
  "GMP-KIX": [
    { flight_no: "IB721", departure: "07:55", arrival: "09:45", cabin: "이코노미", fare_from: 165000 },
    { flight_no: "IB725", departure: "14:20", arrival: "16:10", cabin: "이코노미/비즈니스", fare_from: 188000 },
  ],
  "GMP-CJU": [
    { flight_no: "IB811", departure: "06:30", arrival: "07:45", cabin: "이코노미", fare_from: 55000 },
    { flight_no: "IB815", departure: "09:10", arrival: "10:25", cabin: "이코노미", fare_from: 62000 },
    { flight_no: "IB819", departure: "18:40", arrival: "19:55", cabin: "이코노미", fare_from: 71000 },
  ],

  // ── 부산/김해(PUS) 출발 ──
  "PUS-NRT": [
    { flight_no: "IB931", departure: "08:35", arrival: "10:50", cabin: "이코노미/비즈니스", fare_from: 198000 },
    { flight_no: "IB935", departure: "17:20", arrival: "19:35", cabin: "이코노미", fare_from: 176000 },
  ],
  "PUS-FUK": [
    { flight_no: "IB941", departure: "10:05", arrival: "11:15", cabin: "이코노미", fare_from: 132000 },
  ],
  "PUS-CJU": [
    { flight_no: "IB871", departure: "07:20", arrival: "08:25", cabin: "이코노미", fare_from: 58000 },
    { flight_no: "IB875", departure: "16:50", arrival: "17:55", cabin: "이코노미", fare_from: 66000 },
  ],

  // ── 제주(CJU) 출발 ──
  "CJU-GMP": [
    { flight_no: "IB882", departure: "08:00", arrival: "09:15", cabin: "이코노미", fare_from: 55000 },
    { flight_no: "IB886", departure: "19:30", arrival: "20:45", cabin: "이코노미", fare_from: 68000 },
  ],
};

const STATUS = {
  IB123: { status: "지연", delay_min: 40, gate: "132", note: "기상 영향으로 40분 지연되었습니다." },
  IB127: { status: "정상", delay_min: 0, gate: "128", note: "정상 운항입니다." },
  IB215: { status: "정상", delay_min: 0, gate: "45", note: "정상 운항입니다." },
  IB402: { status: "결항", delay_min: 0, gate: "-", note: "기상 악화로 결항되었습니다. 재예약 또는 환불 가능합니다." },
  IB811: { status: "정상", delay_min: 0, gate: "12", note: "정상 운항입니다." },
  IB931: { status: "지연", delay_min: 20, gate: "7", note: "항공기 연결 지연으로 20분 지연되었습니다." },
};

function schedule(origin, destination) {
  const key = `${origin}-${destination}`;
  return SCHEDULE[key] || [];
}
function status(flightNo) {
  return STATUS[flightNo] || { status: "정상", delay_min: 0, gate: "TBD", note: "정상 운항 예정입니다." };
}

// 전체 노선 목록 (origin/destination + 표시명)
function routes() {
  return Object.keys(SCHEDULE).map((k) => {
    const [o, d] = k.split("-");
    return { origin: o, destination: d, originName: AIRPORTS[o] || o, destinationName: AIRPORTS[d] || d };
  });
}

// 선택 가능한 출발지 목록 (노선이 존재하는 공항만)
function origins() {
  const set = new Set(Object.keys(SCHEDULE).map((k) => k.split("-")[0]));
  return [...set].map((code) => ({ code, name: AIRPORTS[code] || code }));
}

// 특정 출발지에서 갈 수 있는 도착지 목록
function destinationsFrom(origin) {
  const set = new Set(
    Object.keys(SCHEDULE)
      .filter((k) => k.startsWith(`${origin}-`))
      .map((k) => k.split("-")[1])
  );
  return [...set].map((code) => ({ code, name: AIRPORTS[code] || code }));
}

module.exports = { schedule, status, routes, origins, destinationsFrom, AIRPORTS };
