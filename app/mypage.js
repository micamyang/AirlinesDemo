// 마이페이지: 프로필 + 예매내역 + 변경/취소
import { $, api, renderTopbar, mountChatWidget, trackPageView, showAlert, won, escapeHtml } from "./common.js";

const me = await renderTopbar("/mypage.html");
mountChatWidget();

// 로그인 필수
if (!me) {
  location.href = `/login.html?next=${encodeURIComponent("/mypage.html")}`;
}

trackPageView("mypage");

const alertEl = $("#alert");

// ── 프로필 ───────────────────────────────────────────────────────
if (me) {
  $("#profile").innerHTML = `
    <table class="table">
      <tr><th>이름</th><td>${escapeHtml([me.firstName, me.lastName].filter(Boolean).join(" ") || me.email)}</td></tr>
      <tr><th>이메일</th><td>${escapeHtml(me.email)}</td></tr>
      <tr><th>휴대폰</th><td>${escapeHtml(me.phone || "-")}</td></tr>
      <tr><th>회원등급</th><td>${escapeHtml(me.tier || "Blue")}</td></tr>
      <tr><th>보유 마일</th><td>${(me.miles || 0).toLocaleString("ko-KR")} 마일</td></tr>
    </table>`;
  loadBookings();
}

// ── 예매내역 ─────────────────────────────────────────────────────
async function loadBookings() {
  try {
    const { bookings } = await api("/api/me/bookings");
    renderBookings(bookings);
  } catch (err) {
    $("#bookings").innerHTML = `<p class="muted">불러오지 못했습니다: ${escapeHtml(err.message)}</p>`;
  }
}

function statusBadge(s) {
  if (s === "CANCELLED") return `<span class="badge cancelled">취소됨</span>`;
  if (s === "Booked") return `<span class="badge pending">결제 대기</span>`;
  return `<span class="badge confirmed">확정</span>`;
}

let currentBookings = [];

function renderBookings(list) {
  currentBookings = Array.isArray(list) ? list : [];
  if (!list || !list.length) {
    $("#bookings").innerHTML = `<p class="muted">예매내역이 없습니다. <a href="/booking.html">항공권 예약하기</a></p>`;
    return;
  }
  const rows = currentBookings.map((b) => {
    const route = b.trip_type === "roundtrip"
      ? `${b.origin} → ${b.destination} / ${b.return_origin || b.destination} → ${b.return_destination || b.origin}`
      : `${b.origin} → ${b.destination}`;
    const fareTotal = Number(b.total_fare || (b.fare + (b.return_fare || 0)) * (b.passengers || 1));
    return `
    <tr>
      <td><b>${b.pnr}</b></td>
      <td>${route}</td>
      <td>${escapeHtml(b.date || "-")}${b.trip_type === "roundtrip" && b.return_date ? `<br><span class="muted">복귀: ${escapeHtml(b.return_date)}</span>` : ""}</td>
      <td>${b.flight_no}${b.trip_type === "roundtrip" && b.return_flight_no ? `<br><span class="muted">복귀: ${b.return_flight_no}</span>` : ""}</td>
      <td>${escapeHtml(b.cabin || "-")}</td>
      <td>${b.passengers}명</td>
      <td>${won(fareTotal)}</td>
      <td>${statusBadge(b.status)}</td>
      <td class="row-actions">
        ${b.status === "Booked" ? `<button class="btn-ghost payment-btn" data-pnr="${b.pnr}" data-item="${b.catalogItemId}">결제하기</button>` : ""}
        ${b.status === "CANCELLED" ? "" : `
          <button class="btn-ghost change-btn" data-pnr="${b.pnr}">변경</button>
          <button class="btn-ghost cancel-btn" data-pnr="${b.pnr}">취소</button>`}
      </td>
    </tr>`;
  }).join("");


  $("#bookings").innerHTML = `
    <table class="table">
      <thead><tr>
        <th>예약번호</th><th>노선</th><th>날짜</th><th>편명</th><th>좌석</th><th>인원</th><th>금액</th><th>상태</th><th></th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`;

  $("#bookings").querySelectorAll(".cancel-btn").forEach((btn) =>
    btn.addEventListener("click", () => cancelBooking(btn.dataset.pnr, btn)));
  $("#bookings").querySelectorAll(".payment-btn").forEach((btn) =>
    btn.addEventListener("click", () => openPayment(btn.dataset.pnr)));
  $("#bookings").querySelectorAll(".change-btn").forEach((btn) =>
    btn.addEventListener("click", () => changeBooking(btn.dataset.pnr, btn)));
}

async function cancelBooking(pnr, btn) {
  if (!confirm(`예약 ${pnr}을(를) 취소하시겠어요?`)) return;
  btn.disabled = true;
  try {
    await api(`/api/bookings/${pnr}`, { method: "PATCH", body: { action: "cancel" } });
    showAlert(alertEl, `예약 ${pnr} 취소 완료.`, "ok");
    loadBookings();
  } catch (err) {
    showAlert(alertEl, err.message);
    btn.disabled = false;
  }
}

function openPayment(pnr) {
  const booking = currentBookings.find((b) => b.pnr === pnr);
  if (!booking) return;
  const url = `/payment.html?pnr=${encodeURIComponent(booking.pnr)}&amount=${encodeURIComponent(booking.total_fare)}&name=${encodeURIComponent([me?.firstName, me?.lastName].filter(Boolean).join(" ") || me?.email || "")}&email=${encodeURIComponent(booking.email || me?.email || "")}&trip_type=${encodeURIComponent(booking.trip_type)}`;
  location.href = url;
}

function changeBooking(pnr) {
  const booking = currentBookings.find((b) => b.pnr === pnr);
  if (!booking) return;

  const nextUrl = `/booking.html?mode=change&source_pnr=${encodeURIComponent(booking.pnr)}&origin=${encodeURIComponent(booking.origin || "")}&destination=${encodeURIComponent(booking.destination || "")}&trip_type=${encodeURIComponent(booking.trip_type === "Round" ? "roundtrip" : "oneway")}&date=${encodeURIComponent(booking.date || "")}&return_date=${encodeURIComponent(booking.return_date || "")}&passengers=${encodeURIComponent(String(booking.passengers || 1))}`;
  location.href = nextUrl;
}
