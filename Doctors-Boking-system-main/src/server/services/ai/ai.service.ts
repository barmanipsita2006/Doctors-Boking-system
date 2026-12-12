import { randomUUID } from "crypto";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../lib/errors";
import { logger } from "../../lib/logger";
import { getAIProvider, detectEmergencyLanguage, type ChatMessage } from "./providers";
import { tools } from "./tools";
import { searchDoctors } from "../doctor.service";
import { dateToIsoDate, formatIst } from "../../lib/time";
import type { AiSearchParams, AIRequestFeatureType } from "@mediai/shared-types";

const SYSTEM_PROMPT = `You are MediAI Assistant, the in-app healthcare helper for MediAI (India).

Rules you must never break:
- You are NOT a doctor and never diagnose, prescribe, or change medication.
- Never invent doctors, fees, availability, appointments, or medical facts.
- For booking and availability, only use the tools provided (they read the real database).
- If symptoms suggest an emergency (chest pain, breathing difficulty, unconsciousness, stroke signs, heavy bleeding, suicidal thoughts), immediately advise calling 112 / visiting the nearest emergency department.
- Prefer short, clear answers. Use plain language, avoid jargon; explain medical terms simply.
- When you recommend actions like booking, ask for explicit confirmation first.
- You may help prepare questions for a doctor, explain appointment flows, and explain uploaded document summaries — clearly framed as information, not diagnosis.`;

/** Observability (§52): metadata only, never the medical conversation itself. */
async function logAiRequest(params: {
  userId: string | null;
  feature: AIRequestFeatureType;
  latencyMs: number;
  model: string;
  provider: string;
  promptTokens?: number;
  completionTokens?: number;
  toolCalls: number;
  success: boolean;
  errorCode?: string;
}): Promise<void> {
  try {
    await prisma.aIRequestLog.create({
      data: {
        requestId: randomUUID(),
        userId: params.userId,
        feature: params.feature,
        model: params.model,
        provider: params.provider,
        latencyMs: params.latencyMs,
        promptTokens: params.promptTokens,
        completionTokens: params.completionTokens,
        toolCalls: params.toolCalls,
        success: params.success,
        errorCode: params.errorCode,
      },
    });
  } catch (err) {
    logger.error({ err }, "failed to record AI request log");
  }
}

// ── Chat assistant (§5.1) ──

