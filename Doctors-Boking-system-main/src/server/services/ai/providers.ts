import { env } from "../../config/env";
import { logger } from "../../lib/logger";

/**
 * AI provider abstraction (§4/§100).
 * Business logic depends only on this interface, so switching
 * openai ↔ openrouter ↔ ollama ↔ mock is a config change.
 */

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  name?: string;
}

export interface AIProviderResult {
  content: string;
  model: string;
  provider: string;
  promptTokens?: number;
  completionTokens?: number;
}

export interface AIProvider {
  readonly name: string;
  readonly model: string;
  /** Deterministic JSON extraction for structured tasks (§7). */
  generateStructuredOutput<T>(params: {
    messages: ChatMessage[];
    schemaHint: string;
    temperature?: number;
  }): Promise<T>;
  /** Free-form completion used by the assistant (§5.1). */
  generateResponse(params: {
    messages: ChatMessage[];
    temperature?: number;
  }): Promise<AIProviderResult>;
  /** Streaming completion. Adapters may yield a single full chunk. */
  streamText(params: {
    messages: ChatMessage[];
    temperature?: number;
  }): AsyncIterable<string>;
}

async function* streamFromResponse(
  provider: Pick<AIProvider, "generateResponse">,
  params: { messages: ChatMessage[]; temperature?: number }
): AsyncIterable<string> {
  const result = await provider.generateResponse(params);
  yield result.content;
}

const TIMEOUT_MS = 45_000;

async function postJson(url: string, body: unknown, headers: Record<string, string>) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`AI provider returned ${res.status}: ${text.slice(0, 300)}`);
    }
    return (await res.json()) as Record<string, unknown>;
  } finally {
    clearTimeout(timeout);
  }
}

/** Shared HTTP adapter for any OpenAI-compatible endpoint. */
class OpenAICompatibleProvider implements AIProvider {
  readonly name: string;
  readonly model: string;
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(name: "openai" | "openrouter", baseUrl: string, apiKey: string, model: string) {
    this.name = name;
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.apiKey = apiKey;
    this.model = model || "gpt-4o-mini";
  }

  private headers(): Record<string, string> {
    const headers: Record<string, string> = { Authorization: `Bearer ${this.apiKey}` };
    if (this.name === "openrouter") {
      headers["HTTP-Referer"] = env.clientUrl;
      headers["X-Title"] = "MediAI";
    }
    return headers;
  }

  private async chat(messages: ChatMessage[], temperature: number, jsonMode = false) {
    return postJson(
      `${this.baseUrl}/chat/completions`,
      {
        model: this.model,
        messages,
        temperature,
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      },
      this.headers()
    );
  }

  async generateResponse(params: { messages: ChatMessage[]; temperature?: number }): Promise<AIProviderResult> {
    const { messages, temperature = 0.4 } = params;
    const data = await this.chat(messages, temperature);
    const choice = data.choices as Array<{ message?: { content?: string } }>;
    const usage = data.usage as { prompt_tokens?: number; completion_tokens?: number } | undefined;
    return {
      content: choice?.[0]?.message?.content ?? "",
      model: this.model,
      provider: this.name,
      promptTokens: usage?.prompt_tokens,
      completionTokens: usage?.completion_tokens,
    };
  }

  async generateStructuredOutput<T>({
    messages,
    schemaHint,
    temperature = 0,
  }: {
    messages: ChatMessage[];
    schemaHint: string;
    temperature?: number;
  }): Promise<T> {
    const data = await this.chat(
      [
        ...messages,
        {
          role: "system",
          content: `Return ONLY valid JSON matching this hint, no prose, no markdown fences: ${schemaHint}`,
        },
      ],
      temperature,
      true
    );
    const choice = data.choices as Array<{ message?: { content?: string } }>;
    const raw = choice?.[0]?.message?.content ?? "{}";
    return parseJsonLoose<T>(raw);
  }

