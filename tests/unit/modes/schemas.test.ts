import {
  outputSchemaFor,
  parseJsonLoose,
  parseStructuredOutput,
  repairTrailingCommas,
  SECTION_TITLES,
  SPOKEN_SCHEMAS,
  stripWrappingFence,
} from "@/modes/schemas";
import type { ResponseSchemaId } from "@/lib/types";

const ALL_SCHEMAS: ResponseSchemaId[] = [
  "answer",
  "suggested-response",
  "behavioral",
  "coding",
  "system-design",
  "case",
  "sales",
  "recruiting",
  "meeting",
  "lecture",
];

describe("outputSchemaFor", () => {
  it("produces a named strict JSON schema for every response schema id", () => {
    for (const schemaId of ALL_SCHEMAS) {
      const spec = outputSchemaFor(schemaId);
      expect(spec.name).toBe(`bluey_${schemaId.replace(/-/g, "_")}`);
      expect(spec.strict).toBe(true);
      expect(spec.schema).toMatchObject({ type: "object" });
      const properties = spec.schema.properties as Record<string, unknown>;
      expect(properties.responseType).toBeDefined();
      expect(properties.content).toBeDefined();
    }
  });

  it("includes a diagram for system-design and asks no schema for a separate `code` copy", () => {
    // AI-001: the optimizer derives `code` from the first fence in `content`;
    // asking for it too made the model write the solution twice, code first.
    const coding = outputSchemaFor("coding").schema.properties as Record<string, unknown>;
    expect(coding.code).toBeUndefined();
    const design = outputSchemaFor("system-design").schema.properties as Record<string, unknown>;
    expect(design.diagram).toBeDefined();
    const answer = outputSchemaFor("answer").schema.properties as Record<string, unknown>;
    expect(answer.code).toBeUndefined();
  });

  it("puts nothing but tiny fields before `content` in sorted key order (strict providers stream sorted keys)", () => {
    for (const schemaId of ALL_SCHEMAS) {
      const keys = Object.keys(outputSchemaFor(schemaId).schema.properties as object).sort();
      const before = keys.slice(0, keys.indexOf("content"));
      expect(before.every((key) => key === "citations" || key === "confidence")).toBe(true);
    }
  });

  it("carries no numeric or length constraints (Anthropic structured outputs reject them)", () => {
    for (const schemaId of ALL_SCHEMAS) {
      const json = JSON.stringify(outputSchemaFor(schemaId).schema);
      expect(json).not.toMatch(/"(minimum|maximum|exclusiveMinimum|exclusiveMaximum|multipleOf|minLength|maxLength)"/);
    }
  });
});

