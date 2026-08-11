// Infobip Airlines 데모 백엔드 (Express)
// - site/ 정적 서빙
// - 회원가입/로그인, 항공권 검색/예매/변경·취소, 이벤트 트래킹
// - Infobip 호출은 infobip.js 한 곳에서만. 키는 .env(process.env)로만.
require("dotenv").config();

const path = require("path");
const crypto = require("crypto");
const express = require("express");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcryptjs");
const { nanoid } = require("nanoid");

const infobip = require("./infobip");
const livechat = require("./livechat");
const EVENTS = require("./events.config");
const flights = require("./flights.data");
const store = require("./store");

const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || "change-me-please";
const STRICT = infobip.MODE === "strict"; // strict면 이벤트 실패 시 액션도 실패 처리

app.use(express.json());
app.use(cookieParser(SESSION_SECRET));

// ── 세션(서명 쿠키) ─────────────────────────────────────────────
// 데모용 간단 세션: 쿠키에 email 저장(서명됨).
function setSession(res, email) {
  res.cookie("sess", email, {
    signed: true,
    httpOnly: true,
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 24 * 7, // 7일
  });
}
function currentEmail(req) {
  return req.signedCookies && req.signedCookies.sess;
}
function requireAuth(req, res, next) {
  const email = currentEmail(req);
  if (!email || !store.users[email]) {
    return res.status(401).json({ error: "로그인이 필요합니다." });
  }
  req.email = email;
  req.user = store.users[email];
  next();
}

// 사용자 공개 프로필(비번 해시 제외)
function publicUser(u) {
  return {
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    phone: u.phone || null,
    tier: u.tier || "Blue",
    miles: u.miles || 0,
    personId: u.personId || null,
  };
}

// 이벤트 전송 헬퍼: strict면 실패 시 throw, 아니면 조용히 무시(로그만)
async function track(definitionId, email, properties) {
  try {
    const r = await infobip.sendEvent(definitionId, email, properties);
    if (r && r.skipped) {
      console.log(`[event] skipped(off) ${definitionId} ${email}`);
    } else {
      console.log(`[event] ok ${definitionId} ${email}`);
    }
    return r;
  } catch (e) {
    console.error(`[event] FAIL ${definitionId} ${email} → ${e.status || ""}`, e.body || e.message);
    if (STRICT) throw e;
    return { error: true };
  }
}

// ── 인증 ────────────────────────────────────────────────────────
app.post("/auth/signup", async (req, res) => {
  const { email, password, firstName, lastName, phone } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: "이메일과 비밀번호는 필수입니다." });
  }
  if (store.users[email]) {
    return res.status(409).json({ error: "이미 가입된 이메일입니다." });
  }

  // Infobip person 생성(엄격 모드면 실패 시 가입 실패)
  // tier/miles는 커스텀 attribute로 CDP 프로필에 저장(포털에 미리 정의 필요)
  let personId = null;
  try {
    const created = await infobip.createPerson({
      email, phone, firstName, lastName,
      customAttributes: { tier: "Blue", miles: 0 },
    });
    if (created && created.skipped) {
      console.log(`[person] skipped(off) ${email}`);
    } else {
      personId = (created && (created.id || created.personId)) || null;
      console.log(`[person] created ${email} id=${personId}`);
    }
  } catch (e) {
    console.error(`[person] FAIL ${email} → ${e.status || ""}`, e.body || e.message);
    if (STRICT) {
      return res.status(502).json({ error: "고객 프로필 생성 실패(CDP). 잠시 후 다시 시도하세요.", detail: e.body || e.message });
    }
  }

  const passwordHash = await bcrypt.hash(password, 10);
  store.users[email] = {
    email,
    passwordHash,
    firstName: firstName || "",
    lastName: lastName || "",
    phone: phone || "",
    tier: "Blue",
    miles: 0,
    personId,
    createdAt: nowISO(),
  };
  store.persistUsers();

  setSession(res, email);
  res.json({ ok: true, user: publicUser(store.users[email]) });
});

app.post("/auth/login", async (req, res) => {
  const { email, password } = req.body || {};
  const u = email && store.users[email];
  if (!u) return res.status(401).json({ error: "이메일 또는 비밀번호가 올바르지 않습니다." });

  const ok = await bcrypt.compare(password || "", u.passwordHash);
  if (!ok) return res.status(401).json({ error: "이메일 또는 비밀번호가 올바르지 않습니다." });

  setSession(res, email);
  res.json({ ok: true, user: publicUser(u) });
});

