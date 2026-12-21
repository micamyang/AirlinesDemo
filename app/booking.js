// 항공권 검색·예매 페이지
import { $, api, renderTopbar, mountChatWidget, trackPageView, showAlert, won, escapeHtml, qs } from "./common.js";

const me = await renderTopbar("/booking.html");
mountChatWidget();
trackPageView("booking");

const alertEl = $("#alert");
const results = $("#results");
const paymentPanel = $("#paymentPanel");
const originSel = $("#origin");
const destSel = $("#destination");
const tripTabs = [...document.querySelectorAll(".trip-tab")];
const returnDateRow = $("#returnDateRow");
const returnDateInput = $("#returnDate");

let tripType = "roundtrip";
let selectedFlight = null;
let selectedReturnFlight = null;
let selectedCtx = null;

const pOrigin = qs("origin");
const pDest = qs("destination");
const pDate = qs("date");
const pReturnDate = qs("return_date");
const pTripType = qs("trip_type");
const pPassengers = qs("passengers");
const pMode = qs("mode");
const pSourcePnr = qs("source_pnr");

if (pDate) $("#date").value = pDate;
if (pReturnDate) returnDateInput.value = pReturnDate;
else if (pDate) returnDateInput.value = pDate;
if (pDate) returnDateInput.min = pDate;
if (pReturnDate) returnDateInput.min = pReturnDate;
if (pPassengers) $("#passengers").value = pPassengers;
setTripType(pTripType === "oneway" ? "oneway" : "roundtrip");

if (pMode === "change") {
  const note = document.createElement("div");
  note.className = "card change-note";
  note.style.marginBottom = "18px";
  note.innerHTML = `<p class="muted">기존 예약 ${escapeHtml(pSourcePnr || "")} 변경용 새 예약입니다. 새 여정을 선택한 뒤 결제하면 기존 예약은 취소 처리됩니다.</p>`;
  $("#searchForm").before(note);
}

async function loadOrigins() {
  const { origins } = await api("/api/routes");
  originSel.innerHTML = origins.map((o) => `<option value="${o.code}">${escapeHtml(o.name)}</option>`).join("");
  if (pOrigin && origins.some((o) => o.code === pOrigin)) originSel.value = pOrigin;
  await loadDestinations();
}

async function loadDestinations() {
  const { destinations } = await api(`/api/routes?origin=${encodeURIComponent(originSel.value)}`);
  destSel.innerHTML = destinations.map((d) => `<option value="${d.code}">${escapeHtml(d.name)}</option>`).join("");
  if (pDest && destinations.some((d) => d.code === pDest)) destSel.value = pDest;
}

function setTripType(next) {
  tripType = next;
  tripTabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.trip === next));
  returnDateRow.style.display = next === "roundtrip" ? "flex" : "none";
  returnDateInput.required = next === "roundtrip";
}

originSel.addEventListener("change", loadDestinations);
tripTabs.forEach((tab) => tab.addEventListener("click", () => setTripType(tab.dataset.trip)));
$("#searchForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await runSearch();
});

await loadOrigins();
if (qs("auto") === "1") setTimeout(() => runSearch(), 0);

async function runSearch() {
  const origin = $("#origin").value;
  const destination = $("#destination").value;
  const date = $("#date").value;
  const returnDate = returnDateInput.value;
  const passengers = Number($("#passengers").value) || 1;

  if (tripType === "roundtrip") {
    if (!returnDate) {
      showAlert(alertEl, "왕복 검색은 오는 날을 입력해 주세요.");
      return;
    }
    if (returnDate < date) {
      showAlert(alertEl, "오는 날은 가는 날 이후여야 합니다.");
      return;
    }
  } else {
    returnDateInput.value = "";
  }

  results.innerHTML = `<p class="muted">검색 중...</p>`;
  paymentPanel.innerHTML = "";
  selectedFlight = null;
  selectedReturnFlight = null;

  try {
    const outbound = await api(`/api/flights?origin=${origin}&destination=${destination}&date=${encodeURIComponent(date)}`);
    const inbound = tripType === "roundtrip"
      ? await api(`/api/flights?origin=${destination}&destination=${origin}&date=${encodeURIComponent(returnDate)}&track=0`)
      : { flights: [] };

    selectedCtx = { origin, destination, date, returnDate, passengers, tripType };
    renderFlights(outbound.flights, inbound.flights, selectedCtx);

    if (pMode === "change" && pSourcePnr) {
      const changeNote = document.querySelector(".change-note");
      if (changeNote) {
        changeNote.innerHTML = `기존 예약 <strong>${escapeHtml(pSourcePnr)}</strong> 변경용 새 예약입니다. 새 여정을 선택한 뒤 결제하면 기존 예약은 취소 처리됩니다.`;
      }
    }
  } catch (err) {
    showAlert(alertEl, err.message);
    results.innerHTML = "";
  }
}

function renderFlights(outboundFlights, returnFlights, ctx) {
  if (!outboundFlights || !outboundFlights.length) {
    results.innerHTML = `<div class="card"><p class="muted">해당 노선의 항공편이 없습니다.</p></div>`;
    return;
  }

  const outboundRows = outboundFlights.map((f) => flightRow(f, "outbound")).join("");
  const returnRows = ctx.tripType === "roundtrip"
    ? (returnFlights && returnFlights.length ? returnFlights.map((f) => flightRow(f, "return")).join("") : `<p class="muted">돌아오는 항공편이 없습니다.</p>`)
    : "";

  results.innerHTML = `
    <div class="card">
      <h2>${ctx.origin} → ${ctx.destination}${ctx.date ? " · " + ctx.date : ""} · ${ctx.passengers}명</h2>
      <div class="flight-list">${outboundRows}</div>
      ${ctx.tripType === "roundtrip" ? `<h2 style="margin-top:22px">${ctx.destination} → ${ctx.origin}${ctx.returnDate ? " · " + ctx.returnDate : ""}</h2><div class="flight-list">${returnRows}</div>` : ""}
    </div>`;

  results.querySelectorAll(".book-btn").forEach((btn) => {
    btn.addEventListener("click", () => chooseFlight(btn, ctx));
  });
}

