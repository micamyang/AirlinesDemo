// Infobip Airlines 데모 백엔드 (Express)
// - 정적 파일 서빙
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
const kakao = require("./kakao.js");
const KAKAO_ALIM_BASE_URL = process.env.KAKAO_ALIM_BASE_URL || "https://ejgdwr.api.infobip.com";
const KAKAO_ALIM_API_KEY = process.env.KAKAO_ALIM_API_KEY || "";
const KAKAO_IDEMPOTENCY = process.env.KAKAO_IDEMPOTENCY === "1";
const KAKAO_ALIM_SENDER_KEY = process.env.KAKAO_ALIM_SENDER_KEY || "33fafd78a6ae99e22834774c757325862addcf4d";
console.log(`[kakao-config] base=${KAKAO_ALIM_BASE_URL} key=${KAKAO_ALIM_API_KEY ? "set" : "missing"} sender=${KAKAO_ALIM_SENDER_KEY}`);
const flights = require("./flights.data");
const store = require("./store");
const sentNotices = new Set();

const CATALOG_ID = process.env.INFOBIP_CATALOG_ID || "200000000002135";

const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || "change-me-please";
const STRICT = infobip.MODE === "strict"; // strict면 이벤트 실패 시 액션도 실패 처리
const LIVECHAT_DEBUG = process.env.LIVECHAT_DEBUG === "1";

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
    const existing = store.users[email];
    if (process.env.NODE_ENV !== "production") {
      console.log(`[signup] local duplicate ${email} personId=${existing.personId || "n/a"}`);
    }
    return res.status(409).json({ error: "이미 가입된 이메일입니다.", debug: { local: true, personId: existing.personId || null } });
  }

  let personId = null;
  let person = null;
  try {
    person = await infobip.upsertPerson({
      email,
      phone,
      firstName,
      lastName,
      customAttributes: { tier: "Blue", miles: 0 },
    });
    personId = (person && (person.id || person.personId)) || null;
    console.log(`[person] upsert ${email} id=${personId || "n/a"}`);
  } catch (e) {
    console.error(`[person] UPSERT FAIL ${email} → ${e.status || ""}`, e.body || e.message);
    if (STRICT) {
      return res.status(502).json({ error: "고객 프로필 생성 실패(CDP). 잠시 후 다시 시도하세요.", detail: e.body || e.message });
    }
  }

  if (!personId) {
    try {
      const found = await infobip.getPersonByEmail(email);
      personId = (found && (found.id || found.personId)) || null;
      console.log(`[person] lookup ${email} id=${personId || "n/a"}`);
      if (found) person = found;
    } catch (e) {
      console.error(`[person] lookup FAIL ${email} → ${e.status || ""}`, e.body || e.message);
      if (STRICT) {
        return res.status(502).json({ error: "고객 프로필 조회 실패(CDP). 잠시 후 다시 시도하세요.", detail: e.body || e.message });
      }
    }
  }

  if (!personId) personId = email;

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

  if (LIVECHAT_DEBUG) {
    console.log(`[signup] ${email} personId=${personId} person=${person ? "yes" : "no"}`);
  }

  setSession(res, email);
  res.json({ ok: true, user: publicUser(store.users[email]) });
});

app.get("/api/debug/person/:email", async (req, res) => {
  try {
    const found = await infobip.getPersonByEmail(req.params.email);
    res.json({ ok: true, found });
  } catch (e) {
    res.status(e.status || 500).json({ ok: false, error: e.body || e.message });
  }
});

