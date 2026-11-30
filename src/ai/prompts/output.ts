/** Output-format instructions (structured JSON schema guidance). */

import type { AnswerShape, AnswerVoice, JsonSchemaSpec } from "@/lib/types";

/**
 * The envelope is spelled out, not only named: a provider that does not enforce
 * the schema (the Google AI subscription) otherwise invents its own shape for
 * `sections`. A spoken answer is plain sentences — never markdown.
 */
export function structuredOutputBlock(
  _spec: JsonSchemaSpec,
  shape?: AnswerShape,
  voice?: AnswerVoice,
): string {
  // Words to say are plain sentences whatever the shape — except where the
  // deliverable itself is code or a design, which keep their markdown.
  const said = voice === "speak-as-user" && shape !== "code" && shape !== "design" && shape !== "debug";
  const content =
    shape === "spoken" || said
      ? "Put exactly the words I say in `content` — plain sentences, no markdown."
      : "Put the main markdown answer in `content`.";
  return [
    "Output format: respond with a single JSON object whose top-level fields are exactly the schema's: `content` is a string;",
    'the optional `sections` is an array of objects, each {"title": string, "content": string} — never an object keyed by title, never bare strings.',
    `${content} Use \`sections\` only for the named parts the mode asks for.`,
    "Escape newlines correctly inside JSON strings. No text before or after the JSON object.",
  ].join(" ");
}

export const PLAIN_OUTPUT_BLOCK =
  "Output format: well-formed markdown. Use fenced code blocks with a language tag for any code.";