function flightRow(f, direction) {
  const selected = direction === "outbound"
    ? selectedFlight && selectedFlight.flight_no === f.flight_no
    : selectedReturnFlight && selectedReturnFlight.flight_no === f.flight_no;
  return `
    <div class="flight-row ${selected ? "selected" : ""}">
      <div>
        <div class="fx-time">${f.departure} → ${f.arrival}</div>
        <div class="fx-meta">${f.flight_no} · ${escapeHtml(f.cabin)}</div>
      </div>
      <div style="text-align:right">
        <div class="fx-fare">${won(f.fare_from)}~</div>
        <button class="btn-primary book-btn" data-direction="${direction}" data-flight="${f.flight_no}" data-fare="${f.fare_from}" data-departure="${f.departure}" data-arrival="${f.arrival}">선택</button>
      </div>
    </div>`;
}

function chooseFlight(btn, ctx) {
  const flight = {
    flight_no: btn.dataset.flight,
    fare_from: Number(btn.dataset.fare),
    departure: btn.dataset.departure,
    arrival: btn.dataset.arrival,
  };
  if (btn.dataset.direction === "outbound") selectedFlight = flight;
  else selectedReturnFlight = flight;
  renderPayment(ctx);
}

function renderPayment(ctx) {
  if (!selectedFlight) {
    paymentPanel.innerHTML = "";
    return;
  }

  const outboundTotal = selectedFlight.fare_from * ctx.passengers;
  const returnTotal = ctx.tripType === "roundtrip" && selectedReturnFlight ? selectedReturnFlight.fare_from * ctx.passengers : 0;
  const total = outboundTotal + returnTotal;

  paymentPanel.innerHTML = `
    <div class="card">
      <h2>결제 확인</h2>
      <div class="payment-summary">
        <div><strong>가는 편</strong><br>${selectedFlight.flight_no} · ${won(selectedFlight.fare_from)} × ${ctx.passengers}</div>
        <div><strong>오는 편</strong><br>${ctx.tripType === "roundtrip" ? (selectedReturnFlight ? `${selectedReturnFlight.flight_no} · ${won(selectedReturnFlight.fare_from)} × ${ctx.passengers}` : "오는 편을 선택해 주세요.") : "편도 여정입니다."}</div>
        <div><strong>총액</strong><br>${won(total)}</div>
      </div>
      <button class="btn-primary" id="payBtn" ${ctx.tripType === "roundtrip" && !selectedReturnFlight ? "disabled" : ""}>결제하기</button>
    </div>`;

  paymentPanel.querySelector("#payBtn").addEventListener("click", () => pay(ctx, total));
}

async function pay(ctx, total) {
  if (!me) {
    showAlert(alertEl, "결제하려면 로그인이 필요합니다.");
    location.href = `/login.html?next=${encodeURIComponent("/booking.html")}`;
    return;
  }
  if (ctx.tripType === "roundtrip" && !selectedReturnFlight) {
    showAlert(alertEl, "왕복은 오는 편을 선택해 주세요.");
    return;
  }

  try {
    const body = {
      trip_type: ctx.tripType,
      origin: ctx.origin,
      destination: ctx.destination,
      date: ctx.date,
      flight_no: selectedFlight.flight_no,
      return_origin: ctx.tripType === "roundtrip" ? ctx.destination : "",
      return_destination: ctx.tripType === "roundtrip" ? ctx.origin : "",
      return_date: ctx.tripType === "roundtrip" ? ctx.returnDate : "",
      return_flight_no: ctx.tripType === "roundtrip" ? selectedReturnFlight.flight_no : "",
      cabin: "이코노미",
      passengers: ctx.passengers,
      fare: selectedFlight.fare_from,
      return_fare: ctx.tripType === "roundtrip" ? selectedReturnFlight.fare_from : 0,
      total_fare: total,
      booking_stage: "payment_success",
      payment_method: "mock_card",
    };
    const { booking } = await api("/api/bookings", { method: "POST", body });
    const payUrl = `/payment.html?pnr=${encodeURIComponent(booking.pnr)}&amount=${encodeURIComponent(booking.total_fare)}&name=${encodeURIComponent([me?.firstName, me?.lastName].filter(Boolean).join(" ") || me?.email || "")}&email=${encodeURIComponent(booking.email || me?.email || "")}&trip_type=${encodeURIComponent(booking.trip_type)}`;
    paymentPanel.innerHTML = `
      <div class="card">
        <h2>결제 완료</h2>
        <p class="muted">예약번호 <strong>${booking.pnr}</strong></p>
        <p class="muted">총액 ${won(booking.total_fare)}</p>
        <div class="quick-row">
          <a class="btn-primary" href="${payUrl}">결제페이지 열기</a>
          <a class="btn-ghost" href="/mypage.html">예약 확인하기</a>
          <a class="btn-ghost" href="/booking.html">다른 항공편 보기</a>
        </div>
      </div>`;
    showAlert(alertEl, `결제 완료! 예약번호 ${booking.pnr}.`, "ok");
    paymentPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) {
    showAlert(alertEl, err.message);
  }
}
