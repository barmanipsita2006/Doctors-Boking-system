import crypto from "crypto";
import { prisma } from "../lib/prisma";
import { AppError } from "../lib/errors";
import { env } from "../config/env";
import { logger } from "../lib/logger";
import { notify } from "./notification.service";
import { audit } from "./audit.service";
import { dateToIsoDate } from "../lib/time";

/**
 * Payment provider abstraction (§24):
 *   PAYMENT_PROVIDER=razorpay → real orders + server-side signature verification
 *   PAYMENT_PROVIDER=mock    → DEVELOPMENT-ONLY adapter, clearly marked
 *
 * The frontend result is never trusted: confirmation happens only after the
 * server verifies the signature / payment record.
 */

interface PaymentProvider {
  readonly name: "razorpay" | "mock";
  createOrder(params: { amountInr: number; receipt: string; appointmentId: string }): Promise<{
    orderId: string;
    amount: number;
    currency: string;
    keyId?: string;
  }>;
  verify(params: {
    orderId: string;
    paymentId?: string;
    signature?: string;
  }): Promise<{ ok: boolean; paymentId?: string }>;
  refund(params: { paymentId: string; amount: number }): Promise<{ providerRef: string }>;
}

// ── Razorpay adapter ──

const razorpayProvider: PaymentProvider = {
  name: "razorpay",
  async createOrder({ amountInr, receipt }) {
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization:
          "Basic " +
          Buffer.from(`${env.payment.razorpayKeyId}:${env.payment.razorpayKeySecret}`).toString("base64"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountInr * 100, // paise
        currency: "INR",
        receipt,
        notes: {},
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      logger.error({ status: res.status, body }, "razorpay order creation failed");
      throw new AppError(502, "PAYMENT_FAILED", "Could not create payment order");
    }
    const order = (await res.json()) as { id: string; amount: number; currency: string };
    return { orderId: order.id, amount: amountInr, currency: order.currency, keyId: env.payment.razorpayKeyId };
  },

  async verify({ orderId, paymentId, signature }) {
    if (!paymentId || !signature) return { ok: false };
    const expected = crypto
      .createHmac("sha256", env.payment.razorpayKeySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    const valid =
      expected.length === signature.length &&
      crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
    return { ok: valid, paymentId };
  },

  async refund({ paymentId, amount }) {
    const res = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
      method: "POST",
      headers: {
        Authorization:
          "Basic " +
          Buffer.from(`${env.payment.razorpayKeyId}:${env.payment.razorpayKeySecret}`).toString("base64"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ amount: amount * 100 }),
    });
    if (!res.ok) throw new AppError(502, "PAYMENT_FAILED", "Refund request failed");
    const data = (await res.json()) as { id: string };
    return { providerRef: data.id };
  },
};

// ── Mock adapter (DEVELOPMENT ONLY) ──

const mockProvider: PaymentProvider = {
  name: "mock",
  async createOrder({ amountInr, appointmentId }) {
    logger.warn({ appointmentId }, "[DEV-ONLY] mock payment order created — no real money moves");
    return {
      orderId: `order_mock_${crypto.randomBytes(8).toString("hex")}`,
      amount: amountInr,
      currency: "INR",
      keyId: "rzp_test_mock",
    };
  },
  async verify({ orderId, paymentId }) {
    return { ok: orderId.startsWith("order_mock_"), paymentId: paymentId ?? `pay_mock_${Date.now()}` };
  },
  async refund({ paymentId }) {
    return { providerRef: `rfnd_mock_${paymentId.slice(-6)}_${Date.now()}` };
  },
};

export function getPaymentProvider(): PaymentProvider {
  if (env.payment.provider === "razorpay") {
    if (!env.payment.razorpayKeyId || !env.payment.razorpayKeySecret) {
      logger.warn("RAZORPAY keys missing — falling back to mock provider");
      return mockProvider;
    }
    return razorpayProvider;
  }
  return mockProvider;
}

// ── Flows ──

export async function createPaymentOrder(appointmentId: string, userId: string) {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: { doctor: { include: { user: { select: { fullName: true } } } }, patient: true, payment: true },
  });
  if (!appointment) throw AppError.notFound("Appointment not found");
  if (appointment.patient.userId !== userId) throw AppError.forbidden();
  if (appointment.status !== "PENDING") {
    throw AppError.conflict("This appointment is not awaiting payment");
  }
  if (appointment.payment && appointment.payment.status === "PAID") {
    throw AppError.conflict("Appointment is already paid");
  }

  const amount = appointment.mode === "IN_PERSON" ? appointment.doctor.consultationFee : appointment.doctor.onlineFee;
  const provider = getPaymentProvider();
  const order = await provider.createOrder({
    amountInr: amount,
    receipt: appointmentId,
    appointmentId,
  });

  const payment = await prisma.payment.upsert({
    where: { appointmentId },
    update: { orderId: order.orderId, amount, status: "CREATED", provider: provider.name },
    create: {
      appointmentId,
      userId,
      provider: provider.name,
      orderId: order.orderId,
      amount,
      currency: "INR",
      status: "CREATED",
    },
  });

  return {
    paymentId: payment.id,
    orderId: order.orderId,
    amount,
    currency: order.currency,
    provider: provider.name,
    keyId: order.keyId,
  };
}