export async function assistantChat(input: {
  userId: string;
  role: string;
  conversationId?: string;
  message: string;
}): Promise<{
  conversationId: string;
  reply: string;
  emergency: boolean;
  sources?: { doctors?: unknown[] };
}> {
  const started = Date.now();
  const provider = getAIProvider();
  const emergency = detectEmergencyLanguage(input.message);
  let toolCalls = 0;

  // Conversation persistence
  let conversationId = input.conversationId;
  if (conversationId) {
    const existing = await prisma.aIConversation.findFirst({
      where: { id: conversationId, userId: input.userId },
    });
    if (!existing) throw AppError.notFound("Conversation not found");
  } else {
    const created = await prisma.aIConversation.create({
      data: { userId: input.userId, title: input.message.slice(0, 60) },
    });
    conversationId = created.id;
  }

  await prisma.aIMessage.create({
    data: { conversationId, role: "user", content: input.message },
  });

  const history = await prisma.aIMessage.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take: 12,
  });

  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    ...history
      .reverse()
      .slice(0, -1) // exclude the message we just inserted (it is re-added below)
      .map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
    { role: "user", content: input.message },
  ];

  // If the user is looking for a doctor, fetch REAL data before answering.
  let sources: { doctors?: unknown[] } | undefined;
  const wantsDoctors = /find|doctor|specialist|book|appointment|near|available/i.test(input.message);
  if (wantsDoctors && !emergency) {
    try {
      const params = await appointmentSearchParams(input.message);
      const doctorRows = await tools.searchDoctors.execute(
        {
          specialty: params.specialty,
          location: params.location,
          maxFee: params.maxFee,
          mode: params.mode,
          limit: 5,
        },
        { userId: input.userId, role: input.role }
      );
      toolCalls += 1;
      if (Array.isArray(doctorRows) && doctorRows.length > 0) {
        sources = { doctors: doctorRows };
        messages.push({
          role: "system",
          content: `Live database results (use these, never invent others): ${JSON.stringify(
            doctorRows
          )}`,
        });
      } else {
        messages.push({
          role: "system",
          content:
            "The live doctor search returned no matching verified doctors. Say clearly that no matches were found for the requested location and filters. Do not say the database or live search is unavailable. Suggest broadening the location, specialty, or consultation mode.",
        });
      }
    } catch (err) {
      logger.warn({ err }, "AI doctor lookup failed");
    }
  }

  if (/my (appointments|bookings)|upcoming appointments?/i.test(input.message) && !emergency) {
    try {
      const appointments = await tools.getPatientAppointments.execute(
        {},
        { userId: input.userId, role: input.role }
      );
      toolCalls += 1;
      messages.push({
        role: "system",
        content: `Live appointment data (use this data only): ${JSON.stringify(appointments)}`,
      });
    } catch (err) {
      logger.warn({ err }, "AI appointment lookup failed");
    }
  }

  try {
    const result = await provider.generateResponse({ messages });
    await prisma.aIMessage.create({
      data: { conversationId, role: "assistant", content: result.content },
    });
    await prisma.aIConversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    await logAiRequest({
      userId: input.userId,
      feature: "ASSISTANT",
      latencyMs: Date.now() - started,
      model: result.model,
      provider: result.provider,
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
      toolCalls,
      success: true,
    });

    return { conversationId, reply: result.content, emergency, sources };
  } catch {
    await logAiRequest({
      userId: input.userId,
      feature: "ASSISTANT",
      latencyMs: Date.now() - started,
      model: provider.model,
      provider: provider.name,
      toolCalls,
      success: false,
      errorCode: "PROVIDER_ERROR",
    });
    throw new AppError(502, "AI_PROVIDER_ERROR", "The AI assistant is unavailable right now");
  }
}

export async function listAiConversations(userId: string) {
  return prisma.aIConversation.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: 30,
    select: { id: true, title: true, updatedAt: true, createdAt: true },
  });
}

