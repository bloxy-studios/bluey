/**
 * Structured output schemas per `ResponseSchemaId`.
 *
 * Two layers:
 *  - STRICT provider schemas (zod → JSON Schema via `z.toJSONSchema`) that
 *    guide the model's structured output;
 *  - a TOLERANT parser that accepts what actually comes back: fences stripped,
 *    trailing commas repaired, double-encoded envelopes unwrapped, a cut-off
 *    envelope salvaged from its streamed `content`, and a plain-text fallback
 *    for prose — but never raw JSON: an envelope with nothing readable in it
 *    parses to null so the engine can show a failure state instead.
 */

import * as z from "zod";
import type {
  JsonSchemaSpec,
  ResponseSchemaId,
  ResponseType,
  StructuredModelOutput,
} from "@/lib/types";
import {
  extractCompleteStringField,
  extractPartialStringField,
  looksLikeStructuredJson,
} from "@/lib/utils/partial-json";

// ── zod building blocks ─────────────────────────────────────────────────────

const sectionKind = z.enum(["text", "list", "code", "diagram", "table", "calculation"]);

function sectionSchema(titles?: readonly string[]) {
  return z.object({
    title: titles && titles.length > 0 ? z.enum(titles as [string, ...string[]]) : z.string(),
    content: z.string(),
    kind: sectionKind.optional(),
    language: z.string().optional(),
  });
}

const citationSchema = z.object({
  title: z.string(),
  url: z.string(),
  snippet: z.string().optional(),
});

interface SchemaShapeOptions {
  responseType: ResponseType;
  sectionTitles?: readonly string[];
  includeDiagram?: boolean;
}

/**
 * No `code` field: the solution lives once, fenced, in `content` and the
 * optimizer derives `code` from its first fence — asking for a copy made the
 * model write it twice, and strict providers stream keys sorted, so `code`
 * came before `content` (AI-001). No numeric bounds on `confidence` either:
 * Anthropic structured outputs reject them and the parser clamps (PROV-003).
 */
function structuredSchema(opts: SchemaShapeOptions) {
  return z.object({
    responseType: z.literal(opts.responseType),
    title: z.string().optional(),
    content: z.string(),
    sections: z.array(sectionSchema(opts.sectionTitles)).optional(),
    ...(opts.includeDiagram ? { diagram: z.string().optional() } : {}),
    confidence: z.number().optional(),
    citations: z.array(citationSchema).optional(),
  });
}

// ── Per-schema definitions ──────────────────────────────────────────────────

/**
 * Schemas whose `content` is the words I say: the spoken line lives only in
 * `content`, never in a section, and is never rebuilt from sections (AI-012).
 */
export const SPOKEN_SCHEMAS: ReadonlySet<ResponseSchemaId> = new Set<ResponseSchemaId>([
  "suggested-response",
  "behavioral",
  "sales",
  "recruiting",
]);

export const SECTION_TITLES: Partial<Record<ResponseSchemaId, readonly string[]>> = {
  "suggested-response": ["Why it works", "Key point"],
  behavioral: ["Story used", "Key point"],
  coding: ["Approach", "Solution", "Complexity", "Edge cases"],
  "system-design": [
    "Requirements",
    "Capacity estimates",
    "High-level design",
    "Data model",
    "Deep dive",
    "Trade-offs",
  ],
  case: ["Clarify", "Framework", "Analyze", "Calculate", "Synthesize", "Recommend"],
  sales: ["Why it works", "Optional follow-up"],
  recruiting: ["Screening notes", "Next step"],
  meeting: [
    "Important",
    "Decision detected",
    "Action item detected",
    "Question detected",
    "Summary",
    "Decisions",
    "Action items",
    "Open questions",
  ],
  lecture: ["Concept", "Definition", "Example", "Notes", "Questions"],
};