app.get("/api/debug/events", (req, res) => {
  res.json({ ok: true, events: EVENTS });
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
  // clearCookie는 setSession과 동일한 옵션으로 지워야 브라우저가 실제로 삭제함.
  res.clearCookie("sess", { signed: true, httpOnly: true, sameSite: "lax" });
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
  const {
    trip_type = "oneway",
    origin,
    destination,
    date,
    flight_no,
    return_origin = "",
    return_destination = "",
    return_date = "",
    return_flight_no = "",
    cabin = "Economy",
    passengers = 1,
    fare = 0,
    return_fare = 0,
    total_fare = 0,
    booking_stage = "payment_success",
    payment_method = "mock_card",
  } = req.body || {};

  if (!origin || !destination || !flight_no) {
    return res.status(400).json({ error: "출발지/도착지/편명은 필수입니다." });
  }
  if (trip_type === "roundtrip" && (!return_origin || !return_destination || !return_date || !return_flight_no)) {
    return res.status(400).json({ error: "왕복 예약에는 돌아오는 편 정보가 필요합니다." });
  }

  const outboundFare = Number(fare) || Number(req.body?.price) || Number(req.body?.fare_from) || 0;
  const inboundFare = Number(return_fare) || 0;
  const grandTotal = Number(total_fare) || (outboundFare + inboundFare) * (Number(passengers) || 1);
  const pnr = genPnr();
  const normalizedTripType = trip_type === "roundtrip" ? "Round" : "oneway";
  const normalizedCabin = cabin === "이코노미" ? "Economy" : cabin;
  const booking = {
    pnr,
    email: req.email,
    trip_type: normalizedTripType,
    origin,
    destination,
    date: date || "",
    flight_no,
    return_origin: normalizedTripType === "Round" ? (return_origin || destination) : "",
    return_destination: normalizedTripType === "Round" ? (return_destination || origin) : "",
    return_date: normalizedTripType === "Round" ? (return_date || "") : "",
    return_flight_no: normalizedTripType === "Round" ? (return_flight_no || "") : "",
    cabin: normalizedCabin,
    passengers: Number(passengers) || 1,
    fare: outboundFare,
    return_fare: normalizedTripType === "Round" ? inboundFare : 0,
    total_fare: grandTotal,
    booking_stage,
    payment_method,
    status: "Booked",
    createdAt: nowISO(),
  };

  try {
    await track(EVENTS.FLIGHT_BOOKED, req.email, {
      pnr,
      trip_type,
      origin,
      destination,
      date: booking.date,
      flight_no,
      return_origin: booking.return_origin,
      return_destination: booking.return_destination,
      return_date: booking.return_date,
      return_flight_no: booking.return_flight_no,
      cabin,
      passengers: booking.passengers,
      fare: booking.fare,
      return_fare: booking.return_fare,
      total_fare: booking.total_fare,
      booking_stage,
      payment_method,
    });

    // Booked 알림톡은 보내지 않음. 결제 완료 시 CONFIRMED 알림톡만 발송.

  } catch (e) {
    return res.status(502).json({ error: "예매 이벤트 기록 실패(CDP). 예매가 확정되지 않았습니다.", detail: e.body || e.message });
  }

  let catalogItemId = null;
  try {
    const createdItem = await infobip.createCatalogItem(CATALOG_ID, {
      values: [
        { fieldName: "Name", value: `${req.user.firstName || ""}${req.user.lastName ? ` ${req.user.lastName}` : ""}`.trim() || req.email },
        { fieldName: "Email", value: req.email },
        { fieldName: "PNR", value: booking.pnr },
        { fieldName: "Trip Type", value: booking.trip_type },
        { fieldName: "Origin", value: booking.origin },
        { fieldName: "Destination", value: booking.destination },
        { fieldName: "Departure Date", value: booking.date },
        { fieldName: "Flight No", value: booking.flight_no },
        { fieldName: "Return Origin", value: booking.return_origin || "" },
        { fieldName: "Return Destination", value: booking.return_destination || "" },
        { fieldName: "Return Date", value: booking.return_date || "" },
        { fieldName: "Return Flight No", value: booking.return_flight_no || "" },
        { fieldName: "Cabin", value: booking.cabin },
        { fieldName: "Passengers", value: String(booking.passengers) },
        { fieldName: "Total Fare", value: String(booking.total_fare) },
        { fieldName: "Status", value: booking.status },
      ],
    });
    console.log(`[catalog] create response ${booking.pnr} -> ${JSON.stringify(createdItem).slice(0, 300)}`);
    const createdFirst = Array.isArray(createdItem) ? createdItem[0] : createdItem;
    catalogItemId = createdFirst && (createdFirst.id || createdFirst.itemId || createdFirst.catalogItemId || null);
    console.log(`[catalog] created ${booking.pnr} itemId=${catalogItemId || "n/a"}`);
  } catch (e) {
    console.error(`[catalog] create FAIL ${booking.pnr} → ${e.status || ""}`, e.body || e.message);
    if (STRICT) {
      return res.status(502).json({ error: "카탈로그 아이템 생성 실패.", detail: e.body || e.message });
    }
  }

  booking.catalogItemId = catalogItemId;
  store.bookings.push(booking);
  store.persistBookings();

  // 마일은 결제 완료(/complete) 시점에만 적립 (Booked 단계에서는 적립하지 않음).
  res.json({ ok: true, booking });
});