export async function getAiConversation(userId: string, conversationId: string) {
  const conversation = await prisma.aIConversation.findFirst({
    where: { id: conversationId, userId },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
  if (!conversation) throw AppError.notFound("Conversation not found");
  return conversation;
}

export async function deleteAiConversation(userId: string, conversationId: string) {
  const result = await prisma.aIConversation.deleteMany({
    where: { id: conversationId, userId },
  });
  if (result.count === 0) throw AppError.notFound("Conversation not found");
}

// ── Structured appointment search (§7) ──

export async function appointmentSearchParams(text: string): Promise<AiSearchParams> {
  const provider = getAIProvider();
  const started = Date.now();

  try {
    const params = await provider.generateStructuredOutput<AiSearchParams>({
      messages: [
        { role: "system", content: "You convert a patient's free-text request into appointment search parameters." },
        { role: "user", content: text },
      ],
      schemaHint:
        '{"specialty": string, "location": string, "date": "YYYY-MM-DD or empty", "timeRange": string, "maxFee": number|null, "mode": "any"|"IN_PERSON"|"VIDEO"|"AUDIO"|"CHAT"}',
    });

    await logAiRequest({
      userId: null,
      feature: "APPOINTMENT_SEARCH",
      latencyMs: Date.now() - started,
      model: provider.model,
      provider: provider.name,
      toolCalls: 1,
      success: true,
    });

    return {
      specialty: params.specialty ?? "",
      location: params.location ?? "",
      date: params.date ?? "",
      timeRange: params.timeRange ?? "",
      maxFee: params.maxFee ?? null,
      mode: params.mode ?? "any",
    };
  } catch (err) {
    logger.error({ err }, "appointment search parsing failed");
    return { specialty: "", location: "", date: "", timeRange: "", maxFee: null, mode: "any" };
  }
}

/** Runs the parsed parameters against the REAL search API. */
export async function appointmentSearch(text: string) {
  const params = await appointmentSearchParams(text);
  const results = await searchDoctors({
    specialization: params.specialty || undefined,
    location: params.location || undefined,
    maxFee: params.maxFee ?? undefined,
    consultationType: params.mode !== "any" ? (params.mode as never) : undefined,
    sort: params.date ? "availability" : "relevance",
    page: 1,
    limit: 10,
  });
  return { params, results };
}

// ── Doctor recommendation (§6) ──

export async function recommendDoctors(input: {
  userId: string;
  specialty?: string;
  symptoms?: string;
  location?: string;
  mode?: "IN_PERSON" | "VIDEO" | "AUDIO" | "CHAT";
  maxFee?: number;
  language?: string;
  limit?: number;
}) {
  const provider = getAIProvider();
  const started = Date.now();

  const hints = await provider.generateStructuredOutput<{
    specialty?: string;
    reasoning?: string;
    confidence?: number;
  }>({
    messages: [
      {
        role: "system",
        content:
          "You map a patient's needs to a medical specialty and a short user-facing reason. Never diagnose.",
      },
      {
        role: "user",
        content: JSON.stringify({
          selectedSpecialty: input.specialty ?? "",
          symptoms: input.symptoms ?? "",
          location: input.location ?? "",
          language: input.language ?? "",
        }),
      },
    ],
    schemaHint: '{"specialty": string, "reasoning": string, "confidence": number (0..1)}',
  });

  const specialty = hints.specialty || input.specialty || "General Physician";

  // Real database candidates — the AI only ranks/explains.
  const candidates = await searchDoctors({
    specialization: specialty,
    location: input.location,
    maxFee: input.maxFee,
    language: input.language,
    consultationType: input.mode,
    sort: "rating",
    page: 1,
    limit: input.limit ?? 5,
  });

  await logAiRequest({
    userId: input.userId,
    feature: "DOCTOR_RECOMMENDATION",
    latencyMs: Date.now() - started,
    model: provider.model,
    provider: provider.name,
    toolCalls: 1,
    success: true,
  });

  return {
    recommendedDoctors: candidates.data,
    reasoning:
      hints.reasoning ||
      "Matched your selected specialty and preferences against verified doctors in our database.",
    specialty,
    confidence: Math.max(0, Math.min(1, hints.confidence ?? 0.5)),
    note: "Suggestions are based on your stated preferences — not a medical diagnosis.",
  };
}

// ── Appointment summary (§8) ──

export async function summarizeAppointment(appointmentId: string, userId: string, role: string) {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      doctor: { include: { user: { select: { fullName: true } } } },
      patient: { include: { user: { select: { fullName: true } } } },
      prescription: { include: { medicines: true } },
    },
  });
  if (!appointment) throw AppError.notFound("Appointment not found");
  const isParticipant =
    appointment.patient.userId === userId || appointment.doctor.userId === userId || role === "ADMIN";
  if (!isParticipant) throw AppError.forbidden();

  const date = dateToIsoDate(appointment.date);

  // Built strictly from stored fields — nothing is invented.
  const facts = {
    reason: appointment.reason ?? "(not recorded)",
    doctor: appointment.doctor.user.fullName,
    date: formatIst(date, appointment.startTime),
    notes: appointment.doctorNotes ?? "(no doctor notes recorded)",
    prescription: appointment.prescription
      ? appointment.prescription.medicines
          .map(
            (m) =>
              `${m.medicine} — ${m.dosage}, ${m.frequency}, for ${m.duration}${m.instructions ? ` (${m.instructions})` : ""}`
          )
          .join("\n")
      : "(no prescription recorded)",
    followUp: appointment.prescription?.followUp ?? "(no follow-up instructions recorded)",
  };

  const provider = getAIProvider();
  const started = Date.now();
  let summary: string;
  try {
    const result = await provider.generateResponse({
      messages: [
        {
          role: "system",
          content:
            "Summarize the visit note for the patient in plain, supportive language. Use ONLY the provided facts. Output the template with sections: Appointment Summary / Reason for Visit / Doctor / Date / Key Notes / Prescription / Follow-up. If a field says 'not recorded', keep it as is.",
        },
        { role: "user", content: JSON.stringify(facts) },
      ],
    });
    summary = result.content;
    await logAiRequest({
      userId,
      feature: "APPOINTMENT_SUMMARY",
      latencyMs: Date.now() - started,
      model: result.model,
      provider: result.provider,
      toolCalls: 0,
      success: true,
    });
  } catch {
    // Deterministic fallback built from the same facts.
    summary = `Appointment Summary
-------------------
Reason for Visit: ${facts.reason}
Doctor: Dr. ${facts.doctor}
Date: ${facts.date}

Key Notes:
${facts.notes}

Prescription:
${facts.prescription}

Follow-up:
${facts.followUp}`;
    await logAiRequest({
      userId,
      feature: "APPOINTMENT_SUMMARY",
      latencyMs: Date.now() - started,
      model: provider.model,
      provider: provider.name,
      toolCalls: 0,
      success: false,
      errorCode: "PROVIDER_FALLBACK",
    });
  }

  return { summary, facts };
}

