# Scout candidates (Haiku pass) - WhatsApp plugin extension

Method: about 25 GitHub REST repo searches (gh api search/repositories, sorted by stars). Stars, license and push dates are as returned by the API on 2026-12-19. Searches for Tizen TV, SSE/kiosk dashboards, and Vercel AI SDK returned almost nothing useful; those gaps are noted per topic. Nothing here is verified yet (for the verifier step).

Legend: "dead" = no push since 2022. "no license" = GitHub reports none (cannot reuse code without permission).

## 1. TV display (real-time WhatsApp dashboard, Tizen / Android TV)

| full_name | stars | license | last push | language | description | why it may fit |
|---|---|---|---|---|---|---|
| mrifqidaffaaditya/WA-AKG | 943 | MIT | 2026-12-16 | TypeScript | Self-hosted WhatsApp gateway and dashboard (Next.js 16, Baileys, Prisma) | Closest match: Baileys + web dashboard, MIT. Check whether the UI is TV-friendly |
| wasphere/wasphere | 63 | MIT | 2026-11-12 | TypeScript | Self-hosted WhatsApp API, multi-session, REST, signed web hooks | Baileys-based, MIT; possible live-feed source |
| rmyndharis/OpenWA | 17932 | MIT | 2026-12-19 | TypeScript | Self-hosted WhatsApp API gateway | Large and active, MIT; a backend to borrow message-event ideas from, not a TV UI |
| PointerSoftware/Baileys-2025-Rest-API | 38 | MIT | 2025-05-26 | JavaScript | REST wrapper for Baileys, multi-session | Baileys wrapper, MIT, but not updated since 2025-05 |
| crafter-station/wapi | 27 | none | 2026-12-17 | TypeScript | Baileys-engine WhatsApp REST API with Next.js dashboard | Good dashboard reference, but no license: reference only |
| ishqDehlvi/wavelink | 7 | MIT | 2026-11-27 | TypeScript | WhatsApp inside ChatGPT/Claude via MCP, plus dashboard | Relevant to the MCP side; small |
| M41NUL/amd-web-dashboard | 10 | none | 2026-08-23 | HTML | Multi-account WhatsApp bot with web control panel | No license: reference only |
| yassin214/YtvHomeApp | 0 | none | 2026-10-21 | HTML | Samsung Tizen TV web app (Home Assistant dashboard) | Only Tizen hit; a personal project, no license, reference for Tizen packaging only |

Gap: no kiosk / SSE / websocket TV-dashboard repo surfaced from the search.

## 2. Human-in-the-loop replies (approval, clarifying questions, FAQ answers)

| full_name | stars | license | last push | language | description | why it may fit |
|---|---|---|---|---|---|---|
| nanocoai/nanoclaw | 31317 | MIT | 2026-12-18 | TypeScript | Self-hosted always-on AI assistant, each agent in its own container | Large MIT project; check its approval / channel model |
| ttsraja/wa-assistant-suite | 1 | MIT | 2026-11-17 | JavaScript | Private multi-provider AI assistant next to WhatsApp Web, auto-reply | MIT, WhatsApp-focused; check whether it has draft-and-approve |
| Shiva-netizen/SmartReply-AI | 0 | MIT | 2026-11-25 | Python | AI email and WhatsApp assistant with human approval | MIT; approval flow is the core idea |
| rokhawaja/whatsapp-ai-approval-copilot | 0 | none | 2026-08-11 | JavaScript | AI drafts replies, a human approves before send | Exactly the pattern; no license, so read-only reference |
| Robinishear/whatsapp-ai-assistant | 3 | none | 2026-11-13 | TypeScript | Message classification plus policy-controlled auto-reply | Ideas for policy rules; no license |
| jasondogbey/AI-FAQ-chatbot | 0 | none | 2026-04-17 | Python | FAQ chatbot on WhatsApp, ChromaDB RAG plus SQLite | FAQ-only answering pattern; no license |
| Santiago-Restrepo/AI-Whatsapp-Chatbot | 0 | none | 2026-12-17 | Python | Answers from a public FAQ with RAG (Llama 3) | FAQ retrieval reference; no license |

Note: the FAQ / no-hallucination pattern is simple enough to build in-house (keyword or embedding match against a Q&A table). These repos are references only.

## 3. Importance and spam classification

