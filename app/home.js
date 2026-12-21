// 홈 페이지: 상단바/챗봇/트래킹 + 히어로 검색 → 예약 페이지 이동
import { $, api, renderTopbar, mountChatWidget, trackPageView, escapeHtml } from "./common.js";

await renderTopbar("/index.html");
mountChatWidget();
trackPageView("home");

// 출발지/도착지 select를 서버 노선 데이터로 채움
const originSel = $("#origin");
const destSel = $("#dest");

async function loadOrigins() {
  const { origins } = await api("/api/routes");
  originSel.innerHTML = origins
    .map((o) => `<option value="${o.code}">${escapeHtml(o.name)}</option>`)
    .join("");
  await loadDestinations();
}
async function loadDestinations() {
  const { destinations } = await api(`/api/routes?origin=${encodeURIComponent(originSel.value)}`);
  destSel.innerHTML = destinations
    .map((d) => `<option value="${d.code}">${escapeHtml(d.name)}</option>`)
    .join("");
}
originSel.addEventListener("change", loadDestinations);
await loadOrigins();

// 왕복/편도 탭: 편도면 '오는 날' 숨김
const tabs = document.querySelectorAll(".trip-tab");
const returnField = $("#returnField");
const returnDateInput = $("#returnDate");
let heroTrip = "roundtrip";

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    heroTrip = tab.dataset.trip === "oneway" ? "oneway" : "roundtrip";
    if (returnField) returnField.style.display = heroTrip === "oneway" ? "none" : "";
    if (returnDateInput) returnDateInput.required = heroTrip === "roundtrip";
  });
});

$("#heroSearch").addEventListener("submit", (e) => {
  e.preventDefault();
  const origin = originSel.value;
  const destination = destSel.value;
  const date = $("#date").value;
  const returnDate = returnDateInput?.value || "";
  const qs = new URLSearchParams({ origin, destination, auto: "1", trip_type: heroTrip });
  if (date) qs.set("date", date);
  if (heroTrip === "roundtrip" && returnDate) qs.set("return_date", returnDate);
  location.href = `/booking.html?${qs.toString()}`;
});
