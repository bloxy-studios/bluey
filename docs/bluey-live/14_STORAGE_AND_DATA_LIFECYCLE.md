# 14 — Storage, schema evolution and data lifecycle

Proposed design; inspect bluey-storage migrations and current session/document schemas before choosing actual SQL. Existing SQLite and Keychain remain authoritative. No separate database engine in desktop app. No raw audio/video persistence.

## 1. Entities and relationships

| Entity | Key / relationships | Purpose |
| --- | --- | --- |
| live_profiles | id, active_revision | Friendly name, profile lifecycle, local owner |
| live_profile_revisions | profile_id + revision | Immutable purpose/style/source-set metadata |
| live_profile_sources | revision + existing document/source ID | Explicit allowlist, category and permissions |
| live_profile_facts | revision + fact ID | Claim, status, category, evidence references |
| live_voice_profiles | voice_profile_id | Provider/stock voice reference and settings, rights state |
| live_avatar_profiles | avatar_profile_id | Provider asset reference, license/consent and visual settings |
| live_agent_profiles | agent_id + revision | Purpose, context profile revision, voice/avatar refs, preferences |
| live_sessions | session_id | Purpose, profile revision, start/end, outcome and retention |
| live_turns | session_id + turn_id | Turn type/status, transcript references, draft status |
| live_consent_records | consent_id | Scoped permitted purpose, expiry, revocation, evidence metadata |
| live_usage | session_id + usage event ID | Quantity, unit, estimate/confirmed, provider category |
| live_deletion_jobs | job_id | Pending/confirmed/failed provider asset deletion status |

Prefer references to existing document/session tables rather than duplicating full text. Review foreign keys and cascade behavior against existing ownership and shared assets. If existing tables already represent a concept, extend them rather than create duplicates.

## 2. Proposed fields and constraints

Profile: id, display_name, created_at, updated_at, current_revision, deleted_at (only if existing deletion semantics permit tombstone), owner_local_account_ref if required by current auth.
Revision: immutable revision integer; created_at; purpose; locale; style preferences; source-set checksum; revision status (draft/active/archived).
Fact: fact_id; category; statement; status (user_confirmed/document_claim/unverified/conflicting); evidence references; optional conflict_group; reviewed_at. No sensitive facts unless user explicitly selects relevant sources.
Source ref: existing document ID and optional chunk/span IDs; permissions scope; source version/hash; removed/revoked flag. Do not store whole raw resumes twice.
Voice/avatar: provider ID, provider asset/voice reference, type (stock/fictional/verified personal where permitted), capability snapshot version, display name, rights status, consent reference, scope, expiry, revocation. No biometric templates or training samples stored in SQLite.
Session: session_id, purpose, output class, context/profile revision, provider descriptor, voice/avatar reference, consent reference if applicable, state/outcome, started_at/ended_at, retention policy snapshot, error code. Durable metadata cannot restore active authority.
Turn: turn_id, input segment references, draft reference if retention allows, evidence IDs, role, status, timing summaries; distinguish completed/interrupted/rejected. Raw media never stored.
Consent: separate grant types for input, cloud processing, asset usage and external participation; scope and expiry; revocation timestamp; minimal evidence metadata. A checked local preference is not proof of other participants' consent.
Usage: unit (seconds/minutes/tokens/request/other provider-defined unit), value, currency if cost estimate, billing category, estimated vs confirmed, source, observed_at. Unknown cost stays unknown, not zero.

## 3. Persistence rules

| Data | Persist by default? | Rule |
| --- | --- | --- |
| Profile metadata and selected source references | Yes | User-created; delete/revoke available |
| Confirmed fact text | As needed | Reuse source references; protect local data |
| Raw input/output audio | No | Ephemeral only |
| Raw camera/avatar frames | No | Ephemeral only |
| Room access token / service API key | No in SQLite | Keychain or trusted server secret store |
| Transcript | Existing preference | Respect current session retention and explicit scope |
| Generated draft/approved text | Existing preference + explicit choice | Distinguish from user-authored text |
| Provider asset IDs | Yes where needed | Not raw biometric media |
| Consent records | Minimal required metadata | Explicit revocation/expiry; retention review |
| Aggregate timings/error codes | Yes, locally if enabled | No sensitive payload |
| Diagnostic export | User action | Redacted, previewable, not automatically uploaded |
| Remote deletion status | Until resolved / retention | Never claim remote deletion if unconfirmed |

