// 운항 정보 페이지: 편명 상태 조회 + 노선 시간표
import { $, api, renderTopbar, mountChatWidget, trackPageView, won, escapeHtml } from "./common.js";

await renderTopbar("/flightinfo.html");
mountChatWidget();
trackPageView("flightinfo");

// ── 상태 조회 ────────────────────────────────────────────────────
$("#statusForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const no = $("#flightNo").value.trim().toUpperCase();
  const box = $("#statusResult");
  if (!no) return;
  box.innerHTML = `<p class="muted">조회 중...</p>`;
  try {
    const s = await api(`/api/flight-status/${encodeURIComponent(no)}`);
    const cls = s.status === "정상" ? "ok" : s.status === "결항" ? "cancel" : "delay";
    box.innerHTML = `
      <table class="table">
        <tr><th>편명</th><td>${escapeHtml(s.flight_no)}</td></tr>
        <tr><th>상태</th><td><span class="badge ${cls}">${escapeHtml(s.status)}</span>
            ${s.delay_min ? ` (${s.delay_min}분 지연)` : ""}</td></tr>
        <tr><th>게이트</th><td>${escapeHtml(s.gate)}</td></tr>
        <tr><th>안내</th><td>${escapeHtml(s.note)}</td></tr>
      </table>`;
  } catch {
    box.innerHTML = `<p class="muted">조회하지 못했습니다.</p>`;
  }
});

// ── 전체 노선 시간표 ─────────────────────────────────────────────
(async function loadSchedules() {
  try {
    const { routes } = await api("/api/routes");
    const blocks = [];
    for (const r of routes) {
      const data = await api(`/api/flights?origin=${r.origin}&destination=${r.destination}&track=0`);
      const rows = data.flights.map((f) => `
        <tr>
          <td>${f.flight_no}</td>
          <td>${f.departure} → ${f.arrival}</td>
          <td>${escapeHtml(f.cabin)}</td>
          <td>${won(f.fare_from)}~</td>
        </tr>`).join("");
      blocks.push(`
        <h3 style="margin:18px 0 8px">${escapeHtml(r.originName || r.origin)} → ${escapeHtml(r.destinationName || r.destination)}</h3>
        <table class="table">
          <thead><tr><th>편명</th><th>시간</th><th>좌석</th><th>운임</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>`);
    }
    $("#scheduleAll").innerHTML = blocks.join("");
  } catch {
    $("#scheduleAll").innerHTML = `<p class="muted">시간표를 불러오지 못했습니다.</p>`;
  }
})();
