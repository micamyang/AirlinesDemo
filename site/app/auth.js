// 회원가입/로그인 페이지 로직 (signup.html, login.html 공용)
import { $, api, renderTopbar, mountChatWidget, showAlert, qs } from "./common.js";

await renderTopbar(location.pathname.includes("signup") ? "/signup.html" : "/login.html");
mountChatWidget();

const alertEl = $("#alert");
const next = qs("next") || "/mypage.html";

// ── 회원가입 ─────────────────────────────────────────────────────
const signupForm = $("#signupForm");
if (signupForm) {
  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const body = {
      email: $("#email").value.trim(),
      password: $("#password").value,
      firstName: $("#firstName").value.trim(),
      lastName: $("#lastName").value.trim(),
      phone: $("#phone").value.trim(),
    };
    const btn = signupForm.querySelector("button");
    btn.disabled = true;
    try {
      await api("/auth/signup", { method: "POST", body });
      showAlert(alertEl, "가입 완료! 이동합니다...", "ok");
      location.href = next;
    } catch (err) {
      showAlert(alertEl, err.message + (err.data && err.data.detail ? ` (${JSON.stringify(err.data.detail)})` : ""));
      btn.disabled = false;
    }
  });
}

// ── 로그인 ───────────────────────────────────────────────────────
const loginForm = $("#loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const body = { email: $("#email").value.trim(), password: $("#password").value };
    const btn = loginForm.querySelector("button");
    btn.disabled = true;
    try {
      await api("/auth/login", { method: "POST", body });
      location.href = next;
    } catch (err) {
      showAlert(alertEl, err.message);
      btn.disabled = false;
    }
  });
}