| full_name | stars | license | last push | language | description | why it may fit |
|---|---|---|---|---|---|---|
| noluyorAbi/whatsapp-spam-guard | 0 | none | 2026-07-21 | JavaScript | Spam bot for groups: hybrid rule engine plus AI classifier (Gemini/OpenAI) | Same hybrid design we want (rules first, LLM second); no license |
| Abi22719/whatsapp-notification-router | 0 | none | 2026-12-14 | (none) | Gemini classifies WhatsApp messages: spam, scam, urgency | Closest to importance + spam; no license |
| NovaRenard/spamguard | 0 | none | 2026-11-20 | Python | Telegram and WhatsApp spam/scam classifier with link checks | Link-check ideas; no license |
| Spam-WhatsApp-Chat-Detection-System/Spamdetector | 1 | Apache-2.0 | 2025-12-07 | Jupyter Notebook | ML spam detection for WhatsApp chats (NLP plus features) | Permissive; ML model, would need a Python step |
| DEVAKRISHNATR/Email-spam-detection-whatsapp-alerts | 0 | MIT | 2026-01-20 | Python | Logistic regression and random forest spam classifier (SMS dataset) | MIT baseline for a non-LLM filter |

Gap: no VIP-list or keyword-priority library surfaced; those are simple enough to build directly.

## 4. Arabic diacritization (tashkeel)

| full_name | stars | license | last push | language | description | why it may fit |
|---|---|---|---|---|---|---|
| abjadai/catt | 85 | Apache-2.0 | 2025-07-18 | Python | Official CATT Arabic diacritization models | Strongest permissive neural option; needs Python/PyTorch |
| linuxscout/mishkal | 325 | GPL-3.0 | 2025-09-18 | Python | Arabic text vocalization (rule-based, grammar-aware) | Grammar-aware and mature, but GPL-3.0 conflicts with our MIT license unless used as a separate service |
| AliOsm/arabic-text-diacritization | 84 | MIT | 2026-04-07 | Python | Benchmark dataset for Arabic diacritization | MIT dataset and evaluation set for comparing models |
| AliOsm/shakkelha | 98 | MIT | 2023-03-24 | Jupyter Notebook | Neural Arabic diacritization | MIT, but last push 2023; older baseline |
| TigreGotico/text2tashkeel | 3 | Apache-2.0 | 2026-12-07 | Python | Lightweight diacritizer, ONNX models, no PyTorch, no network | Light and permissive; ONNX could run from Node |
| PlanetBlindTech/barq | 3 | GPL-3.0 | 2026-12-02 | C++ | Offline hybrid (statistical plus neural) diacritization library | Fast and offline, but GPL-3.0 |
| 0xAgamy/arabic_tashkeel_transformer | 2 | MIT | 2026-06-11 | Jupyter Notebook | Character-level Transformer for tashkeel | MIT, small, recent; check quality |
| MagedSaeed/farasapy | 146 | MIT | 2025-09-11 | Python | Python port of the Farasa Arabic NLP toolkit | Useful for POS/morphology support, which helps grammar-aware diacritics |

Excluded: Anwarvic/Arabic-Tashkeela-Model (no license), Mishkal-app repos (GPL or no license).

## 5. Arabic TTS, tajweed, and audio post-processing

| full_name | stars | license | last push | language | description | why it may fit |
|---|---|---|---|---|---|---|
| kodepandai/colorful-quran | 74 | MIT | 2024-07-08 | TypeScript | Quran text with colorful tajweed annotation | MIT tajweed colour mapping; useful reference for rule labels |
| Mushaf-Learning/quran-tajweed | 0 | MIT | 2026-02-22 | (none) | Character-level tajweed rule annotations for the whole Quran, configurable colours | MIT, machine-readable annotation data |
| Farhan4711/tajweed-dataset-indo-pak-mushaf | 0 | MIT | 2026-08-01 | Python | Tajweed annotation dataset for the Indo-Pak Mushaf | MIT data option, second opinion on rules |
| semarketir/quranjson | 824 | MIT | 2021-02-16 | (none) | Quran as JSON (verses, surahs, juz) | Dead (no push since 2021); usable as plain text data only |
| cpfair/quran-tajweed | 200 | none | 2021-10-12 | Python | Tajweed annotation for the Qur'an | Dead and no license; reference only |
| Abdelhady-22/Multilingual-Text-To-Speech-AI-Web-App | 2 | Apache-2.0 | 2025-12-19 | JavaScript | Web TTS for Arabic (Egyptian), English, code-switching | Permissive TTS web app; check edge-tts and SSML usage |
| manmdom/gorge-tts-arabic | 0 | none | 2026-11-25 | Python | Arabic voice-over with edge-tts, cached and timed | Edge-tts reference; no license |
| redivonaut/hermes-discord-music | 0 | MIT | 2026-12-10 | Python | Discord music bot plugin with "audio presets" | Weak: only a hint at audio preset code; check ffmpeg filter chains |