export const RESPONSE_TYPE_FOR_SCHEMA: Record<ResponseSchemaId, ResponseType> = {
  answer: "answer",
  "suggested-response": "suggestion",
  behavioral: "suggestion",
  coding: "code",
  "system-design": "system-design",
  case: "suggestion",
  sales: "suggestion",
  recruiting: "suggestion",
  meeting: "answer",
  lecture: "answer",
};

const ZOD_SCHEMAS: Record<ResponseSchemaId, z.ZodType> = {
  answer: structuredSchema({ responseType: "answer" }),
  "suggested-response": structuredSchema({
    responseType: "suggestion",
    sectionTitles: SECTION_TITLES["suggested-response"],
  }),
  behavioral: structuredSchema({ responseType: "suggestion", sectionTitles: SECTION_TITLES.behavioral }),
  coding: structuredSchema({
    responseType: "code",
    sectionTitles: SECTION_TITLES.coding,
  }),
  "system-design": structuredSchema({
    responseType: "system-design",
    sectionTitles: SECTION_TITLES["system-design"],
    includeDiagram: true,
  }),
  case: structuredSchema({ responseType: "suggestion", sectionTitles: SECTION_TITLES.case }),
  sales: structuredSchema({ responseType: "suggestion", sectionTitles: SECTION_TITLES.sales }),
  recruiting: structuredSchema({ responseType: "suggestion", sectionTitles: SECTION_TITLES.recruiting }),
  meeting: structuredSchema({ responseType: "answer", sectionTitles: SECTION_TITLES.meeting }),
  lecture: structuredSchema({ responseType: "answer", sectionTitles: SECTION_TITLES.lecture }),
};

/** Provider-facing JSON Schema for a response schema id. */
export function outputSchemaFor(schemaId: ResponseSchemaId): JsonSchemaSpec {
  const schema = ZOD_SCHEMAS[schemaId];
  return {
    name: `bluey_${schemaId.replace(/-/g, "_")}`,
    schema: z.toJSONSchema(schema) as Record<string, unknown>,
    strict: true,
  };
}

// ── Tolerant parsing ────────────────────────────────────────────────────────

/**
 * Providers in strict structured-output mode (ChatGPT / Codex, Foundry,
 * OpenAI-compatible) are sent every optional field as a required *nullable*
 * one (`bluey_protocols::json_schema`), so `null` here means "absent".
 */
const undefinedIfNull = <T>(value: T | null | undefined): T | undefined => value ?? undefined;

/** A wrong type in an optional field reads as absent: it never costs the answer. */
const optionalString = z.string().nullish().catch(undefined).transform(undefinedIfNull);

const tolerantSection = z.object({
  title: z
    .string()
    .nullish()
    .catch(undefined)
    .transform((v) => v ?? ""),
  content: z
    .string()
    .nullish()
    .catch(undefined)
    .transform((v) => v ?? ""),
  kind: sectionKind.nullish().catch(undefined).transform(undefinedIfNull),
  language: optionalString,
  collapsed: z.boolean().nullish().catch(undefined).transform(undefinedIfNull),
});

const tolerantCodeBlock = z.object({
  language: z.string(),
  code: z.string(),
  filename: z.string().nullish().transform(undefinedIfNull),
});

const tolerantCitation = z.object({
  title: z.string(),
  url: z.string(),
  snippet: z.string().nullish().transform(undefinedIfNull),
});

const RESPONSE_TYPES: readonly ResponseType[] = [
  "answer",
  "code",
  "system-design",
  "summary",
  "suggestion",
  "research",
];

/**
 * Only `content` decides whether there is an answer. Every other field is
 * optional decoration: a provider that does not enforce the schema (the Google
 * AI subscription) sends `sections` as an object or a list of strings, a
 * confidence as a word… — read what can be read, drop the rest, keep the answer.
 */
const tolerantOutput = z.object({
  responseType: optionalString,
  title: optionalString,
  content: optionalString,
  sections: z.unknown().optional(),
  code: z.unknown().optional(),
  diagram: optionalString,
  confidence: z.unknown().optional(),
  citations: z.unknown().optional(),
});

