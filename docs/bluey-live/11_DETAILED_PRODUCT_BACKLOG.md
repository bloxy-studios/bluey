# 11 — Detailed product backlog and acceptance requirements

Read 01 and 10 before using this file. These are proposed engineering requirements. IDs in 01 remain the parent epic; IDs below are child requirements with observable behavior. Priorities: P0 private voice foundation, P1 permitted external participation/visual features, P2 advanced studio and operational improvements. No hidden assessment participation.

## 1. Core jobs and journeys

### Journey A — First private practice
User opens Bluey Live from the menu or settings. The app shows a separate window, selected mode = private practice, and readiness for input permission and local/cloud processing. The user selects a profile, picks a stock voice, chooses whether transcripts may be retained, then starts. An AI interviewer or user-provided prompt begins the simulation. The user answers aloud, asks for feedback or requests an example answer. The example is first-person, grounded in approved facts, and played privately. The user may replay, revise, or practice it. Ending shows a summary and clear deletion choices.

Success: a new user can complete a rehearsal without a virtual device, a custom likeness or any external room. No unrelated screen content is sent; no input or speech is published to another application.

### Journey B — Disclosed assistive reading
In a setting that permits assistive speech, the user prepares a statement from their own notes, reviews exact text, and confirms the intended recipients and scope. Bluey identifies the speech as assistive, reads the approved text without changing it and lets the user stop at any time. If the text or destination changes, new approval is required.

Success: recipients know the source is assistive; the user remains the decision-maker; a new model output cannot substitute for approved text.

### Journey C — Authorized project representative
A consenting team invites an identified AI participant for project documentation Q&A. Its name and AI role are clear in the room. It uses only the selected knowledge collection, can cite or attribute material, and routes personal commitments, confidential requests and unknowns to a human. Participants can interrupt or request handoff. Revoked consent, expired session, cloud-off or budget exhaustion stops participation.

Success: no invented project status, no access to other collections, no representation of a human employee as present.

### Journey D — Disclosed digital presenter
User chooses a licensed stock avatar and voice, tests it with synthetic content, confirms role/disclosure and permitted destination, and presents approved content. The avatar lip movements correspond to speech; loss of video leads to an identified unavailable state. User controls voice and video independently, stops, sees usage, and can delete associated metadata.

Success: identity is clear; private test has no external output; branding preferences never change disclosure; no stale video when stopped.

### Journey E — Sales or support training
User selects a synthetic customer scenario, difficulty, context and evaluation rubric. A simulated customer asks questions, raises objections, and responds based on a scenario. The user speaks their own answers, then receives feedback and suggested improvements. No real customer contact or autonomous commercial commitment.

Success: practice scenario is reproducible, feedback quotes actual transcript evidence, uncertainty is labeled.

## 2. Detailed requirements

