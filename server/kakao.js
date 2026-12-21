const BASE = (process.env.KAKAO_ALIM_BASE_URL || "https://ejgdwr.api.infobip.com").replace(/\/$/, "");
const KEY = (process.env.KAKAO_ALIM_API_KEY || "").replace(/^App\s+/i, "").trim();
const SENDER = process.env.KAKAO_ALIM_SENDER_KEY || "33fafd78a6ae99e22834774c757325862addcf4d";

function enabled() {
  return !!BASE && !!KEY && !!SENDER;
}

async function sendMessage({ to, templateCode, text }) {
  if (!enabled()) {
    console.log(`[kakao] skipped (missing env) ${templateCode}`);
    return { skipped: true };
  }
  console.log(`[kakao] POST ${BASE}/kakao-alim/1/messages template=${templateCode} to=${to}`);
  const res = await fetch(`${BASE}/kakao-alim/1/messages`, {
    method: "POST",
    headers: {
      Authorization: `App ${KEY}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      messages: [
        {
          sender: SENDER,
          destinations: [{ to }],
          content: {
            templateCode,
            text,
            type: "TEMPLATE",
          },
        },
      ],
    }),
  });

  const bodyText = await res.text();
  let body;
  try { body = bodyText ? JSON.parse(bodyText) : null; } catch { body = bodyText; }
  if (!res.ok) {
    console.error(`[kakao] HTTP ${res.status} ${templateCode}`, body);
    const err = new Error(`Kakao alim ${templateCode} → ${res.status}`);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  console.log(`[kakao] OK ${templateCode}`);
  return body;
}

module.exports = { enabled, sendMessage };