describe("parseStructuredOutput tolerance", () => {
  it("parses clean structured JSON", () => {
    const parsed = parseStructuredOutput(
      "coding",
      JSON.stringify({
        responseType: "code",
        title: "Two Sum",
        content: "Use a hash map.",
        sections: [{ title: "Approach", content: "One pass." }],
        code: { language: "python", code: "def f(): pass" },
      }),
    );
    expect(parsed?.responseType).toBe("code");
    expect(parsed?.sections).toHaveLength(1);
    expect(parsed?.code?.language).toBe("python");
  });

  it("strips a wrapping markdown fence", () => {
    const parsed = parseStructuredOutput(
      "answer",
      '```json\n{"responseType":"answer","content":"Hello"}\n```',
    );
    expect(parsed?.content).toBe("Hello");
  });

  it("repairs trailing commas", () => {
    const parsed = parseStructuredOutput(
      "answer",
      '{"responseType":"answer","content":"Fixed",}',
    );
    expect(parsed?.content).toBe("Fixed");
  });

  it("extracts an embedded JSON object surrounded by prose", () => {
    const parsed = parseStructuredOutput(
      "answer",
      'Here you go:\n{"responseType":"answer","content":"Embedded"}\nHope that helps!',
    );
    expect(parsed?.content).toBe("Embedded");
  });

  it("falls back to a plain answer for non-JSON text", () => {
    const parsed = parseStructuredOutput("coding", "Just plain prose, no JSON at all.");
    expect(parsed).toEqual({ responseType: "answer", content: "Just plain prose, no JSON at all." });
  });

  it("returns null only for empty output", () => {
    expect(parseStructuredOutput("answer", "   \n ")).toBeNull();
  });

  it("substitutes the schema's response type when the model returns an invalid one", () => {
    const parsed = parseStructuredOutput(
      "sales",
      '{"responseType":"banana","content":"Say this."}',
    );
    expect(parsed?.responseType).toBe("suggestion");
  });

  it("builds content from sections when content is missing", () => {
    const parsed = parseStructuredOutput(
      "meeting",
      '{"responseType":"answer","sections":[{"title":"Decisions","content":"Ship Friday."}]}',
    );
    expect(parsed?.content).toContain("Decisions");
    expect(parsed?.content).toContain("Ship Friday.");
  });

  it("drops malformed sections and citations instead of failing", () => {
    const parsed = parseStructuredOutput(
      "answer",
      JSON.stringify({
        responseType: "answer",
        content: "ok",
        sections: [{ title: "Good", content: "kept" }, { bogus: true }, 42],
        citations: [{ title: "T", url: "https://x.test" }, { nope: 1 }],
      }),
    );
    expect(parsed?.sections).toHaveLength(1);
    expect(parsed?.citations).toHaveLength(1);
  });

  it("clamps confidence into 0..1", () => {
    const parsed = parseStructuredOutput("answer", '{"responseType":"answer","content":"x","confidence":3}');
    expect(parsed?.confidence).toBe(1);
  });

  it("reads null as absent — strict-mode providers answer every optional field", () => {
    // ChatGPT / Codex, Foundry and OpenAI-compatible endpoints are sent the optionals as
    // required nullable fields (bluey_protocols::json_schema) and return `null` for them.
    const parsed = parseStructuredOutput(
      "coding",
      JSON.stringify({
        responseType: "code",
        title: null,
        content: "Use a hash map.",
        sections: [{ title: "Approach", content: "One pass.", kind: null, language: null }],
        code: { language: "python", code: "def f(): pass", filename: null },
        diagram: null,
        confidence: null,
        citations: [{ title: "Docs", url: "https://x.test", snippet: null }],
      }),
    );
    expect(parsed?.responseType).toBe("code");
    expect(parsed?.title).toBeUndefined();
    expect(parsed?.content).toBe("Use a hash map.");
    expect(parsed?.sections).toEqual([{ title: "Approach", content: "One pass." }]);
    expect(parsed?.code).toEqual({ language: "python", code: "def f(): pass" });
    expect(parsed?.diagram).toBeUndefined();
    expect(parsed?.confidence).toBeUndefined();
    expect(parsed?.citations).toEqual([{ title: "Docs", url: "https://x.test" }]);

    // An envelope whose every field is null holds nothing to show: it is a failure state
    // (the engine raises `ai.unreadable_output`), never the JSON text as the answer.
    const nulls = parseStructuredOutput("answer", '{"responseType":"answer","content":null,"sections":null,"code":null}');
    expect(nulls).toBeNull();
  });
});

describe("parse helpers", () => {
  it("stripWrappingFence removes fences with or without a language tag", () => {
    expect(stripWrappingFence('```json\n{"a":1}\n```')).toBe('{"a":1}');
    expect(stripWrappingFence('```\n{"a":1}\n```')).toBe('{"a":1}');
    expect(stripWrappingFence('{"a":1}')).toBe('{"a":1}');
  });

  it("repairTrailingCommas fixes objects and arrays", () => {
    expect(repairTrailingCommas('{"a":[1,2,],}')).toBe('{"a":[1,2]}');
  });

  it("parseJsonLoose combines all repairs", () => {
    expect(parseJsonLoose('```json\n{"a":1,}\n```')).toEqual({ a: 1 });
    expect(parseJsonLoose("not json")).toBeNull();
  });
});