  streamText(params: { messages: ChatMessage[]; temperature?: number }): AsyncIterable<string> {
    return streamFromResponse(this, params);
  }
}

class GeminiProvider implements AIProvider {
  readonly name = "gemini";
  readonly model: string;
  private readonly apiKey: string;

  constructor(apiKey: string, model: string) {
    this.apiKey = apiKey;
    this.model = model || "gemini-2.5-flash";
  }

  private async generate(messages: ChatMessage[], temperature: number, jsonMode = false) {
    const system = messages.find((message) => message.role === "system")?.content;
    const contents = messages
      .filter((message) => message.role !== "system")
      .map((message) => ({
        role: message.role === "assistant" ? "model" : "user",
        parts: [{ text: message.content }],
      }));

    return postJson(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`,
      {
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        contents,
        generationConfig: {
          temperature,
          ...(jsonMode ? { responseMimeType: "application/json" } : {}),
        },
      },
      {}
    );
  }

  async generateResponse(params: { messages: ChatMessage[]; temperature?: number }): Promise<AIProviderResult> {
    const { messages, temperature = 0.4 } = params;
    const data = await this.generate(messages, temperature);
    const candidate = (data.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined)?.[0];
    const usage = data.usageMetadata as { promptTokenCount?: number; candidatesTokenCount?: number } | undefined;
    return {
      content: candidate?.content?.parts?.map((part) => part.text ?? "").join("") ?? "",
      model: this.model,
      provider: this.name,
      promptTokens: usage?.promptTokenCount,
      completionTokens: usage?.candidatesTokenCount,
    };
  }

  async generateStructuredOutput<T>({
    messages,
    schemaHint,
    temperature = 0,
  }: {
    messages: ChatMessage[];
    schemaHint: string;
    temperature?: number;
  }): Promise<T> {
    const data = await this.generate(
      [...messages, { role: "system", content: `Return only valid JSON matching this hint: ${schemaHint}` }],
      temperature,
      true
    );
    const candidate = (data.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined)?.[0];
    return parseJsonLoose<T>(candidate?.content?.parts?.map((part) => part.text ?? "").join("") ?? "{}");
  }

  streamText(params: { messages: ChatMessage[]; temperature?: number }): AsyncIterable<string> {
    return streamFromResponse(this, params);
  }
}

class OllamaProvider implements AIProvider {
  readonly name = "ollama";
  readonly model: string;
  private readonly baseUrl: string;

  constructor(baseUrl: string, model: string) {
    this.baseUrl = (baseUrl || "http://localhost:11434").replace(/\/$/, "");
    this.model = model || "llama3.2";
  }

  private async chat(messages: ChatMessage[], temperature: number, format?: "json") {
    return postJson(
      `${this.baseUrl}/api/chat`,
      { model: this.model, messages, stream: false, options: { temperature }, ...(format ? { format } : {}) },
      {}
    );
  }

  async generateResponse(params: { messages: ChatMessage[]; temperature?: number }): Promise<AIProviderResult> {
    const { messages, temperature = 0.4 } = params;
    const data = await this.chat(messages, temperature);
    const message = data.message as { content?: string } | undefined;
    return {
      content: message?.content ?? "",
      model: this.model,
      provider: this.name,
      promptTokens: data.prompt_eval_count as number | undefined,
      completionTokens: data.eval_count as number | undefined,
    };
  }

  async generateStructuredOutput<T>(params: { messages: ChatMessage[]; schemaHint: string; temperature?: number }): Promise<T> {
    const data = await this.chat(
      [...params.messages, { role: "system", content: `Return ONLY JSON: ${params.schemaHint}` }],
      0,
      "json"
    );
    const message = data.message as { content?: string } | undefined;
    return parseJsonLoose<T>(message?.content ?? "{}");
  }

  streamText(params: { messages: ChatMessage[]; temperature?: number }): AsyncIterable<string> {
    return streamFromResponse(this, params);
  }
}

/**
 * Mock provider — DEVELOPMENT ONLY.
 * Never invents doctors, availability or medical facts: it produces safe,
 * honest text and lets the service layer query the real database.
 */
class MockProvider implements AIProvider {
  readonly name = "mock";
  readonly model = "mediai-mock-rules";

  async generateResponse(params: { messages: ChatMessage[]; temperature?: number }): Promise<AIProviderResult> {
    const { messages } = params;
    const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
    const emergency = detectEmergencyLanguage(lastUser);

    const content = emergency
      ? "⚠️ What you describe could be an emergency. Please call **112** (India) or go to the nearest emergency department now — do not wait for an online reply. I can help with booking afterwards."
      : `I'm the MediAI Assistant running in **demo mode** (no external AI model is configured).\n\nI can help you:\n• find the right specialist for what you're experiencing\n• explain appointment, payment or prescription flows in plain language\n• prepare questions for your doctor\n• understand a uploaded report — without diagnosing\n\nYou said: "${lastUser.slice(0, 200)}"\n\nTo enable full replies, set \`AI_PROVIDER=openai\`, \`openrouter\`, \`gemini\`, or \`ollama\`, then configure the provider key in your environment.\n\n_I never replace a doctor. For diagnosis or treatment, please consult a physician._`;

    return { content, model: this.model, provider: this.name };
  }

  async generateStructuredOutput<T>(params: { messages: ChatMessage[]; schemaHint: string; temperature?: number }): Promise<T> {
    const { messages, schemaHint } = params;
    const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
    return parseJsonLoose<T>(extractStructuredFromText(lastUser, schemaHint));
  }

  streamText(params: { messages: ChatMessage[]; temperature?: number }): AsyncIterable<string> {
    return streamFromResponse(this, params);
  }
}

// ── helpers ──

function parseJsonLoose<T>(raw: string): T {
  const cleaned = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      } catch {
        /* fall through */
      }
    }
    logger.warn({ raw: cleaned.slice(0, 200) }, "AI structured output was not valid JSON");
    return {} as T;
  }
}

