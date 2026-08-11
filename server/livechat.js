// Infobip 라이브챗 개인화 토큰(JWT) 발급 — 서버 전용.
// 시크릿(base64 값)은 .env(process.env)로만 읽고 프론트에 절대 노출하지 않음.
// 스펙: HS256, payload = { iat, iss(위젯ID), jti(고유), ski(시크릿 Key ID), stp:"email", sub:이메일 }
//   - ski 는 시크릿 '값'이 아니라 '키 ID' 를 넣음(문서 명시).
//   - 서명 키 = 시크릿 키의 base64 '값'.

const crypto = require("crypto");

const WIDGET_ID = (process.env.INFOBIP_LIVECHAT_WIDGET_ID || "").trim();
const SECRET_KEY_ID = (process.env.INFOBIP_LIVECHAT_SECRET_KEY_ID || "").trim();
const SECRET_KEY = (process.env.INFOBIP_LIVECHAT_SECRET || "").trim(); // base64 문자열

function enabled() {
  return !!WIDGET_ID && !!SECRET_KEY_ID && !!SECRET_KEY;
}

function base64url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

/**
 * 이메일 식별자로 라이브챗 개인화 JWT 생성.
 * @param {string} email  로그인 유저 이메일 (sub)
 * @returns {string} 서명된 JWT
 */
function issueToken(email) {
  if (!enabled()) throw new Error("livechat not configured");

  const header = { alg: "HS256", typ: "JWT" };
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    iat: nowSec,
    exp: nowSec + 60, // 기본 15초는 너무 짧음 → 60초 여유
    iss: WIDGET_ID,
    jti: crypto.randomUUID(),
    ski: SECRET_KEY_ID,
    stp: "email",
    sub: email,
  };

  const signingInput =
    base64url(JSON.stringify(header)) + "." + base64url(JSON.stringify(payload));

  // 서명 키는 base64 인코딩된 시크릿의 '디코딩된 바이트'
  const keyBytes = Buffer.from(SECRET_KEY, "base64");
  const sig = crypto
    .createHmac("sha256", keyBytes)
    .update(signingInput)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  return signingInput + "." + sig;
}

module.exports = { enabled, issueToken, WIDGET_ID };