## 4. Migration plan

M0 discovery: inspect current migration numbering, SQLite flags, encryption/security assumptions and data deletion tests. Decide if tables are necessary; reuse current document/session models.
M1 domain schema: add additive tables/indexes inside a transaction; feature disabled by default. Existing sessions and documents remain readable.
M2 fixture migration: start with pre-Live database fixtures (empty, many sessions, documents, old settings). Apply migration and run existing queries.
M3 rollback/recovery: test interrupted migration, failed disk write, insufficient space, duplicate keys, old build opening new DB (according to existing release policy), restore backup only via approved mechanism.
M4 retention/delete: implement scoped cascade/reference behavior and verify FTS/index/cache purge; dependent active sessions stop before deletion.
M5 version compatibility: contract tests for export and import; do not import authority, credentials, participant consent or personal asset rights automatically.

Do not write speculative migration numbers. SQLite stores metadata; credential and permission state lives outside this schema. Use transactions for profile revision activation and source deletion. Never perform provider network deletion inside a database transaction.

## 5. Lifecycle scenarios

- Creating profile: draft revision; review sources; activate transactionally; no automatic cloud upload.
- Editing profile: new immutable revision; old session snapshot stays referenceable only as permitted; pending drafts invalidated if context changed; explicit restart if scope changes.
- Deleting source: identify all dependent revisions; stop affected session; revoke access; remove index/cache references; ask before deleting shared document from existing Bluey.
- Deleting profile: stop active sessions; remove profile-owned facts/references; preserve unrelated shared documents; ask whether permitted past transcripts should also be deleted.
- Deleting session: stop session; purge local scoped turns/transcript/derived summaries according to existing semantics; no cross-session deletion.
- Deleting avatar/voice: disable asset immediately; stop dependent sessions; request remote deletion where owned and permitted; track pending/confirmed/failed, provide retry/support path.
- Cloud privacy turned off: stop cloud activity and clear transient buffers; existing local history remains under retention preferences.
- Account sign-out: stop all active Live sessions, clear ephemeral tokens; follow existing Bluey account/storage policy, no automatic deletion of unrelated local content without user instruction.

## 6. Export design

Export is an explicit local operation. User sees selected session/profile, time range, inclusion of transcript/drafts/metrics, and redaction preview. Preserve provenance and role labels; do not represent synthetic text as user speech. Offer Markdown or existing supported format first; machine-readable JSON optional with version marker. Never export keys, room tokens, private asset samples, unrelated sources or participant contact details by default.

## 7. Storage tests

S01 upgrade old DB with feature disabled; no change to existing HUD data.
S02 failed migration rolls back safely; no partially active schema.
S03 activate revision while draft exists; stale draft invalidated.
S04 shared source removed from one profile but retained for another when permitted.
S05 delete source/profile; dependent caches and FTS references cleared.
S06 delete session with transcript retention disabled; no unexpected stored text.
S07 revoke asset; dependent session stops; remote deletion failure reported.
S08 sign-out and restart; no restored external authority.
S09 inspect database/logs/exports for raw media, secrets or room tokens.
S10 estimate usage vs confirmed receipt; no false zero or double counting.
S11 export preserves role labels and redacts credentials; cancel leaves no partial export.
S12 simulated disk full; user-visible failure and session safe state.

## 8. Open questions

Existing encryption/backup behavior, exact consent retention, whether profile facts should be stored as text or references, export policy, provider deletion guarantees and account ownership model require review. No schema is approved until ADRs 03 and 04 and migration compatibility checks are complete.