app.get("/api/me/bookings", requireAuth, async (req, res) => {
  try {
    const query = `( Email == "${req.email}" )`;
    const items = await infobip.getCatalogItems(CATALOG_ID, query);
    const list = Array.isArray(items)
      ? items
      : Array.isArray(items?.results)
        ? items.results
        : Array.isArray(items?.items)
          ? items.items
          : Array.isArray(items?.data)
            ? items.data
            : [];

    const bookings = list.map((item) => bookingFromCatalogItem(item, req.email))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

    res.json({ bookings });
  } catch (e) {
    console.error(`[catalog] me/bookings FAIL ${req.email} → ${e.status || ""}`, e.body || e.message);
    return res.status(e.status || 500).json({ error: "예매내역 조회 실패(Catalog).", detail: e.body || e.message });
  }
});

// 변경/취소
app.patch("/api/bookings/:pnr", requireAuth, async (req, res) => {
  const { action, date, flight_no, cabin } = req.body || {};

  // 취소: 로컬 저장소 안 씀. Catalog 조회 → flightcanceled 이벤트 → DELETE item → 마일 차감.
  if (action === "cancel") {
    try {
      const query = `( Email == "${req.email}" ) AND ( PNR == "${req.params.pnr}" )`;
      const { found, itemId } = await findCatalogItem(query);
      if (!found || !itemId) {
        return res.status(404).json({ error: "예약을 찾을 수 없습니다." });
      }

      const booking = bookingFromCatalogItem(found, req.email);
      console.log(`[catalog] cancel found ${req.params.pnr} -> itemId=${itemId}`);

      // 1) 취소 이벤트 (포털 flightcanceled 속성과 1:1 매핑)
      await track(EVENTS.BOOKING_CANCELLED, req.email, {
        name: [req.user.firstName, req.user.lastName].filter(Boolean).join(" ") || req.email,
        email: booking.email,
        pnr: booking.pnr,
        flight_no: booking.flight_no,
        origin: booking.origin,
        destination: booking.destination,
        date: booking.date,
        trip_type: booking.trip_type,
        total_fare: String(booking.total_fare),
        passengers: String(booking.passengers),
        return_flight_no: booking.return_flight_no,
        return_origin: booking.return_origin,
        return_destination: booking.return_destination,
      });

      // 2) 취소 알림톡 먼저 발송 (삭제 전에 보내야 함)
      const cancelNoticeKey = `cancel:${booking.pnr}`;
      if (!sentNotices.has(cancelNoticeKey)) {
        try {
          if (req.user?.phone) {
            const text = buildKakaoText("cancel", { ...booking, name: displayName(req.user, req.email) }, { refundAmount: booking.total_fare });
            const templateCode = booking.trip_type === "Round" ? "airline_cancel_round" : "airline_cancel_oneway";
            const phone = phoneDigits(req.user.phone);
            console.log(`[kakao] cancel send ${booking.pnr} → ${phone} (${templateCode})`);
            await kakao.sendMessage({ to: phone, templateCode, text });
            sentNotices.add(cancelNoticeKey);
          } else {
            console.log(`[kakao] cancel skip ${booking.pnr} (no phone)`);
          }
        } catch (e) {
          console.error(`[kakao] cancel FAIL ${booking.pnr} → ${e.status || ""}`, e.body || e.message);
          if (STRICT) return res.status(502).json({ error: "알림톡 발송 실패(Cancel).", detail: e.body || e.message });
        }
      } else {
        console.log(`[kakao] cancel skip duplicate ${booking.pnr}`);
      }

      // 3) Catalog item 삭제
      await infobip.deleteCatalogItem(CATALOG_ID, itemId);

      // 4) 결제 완료(CONFIRMED)였던 건만 적립분만큼 마일 차감 (0 미만 방지)
      //    차감 규칙은 적립과 동일해야 대칭이 맞음: 총액 1,000원당 1마일.
      let milesDelta = 0;
      if (booking.status === "CONFIRMED") {
        const earned = Math.round((booking.total_fare || 0) / 1000);
        milesDelta = -earned;
        req.user.miles = Math.max(0, (req.user.miles || 0) + milesDelta);
        req.user.tier = tierForMiles(req.user.miles);
        store.persistUsers();
        try {
          await infobip.patchPersonByEmail(req.email, {
            customAttributes: { tier: req.user.tier, miles: req.user.miles },
          });
        } catch (e) {
          console.error(`[person] miles PATCH FAIL ${req.email} → ${e.status || ""}`, e.body || e.message);
        }
        console.log(`[miles] ${milesDelta} → ${req.user.miles} (${req.user.tier}) ${req.email}`);
      }

      // 로컬 저장소에도 흔적이 있으면 정리(있을 때만)
      const localIdx = store.bookings.findIndex((x) => x.pnr === req.params.pnr && x.email === req.email);
      if (localIdx >= 0) {
        store.bookings.splice(localIdx, 1);
        store.persistBookings();
      }

      return res.json({
        ok: true,
        booking: { ...booking, status: "CANCELLED", catalogItemId: itemId },
        miles: req.user.miles,
        tier: req.user.tier,
      });
    } catch (e) {
      console.error(`[catalog] cancel FAIL ${req.params.pnr} → ${e.status || ""}`, e.body || e.message);
      return res.status(e.status || 500).json({ error: "취소 처리 실패.", detail: e.body || e.message });
    }
  }


  // 변경(change) = 취소 후 재예매. 로컬 저장소 안 씀 — 전부 Catalog 기반.
  // 1) 기존 예약을 Catalog에서 조회 → 2) 삭제(취소) → 3) 바뀐 값으로 새 PNR 예약 생성.
  try {
    const query = `( Email == "${req.email}" ) AND ( PNR == "${req.params.pnr}" )`;
    const { found, itemId } = await findCatalogItem(query);
    if (!found || !itemId) {
      return res.status(404).json({ error: "예약을 찾을 수 없습니다." });
    }

    const old = bookingFromCatalogItem(found, req.email);
    const name = displayName(req.user, req.email);
    console.log(`[catalog] change found ${req.params.pnr} -> itemId=${itemId}`);

    // 2) 바뀐 값으로 새 예약을 먼저 생성한 뒤, 새 예약이 만들어져야만 기존 예약을 삭제.
    const next = {
      ...old,
      pnr: genPnr(),
      date: date || old.date,
      flight_no: flight_no || old.flight_no,
      cabin: cabin || old.cabin,
      status: old.status,
    };

    let newItemId = null;
    try {
      const createdItem = await infobip.createCatalogItem(CATALOG_ID, {
        values: buildCatalogValues(next, name),
      });
      const createdFirst = Array.isArray(createdItem) ? createdItem[0] : createdItem;
      newItemId = createdFirst && (createdFirst.id || createdFirst.itemId || createdFirst.catalogItemId || null);
    } catch (e) {
      console.error(`[catalog] change recreate FAIL ${next.pnr} → ${e.status || ""}`, e.body || e.message);
      return res.status(e.status || 500).json({ error: "변경(재예매) 실패.", detail: e.body || e.message });
    }

    // 3) 새 예약 생성이 성공한 뒤에 기존 예약을 취소 처리한다.
    const cancelTextBooking = { ...old, name };

    const cancelNoticeKey = `cancel:${old.pnr}`;
    if (!sentNotices.has(cancelNoticeKey)) {
      try {
        if (req.user?.phone) {
          const text = buildKakaoText("cancel", cancelTextBooking, { refundAmount: old.total_fare });
          const templateCode = old.trip_type === "Round" ? "airline_cancel_round" : "airline_cancel_oneway";
          const phone = phoneDigits(req.user.phone);
          console.log(`[kakao] cancel send ${old.pnr} → ${phone} (${templateCode})`);
          await kakao.sendMessage({ to: phone, templateCode, text });
          sentNotices.add(cancelNoticeKey);
        } else {
          console.log(`[kakao] cancel skip ${old.pnr} (no phone)`);
        }
      } catch (e) {
        console.error(`[kakao] cancel FAIL ${old.pnr} → ${e.status || ""}`, e.body || e.message);
        if (STRICT) return res.status(502).json({ error: "알림톡 발송 실패(Cancel).", detail: e.body || e.message });
      }
    } else {
      console.log(`[kakao] cancel skip duplicate ${old.pnr}`);
    }

    await track(EVENTS.BOOKING_CANCELLED, req.email, {
      name,
      email: old.email,
      pnr: old.pnr,
      flight_no: old.flight_no,
      origin: old.origin,
      destination: old.destination,
      date: old.date,
      trip_type: old.trip_type,
      total_fare: String(old.total_fare),
      passengers: String(old.passengers),
      return_flight_no: old.return_flight_no,
      return_origin: old.return_origin,
      return_destination: old.return_destination,
    });

    await infobip.deleteCatalogItem(CATALOG_ID, itemId);

    if (old.status === "CONFIRMED") {
      const earned = Math.round((old.total_fare || 0) / 1000);
      req.user.miles = Math.max(0, (req.user.miles || 0) - earned);
      req.user.tier = tierForMiles(req.user.miles);
      store.persistUsers();
      try {
        await infobip.patchPersonByEmail(req.email, {
          customAttributes: { tier: req.user.tier, miles: req.user.miles },
        });
      } catch (e) {
        console.error(`[person] miles PATCH FAIL ${req.email} → ${e.status || ""}`, e.body || e.message);
      }
      console.log(`[miles] -${earned} → ${req.user.miles} (${req.user.tier}) ${req.email}`);
    }

    // 변경 이벤트: 이전 PNR/값 → 새 PNR/값 (평탄값이라 문자열로 직렬화)
    // ⚠️ 포털 bookingchanged 정의에 없는 속성(old_pnr 등)을 보내면 400. before 안에 이전 PNR 포함.
    await track(EVENTS.BOOKING_CHANGED, req.email, {
      pnr: next.pnr,
      before: JSON.stringify({ pnr: old.pnr, date: old.date, flight_no: old.flight_no, cabin: old.cabin }),
      after: JSON.stringify({ pnr: next.pnr, date: next.date, flight_no: next.flight_no, cabin: next.cabin }),
    });

    console.log(`[catalog] change ${old.pnr} -> ${next.pnr} (newItemId=${newItemId})`);
    return res.json({ ok: true, booking: { ...next, catalogItemId: newItemId } });
  } catch (e) {
    console.error(`[catalog] change FAIL ${req.params.pnr} → ${e.status || ""}`, e.body || e.message);
    return res.status(e.status || 500).json({ error: "변경 처리 실패.", detail: e.body || e.message });
  }
});