| ID | Requirement | Acceptance evidence |
| --- | --- | --- |
| LIVE-01.1 | Explicit Live launch | App upgrade/relaunch starts Copilot; no Live room or capture created until action. |
| LIVE-01.2 | Readiness checklist | Missing profile, permissions or provider shown individually with action; irrelevant checks do not block local mock. |
| LIVE-01.3 | Lifecycle controls | Start, stop, pause, resume and takeover have canonical status and keyboard access; stop works in every state. |
| LIVE-01.4 | Persistent visible status | Closing window cannot hide active participation; visible status and stop remain; quit tears down. |
| LIVE-01.5 | Separate mode switching | Switching private/external or profile invalidates old scope and requires explicit transition. |
| LIVE-02.1 | Audio input | User selects permitted input; device permission denied shows fix; no automatic capture. |
| LIVE-02.2 | Transcript | Partial/final distinguishable, turn/source IDs retained, uncertainty visible; no duplicate final in timeline. |
| LIVE-02.3 | Private spoken response | Stock voice reads or responds inside private preview; loading, speaking, muted and unavailable states visible. |
| LIVE-02.4 | Language | Locale selected or auto where supported; unsupported locale has explanation; no silent provider change. |
| LIVE-02.5 | Text alternative | User may type prompt or read answer when audio not available; no external output fallback. |
| LIVE-03.1 | Profile selection | Active profile revision visible; user can review facts and selected sources. |
| LIVE-03.2 | Context grounding | Example answers use only supported facts and mark unknowns; see 13. |
| LIVE-03.3 | Scope isolation | Current profile/session only; changing profile invalidates old retrieval and pending answers. |
| LIVE-03.4 | Screen context | Off by default for Live; explicit selected snippet/approved scope; no broad continuous access by default. |
| LIVE-03.5 | Conflict review | Conflicting facts show source and require user decision; no silent consolidation. |
| LIVE-04.1 | Exact script review | UI shows full exact text before approval; editing invalidates old approval. |
| LIVE-04.2 | Reject and replay | Reject produces no external speech; private replay is visibly private. |
| LIVE-04.3 | Human handoff | User can terminate AI contribution and take over; no automatic resumption. |
| LIVE-04.4 | Authority | External participation is unavailable without explicit permitted use and current disclosure/consent. |
| LIVE-05.1 | Turn boundaries | Pauses and incomplete sentences do not reliably trigger unwanted responses; test recorded synthetic fixture set. |
| LIVE-05.2 | Interruption | Stop/cancel prevents subsequent output from retired turn; transcript distinguishes interrupted from complete. |
| LIVE-05.3 | Echo guard | Agent output is not accepted as another human turn; local loop test. |
| LIVE-05.4 | Turn settings | Expose only adapter-supported controls; restore defaults. |
| LIVE-06.1 | Voice catalog | List verified supported stock voices; show locale/provider; unavailable voices disabled. |
| LIVE-06.2 | Preview | Play short local preview sample on explicit action; stop when changed or window closes. |
| LIVE-06.3 | Delivery settings | Rate, style and pronunciation where supported, validated ranges, no promises for unsupported options. |
| LIVE-06.4 | Personal voice | P2 only; independently verified rights, consent, scope, expiry, revocation and provider policy; private test first. |
| LIVE-07.1 | Session timeline | Distinguish input, draft, approved script, completed speech, interruption, errors and consent changes. |
| LIVE-07.2 | Summary | Practice score/feedback derives from actual turns; no invented transcript. |
| LIVE-07.3 | Export | User chooses content and previews redacted export; role/disclosure metadata retained. |
| LIVE-07.4 | Delete | Session deletion purges associated local scoped data; cloud deletion reported separately. |
| LIVE-08.1 | Provider settings | Credential state (configured/not/invalid), tested capability and plan status, not secret values. |
| LIVE-08.2 | Cloud off | No remote requests carrying media/context; active cloud sessions stop and report why. |
| LIVE-08.3 | Budget | Estimate labeled, user limit enforced where measurable, unknown charges explained, no silent unbounded retries. |
| LIVE-08.4 | Connection failure | Visible connection state, bounded retry, no publication on uncertain authority. |
| LIVE-09.1 | Mock interview | User selects job description, profile, categories and difficulty; simulated questions. |
| LIVE-09.2 | Practice answer | First-person example grounded in evidence, private only, clearly distinguished from user response. |
| LIVE-09.3 | Feedback | Rubric: relevance, structure, grounding, clarity, concision; cite actual transcript segments. |
| LIVE-09.4 | Scenario management | Save synthetic scenario without real third-party PII; clone, edit, reset. |
| LIVE-10.1 | Avatar catalog | Licensed stock and fictional options, capability, rights state and provider visible. |
| LIVE-10.2 | Private preview | No external track publication; audio/video preview independently controllable. |
| LIVE-10.3 | Presentation appearance | Background, crop, framing, quality, display name where provider supports; no identity deception. |
| LIVE-10.4 | Visual state | Standby/listening/speaking/unavailable clearly represented; no fake listening footage. |
| LIVE-11.1 | AV coherence | Speech and visual preview correspond to same turn; no double audio; measure alignment in isolated tests. |
| LIVE-11.2 | Failure fallback | Identified unavailable placeholder; separately approved voice-only mode, not silent fallback. |
| LIVE-12.1 | Native feasibility | Signed supported OS APIs; standard test pattern/tone first; evaluate compatibility before scope expands. |
| LIVE-12.2 | Device lifecycle | Explicit install, discover, preview, uninstall and update; no system security weakening. |
| LIVE-12.3 | Safe media state | Silence/identified idle state when not authorized; no persistent stale content; independent controls. |
| LIVE-13.1 | Decorative branding | User may toggle Bluey logo and position; persisted appearance only. |
| LIVE-13.2 | AI disclosure | External output remains identified; identity questions answered accurately, independent of logo setting. |
| LIVE-14.1 | Agent studio | Create/edit/clone/version profiles, role, approved evidence, provider references and voice preferences. |
| LIVE-14.2 | Knowledge studio | Select existing imported sources, inspect facts, resolve conflicts, delete/reindex. |
| LIVE-15.1 | Usage view | Session duration, provider category, estimated and confirmed usage separated. |
| LIVE-15.2 | Diagnostics | Connection, error codes, provider health and timing; redact content and credentials. |
| LIVE-16.1 | Accessibility | Keyboard controls, VoiceOver labels, reduced motion, captions, non-color status. |
| LIVE-16.2 | Regression | All existing Copilot modes, shortcuts, transcription and updates remain unchanged. |