describe("parseStructuredOutput never yields raw JSON", () => {
  it("salvages the content of an envelope cut off by the output budget", () => {
    const cut =
      '{"responseType":"answer","title":"Pick","content":"B — the index is on email, so the planner can seek.\\nSecond line","sections":[{"title":"Wh';
    const parsed = parseStructuredOutput("answer", cut);
    expect(parsed?.content).toBe("B — the index is on email, so the planner can seek.\nSecond line");
    expect(parsed?.title).toBe("Pick");
    expect(parsed?.salvaged).toBe(true);
    expect(parsed?.responseType).toBe("answer");
  });

  it("salvages a fenced, cut-off envelope, takes the schema's response type and skips an incomplete title", () => {
    const cut = '```json\n{"responseType":"suggestion","content":"I led the migration","title":"Unfini';
    const parsed = parseStructuredOutput("suggested-response", cut);
    expect(parsed?.content).toBe("I led the migration");
    expect(parsed?.title).toBeUndefined();
    expect(parsed?.responseType).toBe("suggestion");
  });

  it("returns null for an envelope with nothing readable in it", () => {
    expect(parseStructuredOutput("answer", '{"responseType":"answer","title":"x","sections":[')).toBeNull();
    expect(parseStructuredOutput("answer", '{"responseType":"answer","title":"x","content":""}')).toBeNull();
    expect(parseStructuredOutput("answer", '{"responseType":"answer","content":null}')).toBeNull();
  });

  it("unwraps a double-encoded envelope — as the whole reply or inside content", () => {
    const inner = { responseType: "answer", content: "Yes — it is idempotent." };
    expect(parseStructuredOutput("answer", JSON.stringify(JSON.stringify(inner)))?.content).toBe(
      "Yes — it is idempotent.",
    );
    const wrapped = { responseType: "answer", title: "Idempotency", content: JSON.stringify(inner) };
    const parsed = parseStructuredOutput("answer", JSON.stringify(wrapped));
    expect(parsed?.content).toBe("Yes — it is idempotent.");
    expect(parsed?.salvaged).toBeUndefined();
  });

  it("salvages content that is itself a cut-off envelope", () => {
    const wrapped = { responseType: "answer", content: '{"responseType":"answer","content":"No — the cache is' };
    expect(parseStructuredOutput("answer", JSON.stringify(wrapped))).toMatchObject({
      content: "No — the cache is",
      salvaged: true,
    });
  });

  it("still passes prose that was never JSON through as a plain answer", () => {
    expect(parseStructuredOutput("answer", "B — the composite index covers the predicate.")).toEqual({
      responseType: "answer",
      content: "B — the composite index covers the predicate.",
    });
    expect(parseStructuredOutput("answer", "{not our envelope} but an answer")?.content).toBe(
      "{not our envelope} but an answer",
    );
  });
});

describe("spoken answers only ever come from content (AI-012)", () => {
  it.each(["suggested-response", "behavioral", "sales", "recruiting"] as const)(
    "never speaks the %s rationale sections when content is empty",
    (schemaId) => {
      const raw = JSON.stringify({
        responseType: "suggestion",
        content: "",
        sections: [{ title: "Why it works", content: "It mirrors the buyer's words." }],
      });
      expect(parseStructuredOutput(schemaId, raw)).toBeNull();
    },
  );

  it("offers no section a spoken answer could hide in", () => {
    for (const schemaId of SPOKEN_SCHEMAS) {
      for (const title of SECTION_TITLES[schemaId] ?? []) expect(title).not.toMatch(/^Suggested/);
    }
  });
});

