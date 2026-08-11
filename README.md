# Infobip Airlines — AI Agent Demo

A demo customer-service chatbot built on the Infobip AI Agents (AgentOS) platform.
Architecture: **1 Orchestrator + 4 sub-agents** (Booking, Flight Info, Knowledge, Benefits).

## Files
| File | What it is |
|------|-----------|
| `1_orchestrator_agent.md` | Main router (Orchestrator agent) instructions + structured output |
| `2_booking_agent.md` | Booking Agent instructions + tools |
| `3_flight_info_agent.md` | Flight Info Agent instructions + tools |
| `4_benefits_agent.md` | Benefits/Membership Agent instructions + tools |
| `5_knowledge_agent.md` | Knowledge Agent config + upload instructions |
| `6_demo_script.md` | 고객 미팅 시연 스크립트 (질문 예시 + 예상 답변 흐름) |
| `knowledge/` | Policy & FAQ docs (한국어) to zip and upload to the Knowledge Agent |

## Button → agent mapping (from the screenshot)
| Button | Agent |
|--------|-------|
| 빠른 항공권 예매 / 예약 조회 / 예약 변경·취소 / 모바일탑승권 발급 | Booking Agent |
| 운항 스케줄 조회 / 출도착 현황 / 공항 혼잡도 / 공항정보 | Flight Info Agent |
| 수하물 규정 / 자주 묻는 질문 | Knowledge Agent |
| 부가서비스·제휴혜택 / 나의 보유 혜택 / 진행중인 이벤트 / 특가 소식 받기 | Benefits Agent |

## Build order in Infobip
1. Create the 4 sub-agents (Booking, Flight Info, Benefits = General-purpose; Knowledge = Knowledge agent).
2. Add & **publish** each sub-agent's Answers components / MCP tools.
3. Upload the zipped `knowledge/` folder to the Knowledge Agent (≤7 MB, no subfolders).
4. Create the Orchestrator, paste its instructions, and **Add agent** for all 4 sub-agents.
5. Test, then release. Re-release the Orchestrator whenever a sub-agent changes (version pinning).

> All demo data (fees, tiers, formats) is fictional for Infobip Airlines.
> Tool IDs (PNR `^[A-Z0-9]{6}$`, flight `^IB\d{3,4}$`, member `^IBA\d{8}$`) are demo formats.
