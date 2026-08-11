// 항공권 검색·예매 페이지
import { $, api, renderTopbar, mountChatWidget, trackPageView, showAlert, won, escapeHtml, qs } from "./common.js";

const me = await renderTopbar("/booking.html");
mountChatWidget();
trackPageView("booking");

const alertEl = $("#alert");
const results = $("#results");
const originSel = $("#origin");
const destSel = $("#destination");

// 넘어온 검색 파라미터
const pOrigin = qs("origin");
const pDest = qs("destination");
const pDate = qs("date");
if (pDate) $("#date").value = pDate;

// 출발지/도착지 select를 서버 노선 데이터로 채움
async function loadOrigins() {
  const { origins } = await api("/api/routes");
  originSel.innerHTML = origins
    .map((o) => `<option value="${o.code}">${escapeHtml(o.name)}</option>`)
    .join("");
  // 프리필: origin 파라미터 있으면 선택, 없으면 첫 항목
  if (pOrigin && origins.some((o) => o.code === pOrigin)) originSel.value = pOrigin;
  await loadDestinations();
}

async function loadDestinations() {
  const { destinations } = await api(`/api/routes?origin=${encodeURIComponent(originSel.value)}`);
  destSel.innerHTML = destinations
    .map((d) => `<option value="${d.code}">${escapeHtml(d.name)}</option>`)
    .join("");
  // 프리필: destination 파라미터가 이 출발지에서 갈 수 있으면 선택
  if (pDest && destinations.some((d) => d.code === pDest)) destSel.value = pDest;
}

// 출발지 바꾸면 도착지 목록 갱신
originSel.addEventListener("change", loadDestinations);

await loadOrigins();

$("#searchForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await runSearch();
});

// 파라미터 있으면 자동 검색(select 채운 뒤)
if (qs("auto") === "1") runSearch();

async function runSearch() {
  const origin = $("#origin").value;
  const destination = $("#destination").value;
  const date = $("#date").value;
  const passengers = Number($("#passengers").value) || 1;

  results.innerHTML = `<p class="muted">검색 중...</p>`;
  try {
    const data = await api(`/api/flights?origin=${origin}&destination=${destination}&date=${encodeURIComponent(date)}`);
    renderFlights(data.flights, { origin, destination, date, passengers });
  } catch (err) {
    showAlert(alertEl, err.message);
    results.innerHTML = "";
  }
}

function renderFlights(flights, ctx) {
  if (!flights || !flights.length) {
    results.innerHTML = `<div class="card"><p class="muted">해당 노선의 항공편이 없습니다.</p></div>`;
    return;
  }
  const rows = flights.map((f) => `
    <div class="flight-row">
      <div>
        <div class="fx-time">${f.departure} → ${f.arrival}</div>
        <div class="fx-meta">${f.flight_no} · ${escapeHtml(f.cabin)}</div>
      </div>
      <div style="text-align:right">
        <div class="fx-fare">${won(f.fare_from)}~</div>
        <button class="btn-primary book-btn"
          data-flight="${f.flight_no}" data-fare="${f.fare_from}">예매</button>
      </div>
    </div>`).join("");

  results.innerHTML = `
    <div class="card">
      <h2>${ctx.origin} → ${ctx.destination}${ctx.date ? " · " + ctx.date : ""} · ${ctx.passengers}명</h2>
      <div class="flight-list">${rows}</div>
    </div>`;

  results.querySelectorAll(".book-btn").forEach((btn) => {
    btn.addEventListener("click", () => book(btn, ctx));
  });
}

async function book(btn, ctx) {
  if (!me) {
    showAlert(alertEl, "예매하려면 로그인이 필요합니다.");
    location.href = `/login.html?next=${encodeURIComponent("/booking.html")}`;
    return;
  }
  btn.disabled = true;
  const body = {
    origin: ctx.origin,
    destination: ctx.destination,
    date: ctx.date,
    flight_no: btn.dataset.flight,
    fare: Number(btn.dataset.fare),
    passengers: ctx.passengers,
  };
  try {
    const { booking } = await api("/api/bookings", { method: "POST", body });
    showAlert(alertEl, `예매 완료! 예약번호 ${booking.pnr}. 마이페이지에서 확인하세요.`, "ok");
    btn.textContent = "예매됨";
  } catch (err) {
    showAlert(alertEl, err.message);
    btn.disabled = false;
  }
}