Gap: no dedicated ffmpeg / sox "radio stereo" preset repo surfaced. No Arabic SSML-specific repo either. Edge-tts itself is a known PyPI/npm package (not checked via GitHub search).

## 6. LLM provider switching (Claude and Gemini in Node.js)

| full_name | stars | license | last push | language | description | why it may fit |
|---|---|---|---|---|---|---|
| tensorpass/aiconnect | 331 | Apache-2.0 | 2026-12-18 | TypeScript | Open-source SDK for site chat and AI features | Permissive TypeScript SDK, check whether it supports Claude and Gemini behind one interface |
| AIhubmix/aihubmix | 29 | Apache-2.0 | 2026-08-18 | TypeScript | Vercel AI SDK provider for one-stop access to OpenAI, Claude, Gemini, DeepSeek | Vercel AI SDK-compatible provider; permissive |
| pivanov/agents-wire | 5 | MIT | 2026-09-08 | TypeScript | One TypeScript SDK for local coding agents (Claude, Gemini, Codex, ...) | MIT, but targets coding agents, not chat APIs |
| yubi00/claude-agentic-rag-pipeline | 0 | none | 2026-04-07 | TypeScript | Swaps Claude, Gemini and OpenAI runners in one pipeline | Pattern reference; no license |
| ak--47/ak-litellm | 0 | ISC | 2026-12-18 | JavaScript | Drop-in replacement for Claude and Gemini calls via a LiteLLM gateway | ISC, small; adds a gateway dependency |
| uplinkswitch/uplinkswitch-ai-sdk-provider | 1 | MIT | 2026-11-21 | TypeScript | Vercel AI SDK provider, one key for Claude and others | MIT, but routes through a third-party gateway |

Gap: the Vercel AI SDK itself (vercel/ai) did not come up in these searches; verify it directly on npm (registry.npmjs.org is reachable).

## 7. Claude Code skills and plugins (WhatsApp, Arabic, messaging)

| full_name | stars | license | last push | language | description | why it may fit |
|---|---|---|---|---|---|---|
| sanjay3290/ai-skills | 468 | Apache-2.0 | 2026-11-02 | Python | 24 cross-platform agent skills (databases, messaging, research) | Permissive, messaging skills to check |
| anasAsh/Sibawayh | 12 | NOASSERTION | 2026-12-17 | Python | Agent skill for correct, natural Arabic writing and checking | Arabic writing and checking skill; license needs checking |
| mrXrobot26/whatsapp-impersonate | 51 | MIT | 2026-12-13 | Python | Claude Code skill that replies on your WhatsApp in your voice, transcribes voice notes | MIT, WhatsApp-specific; sensitive (impersonation), read for patterns only |
| zernio-dev/zernio-api | 17 | MIT | 2026-12-07 | (none) | Claude Code skill for the Zernio API (WhatsApp, inbox, SMS) | Hosted-API skill, not self-hosted |
| mohamedsamy911/dga-kit | 3 | MIT | 2026-10-20 | Python | Arabic-first RTL and accessibility plugin for Claude Code | Arabic RTL reference for dashboard styling |
| idanallush/claude-code-rtl-plugin | 1 | MIT | 2026-06-09 | JavaScript | RTL support plugin (Arabic, Hebrew) for Claude Code | Useful for RTL dashboard text |
| hesreallyhim/awesome-claude-code | 60333 | NOASSERTION | 2026-12-19 | Python | Curated list of Claude Code resources | Index only; use to find more skills |

Gap: no WhatsApp-specific Claude Code skill with an approval flow was found.

## Counts per topic
1. TV display: 8 candidates (1 Tizen, no SSE/kiosk match)
2. HITL replies: 7
3. Importance and spam: 5
4. Tashkeel: 8
5. TTS, tajweed, audio: 8
6. LLM switching: 6
7. Claude Code skills: 7

Total: 49 rows. Searches run: about 25 (some returned nothing and were not retried).

## Licensing flags for the verifier
- GPL-3.0 (cannot embed into an MIT project): linuxscout/mishkal, PlanetBlindTech/barq.
- No license (reference only): WA-AKG-like dashboards crafter-station/wapi, M41NUL/amd-web-dashboard, rokhawaja/whatsapp-ai-approval-copilot, noluyorAbi/whatsapp-spam-guard, Abi22719/whatsapp-notification-router, and others marked "none" above.
- Dead (no push since 2022): semarketir/quranjson (2021), cpfair/quran-tajweed (2021).
