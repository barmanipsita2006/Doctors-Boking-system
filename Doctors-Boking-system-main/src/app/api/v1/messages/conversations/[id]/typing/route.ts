import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { param, readJson } from "@/server/lib/http";
import { z } from "zod";
import { prisma } from "@/server/lib/prisma";
import { publish } from "@/server/realtime/hub";
import { AppError } from "@/server/lib/errors";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const typingSchema = z.object({ isTyping: z.boolean() });

async function assertParticipant(conversationId: string, userId: string) {
  const convo = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { patient: { select: { userId: true } }, doctor: { select: { userId: true } } },
  });
  if (!convo) throw AppError.notFound("Conversation not found");
  if (convo.patient.userId !== userId && convo.doctor.userId !== userId) {
    throw AppError.forbidden();
  }
  return convo;
}

/**
 * POST /api/v1/messages/conversations/:id/typing
 *
 * SSE is one-way, so the old Socket.IO `typing` socket event becomes this tiny
 * fire-and-forget POST; the hub forwards it to the *other* participant only.
 */
export const POST = api(async (req, ctx) => {
  const user = await requireAuth(req);
  const conversationId = await param(ctx, "id");
  const convo = await assertParticipant(conversationId, user.id);
  const { isTyping } = validate(typingSchema, await readJson(req));

  const recipientId =
    user.id === convo.patient.userId ? convo.doctor.userId : convo.patient.userId;
  publish(recipientId, "typing", { conversationId: convo.id, isTyping, userId: user.id });

  return ok(null, "Typing state relayed");
});
