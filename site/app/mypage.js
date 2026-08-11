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
      <tr><th>이름</th><td>${escapeHtml((me.lastName || "") + (me.firstName || "") || me.email)}</td></tr>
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
  return s === "CANCELLED"
    ? `<span class="badge cancelled">취소됨</span>`
    : `<span class="badge confirmed">확정</span>`;
}

function renderBookings(list) {
  if (!list || !list.length) {
    $("#bookings").innerHTML = `<p class="muted">예매내역이 없습니다. <a href="/booking.html">항공권 예약하기</a></p>`;
    return;
  }
  const rows = list.map((b) => `
    <tr>
      <td><b>${b.pnr}</b></td>
      <td>${b.origin} → ${b.destination}</td>
      <td>${escapeHtml(b.date || "-")}</td>
      <td>${b.flight_no}</td>
      <td>${escapeHtml(b.cabin || "-")}</td>
      <td>${b.passengers}명</td>
      <td>${won(b.fare * (b.passengers || 1))}</td>
      <td>${statusBadge(b.status)}</td>
      <td class="row-actions">
        ${b.status === "CANCELLED" ? "" : `
          <button class="btn-ghost change-btn" data-pnr="${b.pnr}">변경</button>
          <button class="btn-ghost cancel-btn" data-pnr="${b.pnr}">취소</button>`}
      </td>
    </tr>`).join("");

  $("#bookings").innerHTML = `
    <table class="table">
      <thead><tr>
        <th>예약번호</th><th>노선</th><th>날짜</th><th>편명</th><th>좌석</th><th>인원</th><th>금액</th><th>상태</th><th></th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`;

  $("#bookings").querySelectorAll(".cancel-btn").forEach((btn) =>
    btn.addEventListener("click", () => cancelBooking(btn.dataset.pnr, btn)));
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

async function changeBooking(pnr, btn) {
  const date = prompt("변경할 출발일을 입력하세요 (YYYY-MM-DD). 비우면 유지:", "");
  if (date === null) return; // 취소
  btn.disabled = true;
  try {
    await api(`/api/bookings/${pnr}`, { method: "PATCH", body: { action: "change", date: date || undefined } });
    showAlert(alertEl, `예약 ${pnr} 변경 완료.`, "ok");
    loadBookings();
  } catch (err) {
    showAlert(alertEl, err.message);
    btn.disabled = false;
  }
}
