// 모든 페이지 공통: API 헬퍼, nav/로그인 상태, 챗봇 위젯, page_view 트래킹
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

// ── API 헬퍼 (같은 오리진의 백엔드) ──────────────────────────────
export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
  });
  let data = null;
  try { data = await res.json(); } catch { /* no body */ }
  if (!res.ok) {
    const err = new Error((data && data.error) || `요청 실패 (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export async function getMe() {
  try { return (await api("/api/me")).user; }
  catch { return null; }
}

export async function logout() {
  try { await api("/auth/logout", { method: "POST" }); } catch {}
  // 라이브챗 위젯의 방문자 세션도 리셋해야 함. 안 하면 위젯이 이전 로그인 유저를
  // 계속 authenticated로 물고 있어서 챗봇(Answers)이 사용자 정보(이메일)를 끌어와
  // 로그인 유저용 분기로 감. 'clear'는 'logout'과 동일하되 비인증 상태에서도 안전.
  //
  // ⚠️ clear는 위젯을 리로드하는 비동기 작업이라, 완료 콜백을 기다렸다가 이동해야 함.
  //    바로 location.href로 넘어가면 clear가 끝나기 전에 페이지가 잘림.
  await resetLiveChat();
  location.href = "/index.html";
}

// 위젯 세션 리셋을 기다리는 래퍼. 콜백이 오면 즉시 resolve, 안 오면 타임아웃으로 진행.
function resetLiveChat() {
  return new Promise((resolve) => {
    if (!window.liveChat) { console.log("[logout] liveChat 위젯 없음 — clear 스킵"); return resolve(); }
    let done = false;
    const finish = (why) => { if (done) return; done = true; console.log("[logout] liveChat clear 완료:", why); resolve(); };
    try {
      window.liveChat("clear", null, (e, r) => finish(e ? "err:" + e : "cb:" + JSON.stringify(r)));
    } catch (e) { return finish("throw:" + e.message); }
    setTimeout(() => finish("timeout"), 1200); // 콜백 안 와도 로그아웃은 진행
  });
}

// ── 공통 상단바 렌더링 ──────────────────────────────────────────
const NAV = [
  { href: "/index.html", label: "홈" },
  { href: "/booking.html", label: "항공권 예약" },
  { href: "/flightinfo.html", label: "운항 정보" },
  { href: "/events.html", label: "이벤트/특가" },
  { href: "/service.html", label: "서비스" },
  { href: "/mypage.html", label: "마이페이지" },
];

export async function renderTopbar(activeHref) {
  const host = $("#topbar");
  if (!host) return null;
  const me = await getMe();

  const links = NAV.map(
    (n) => `<a href="${n.href}" class="${n.href === activeHref ? "active" : ""}">${n.label}</a>`
  ).join("");

  const authArea = me
    ? `<span class="user-box"><span class="who">${escapeHtml(me.firstName || me.email)}님</span>
         <button class="btn-ghost" id="logoutBtn">로그아웃</button></span>`
    : `<span class="user-box"><a href="/login.html">로그인</a>
         <a href="/signup.html" class="btn-primary" style="text-decoration:none">회원가입</a></span>`;

  host.className = "topbar";
  host.innerHTML = `
    <a class="brand" href="/index.html" style="text-decoration:none;color:inherit">
      <span class="logo">✈</span><span class="brand-name">Infobip Airlines</span>
    </a>
    <nav class="nav">${links}${authArea}</nav>`;

  const lb = $("#logoutBtn");
  if (lb) lb.addEventListener("click", logout);
  return me;
}

// ── 챗 위젯 ──────────────────────────────────────────────────────
// 서버 설정이 있으면 실제 Infobip 라이브챗 위젯을 로드하고,
// 설정이 없거나 실패하면 데모 mock 위젯으로 폴백한다.
export async function mountChatWidget() {
  let widgetId = null;
  try { widgetId = (await api("/api/config")).liveChatWidgetId; } catch {}
  if (widgetId) mountInfobipLiveChat(widgetId);
  else mountDemoChat();
}

export function forceLiveChat() {
  const widgetId = (window.__LIVECHAT_WIDGET_ID__ || "").trim();
  if (!widgetId) return false;
  mountInfobipLiveChat(widgetId);
  return true;
}

window.forceLiveChat = forceLiveChat;

// 실제 Infobip 라이브챗: 공식 설치 스니펫을 동적으로 주입.
// 위젯 스크립트가 자체 런처(FAB)를 렌더하므로 우리 mock 버튼은 띄우지 않음.
function mountInfobipLiveChat(widgetId) {
  if (window.liveChat) return; // 이미 로드됨
  (function (I, n, f, o, b, i, p) {
    I[b] = I[b] || function () { (I[b].q = I[b].q || []).push(arguments); };
    I[b].t = 1 * new Date();
    i = n.createElement(f); i.async = 1; i.src = o;
    p = n.getElementsByTagName(f)[0]; p.parentNode.insertBefore(i, p);
  })(window, document, "script", "https://livechat.infobip.com/widget.js", "liveChat");
  window.liveChat("init", widgetId);

  // 로그인 유저면 개인화 토큰으로 auth → 위젯이 '누구인지' 인식.
  // 서버 JWT 만료가 짧으므로(60초) auth 호출 직전에 발급받음.
  personalizeLiveChat();
}

// 로그인 유저에게만 개인화 적용. 비로그인/미설정이면 조용히 스킵.
async function personalizeLiveChat() {
  try {
    const { token } = await api("/api/livechat-token");
    if (token && window.liveChat) {
      window.liveChat("auth", token, (result) => {
        // result 예: { status: "success" } — 실패해도 익명 챗은 계속 가능
        if (result && result.status && result.status !== "success") {
          console.warn("liveChat auth:", result);
        }
      });
    }
  } catch (e) {
    // 비로그인(401)·미설정(503)은 정상 흐름 → 익명 챗으로 동작
  }
}

// 데모 mock 위젯(위젯 ID 미설정 시)
function mountDemoChat() {
  const el = document.createElement("div");
  el.innerHTML = `
    <button class="chat-fab" id="chatFab" aria-label="채팅 열기">💬</button>
    <section class="chat-panel hidden" id="chatPanel">
      <div class="chat-head"><span>Infobip Airlines 상담봇</span>
        <button class="chat-close" id="chatClose">×</button></div>
      <div class="chat-body" id="chatBody"><p class="chat-note">데모 챗봇 — 라이브챗 위젯 ID 미설정</p></div>
      <div class="chat-input">
        <input id="chatText" placeholder="메시지를 입력하세요..." />
        <button class="btn-primary" id="chatSend">전송</button>
      </div>
    </section>`;
  document.body.appendChild(el);

  const panel = $("#chatPanel");
  $("#chatFab").addEventListener("click", () => panel.classList.toggle("hidden"));
  $("#chatClose").addEventListener("click", () => panel.classList.add("hidden"));

  const addMsg = (text, who) => {
    const d = document.createElement("div");
    d.className = "msg " + who;
    const s = document.createElement("span");
    s.textContent = text;
    d.appendChild(s);
    $("#chatBody").appendChild(d);
    $("#chatBody").scrollTop = $("#chatBody").scrollHeight;
  };
  addMsg("안녕하세요! Infobip Airlines 봇입니다. 무엇을 도와드릴까요?", "bot");

  const send = () => {
    const t = $("#chatText").value.trim();
    if (!t) return;
    addMsg(t, "user");
    $("#chatText").value = "";
    setTimeout(() => addMsg("문의 감사합니다. 실제 상담은 라이브챗 위젯 연결 후 제공됩니다. (데모)", "bot"), 400);
  };
  $("#chatSend").addEventListener("click", send);
  $("#chatText").addEventListener("keydown", (e) => { if (e.key === "Enter") send(); });
}

// ── 이벤트 트래킹 (백엔드 → People) ─────────────────────────────
export async function track(type, properties = {}) {
  try {
    const res = await api("/api/track", { method: "POST", body: { type, ...properties } });
    console.log("track ok", type, res);
  }
  catch (e) { /* 데모: 트래킹 실패는 화면을 막지 않음 */ console.warn("track fail", type, e.message, e.data || ""); }
}

window.__track = track;
window.__api = api;
window.__qs = qs;
window.__mountChatWidget = mountChatWidget;
window.__forceLiveChat = forceLiveChat;
window.__renderTopbar = renderTopbar;
window.__getMe = getMe;
window.__logout = logout;
window.__trackPageView = trackPageView;
window.__showAlert = showAlert;
window.__won = won;
window.__escapeHtml = escapeHtml;
window.__$ = $;
window.__$$ = $$;

if (!window.__LIVECHAT_WIDGET_ID__) {
  window.__LIVECHAT_WIDGET_ID__ = "bfc623f7-e143-4178-a0d3-82e39eb38c5b";
}
if (!window.__LIVECHAT_SECRET_KEY_ID__) {
  window.__LIVECHAT_SECRET_KEY_ID__ = "885ea5cd-3add-471f-bcb6-509561704dde";
}
if (!window.__LIVECHAT_SECRET__) {
  window.__LIVECHAT_SECRET__ = "6Pcc6gIX+k+NGPlPRz64SnXWmdfCC0C3kkRXVzfHVxY=";
}
window.forceLiveChat = forceLiveChat;
window.liveChat = window.liveChat || undefined;
window.mountChatWidget = mountChatWidget;
window.forceLiveChat();
window.__LIVECHAT_READY__ = true;

if (location.pathname === "/index.html" || location.pathname === "/" ) {
  setTimeout(() => {
    try { window.forceLiveChat(); } catch {}
  }, 500);
}
export function trackPageView(page) {
  track("page_view", { page, path: location.pathname });
}

// ── 유틸 ────────────────────────────────────────────────────────
export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
export function won(n) { return (Number(n) || 0).toLocaleString("ko-KR") + "원"; }
export function qs(name) { return new URLSearchParams(location.search).get(name); }
export function showAlert(el, msg, kind = "error") {
  if (!el) return;
  el.textContent = msg;
  el.className = `alert show ${kind}`;
}
