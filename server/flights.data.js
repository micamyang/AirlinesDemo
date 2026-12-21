// 데모용 운항 스케줄/상태 mock 데이터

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

  // ── 복귀편 스케줄 ──
  "NRT-ICN": [
    { flight_no: "IB124", departure: "12:40", arrival: "15:05", cabin: "이코노미/비즈니스", fare_from: 192000 },
    { flight_no: "IB126", departure: "15:20", arrival: "17:45", cabin: "이코노미/비즈니스", fare_from: 196000 },
    { flight_no: "IB128", departure: "18:10", arrival: "20:35", cabin: "이코노미/비즈니스", fare_from: 208000 },
    { flight_no: "IB132", departure: "21:55", arrival: "00:20", cabin: "이코노미", fare_from: 169000 },
    { flight_no: "IB134", departure: "23:10", arrival: "01:35", cabin: "이코노미", fare_from: 165000 },
  ],
  "KIX-ICN": [
    { flight_no: "IB216", departure: "11:20", arrival: "13:15", cabin: "이코노미/비즈니스", fare_from: 181000 },
    { flight_no: "IB218", departure: "13:40", arrival: "15:35", cabin: "이코노미/비즈니스", fare_from: 183000 },
    { flight_no: "IB220", departure: "18:00", arrival: "19:55", cabin: "이코노미", fare_from: 161000 },
    { flight_no: "IB224", departure: "20:15", arrival: "22:10", cabin: "이코노미", fare_from: 158000 },
  ],
  "BKK-ICN": [
    { flight_no: "IB403", departure: "01:20", arrival: "08:10", cabin: "이코노미/비즈니스", fare_from: 293000 },
    { flight_no: "IB405", departure: "09:30", arrival: "16:20", cabin: "이코노미/비즈니스", fare_from: 297000 },
    { flight_no: "IB407", departure: "11:35", arrival: "18:25", cabin: "이코노미", fare_from: 252000 },
    { flight_no: "IB409", departure: "23:15", arrival: "06:05", cabin: "이코노미", fare_from: 248000 },
  ],
  "DAD-ICN": [
    { flight_no: "IB513", departure: "15:10", arrival: "22:00", cabin: "이코노미/비즈니스", fare_from: 235000 },
    { flight_no: "IB515", departure: "17:45", arrival: "00:35", cabin: "이코노미/비즈니스", fare_from: 238000 },
    { flight_no: "IB517", departure: "23:55", arrival: "06:45", cabin: "이코노미", fare_from: 208000 },
    { flight_no: "IB519", departure: "01:10", arrival: "08:00", cabin: "이코노미", fare_from: 206000 },
  ],
  "TPE-ICN": [
    { flight_no: "IB602", departure: "10:50", arrival: "14:40", cabin: "이코노미/비즈니스", fare_from: 174000 },
    { flight_no: "IB604", departure: "13:15", arrival: "17:05", cabin: "이코노미/비즈니스", fare_from: 176000 },
    { flight_no: "IB606", departure: "18:05", arrival: "21:55", cabin: "이코노미", fare_from: 153000 },
    { flight_no: "IB608", departure: "21:40", arrival: "01:30", cabin: "이코노미", fare_from: 151000 },
  ],
  "KIX-GMP": [
    { flight_no: "IB722", departure: "11:05", arrival: "13:00", cabin: "이코노미", fare_from: 167000 },
    { flight_no: "IB726", departure: "17:15", arrival: "19:10", cabin: "이코노미/비즈니스", fare_from: 190000 },
  ],
  "CJU-GMP": [
    { flight_no: "IB883", departure: "10:10", arrival: "11:25", cabin: "이코노미", fare_from: 56000 },
    { flight_no: "IB887", departure: "21:00", arrival: "22:15", cabin: "이코노미", fare_from: 69000 },
  ],
  "CJU-PUS": [
    { flight_no: "IB872", departure: "09:05", arrival: "10:10", cabin: "이코노미", fare_from: 59000 },
    { flight_no: "IB876", departure: "18:15", arrival: "19:20", cabin: "이코노미", fare_from: 67000 },
  ],
  "FUK-PUS": [
    { flight_no: "IB942", departure: "12:20", arrival: "13:35", cabin: "이코노미", fare_from: 134000 },
    { flight_no: "IB944", departure: "19:10", arrival: "20:25", cabin: "이코노미", fare_from: 129000 },
  ],
  "NRT-PUS": [
    { flight_no: "IB932", departure: "11:40", arrival: "14:00", cabin: "이코노미/비즈니스", fare_from: 200000 },
    { flight_no: "IB934", departure: "14:25", arrival: "16:45", cabin: "이코노미/비즈니스", fare_from: 203000 },
    { flight_no: "IB936", departure: "19:50", arrival: "22:10", cabin: "이코노미", fare_from: 178000 },
    { flight_no: "IB938", departure: "22:15", arrival: "00:35", cabin: "이코노미", fare_from: 175000 },
  ],
  "NRT-GMP": [
    { flight_no: "IB142", departure: "11:30", arrival: "13:55", cabin: "이코노미/비즈니스", fare_from: 182000 },
    { flight_no: "IB144", departure: "18:45", arrival: "21:10", cabin: "이코노미", fare_from: 165000 },
  ],
  "KIX-PUS": [
    { flight_no: "IB228", departure: "09:00", arrival: "11:05", cabin: "이코노미", fare_from: 170000 },
    { flight_no: "IB230", departure: "20:20", arrival: "22:25", cabin: "이코노미", fare_from: 158000 },
  ],
  "BKK-GMP": [
    { flight_no: "IB412", departure: "00:50", arrival: "08:55", cabin: "이코노미/비즈니스", fare_from: 286000 },
    { flight_no: "IB414", departure: "12:20", arrival: "20:25", cabin: "이코노미", fare_from: 244000 },
  ],
  "DAD-PUS": [
    { flight_no: "IB522", departure: "14:30", arrival: "20:55", cabin: "이코노미/비즈니스", fare_from: 227000 },
    { flight_no: "IB524", departure: "23:20", arrival: "05:45", cabin: "이코노미", fare_from: 203000 },
  ],
  "TPE-GMP": [
    { flight_no: "IB612", departure: "09:25", arrival: "13:10", cabin: "이코노미/비즈니스", fare_from: 170000 },
    { flight_no: "IB614", departure: "17:15", arrival: "21:00", cabin: "이코노미", fare_from: 149000 },
  ],
};

function normalizeFlight(flight, origin, destination) {
  return {
    ...flight,
    origin,
    destination,
    route: `${origin}-${destination}`,
  };
}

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
  return (SCHEDULE[key] || []).map((flight) => normalizeFlight(flight, origin, destination));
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