/** Strip a wrapping markdown code fence (```json ... ```), if present. */
export function stripWrappingFence(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^```[a-zA-Z0-9_-]*\s*\n([\s\S]*?)\n?```\s*$/);
  return match?.[1] !== undefined ? match[1] : trimmed;
}

/** Remove trailing commas before `}` or `]` (a common model slip). */
export function repairTrailingCommas(text: string): string {
  return text.replace(/,\s*([}\]])/g, "$1");
}

function extractFirstJsonObject(text: string): string | null {
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/** Loose JSON parse: unfence, repair trailing commas, extract embedded object. */
export function parseJsonLoose(text: string): unknown | null {
  return tryParseJson(stripWrappingFence(text));
}

function tryParseJson(text: string): unknown | null {
  const candidates = [text, repairTrailingCommas(text)];
  const embedded = extractFirstJsonObject(text);
  if (embedded) candidates.push(embedded, repairTrailingCommas(embedded));
  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate);
    } catch {
      // try the next repair
    }
  }
  return null;
}

type Sections = NonNullable<StructuredModelOutput["sections"]>;

/** Longest heading a "Title: text" line may carry before it reads as a sentence. */
const SECTION_TITLE_MAX = 60;

/** One section from whatever a model sent for it: an object, or a "Title: text" line. */
function coerceSection(entry: unknown): Sections[number] | null {
  if (typeof entry === "string") {
    const text = entry.trim();
    const split = text.match(/^([^:\n]+):\s+([\s\S]+)$/);
    const title = split?.[1]?.trim() ?? "";
    if (split?.[2] && title.length <= SECTION_TITLE_MAX) return { title, content: split[2].trim() };
    return text.length > 0 ? { title: "", content: text } : null;
  }
  const parsed = tolerantSection.safeParse(entry);
  if (!parsed.success) return null;
  return parsed.data.title.length > 0 || parsed.data.content.length > 0 ? parsed.data : null;
}

/** Sections as the schema's array, or as a `{ title: text }` object (schema not enforced). */
function coerceSections(raw: unknown): StructuredModelOutput["sections"] {
  let entries: unknown[];
  if (Array.isArray(raw)) entries = raw;
  else if (raw !== null && typeof raw === "object") {
    entries = Object.entries(raw).map(([title, content]) => ({ title, content }));
  } else return undefined;
  const sections = entries.map(coerceSection).filter((section): section is Sections[number] => section !== null);
  return sections.length > 0 ? sections : undefined;
}

/** A confidence as a number, or a numeric string; anything else is absent. */
function coerceConfidence(raw: unknown): number | undefined {
  const value = typeof raw === "string" && raw.trim().length > 0 ? Number(raw) : raw;
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Math.min(1, Math.max(0, value));
}

function coerceCode(raw: unknown): StructuredModelOutput["code"] {
  const parsed = tolerantCodeBlock.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
}

function coerceCitations(raw: unknown): StructuredModelOutput["citations"] {
  if (!Array.isArray(raw)) return undefined;
  const citations: NonNullable<StructuredModelOutput["citations"]> = [];
  for (const entry of raw) {
    const parsed = tolerantCitation.safeParse(entry);
    if (parsed.success) citations.push(parsed.data);
  }
  return citations.length > 0 ? citations : undefined;
}

/** Read a parsed envelope object; null when it holds nothing showable. */
/** Keys a model that ignores the schema uses for the answer itself. */
const CONTENT_ALIASES: readonly string[] = ["answer", "response", "reply", "text", "message", "output"];

/** The answer text out of whatever sits where `content` should be. */
function textOf(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && value.length > 0 && value.every((part) => typeof part === "string")) {
    return value.join("\n\n");
  }
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    const inner = value as Record<string, unknown>;
    for (const key of ["text", "content", "value"]) {
      if (typeof inner[key] === "string") return inner[key];
    }
  }
  return undefined;
}

