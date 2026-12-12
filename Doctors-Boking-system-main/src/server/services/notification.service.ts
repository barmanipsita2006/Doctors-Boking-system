import type { NotificationType, Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { sendEmail } from "./email.service";
import { logger } from "../lib/logger";
import { publish } from "../realtime/hub";

/**
 * Notification service — in-app always, email best-effort.
 * In-app delivery is pushed over the user's SSE stream (`/api/v1/stream`).
 */
export async function notify(params: {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data?: Prisma.InputJsonValue;
  email?: { template: Parameters<typeof sendEmail>[0]["template"]; data: Record<string, string> };
}): Promise<void> {
  try {
    const notification = await prisma.notification.create({
      data: {
        userId: params.userId,
        type: params.type,
        title: params.title,
        body: params.body,
        data: params.data ? (params.data as never) : undefined,
      },
    });

    publish(params.userId, "notification", notification);

    if (params.email) {
      const user = await prisma.user.findUnique({
        where: { id: params.userId },
        select: { email: true },
      });
      if (user) {
        void sendEmail({ to: user.email, ...params.email });
      }
    }
  } catch (err) {
    logger.error({ err, userId: params.userId, type: params.type }, "notification failed");
  }
}