export function detectEmergencyLanguage(text: string): boolean {
  const emergencyTerms = [
    "chest pain", "can't breathe", "cannot breathe", "unconscious", "seizure",
    "stroke", "suicide", "overdose", "bleeding heavily", "heart attack",
    "severe head injury", "choking", "collapsed",
  ];
  const lower = text.toLowerCase();
  return emergencyTerms.some((t) => lower.includes(t));
}

const SPECIALTY_HINTS: Record<string, string[]> = {
  Dermatologist: ["skin", "rash", "acne", "hair", "eczema", "dermat"],
  Cardiologist: ["heart", "chest", "bp", "blood pressure", "cardio"],
  Neurologist: ["brain", "migraine", "headache", "nerve", "seizure", "memory"],
  Orthopedic: ["bone", "joint", "knee", "back pain", "fracture", "ortho", "shoulder"],
  Pediatrician: ["child", "kid", "baby", "infant", "pediatric"],
  Gynecologist: ["women", "pregnancy", "gynec", "period"],
  "ENT Specialist": ["ear", "nose", "throat", "tonsil", "ent"],
  Dentist: ["tooth", "teeth", "dental", "gum", "cavity"],
  Psychiatrist: ["anxiety", "depression", "mental", "stress", "sleep", "psychiatr"],
  "General Physician": ["fever", "cold", "cough", "general", "checkup", "weakness"],
};

/**
 * Rule-based structured extraction used by the MOCK provider only.
 * Real providers return JSON from the model; both paths then hit the same
 * database search — no availability is ever invented.
 */
