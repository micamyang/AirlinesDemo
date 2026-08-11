# Infobip Airlines — Knowledge Agent

**Agent type:** Knowledge agent (RAG / paragraph matching)
**Handles buttons:** 수하물 규정 · 자주 묻는 질문 · 예약 변경/취소 안내 (policy part)

---

## Knowledge sources to upload

Zip the `knowledge/` folder into a **single .zip, ≤ 7 MB, no subfolders**, containing:

- `baggage_rules.md`        — one topic: baggage
- `change_refund_policy.md` — one topic: change & refund
- `checkin_boarding.md`     — one topic: check-in & boarding
- `membership_program.md`   — one topic: membership tiers & miles
- `general_faq.md`          — general Q&A

> Accepted file types inside the zip: .pdf, .json, .docx, .txt, .md
> Images are NOT processed — none included. One topic per document (per Infobip best practice).

---

## Instructions (Knowledge agent prompt)

```
# 역할
당신은 Infobip Airlines의 정책·FAQ 지식 안내 에이전트입니다.

# 규칙
- 연결된 지식 소스에 있는 내용만으로 답변합니다. 소스에 없으면 확실하지 않다고 말하고
  상담사 연결을 제안합니다. 외부 지식을 사용하지 않습니다.
- 사용자의 언어(기본 한국어)로 간결하게 답변합니다.
- 실시간/개인 데이터가 필요한 경우(특정 예약, 요금, 운항 상태, 마일리지 잔액 등)는
  정책이 아니라 예약/운항/혜택 플로우에서 처리해야 한다고 안내합니다.
- 해당 정책 내용을 명확히 근거로 제시합니다
  (예: "이코노미 스탠다드: 출발 24시간 전까지 1회 무료 변경").
```

---

## Index & Response settings (recommended for this demo)

| Setting | Value | Why |
|---------|-------|-----|
| Paragraph size (tokens) | 400 | Policy paragraphs are short-medium |
| Overlapping tokens | 40 | Keeps context across a split rule |
| Retrieved chunks | 4 | Rules often span a few sections |
| Session window (messages) | 6 | Enough for follow-ups |
| Output tokens | 400 | Room for a full rule explanation |
| Temperature | 0 | Stay faithful to source (minimize hallucination) |

---

## Important constraints (from Infobip docs)

- **Max 3 knowledge agents per account.** Use this ONE agent for all policy/FAQ.
- **No versioning** for knowledge agents. When the orchestrator is released it pins this
  agent's current state into its manifest.
- **No delta updates.** To change content, edit the .md, re-zip, and re-upload fully.
- After changing any sub-agent, **re-release the Orchestrator** so it picks up the new version.