## 3. Product priority and release slices

- Slice A: LIVE-01, 02, 03, 05, 06 stock voices, 07, 08 private, 09, 16. No external participant or native device.
- Slice B: LIVE-04 and authorized participant flow, 13.2 and consent controls, 15 basic usage. Requires independent trust review.
- Slice C: LIVE-10, 11 and 13.1, starting licensed stock avatars in private preview and disclosed rooms.
- Slice D: LIVE-12 native feasibility, evaluated first for synthetic test content and disclosed presentation/accessibility use only. Separate go/no-go.
- Slice E: LIVE-14 advanced studio, 06.4 consent-verified asset exploration, 15 full analytics, production readiness.

Do not ship an incomplete slice as if all requirements are met. Feature flags should represent actual dependency readiness. UI copy must distinguish available, beta, unavailable, planned, and not permitted.

## 4. Explicit non-functional requirements

- User control: a prominent stop and takeover path with no confirmation delay; destructive history deletion is separate and may require confirmation.
- Reliability: bounded queues, timeouts, generation invalidation, deterministic cleanup, muted recovery.
- Privacy: consent scoped by purpose, input, data source and destination; raw media not persisted; no silent cloud fallback.
- Quality: evaluate realistic language diversity and accessibility needs; unsupported features are disabled with reason.
- Backwards compatibility: old settings default to Copilot and must not require new permissions or credentials.
- Maintainability: provider-neutral domain, versioned wire/schema, tests without paid network calls.
- Economics: cost disclosure before paid use; report inability to estimate provider charges.
- Trust: no bypass or undisclosed impersonation modes; disclosure separate from decorative branding.

## 5. UX acceptance scenarios (Given/When/Then)

Given no provider credentials, when Live opens, then mock preview and profile setup remain available and cloud actions explain missing configuration.
Given cloud processing disabled, when the user selects a cloud-dependent avatar, then preview is blocked with a truthful reason, not silently enabled.
Given a private simulation running, when an external destination is requested, then private media ends and a new permitted session must be established.
Given a draft is awaiting approval, when its text is edited, then prior approval is invalid; the new draft is shown in full.
Given a disclosed representative has an unknown answer, when asked for a commitment, then it routes to a human rather than inventing.
Given a decorative logo is off, when a permitted external avatar session starts, then material AI identity remains clear.
Given a session is stopped while a provider returns late data, then the UI does not display it as a new response or send it elsewhere.
Given a profile is deleted while a dependent session is open, then its access ends and the user receives a clear explanation.
Given the user's actual interview prohibits assistance, then private rehearsal remains available and external AI substitution is not offered.

## 6. Open product decisions

Voice provider, selected languages, avatar vendor, stock catalog, custom asset eligibility, device distribution method, price/usage limits, release channels, window sizing and exact supported OS versions are subject to discovery. No pricing or delivery date is promised. Record decisions in ADRs with test evidence.
