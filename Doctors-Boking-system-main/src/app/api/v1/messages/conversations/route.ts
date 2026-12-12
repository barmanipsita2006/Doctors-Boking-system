import { api } from "@/server/middleware/handler";
import { ok } from "@/server/lib/response";
import { requireAuth } from "@/server/middleware/auth";
import { readJson } from "@/server/lib/http";
import { prisma } from "@/server/lib/prisma";
import { AppError } from "@/server/lib/errors";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/v1/messages/conversations — inbox. */
export const GET = api(async (req) => {
  const user = await requireAuth(req);

  const where: Prisma.ConversationWhereInput =
    user.role === "DOCTOR"
      ? { doctor: { userId: user.id } }
      : { patient: { userId: user.id } };

  const conversations = await prisma.conversation.findMany({
    where,
    orderBy: { lastMessageAt: "desc" },
    take: 50,
    include: {
      patient: { include: { user: { select: { fullName: true, avatarUrl: true } } } },
      doctor: {
        include: {
          user: { select: { fullName: true, avatarUrl: true } },
          specialization: { select: { name: true } },
        },
      },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  const withUnread = await Promise.all(
    conversations.map(async (c) => {
      const unread = await prisma.message.count({
        where: { conversationId: c.id, readAt: null, senderId: { not: user.id } },
      });
      return {
        id: c.id,
        lastMessage: c.messages[0] ?? null,
        unreadCount: unread,
        patient: { fullName: c.patient.user.fullName, avatarUrl: c.patient.user.avatarUrl },
        doctor: {
          fullName: c.doctor.user.fullName,
          avatarUrl: c.doctor.user.avatarUrl,
          specialization: c.doctor.specialization.name,
        },
        appointmentId: c.appointmentId,
        lastMessageAt: c.lastMessageAt,
      };
    })
  );

  return ok(withUnread);
});

/** POST /api/v1/messages/conversations — open (or reuse) a conversation. */
export const POST = api(async (req) => {
  const user = await requireAuth(req);
  const input = await readJson<{ doctorId?: string; appointmentId?: string }>(req);
  if (!input.doctorId && !input.appointmentId) {
    throw AppError.validation("doctorId or appointmentId is required");
  }

  const patient = await prisma.patient.findUnique({ where: { userId: user.id } });
  if (!patient) throw AppError.forbidden("Only patients can open conversations");

  let doctorId = input.doctorId;
  if (input.appointmentId) {
    const appointment = await prisma.appointment.findUnique({
      where: { id: input.appointmentId },
    });
    if (!appointment || appointment.patientId !== patient.id) throw AppError.forbidden();
    doctorId = appointment.doctorId;
  }
  if (!doctorId) throw AppError.validation("doctorId is required");

  const doctor = await prisma.doctor.findUnique({ where: { id: doctorId } });
  if (!doctor) throw AppError.notFound("Doctor not found");

  const existing = await prisma.conversation.findFirst({
    where: { patientId: patient.id, doctorId },
  });
  if (existing) return ok(existing, "Conversation exists");

  const created = await prisma.conversation.create({
    data: { patientId: patient.id, doctorId, appointmentId: input.appointmentId },
  });
  return ok(created, "Conversation created", 201);
});