// ── 결제 완료 처리 ───────────────────────────────────────────────
app.post("/api/bookings/:pnr/complete", requireAuth, async (req, res) => {
  try {
    // 방금 만든 예약도 결제할 수 있게, 인덱싱 지연을 재시도로 흡수.
    const query = `( Email == "${req.email}" ) AND ( PNR == "${req.params.pnr}" )`;
    const { found, itemId } = await findCatalogItem(query);
    if (!found || !itemId) {
      return res.status(404).json({ error: "예약을 찾을 수 없습니다." });
    }

    const values = catalogValuesToObject(found);
    const booking = bookingFromCatalogItem(found, req.email);

    console.log(`[catalog] complete found ${req.params.pnr} -> itemId=${itemId}`);

    await track(EVENTS.FLIGHT_BOOKED, req.email, {
      pnr: booking.pnr,
      trip_type: booking.trip_type,
      origin: booking.origin,
      destination: booking.destination,
      date: booking.date,
      flight_no: booking.flight_no,
      return_origin: booking.return_origin,
      return_destination: booking.return_destination,
      return_date: booking.return_date,
      return_flight_no: booking.return_flight_no,
      cabin: booking.cabin,
      passengers: booking.passengers,
      fare: booking.fare,
      return_fare: booking.return_fare,
      total_fare: booking.total_fare,
      booking_stage: "payment_success",
      payment_method: values["Payment Method"] || "mock_card",
    });

    await infobip.updateCatalogItem(CATALOG_ID, itemId, [
      {
        fieldId: "9c5d860d-a0f8-469c-9394-bf46019618af",
        value: "CONFIRMED",
      },
    ]);

    const confirmNoticeKey = `confirmed:${booking.pnr}`;
    if (!sentNotices.has(confirmNoticeKey)) {
      try {
        if (req.user?.phone) {
          const text = buildKakaoText("confirmed", booking, { name: displayName(req.user, req.email) });
          const templateCode = booking.trip_type === "Round" ? "airline_confirmed_return" : "airline_confirmed_oneway";
          const phone = phoneDigits(req.user.phone);
          console.log(`[kakao] confirmed send ${booking.pnr} → ${phone} (${templateCode})`);
          await kakao.sendMessage({ to: phone, templateCode, text });
          sentNotices.add(confirmNoticeKey);
        } else {
          console.log(`[kakao] confirmed skip ${booking.pnr} (no phone)`);
        }
      } catch (e) {
        console.error(`[kakao] confirmed FAIL ${booking.pnr} → ${e.status || ""}`, e.body || e.message);
        if (STRICT) return res.status(502).json({ error: "알림톡 발송 실패(Confirmed).", detail: e.body || e.message });
      }
    } else {
      console.log(`[kakao] confirmed skip duplicate ${booking.pnr}`);
    }

    // 결제 완료 시점에 마일 적립 + 등급 갱신 (사이트/챗봇 예약 모두 이 경로를 탐).
    // 적립 규칙: 총액 1,000원당 1마일. total_fare는 이미 인원 포함 총액이므로 passengers를 다시 곱하지 않음.
    const earned = Math.round((booking.total_fare || 0) / 1000);
    req.user.miles = (req.user.miles || 0) + earned;
    req.user.tier = tierForMiles(req.user.miles);
    store.persistUsers();
    try {
      await infobip.patchPersonByEmail(req.email, {
        customAttributes: { tier: req.user.tier, miles: req.user.miles },
      });
    } catch (e) {
      console.error(`[person] miles PATCH FAIL ${req.email} → ${e.status || ""}`, e.body || e.message);
    }
    console.log(`[miles] +${earned} → ${req.user.miles} (${req.user.tier}) ${req.email}`);

    res.json({ ok: true, booking: { ...booking, status: "CONFIRMED", catalogItemId: itemId }, miles: req.user.miles, tier: req.user.tier });
  } catch (e) {
    console.error(`[catalog] complete FAIL ${req.params.pnr} → ${e.status || ""}`, e.body || e.message);
    return res.status(e.status || 500).json({ error: "카탈로그 상태 업데이트 실패.", detail: e.body || e.message });
  }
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

app.get("/api/livechat-config", (req, res) => {
  res.json({
    widgetId: livechat.WIDGET_ID || null,
    enabled: livechat.enabled(),
  });
});

app.get("/api/livechat-debug", (req, res) => {
  res.json({
    widgetId: livechat.WIDGET_ID || null,
    secretKeyId: livechat.SECRET_KEY_ID ? true : false,
    secretKey: livechat.SECRET_KEY ? true : false,
    enabled: livechat.enabled(),
  });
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

// ── 정적 서빙 ─────────────────────────────────────────────────
const SITE_DIR = path.join(__dirname, "..");
app.use(express.static(SITE_DIR));

if (process.env.VERCEL !== "1") {
  app.listen(PORT, () => {
    console.log(`Infobip Airlines demo → http://localhost:${PORT}`);
    console.log(`  static: ${SITE_DIR}`);
    console.log(`  infobip: enabled=${infobip.enabled()} mode=${infobip.MODE}`);
  });
}

module.exports = app;


// ── 카탈로그 디버그(관리용) ─────────────────────────────────────

app.post("/api/debug/catalog/create", async (req, res) => {
  try {
    const payload = req.body || {};
    const item = payload.values ? payload : { values: [] };
    const created = await infobip.createCatalogItem(CATALOG_ID, item);
    res.json({ ok: true, created });
  } catch (e) {
    console.error(`[catalog] debug create FAIL → ${e.status || ""}`, e.body || e.message);
    res.status(e.status || 500).json({ ok: false, error: e.body || e.message });
  }
});

app.post("/api/debug/catalog/delete/:itemId", async (req, res) => {
  const itemId = req.params.itemId;
  try {
    const r = await infobip.deleteCatalogItem(CATALOG_ID, itemId);
    res.json({ ok: true, itemId, result: r });
  } catch (e) {
    console.error(`[catalog] debug delete FAIL ${itemId} → ${e.status || ""}`, e.body || e.message);
    res.status(e.status || 500).json({ ok: false, itemId, error: e.body || e.message });
  }
});


function catalogValuesToObject(item) {
  const values = Array.isArray(item?.values) ? item.values : [];
  return values.reduce((acc, cur) => {
    if (cur && cur.fieldName) acc[cur.fieldName] = cur.value;
    return acc;
  }, {});
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// booking 객체 → 카탈로그 item values 배열 (예약 생성/변경 공용).
function buildCatalogValues(booking, displayName) {
  return [
    { fieldName: "Name", value: displayName || booking.email },
    { fieldName: "Email", value: booking.email },
    { fieldName: "PNR", value: booking.pnr },
    { fieldName: "Trip Type", value: booking.trip_type },
    { fieldName: "Origin", value: booking.origin },
    { fieldName: "Destination", value: booking.destination },
    { fieldName: "Departure Date", value: booking.date || "" },
    { fieldName: "Flight No", value: booking.flight_no },
    { fieldName: "Return Origin", value: booking.return_origin || "" },
    { fieldName: "Return Destination", value: booking.return_destination || "" },
    { fieldName: "Return Date", value: booking.return_date || "" },
    { fieldName: "Return Flight No", value: booking.return_flight_no || "" },
    { fieldName: "Cabin", value: booking.cabin },
    { fieldName: "Passengers", value: String(booking.passengers) },
    { fieldName: "Total Fare", value: String(booking.total_fare) },
    { fieldName: "Status", value: booking.status },
  ];
}

function displayName(user, fallbackEmail) {
  return [user?.firstName, user?.lastName].filter(Boolean).join(" ") || fallbackEmail;
}

function formatNameFromBooking(booking, fallbackEmail) {
  const n = booking?.name || booking?.Name || booking?.["Name"] || booking?.email || fallbackEmail;
  return String(n || "").replace(/\s+/g, " ").trim();
}

function phoneDigits(value) {
  return String(value || "").replace(/\D/g, "");
}

function amountText(n) {
  return Number(n || 0).toLocaleString("en-US");
}

function refundAmountByBooking(booking) {
  return amountText(booking.total_fare || 0);
}

function tripKind(booking) {
  const t = String(booking.trip_type || "").toLowerCase();
  return t === "round" || t === "roundtrip" ? "round" : "oneway";
}

function buildKakaoText(type, booking, extra = {}) {
  const name = formatNameFromBooking(booking, extra.email || booking.email || "");
  const pnr = booking.pnr || extra.pnr || "";
  const origin = booking.origin || extra.origin || "";
  const destination = booking.destination || extra.destination || "";
  const depDate = booking.date || extra.date || "";
  const retDate = booking.return_date || extra.returnDate || "";
  const cabin = booking.cabin || extra.cabin || "";
  const passengers = booking.passengers || extra.passengers || 1;
  const totalFare = amountText(booking.total_fare || extra.total_fare || 0);
  const round = tripKind(booking) === "round";
  const refundAmount = amountText(extra.refundAmount ?? booking.total_fare ?? 0);

  if (type === "confirmed") {
    if (round) {
      return `✈️ 예약이 완료되었습니다!\n\n📋 예약번호(PNR): ${pnr}\n👤 예약자: ${name}\n🎫 여정: 왕복\n\n[가는 편]\n${origin} → ${destination}\n${depDate} · ${booking.flight_no || ""}편\n\n[오는 편]\n${booking.return_origin || destination} → ${booking.return_destination || origin}\n${retDate} · ${booking.return_flight_no || ""}편\n\n💺 좌석 등급: ${cabin}\n👥 탑승 인원: ${passengers}명\n💰 총 요금: ${totalFare}원\n\n예약 상태: 확정(CONFIRMED)\n이용해 주셔서 감사합니다. 😊`;
    }
    return `✈️ 예약이 완료되었습니다!\n\n📋 예약번호(PNR): ${pnr}\n👤 예약자: ${name}\n🎫 여정: 편도\n\n${origin} → ${destination}\n${depDate} · ${booking.flight_no || ""}편\n\n💺 좌석 등급: ${cabin}\n👥 탑승 인원: ${passengers}명\n💰 총 요금: ${totalFare}원\n\n예약 상태: 확정(CONFIRMED)\n이용해 주셔서 감사합니다. 😊`;
  }

  if (type === "booked") {
    if (round) {
      return `[Infobip Airlines]\n\n챗봇을 통해 접수하신 항공권 예약이 확인되었습니다.\n아래 예약 내역을 확인하신 후 마이 페이지에서 결제를 진행해 주세요.\n\n예약번호(PNR): ${pnr}\n예약자명: ${name}\n여정: ${origin} → ${destination}\n출국일: ${depDate}\n귀국일: ${retDate}\n좌석 등급: ${cabin}\n인원: ${passengers}명\n결제 금액: ${totalFare}원\n\n결제가 완료되면 예약이 최종 확정됩니다.`;
    }
    return `[Infobip Airlines]\n\n챗봇을 통해 접수하신 항공권 예약이 확인되었습니다.\n아래 예약 내역을 확인하신 후 마이 페이지에서 결제를 진행해 주세요.\n\n예약번호(PNR): ${pnr}\n예약자명: ${name}\n여정: ${origin} → ${destination}\n출국일: ${depDate}\n좌석 등급: ${cabin}\n인원: ${passengers}명\n결제 금액: ${totalFare}원\n\n결제가 완료되면 예약이 최종 확정됩니다.`;
  }

  if (type === "cancel") {
    if (round) {
      return `[Infobip Airlines]\n\n예약하신 항공권이 정상적으로 취소되었습니다.\n\n예약번호(PNR): ${pnr}\n예약자명: ${name}\n여정: ${origin} → ${destination}\n출국일: ${depDate}\n귀국일: ${retDate}\n\n환불 예정 금액: ${refundAmount}원\n\n취소 처리 결과는 반영 완료되었습니다.\n이용해 주셔서 감사합니다.`;
    }
    return `[Infobip Airlines]\n\n예약하신 항공권이 정상적으로 취소되었습니다.\n\n예약번호(PNR): ${pnr}\n예약자명: ${name}\n여정: ${origin} → ${destination}\n출국일: ${depDate}\n\n환불 예정 금액: ${refundAmount}원\n\n취소 처리 결과는 반영 완료되었습니다.\n이용해 주셔서 감사합니다.`;
  }

  return "";
}

// Catalog 조회 결과에서 배열을 뽑아냄(응답 형태 편차 흡수).
function catalogList(items) {
  return Array.isArray(items)
    ? items
    : Array.isArray(items?.results)
      ? items.results
      : Array.isArray(items?.items)
        ? items.items
        : Array.isArray(items?.data)
          ? items.data
          : [];
}

// queryFilter로 첫 아이템을 찾되, 방금 생성된 아이템의 인덱싱 지연(~1s)을 짧게 재시도로 흡수.
async function findCatalogItem(query, { retries = 5, delayMs = 400 } = {}) {
  for (let i = 0; i < retries; i++) {
    const list = catalogList(await infobip.getCatalogItems(CATALOG_ID, query));
    const found = list[0];
    const itemId = found && (found.id || found.itemId || found.catalogItemId || null);
    if (found && itemId) return { found, itemId };
    if (i < retries - 1) await sleep(delayMs);
  }
  return { found: null, itemId: null };
}

function bookingFromCatalogItem(item, fallbackEmail) {
  const values = catalogValuesToObject(item);
  const total = Number(values["Total Fare"] || 0);
  return {
    catalogItemId: item?.id || item?.itemId || item?.catalogItemId || null,
    pnr: values["PNR"] || "",
    email: values["Email"] || fallbackEmail || "",
    trip_type: values["Trip Type"] || "oneway",
    origin: values["Origin"] || "",
    destination: values["Destination"] || "",
    date: values["Departure Date"] || "",
    flight_no: values["Flight No"] || "",
    return_origin: values["Return Origin"] || "",
    return_destination: values["Return Destination"] || "",
    return_date: values["Return Date"] || "",
    return_flight_no: values["Return Flight No"] || "",
    cabin: values["Cabin"] || "",
    passengers: Number(values["Passengers"] || 1),
    fare: total,
    return_fare: 0,
    total_fare: total,
    status: values["Status"] || "CONFIRMED",
    createdAt: item?.createdAt || item?.updatedAt || null,
  };
}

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
