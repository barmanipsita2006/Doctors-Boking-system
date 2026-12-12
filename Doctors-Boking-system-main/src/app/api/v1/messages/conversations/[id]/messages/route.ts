import { sendMessageSchema } from "@mediai/validation";
import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { validate } from "@/server/middleware/validate";
import { param, readJson } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { AppError } from "@/server/lib/errors";
import { publish } from "@/server/realtime/hub";
import { notify } from "@/server/services/notification.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Participants only (§28) — enforced on every read/write. */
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

/** GET /api/v1/messages/conversations/:id/messages?before=&limit= */
export const GET = api(async (req, ctx) => {
  const user = await requireAuth(req);
  const conversationId = await param(ctx, "id");
  await assertParticipant(conversationId, user.id);

  const sp = req.nextUrl.searchParams;
  const before = sp.get("before") ?? undefined;
  const limit = Math.min(Number(sp.get("limit") ?? 50), 100);

  const messages = await prisma.message.findMany({
    where: {
      conversationId,
      ...(before ? { createdAt: { lt: new Date(before) } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: { sender: { select: { id: true, fullName: true, avatarUrl: true } } },
  });

  // Mark the other side's messages as read.
  await prisma.message.updateMany({
    where: { conversationId, readAt: null, senderId: { not: user.id } },
    data: { readAt: new Date() },
  });

  return ok(messages.reverse());
});

/** POST /api/v1/messages/conversations/:id/messages */
export const POST = api(async (req, ctx) => {
  const user = await requireAuth(req);
  const conversationId = await param(ctx, "id");
  const convo = await assertParticipant(conversationId, user.id);
  const { body } = validate(sendMessageSchema, await readJson(req));

  const message = await prisma.$transaction(async (tx) => {
    const row = await tx.message.create({
      data: {
        conversationId: convo.id,
        senderId: user.id,
        body,
      },
      include: { sender: { select: { id: true, fullName: true, avatarUrl: true } } },
    });
    await tx.conversation.update({
      where: { id: convo.id },
      data: { lastMessageAt: new Date() },
    });
    return row;
  });

  // Fan out over both participants' SSE streams (the Socket.IO room equivalent).
  publish(convo.patient.userId, "message", { ...message, conversationId: convo.id });
  publish(convo.doctor.userId, "message", { ...message, conversationId: convo.id });

  // In-app notification for the other participant.
  const recipientId =
    user.id === convo.patient.userId ? convo.doctor.userId : convo.patient.userId;
  await notify({
    userId: recipientId,
    type: "DOCTOR_MESSAGE",
    title: "New message",
    body: message.body.slice(0, 120),
    data: { conversationId: convo.id },
  });

  return ok(message, "Message sent", 201);
});
