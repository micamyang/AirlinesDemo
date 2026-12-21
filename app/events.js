// 이벤트/특가 페이지: 프로모션 목록 + promo_view 트래킹
import { $, renderTopbar, mountChatWidget, trackPageView, track, escapeHtml } from "./common.js";

await renderTopbar("/events.html");
mountChatWidget();
trackPageView("events");

const PROMOS = [
  {
    id: "jp-spring", title: "일본 봄 특가", tag: "일본",
    detail: "인천–도쿄/오사카 편도 15만원부터. 3월 한정.",
    period: "예약 2026.02.01 ~ 02.28 · 탑승 2026.03.01 ~ 03.31",
    routes: ["인천(ICN) → 도쿄/나리타(NRT) — 편도 150,000원~", "인천(ICN) → 오사카/간사이(KIX) — 편도 165,000원~"],
    notes: ["유류할증료·공항세 별도", "좌석 한정, 조기 마감될 수 있음", "왕복 예약 시 추가 5,000마일 적립"],
    cta: { label: "도쿄 특가 예매", href: "/booking.html?destination=NRT&auto=1" },
  },
  {
    id: "bkk-night", title: "방콕 야간특가", tag: "동남아",
    detail: "심야 출발 방콕 노선 최대 30% 할인.",
    period: "예약 2026.02.01 ~ 03.15 · 탑승 2026.03.01 ~ 04.30",
    routes: ["인천(ICN) → 방콕(BKK) — 심야편 최대 30% 할인"],
    notes: ["23:00 이후 출발편 한정", "이코노미 클래스 적용", "특가 좌석 소진 시 정상가 전환"],
    cta: { label: "방콕 특가 예매", href: "/booking.html?destination=BKK&auto=1" },
  },
  {
    id: "biz-upgrade", title: "비즈니스 업그레이드", tag: "멤버십",
    detail: "마일로 비즈니스 클래스 업그레이드 20% 할인.",
    period: "상시 (마일 차감 기준)",
    routes: ["전 노선 이코노미 → 비즈니스 마일 업그레이드"],
    notes: ["Silver 등급 이상 회원 대상", "탑승 48시간 전까지 신청", "잔여 비즈니스 좌석 있을 때만 적용"],
    cta: { label: "내 마일 확인", href: "/mypage.html" },
  },
  {
    id: "family", title: "가족여행 패키지", tag: "가족",
    detail: "성인 2인 예약 시 소아 항공권 50% 할인.",
    period: "예약 2026.02.01 ~ 06.30 · 탑승 ~2026.08.31",
    routes: ["전 국제선 노선 적용"],
    notes: ["성인 2인 동시 예약 필수", "소아(만 2~11세) 1인 50% 할인", "1건당 소아 2인까지 적용"],
    cta: { label: "항공권 예매", href: "/booking.html" },
  },
];

const grid = $("#promoGrid");
grid.innerHTML = PROMOS.map((p) => `
  <div class="promo-card" data-id="${p.id}" data-title="${escapeHtml(p.title)}">
    <div class="promo-band"></div>
    <div class="promo-body">
      <span class="badge confirmed">${escapeHtml(p.tag)}</span>
      <h3 style="margin-top:8px">${escapeHtml(p.title)}</h3>
      <p>${escapeHtml(p.detail)}</p>
      <button class="btn-ghost mt-16 view-btn" aria-expanded="false">자세히 보기</button>
      <div class="promo-detail" hidden>
        <div class="promo-detail-row"><span class="promo-detail-label">기간</span><span>${escapeHtml(p.period)}</span></div>
        <div class="promo-detail-row"><span class="promo-detail-label">노선</span>
          <ul>${p.routes.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>
        </div>
        <div class="promo-detail-row"><span class="promo-detail-label">유의사항</span>
          <ul>${p.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}</ul>
        </div>
        <a class="btn-primary mt-16" href="${p.cta.href}">${escapeHtml(p.cta.label)}</a>
      </div>
    </div>
  </div>`).join("");

grid.querySelectorAll(".promo-card").forEach((card) => {
  const btn = card.querySelector(".view-btn");
  const detail = card.querySelector(".promo-detail");
  let viewed = false;
  btn.addEventListener("click", () => {
    const open = detail.hidden; // 지금 열리는 중이면 true
    detail.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    btn.textContent = open ? "접기" : "자세히 보기";
    // 상세를 처음 펼칠 때만 내부 트래킹(유저에게 알림 없음). 카드당 1회.
    if (open && !viewed) {
      viewed = true;
      track("promo_view", { promo_id: card.dataset.id, title: card.dataset.title });
    }
  });
});