function extractStructuredFromText(text: string, schemaHint: string): string {
  const lower = text.toLowerCase();

  if (schemaHint.includes('"operation"') || schemaHint.includes("AnalyticsOperation")) {
    const period = lower.includes("last month")
      ? "last_month"
      : lower.includes("this month")
        ? "this_month"
        : lower.includes("week")
          ? "last_7_days"
          : "last_30_days";
    const operation = lower.includes("cancel")
      ? "cancelled_count"
      : lower.includes("revenue") || lower.includes("earning")
        ? "revenue_total"
        : lower.includes("no-show") || lower.includes("no show") || lower.includes("missed")
          ? "no_show_analysis"
          : lower.includes("specialty") || lower.includes("specialt")
            ? "specialty_volume"
            : lower.includes("rate")
              ? "cancellation_rate"
              : "appointment_volume";
    return JSON.stringify({ operation, period });
  }

  if (schemaHint.includes("recommendedDoctors") || schemaHint.includes("confidence")) {
    const specialty = matchSpecialty(lower);
    return JSON.stringify({
      specialty: specialty ?? "General Physician",
      reasoning: "Matched your description to a specialty; real doctor data is fetched from the database next.",
      confidence: specialty ? 0.75 : 0.4,
      recommendedDoctors: [],
    });
  }

  // Appointment search params (§7)
  const specialty = matchSpecialty(lower);
  const location =
    ["kolkata", "delhi", "mumbai", "bengaluru", "chennai", "hyderabad", "pune", "ahmedabad"].find((c) =>
      lower.includes(c)
    ) ?? "";
  const feeMatch = lower.match(/(?:under|below|max|within)\s*(?:₹|rs\.?|inr)?\s*(\d{2,6})/);
  const budgetMatch = lower.match(/(?:₹|rs\.?)\s*(\d{2,6})/);
  const dayMatch = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].find((d) =>
    lower.includes(d)
  );
  const evening = /evening|night|pm|after\s*\d/.test(lower);
  const morning = /morning|am|before\s*\d/.test(lower);

  return JSON.stringify({
    specialty: specialty ?? "",
    location,
    date: "",
    timeRange: dayMatch ? `${dayMatch} ${evening ? "evening" : morning ? "morning" : ""}`.trim() : "",
    maxFee: feeMatch ? Number(feeMatch[1]) : budgetMatch ? Number(budgetMatch[1]) : null,
    mode: /online|video|consult from home/.test(lower)
      ? "VIDEO"
      : /clinic|in[- ]person|near me|visit/.test(lower)
        ? "IN_PERSON"
        : "any",
  });
}

function matchSpecialty(lower: string): string | null {
  for (const [specialty, hints] of Object.entries(SPECIALTY_HINTS)) {
    if (hints.some((h) => lower.includes(h))) return specialty;
  }
  return null;
}

// ── factory ──

export function createAIProvider(): AIProvider {
  const { provider, apiKey, baseUrl, model } = env.ai;

  if (provider === "mock") return new MockProvider();

  if (provider === "ollama") {
    return new OllamaProvider(baseUrl, model);
  }

  if (provider === "gemini") {
    if (!env.ai.geminiApiKey) {
      logger.warn("AI_PROVIDER=gemini but GEMINI_API_KEY missing — using mock provider");
      return new MockProvider();
    }
    return new GeminiProvider(env.ai.geminiApiKey, model);
  }

  if (provider === "openrouter") {
    if (!apiKey) {
      logger.warn("AI_PROVIDER=openrouter but AI_API_KEY missing — using mock provider");
      return new MockProvider();
    }
    return new OpenAICompatibleProvider(
      "openrouter",
      baseUrl || "https://openrouter.ai/api/v1",
      apiKey,
      model
    );
  }

  // openai (default)
  if (!apiKey) {
    logger.warn("AI_PROVIDER=openai but AI_API_KEY missing — using mock provider");
    return new MockProvider();
  }
  return new OpenAICompatibleProvider(
    "openai",
    baseUrl || "https://api.openai.com/v1",
    apiKey,
    model
  );
}

let singleton: AIProvider | null = null;
export function getAIProvider(): AIProvider {
  if (!singleton) singleton = createAIProvider();
  return singleton;
}