export async function verifyAndConfirm(params: {
  appointmentId: string;
  userId: string;
  orderId: string;
  paymentId?: string;
  signature?: string;
}) {
  const appointment = await prisma.appointment.findUnique({
    where: { id: params.appointmentId },
    include: { payment: true, patient: true, doctor: { include: { user: { select: { fullName: true } } } } },
  });
  if (!appointment) throw AppError.notFound("Appointment not found");
  if (appointment.patient.userId !== params.userId) throw AppError.forbidden();
  if (!appointment.payment || appointment.payment.orderId !== params.orderId) {
    throw new AppError(400, "PAYMENT_FAILED", "Payment order mismatch");
  }
  if (appointment.payment.status === "PAID") {
    return { alreadyPaid: true, appointment };
  }

  const provider = getPaymentProvider();
  const result = await provider.verify({
    orderId: params.orderId,
    paymentId: params.paymentId,
    signature: params.signature,
  });
  if (!result.ok) {
    await prisma.payment.update({
      where: { id: appointment.payment.id },
      data: { status: "FAILED" },
    });
    throw new AppError(400, "PAYMENT_FAILED", "Payment verification failed");
  }

  const [payment] = await prisma.$transaction([
    prisma.payment.update({
      where: { id: appointment.payment.id },
      data: {
        status: "PAID",
        paymentId: result.paymentId,
        signature: params.signature ?? null,
        paidAt: new Date(),
      },
    }),
    prisma.appointment.update({
      where: { id: params.appointmentId },
      data: { status: "CONFIRMED" },
    }),
    prisma.appointmentStatusHistory.create({
      data: {
        appointmentId: params.appointmentId,
        fromStatus: appointment.status,
        toStatus: "CONFIRMED",
        actorUserId: params.userId,
        note: "Payment verified",
      },
    }),
  ]);

  await notify({
    userId: params.userId,
    type: "PAYMENT_SUCCESS",
    title: "Payment successful",
    body: `Payment of ₹${payment.amount} confirmed. Your appointment is confirmed.`,
    data: { appointmentId: params.appointmentId, paymentId: payment.id },
    email: {
      template: "payment_receipt",
      data: {
        amount: `₹${payment.amount}`,
        paymentId: payment.paymentId ?? payment.id,
        appointment: `Dr. ${appointment.doctor.user.fullName} · ${dateToIsoDate(appointment.date)} ${appointment.startTime}`,
      },
    },
  });

  await audit({
    actorId: params.userId,
    action: "PAYMENT_CONFIRMED",
    resource: "payment",
    resourceId: payment.id,
    metadata: { appointmentId: params.appointmentId, amount: payment.amount },
  });

  return { alreadyPaid: false, appointment };
}

/** Refund lifecycle (§25): REQUESTED → PROCESSING → REFUNDED / FAILED. */
export async function requestRefund(appointmentId: string, actorUserId: string, reason?: string) {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: { payment: true, patient: true },
  });
  if (!appointment) throw AppError.notFound("Appointment not found");
  if (appointment.patient.userId !== actorUserId) throw AppError.forbidden();
  if (!appointment.payment || appointment.payment.status !== "PAID") {
    throw AppError.conflict("No paid payment to refund");
  }

  const refund = await prisma.refund.upsert({
    where: { paymentId: appointment.payment.id },
    update: {},
    create: { paymentId: appointment.payment.id, amount: appointment.payment.amount, reason },
  });

  await audit({
    actorId: actorUserId,
    action: "REFUND_REQUESTED",
    resource: "refund",
    resourceId: refund.id,
    metadata: { appointmentId },
  });

  return refund;
}

export async function processRefund(refundId: string, adminUserId: string) {
  const refund = await prisma.refund.findUnique({ where: { id: refundId }, include: { payment: true } });
  if (!refund) throw AppError.notFound("Refund not found");
  if (refund.status === "REFUNDED") return refund;

  await prisma.refund.update({ where: { id: refundId }, data: { status: "PROCESSING" } });

  try {
    let providerRef: string | undefined;
    if (refund.payment.paymentId && refund.payment.provider === "razorpay") {
      providerRef = (await getPaymentProvider().refund({
        paymentId: refund.payment.paymentId,
        amount: refund.amount,
      })).providerRef;
    } else {
      providerRef = (await getPaymentProvider().refund({ paymentId: refund.payment.id, amount: refund.amount })).providerRef;
    }

    const updated = await prisma.$transaction([
      prisma.refund.update({
        where: { id: refundId },
        data: { status: "REFUNDED", providerRef, processedAt: new Date() },
      }),
      prisma.payment.update({ where: { id: refund.paymentId }, data: { status: "REFUNDED" } }),
    ]);

    await audit({
      actorId: adminUserId,
      action: "REFUND_ISSUED",
      resource: "refund",
      resourceId: refundId,
      metadata: { amount: refund.amount, providerRef },
    });

    return updated[0];
  } catch (err) {
    logger.error({ err, refundId }, "refund processing failed");
    await prisma.refund.update({ where: { id: refundId }, data: { status: "FAILED" } });
    throw new AppError(502, "PAYMENT_FAILED", "Refund processing failed");
  }
}