/** Whether an object is one of Bluey's envelopes (or a schema-less attempt at one). */
function isEnvelopeLike(json: unknown): json is Record<string, unknown> {
  if (json === null || typeof json !== "object" || Array.isArray(json)) return false;
  const record = json as Record<string, unknown>;
  return (
    textOf(record.content) !== undefined ||
    Array.isArray(record.sections) ||
    CONTENT_ALIASES.some((key) => typeof record[key] === "string")
  );
}

/**
 * Put the answer where the envelope expects it: `content` sent as a list of
 * paragraphs or as `{ text }`, or the answer under another key (`answer`,
 * `response`…), becomes a string `content`. Readable text is never rejected
 * for being in the wrong place.
 */
function normaliseEnvelope(json: object): object {
  const record = json as Record<string, unknown>;
  const content = textOf(record.content);
  if (content !== undefined && content.trim().length > 0) return { ...record, content };
  for (const key of CONTENT_ALIASES) {
    const alias = record[key];
    if (typeof alias === "string" && alias.trim().length > 0) return { ...record, content: alias };
  }
  return record;
}

function fromEnvelope(schemaId: ResponseSchemaId, raw: object): StructuredModelOutput | null {
  const json = normaliseEnvelope(raw);
  const parsed = tolerantOutput.safeParse(json);
  if (!parsed.success) return null;
  const data = parsed.data;
  const responseType = RESPONSE_TYPES.includes(data.responseType as ResponseType)
    ? (data.responseType as ResponseType)
    : RESPONSE_TYPE_FOR_SCHEMA[schemaId];
  const sections = coerceSections(data.sections);
  // Sections hold rationale; a spoken answer is never rebuilt from them.
  if (!data.content && SPOKEN_SCHEMAS.has(schemaId)) return null;
  let content =
    data.content && data.content.length > 0
      ? data.content
      : (sections ?? []).map((s) => `## ${s.title}\n${s.content}`).join("\n\n");

  // `content` that is itself an envelope (a double-encoded reply): unwrap it,
  // or salvage its own `content`; a JSON string is never handed to the HUD.
  let salvaged = false;
  if (looksLikeStructuredJson(content)) {
    const inner = tryParseJson(stripWrappingFence(content));
    if (isEnvelopeLike(inner)) return fromEnvelope(schemaId, inner);
    if (inner !== null && typeof inner === "object") {
      // JSON the answer is about (a config, a payload), not an envelope: shown
      // as the code it is.
      content = `\`\`\`json\n${stripWrappingFence(content)}\n\`\`\``;
    } else {
      const innerContent = extractPartialStringField(stripWrappingFence(content), "content")?.trim();
      if (!innerContent) return null;
      content = innerContent;
      salvaged = true;
    }
  }

  if (content.length === 0 && !sections) return null;
  return {
    responseType,
    title: data.title,
    content,
    sections,
    code: coerceCode(data.code),
    diagram: data.diagram,
    confidence: coerceConfidence(data.confidence),
    citations: coerceCitations(data.citations),
    ...(salvaged ? { salvaged } : {}),
  };
}

const ENVELOPE_FIELDS: readonly string[] = ["content", "sections", "responseType"];

/** Every balanced `{…}` in the text, in order (prose around a reply may hold braces of its own). */
function balancedObjects(text: string): string[] {
  const found: string[] = [];
  let from = 0;
  while (from < text.length) {
    const start = text.indexOf("{", from);
    if (start === -1) break;
    const object = extractFirstJsonObject(text.slice(start));
    if (object) {
      found.push(object);
      from = start + object.length;
    } else {
      from = start + 1;
    }
  }
  return found;
}

/** The first object in the text that parses as an envelope. */
function embeddedEnvelope(text: string): object | null {
  for (const candidate of balancedObjects(text)) {
    for (const attempt of [candidate, repairTrailingCommas(candidate)]) {
      try {
        const parsed: unknown = JSON.parse(attempt);
        if (isEnvelopeLike(parsed)) return parsed;
      } catch {
        // not JSON: try the next candidate
      }
    }
  }
  return null;
}