app.post("/auth/logout", (req, res) => {
  res.clearCookie("sess");
  res.json({ ok: true });
});

app.get("/api/me", requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

// ── 항공권 검색 ─────────────────────────────────────────────────
app.get("/api/flights", async (req, res) => {
  const { origin = "ICN", destination = "NRT", date = "", track: doTrack = "1" } = req.query;
  const list = flights.schedule(origin, destination);

  // 검색 이벤트(로그인 상태 + track!=0 일 때만 기록. 시간표 나열 조회는 track=0으로 호출)
  const email = currentEmail(req);
  if (doTrack !== "0" && email && store.users[email]) {
    try {
      await track(EVENTS.FLIGHT_SEARCH, email, { origin, destination, date, results: list.length });
    } catch (e) {
      return res.status(502).json({ error: "검색 이벤트 기록 실패(CDP).", detail: e.body || e.message });
    }
  }

  res.json({ origin, destination, date, flights: list });
});

// 운항 상태(단건)
app.get("/api/flight-status/:flightNo", (req, res) => {
  res.json({ flight_no: req.params.flightNo, ...flights.status(req.params.flightNo) });
});

app.get("/api/routes", (req, res) => {
  // origin 쿼리가 있으면 그 출발지의 도착지만, 없으면 전체 노선 + 출발지 목록
  const { origin } = req.query;
  if (origin) {
    return res.json({ origin, destinations: flights.destinationsFrom(origin) });
  }
  res.json({ routes: flights.routes(), origins: flights.origins() });
});

// ── 예매 ────────────────────────────────────────────────────────
app.post("/api/bookings", requireAuth, async (req, res) => {
  const { origin, destination, date, flight_no, cabin = "이코노미", passengers = 1, fare = 0 } = req.body || {};
  if (!origin || !destination || !flight_no) {
    return res.status(400).json({ error: "출발지/도착지/편명은 필수입니다." });
  }

  const pnr = genPnr();
  const booking = {
    pnr,
    email: req.email,
    origin,
    destination,
    date: date || "",
    flight_no,
    cabin,
    passengers: Number(passengers) || 1,
    fare: Number(fare) || 0,
    status: "CONFIRMED",
    createdAt: nowISO(),
  };

  // 엄격 모드: 이벤트 성공해야 예매 확정
  // ⚠️ 포털 flightbooked 정의에 destination 필드가 없어 제외(있는 필드만 전송).
  //    origin에 "ICN→NRT" 형태로 노선을 합쳐 담아 도착지 정보 손실 방지.
  try {
    await track(EVENTS.FLIGHT_BOOKED, req.email, {
      pnr,
      origin: `${origin}→${destination}`,
      date: booking.date, flight_no, cabin,
      passengers: booking.passengers, fare: booking.fare,
    });
  } catch (e) {
    return res.status(502).json({ error: "예매 이벤트 기록 실패(CDP). 예매가 확정되지 않았습니다.", detail: e.body || e.message });
  }

  store.bookings.push(booking);
  store.persistBookings();

  // 마일리지 적립(데모) — 로컬 반영 + 등급 재산정
  req.user.miles = (req.user.miles || 0) + Math.round((booking.fare || 0) / 1000) * booking.passengers;
  req.user.tier = tierForMiles(req.user.miles);
  store.persistUsers();

  // CDP 프로필에도 마일/등급 반영(best-effort — 실패해도 예매는 이미 확정됨)
  try {
    await infobip.patchPersonByEmail(req.email, {
      customAttributes: { tier: req.user.tier, miles: req.user.miles },
    });
  } catch (e) {
    console.error(`[person] miles PATCH FAIL ${req.email} → ${e.status || ""}`, e.body || e.message);
  }

  res.json({ ok: true, booking });
});

app.get("/api/me/bookings", requireAuth, (req, res) => {
  const mine = store.bookings
    .filter((b) => b.email === req.email)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  res.json({ bookings: mine });
});

// 변경/취소
app.patch("/api/bookings/:pnr", requireAuth, async (req, res) => {
  const { action, date, flight_no, cabin } = req.body || {};
  const b = store.bookings.find((x) => x.pnr === req.params.pnr && x.email === req.email);
  if (!b) return res.status(404).json({ error: "예약을 찾을 수 없습니다." });

  if (action === "cancel") {
    try {
      await track(EVENTS.BOOKING_CANCELLED, req.email, { pnr: b.pnr, flight_no: b.flight_no });
    } catch (e) {
      return res.status(502).json({ error: "취소 이벤트 기록 실패(CDP). 취소가 반영되지 않았습니다.", detail: e.body || e.message });
    }
    b.status = "CANCELLED";
    b.updatedAt = nowISO();
    store.persistBookings();
    return res.json({ ok: true, booking: b });
  }

  // 변경
  const before = { date: b.date, flight_no: b.flight_no, cabin: b.cabin };
  if (date) b.date = date;
  if (flight_no) b.flight_no = flight_no;
  if (cabin) b.cabin = cabin;
  const after = { date: b.date, flight_no: b.flight_no, cabin: b.cabin };

  try {
    // 이벤트 속성은 평탄값(Text)이어야 하므로 before/after를 문자열로 직렬화
    await track(EVENTS.BOOKING_CHANGED, req.email, {
      pnr: b.pnr,
      before: JSON.stringify(before),
      after: JSON.stringify(after),
    });
  } catch (e) {
    // 실패 시 롤백
    Object.assign(b, before);
    return res.status(502).json({ error: "변경 이벤트 기록 실패(CDP). 변경이 반영되지 않았습니다.", detail: e.body || e.message });
  }
  b.updatedAt = nowISO();
  store.persistBookings();
  res.json({ ok: true, booking: b });
});

// ── 프론트 트래킹(페이지/특가 조회) ─────────────────────────────
app.post("/api/track", async (req, res) => {
  const { type, ...properties } = req.body || {};
  const email = currentEmail(req);

  // 비로그인은 이벤트 기록 대상 아님(사람 식별자 없음) → 그냥 OK
  if (!email || !store.users[email]) return res.json({ ok: true, skipped: "anonymous" });

  const map = { page_view: EVENTS.PAGE_VIEW, promo_view: EVENTS.PROMO_VIEW };
  const def = map[type];
  if (!def) return res.status(400).json({ error: "알 수 없는 이벤트 type." });

  try {
    await track(def, email, properties);
  } catch (e) {
    return res.status(502).json({ error: "이벤트 기록 실패(CDP).", detail: e.body || e.message });
  }
  res.json({ ok: true });
});

// ── 헬스체크 ────────────────────────────────────────────────────
app.get("/api/health", (req, res) => {
  res.json({ ok: true, infobip: infobip.enabled(), mode: infobip.MODE });
});

// ── 프론트 공개 설정 ────────────────────────────────────────────
// 라이브챗 위젯 ID는 '공개 값'(비밀 아님) → 프론트에 내려줘도 안전.
// 없으면 프론트는 데모 챗 위젯으로 폴백.
app.get("/api/config", (req, res) => {
  res.json({ liveChatWidgetId: livechat.WIDGET_ID || null });
});

// ── 라이브챗 개인화 토큰(JWT) 발급 — 로그인 유저만 ──────────────
// 시크릿은 서버에서만. 이 토큰으로 위젯이 로그인 유저를 인식(개인화).
app.get("/api/livechat-token", requireAuth, (req, res) => {
  if (!livechat.enabled()) {
    return res.status(503).json({ error: "라이브챗 개인화가 설정되지 않았습니다." });
  }
  try {
    const token = livechat.issueToken(req.email);
    res.json({ token });
  } catch (e) {
    console.error(`[livechat] token FAIL ${req.email} → ${e.message}`);
    res.status(500).json({ error: "토큰 발급 실패." });
  }
});

// ── 정적 서빙 (site/) ───────────────────────────────────────────
const SITE_DIR = path.join(__dirname, "..", "site");
app.use(express.static(SITE_DIR));

app.listen(PORT, () => {
  console.log(`Infobip Airlines demo → http://localhost:${PORT}`);
  console.log(`  static: ${SITE_DIR}`);
  console.log(`  infobip: enabled=${infobip.enabled()} mode=${infobip.MODE}`);
});

// ── 유틸 ────────────────────────────────────────────────────────
function genPnr() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  const buf = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) s += chars[buf[i] % chars.length];
  return s;
}
function nowISO() {
  return new Date().toISOString();
}
// 마일 누적에 따른 등급(데모 기준)
function tierForMiles(miles) {
  if (miles >= 3000) return "Platinum";
  if (miles >= 1500) return "Gold";
  if (miles >= 500) return "Silver";
  return "Blue";
}