describe("a readable answer survives a malformed optional field", () => {
  const SPOKEN = "I once worked with a stakeholder who pushed back on our timeline.";

  it("keeps the answer and reads sections sent as a title → text object", () => {
    const raw = JSON.stringify({
      content: SPOKEN,
      sections: { "Why it works": "It shows empathy.", "Key point": "Listen first." },
    });
    const parsed = parseStructuredOutput("suggested-response", raw);
    expect(parsed?.content).toBe(SPOKEN);
    expect(parsed?.sections).toEqual([
      { title: "Why it works", content: "It shows empathy." },
      { title: "Key point", content: "Listen first." },
    ]);
  });

  it("keeps the answer and reads sections sent as 'Title: text' strings", () => {
    const raw = JSON.stringify({
      content: SPOKEN,
      sections: ["Why it works: Uses the STAR method.", "A line without a title"],
    });
    const parsed = parseStructuredOutput("suggested-response", raw);
    expect(parsed?.content).toBe(SPOKEN);
    expect(parsed?.sections).toEqual([
      { title: "Why it works", content: "Uses the STAR method." },
      { title: "", content: "A line without a title" },
    ]);
  });

  it.each([
    ["sections as a string", { sections: "none" }],
    ["confidence as a word", { confidence: "high" }],
    ["a numeric title", { title: 42 }],
    ["citations as an object", { citations: { a: 1 } }],
    ["a non-string diagram", { diagram: ["x"] }],
    ["a non-string responseType", { responseType: 7 }],
  ])("keeps the answer with %s", (_label, extra) => {
    const parsed = parseStructuredOutput("suggested-response", JSON.stringify({ content: SPOKEN, ...extra }));
    expect(parsed?.content).toBe(SPOKEN);
    expect(parsed?.responseType).toBe("suggestion");
  });

  it("reads a numeric string confidence", () => {
    const parsed = parseStructuredOutput("answer", JSON.stringify({ content: "Canberra.", confidence: "0.9" }));
    expect(parsed?.confidence).toBe(0.9);
  });

  it("still yields nothing when content itself is not text", () => {
    expect(parseStructuredOutput("suggested-response", JSON.stringify({ content: 42 }))).toBeNull();
  });
});

describe("an envelope wrapped under one key", () => {
  it("unwraps a reply nested under the schema's name", () => {
    const raw = JSON.stringify({
      bluey_suggested_response: {
        content: "I'd start by listening.",
        sections: [{ title: "Key point", content: "Listen first." }],
      },
    });
    const parsed = parseStructuredOutput("suggested-response", raw);
    expect(parsed?.content).toBe("I'd start by listening.");
    expect(parsed?.sections).toEqual([{ title: "Key point", content: "Listen first." }]);
  });

  it("does not unwrap an object that is not an envelope", () => {
    expect(parseStructuredOutput("answer", JSON.stringify({ result: { value: 3 } }))?.content).toBe(
      '{"result":{"value":3}}',
    );
  });
});

describe("answers a model put somewhere unusual", () => {
  const SAID = "I'd start by listening to what they need.";

  it.each([
    ["an alias key", { answer: SAID }],
    ["another alias", { response: SAID, sections: [] }],
    ["content as a list of paragraphs", { content: ["I'd start by listening", "to what they need."] }],
    ["content as an object with text", { content: { text: SAID } }],
  ])("reads %s", (_label, body) => {
    const parsed = parseStructuredOutput("suggested-response", JSON.stringify(body));
    expect(parsed?.content.replace(/\s+/g, " ")).toBe(SAID);
  });

  it("reads an envelope wrapped in a one-element array", () => {
    expect(parseStructuredOutput("answer", JSON.stringify([{ content: "Canberra." }]))?.content).toBe("Canberra.");
  });

  it("finds the envelope after prose that itself contains a brace", () => {
    const raw = 'Here you go {as asked}: {"content": "Canberra."}';
    expect(parseStructuredOutput("answer", raw)?.content).toBe("Canberra.");
  });

  it("keeps the whole answer when a quote inside it was not escaped", () => {
    const raw = '{"responseType":"answer","content":"I told them "no" twice, then explained why.","confidence":0.9}';
    expect(parseStructuredOutput("answer", raw)?.content).toBe('I told them "no" twice, then explained why.');
  });

  it("keeps an answer whose content is itself JSON data", () => {
    const parsed = parseStructuredOutput("answer", JSON.stringify({ content: '{"title": "Config", "port": 8080}' }));
    expect(parsed?.content).toContain('"port": 8080');
  });
});