const FIELD_AFTER_CONTENT = /"\s*(?:,\s*"(?:responseType|title|sections|confidence|citations|diagram|code)"\s*:|\}\s*$)/g;

/**
 * `content` out of a finished envelope that does not parse because a quote
 * inside the answer was left unescaped: the value ends at the last quote that
 * is followed by another envelope field or the closing brace — not at the first
 * quote, which cut the answer mid-sentence and showed it as complete.
 */
function contentByStructure(text: string): string | null {
  const start = text.match(/"content"\s*:\s*"/);
  if (!start || start.index === undefined) return null;
  const from = start.index + start[0].length;
  let end = -1;
  for (const match of text.slice(from).matchAll(FIELD_AFTER_CONTENT)) end = from + (match.index ?? 0);
  if (end <= from) return null;
  const raw = text.slice(from, end).replace(/\\"/g, '"').replace(/"/g, '\\"');
  try {
    const value: unknown = JSON.parse(`"${raw}"`);
    return typeof value === "string" ? value : null;
  } catch {
    return null;
  }
}

/**
 * `{ "bluey_answer": { content, … } }` → the inner envelope: a model that is
 * told the schema's name sometimes nests its reply under it.
 */
function unwrapSingleKey(json: unknown): unknown {
  if (json === null || typeof json !== "object" || Array.isArray(json)) return json;
  const values = Object.values(json);
  const inner: unknown = values[0];
  if (values.length !== 1 || inner === null || typeof inner !== "object" || Array.isArray(inner)) return json;
  return ENVELOPE_FIELDS.some((field) => field in inner) ? inner : json;
}

/**
 * Parse model output into a `StructuredModelOutput`. Tolerant by design:
 * strips code fences, repairs trailing commas, extracts an embedded JSON
 * object, unwraps a double-encoded envelope, and — when the envelope was cut
 * off or malformed — salvages the streamed `content` (and a complete `title`).
 * Prose that was never JSON falls back to `{ responseType: "answer", content }`.
 * Returns null for empty output and for an envelope with nothing readable in
 * it: raw JSON is never returned as content.
 */
export function parseStructuredOutput(
  schemaId: ResponseSchemaId,
  text: string,
): StructuredModelOutput | null {
  if (text.trim().length === 0) return null;

  const unfenced = stripWrappingFence(text);
  let json = tryParseJson(unfenced);
  // The whole reply as one JSON string holding the envelope.
  if (typeof json === "string" && looksLikeStructuredJson(json)) {
    json = tryParseJson(stripWrappingFence(json));
  }
  // A reply wrapped in a one-element list.
  if (Array.isArray(json) && json.length === 1) json = json[0];
  json = unwrapSingleKey(json);
  // Prose around the reply held a brace of its own: find the envelope itself.
  if (!isEnvelopeLike(json)) json = embeddedEnvelope(unfenced) ?? json;
  if (json !== null && typeof json === "object") {
    const parsed = fromEnvelope(schemaId, json);
    if (parsed) return parsed;
    if (looksLikeStructuredJson(unfenced)) return null;
  }

  if (looksLikeStructuredJson(unfenced)) {
    // Cut off by the budget or malformed past repair: the `content` string
    // streamed before the break is the answer so far.
    const partial = extractPartialStringField(unfenced, "content")?.trim();
    const whole = contentByStructure(unfenced)?.trim();
    const content = whole && whole.length > (partial?.length ?? 0) ? whole : partial;
    if (!content) return null;
    const title = extractCompleteStringField(unfenced, "title")?.trim();
    return {
      responseType: RESPONSE_TYPE_FOR_SCHEMA[schemaId],
      ...(title ? { title } : {}),
      content,
      salvaged: true,
    };
  }

  return { responseType: "answer", content: text.trim() };
}
