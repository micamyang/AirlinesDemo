// Infobip People (CDP) API 래퍼
// 모든 Infobip 호출은 여기서만. API 키는 process.env 로만 읽음(프론트 노출 금지).
//
// 경로 버전 주의:
//   - person CRUD : /people/2/persons
//   - 단건 이벤트  : /peopleevents/2/persons/{id}/definitions/{defId}/events
//   - (배치 이벤트 : /people/3/events  — 이 데모는 단건만 사용)

const BASE = (process.env.INFOBIP_BASE_URL || "").replace(/^https?:\/\//, "").replace(/\/$/, "");
// 키에 "App " 접두어가 이미 붙어 있어도 안전하게 처리(중복 방지)
const KEY = (process.env.INFOBIP_API_KEY || "").replace(/^App\s+/i, "").trim();
const MODE = process.env.INFOBIP_MODE || "strict";

function enabled() {
  return MODE !== "off" && !!KEY && !!BASE;
}

function url(path) {
  return `https://${BASE}${path}`;
}

/**
 * 전화번호를 Infobip destination 형식(E.164, '+' 없이 숫자)으로 정규화.
 * 유효해 보이지 않으면 null 반환 → 연락처에서 아예 제외(가입 자체가 막히지 않도록).
 * People는 phone을 '보낼 수 있는 목적지(destination)'로 검증하므로,
 * 데모용 가짜 번호는 code 103 "Destination is invalid" 로 거부됨.
 */
function normalizePhone(phone) {
  if (!phone) return null;
  const digits = String(phone).replace(/[^\d]/g, ""); // '+', 공백, 하이픈 제거
  // 국제 형식 대략 검증(8~15자리). 한국 로컬 010… 도 국가코드 없으면 목적지로 부적합할 수 있음.
  if (digits.length < 8 || digits.length > 15) return null;
  return digits;
}

async function call(method, path, body) {
  const res = await fetch(url(path), {
    method,
    headers: {
      Authorization: `App ${KEY}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let data;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  if (!res.ok) {
    const err = new Error(`Infobip ${method} ${path} → ${res.status}`);
    err.status = res.status;
    err.body = data;
    throw err;
  }
  return data;
}

/**
 * 사람(person) 생성. contactInformation은 배열 스키마.
 * customAttributes 키는 포털에 미리 정의돼 있어야 함(아니면 409).
 */
async function createPerson({ email, phone, firstName, lastName, customAttributes }) {
  if (!enabled()) return { skipped: true };
  const num = normalizePhone(phone);

  const build = (withPhone) => {
    const contactInformation = {};
    if (email) contactInformation.email = [{ address: email }];
    if (withPhone && num) contactInformation.phone = [{ number: num }];
    return {
      contactInformation,
      firstName: firstName || undefined,
      lastName: lastName || undefined,
      ...(customAttributes ? { customAttributes } : {}),
    };
  };

  const attempts = [
    { label: "body-createPerson-true", path: "/people/2/persons?createPerson=true", body: build(!!num) },
    { label: "body-default", path: "/people/2/persons", body: build(!!num) },
  ];

  let lastErr = null;
  for (const attempt of attempts) {
    try {
      const created = await call("POST", attempt.path, attempt.body);
      return created;
    } catch (e) {
      lastErr = e;
      const invalidPhone =
        num && e.status === 400 &&
        JSON.stringify(e.body || "").includes("contacts") &&
        JSON.stringify(e.body || "").includes("103");
      if (invalidPhone) {
        console.warn(`[person] phone rejected(103), retrying without phone: ${email}`);
        try {
          return await call("POST", attempt.path, build(false));
        } catch (e2) {
          lastErr = e2;
        }
      }
      console.warn(`[person] create attempt failed (${attempt.label}) for ${email}: ${e.status || ""}`);
    }
  }

  throw lastErr;
}

async function upsertPerson({ email, phone, firstName, lastName, customAttributes }) {
  if (!enabled()) return { skipped: true };
  try {
    return await createPerson({ email, phone, firstName, lastName, customAttributes });
  } catch (createErr) {
    try {
      const existing = await getPersonByEmail(email);
      if (existing) {
        await patchPersonByEmail(email, {
          firstName: firstName || undefined,
          lastName: lastName || undefined,
          contactInformation: {
            email: [{ address: email }],
            ...(phone ? { phone: [{ number: normalizePhone(phone) || phone } ] } : {}),
          },
          ...(customAttributes ? { customAttributes } : {}),
        });
        return existing;
      }
    } catch (lookupErr) {
      throw createErr;
    }
    throw createErr;
  }
}

/**
 * 이메일로 사람 부분 업데이트(PATCH). 전체 PUT은 빠진 필드를 지우므로 PATCH만 사용.
 * 실 API 확인 결과: PATCH /people/2/persons?identifier={email}&type=EMAIL, body=업데이트 필드.
 * (예: { customAttributes: { tier, miles } })
 */
async function patchPersonByEmail(email, update) {
  if (!enabled()) return { skipped: true };
  const path = `/people/2/persons?identifier=${encodeURIComponent(email)}&type=EMAIL`;
  return call("PATCH", path, update);
}

/**
 * 이메일로 사람 단건 조회. GET /people/2/persons?identifier={email}&type=EMAIL
 */
async function getPersonByEmail(email) {
  if (!enabled()) return { skipped: true };
  const path = `/people/2/persons?identifier=${encodeURIComponent(email)}&type=EMAIL`;
  return call("GET", path);
}

/**
 * 단건 이벤트 전송. createPerson=true 로 사람이 없으면 자동 생성(upsert).
 * @param {string} definitionId - events.config.js 의 값 (포털 Event ID와 일치)
 * @param {string} email        - 사람 식별자 (EMAIL)
 * @param {object} properties   - 이벤트 속성
 * @param {string} [eventId]    - 재시도 중복 방지용 ID(선택)
 */
async function sendEvent(definitionId, email, properties, eventId) {
  if (!enabled()) return { skipped: true };
  const path =
    `/peopleevents/2/persons/${encodeURIComponent(email)}` +
    `/definitions/${encodeURIComponent(definitionId)}/events` +
    `?identifierType=EMAIL&createPerson=true`;
  return call("POST", path, {
    ...(eventId ? { eventId } : {}),
    ...(properties ? { properties } : {}),
  });
}

async function createCatalogItem(catalogId, item) {
  if (!enabled()) return { skipped: true };
  const path = `/catalogs/1/catalogs/${encodeURIComponent(catalogId)}/items`;
  return call("POST", path, item);
}

async function getCatalogItems(catalogId, queryFilter = "") {
  if (!enabled()) return { skipped: true };
  const q = queryFilter ? `?queryFilter=${encodeURIComponent(queryFilter)}` : "";
  const path = `/catalogs/1/catalogs/${encodeURIComponent(catalogId)}/items${q}`;
  return call("GET", path);
}

async function deleteCatalogItem(catalogId, itemId) {
  if (!enabled()) return { skipped: true };
  const path = `/catalogs/1/catalogs/${encodeURIComponent(catalogId)}/items/${encodeURIComponent(itemId)}`;
  return call("DELETE", path);
}

async function updateCatalogItem(catalogId, itemId, item) {
  if (!enabled()) return { skipped: true };
  const path = `/catalogs/1/catalogs/${encodeURIComponent(catalogId)}/items/${encodeURIComponent(itemId)}`;
  return call("PATCH", path, item);
}

module.exports = { enabled, createPerson, upsertPerson, patchPersonByEmail, getPersonByEmail, sendEvent, createCatalogItem, getCatalogItems, deleteCatalogItem, updateCatalogItem, MODE, normalizePhone };
