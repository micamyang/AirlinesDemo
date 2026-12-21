// 가짜 결제 페이지
import { $, api, renderTopbar, mountChatWidget, showAlert, escapeHtml, qs, won } from "./common.js";

await renderTopbar("/payment.html");
mountChatWidget();

const alertEl = $("#alert");
const bookingInfo = $("#bookingInfo");
const result = $("#result");
const payForm = $("#payForm");

const pnr = qs("pnr") || "-";
const amount = Number(qs("amount") || 0);
const name = qs("name") || "-";
const email = qs("email") || "-";
const tripType = qs("trip_type") || "-";
const pnrSafe = encodeURIComponent(pnr);

bookingInfo.innerHTML = `
  <div><strong>예약번호</strong><br>${escapeHtml(pnr)}</div>
  <div><strong>이름</strong><br>${escapeHtml(name)}</div>
  <div><strong>이메일</strong><br>${escapeHtml(email)}</div>
  <div><strong>여정</strong><br>${escapeHtml(tripType)}</div>
  <div><strong>결제 금액</strong><br>${won(amount)}</div>
`;

payForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const cardNumber = $("#cardNumber").value.trim();
  const cardName = $("#cardName").value.trim();
  const expiry = $("#expiry").value.trim();
  const cvc = $("#cvc").value.trim();

  if (!cardNumber || !cardName || !expiry || !cvc) {
    showAlert(alertEl, "결제 정보를 모두 입력해 주세요.");
    return;
  }

  try {
    await api(`/api/bookings/${pnrSafe}/complete`, { method: "POST" });
    result.innerHTML = `
      <div class="card">
        <h2>결제 완료</h2>
        <p class="muted">예약번호 <strong>${escapeHtml(pnr)}</strong>의 결제가 완료되었습니다.</p>
        <p class="muted">결제 금액 ${won(amount)}</p>
        <div class="quick-row">
          <a class="btn-primary" href="/mypage.html">예약 확인하기</a>
          <a class="btn-ghost" href="/booking.html">다른 항공편 보기</a>
        </div>
      </div>`;
    showAlert(alertEl, `결제 완료! 예약번호 ${pnr}.`, "ok");
    result.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) {
    showAlert(alertEl, err.message);
  }
});