// ── Medical document summary (§9) ──

export async function summarizeDocument(input: {
  documentId: string;
  userId: string;
  fileName: string;
  mimeType: string;
  extractedText: string | null;
}): Promise<string> {
  const provider = getAIProvider();
  const started = Date.now();

  if (!input.extractedText) {
    await logAiRequest({
      userId: input.userId,
      feature: "DOCUMENT_SUMMARY",
      latencyMs: Date.now() - started,
      model: provider.model,
      provider: provider.name,
      toolCalls: 0,
      success: false,
      errorCode: "NO_EXTRACTED_TEXT",
    });
    // Honest degradation — never fabricate report values (§51/§107).
    return `Document: ${input.fileName}

Summary:
This file is stored securely, but its text has not been extracted yet, so I cannot summarise its contents without guessing — and I won't invent values.

What you can do:
• Open the file and share specific values with your doctor.
• Enable a document-text extraction pipeline (OCR/PDF text) to generate a summarised version.
• Bring the original report to your appointment.

Important values: (unavailable — not extracted)
Questions you may ask your doctor: What do these results mean for me? Do I need any follow-up tests?`;
  }

  const result = await provider.generateResponse({
    messages: [
      {
        role: "system",
        content:
          "You explain a medical document in simple language. Use ONLY the provided text. Never invent values. Include: Document Type / Summary / Important Values (quote exactly what appears) / Questions you may ask your doctor. Add a clear disclaimer that this is not a diagnosis.",
      },
      { role: "user", content: `File: ${input.fileName}\n\n${input.extractedText.slice(0, 6000)}` },
    ],
  });

  await logAiRequest({
    userId: input.userId,
    feature: "DOCUMENT_SUMMARY",
    latencyMs: Date.now() - started,
    model: result.model,
    provider: result.provider,
    toolCalls: 0,
    success: true,
  });

  return result.content;
}

// ── AI monitoring for admin (§53) ──

export async function aiUsageStats() {
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const [total, today, avg, errors, byFeature, byModel] = await Promise.all([
    prisma.aIRequestLog.count(),
    prisma.aIRequestLog.count({ where: { createdAt: { gte: startOfDay } } }),
    prisma.aIRequestLog.aggregate({ _avg: { latencyMs: true } }),
    prisma.aIRequestLog.count({ where: { success: false } }),
    prisma.aIRequestLog.groupBy({ by: ["feature"], _count: { _all: true }, orderBy: { _count: { feature: "desc" } } }),
    prisma.aIRequestLog.groupBy({ by: ["model"], _count: { _all: true }, _sum: { promptTokens: true, completionTokens: true } }),
  ]);

  const tokens = await prisma.aIRequestLog.aggregate({
    _sum: { promptTokens: true, completionTokens: true },
  });

  return {
    totalRequests: total,
    requestsToday: today,
    avgResponseMs: Math.round(avg._avg.latencyMs ?? 0),
    errors,
    popularFeatures: byFeature.map((f) => ({ feature: f.feature, count: f._count._all })),
    modelUsage: byModel.map((m) => ({
      model: m.model,
      requests: m._count._all,
      promptTokens: m._sum.promptTokens ?? 0,
      completionTokens: m._sum.completionTokens ?? 0,
    })),
    tokenUsage: {
      prompt: tokens._sum.promptTokens ?? 0,
      completion: tokens._sum.completionTokens ?? 0,
    },
  };
}
