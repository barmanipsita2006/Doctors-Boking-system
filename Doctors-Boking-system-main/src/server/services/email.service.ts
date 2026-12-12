import nodemailer from "nodemailer";
import { env } from "../config/env";
import { logger } from "../lib/logger";

/**
 * Email service with a provider abstraction:
 *   EMAIL_PROVIDER=console → development adapter, prints emails to the log
 *   EMAIL_PROVIDER=smtp    → real delivery through nodemailer
 */

type Template =
  | "welcome"
  | "reset_password"
  | "appointment_confirmation"
  | "appointment_cancelled"
  | "appointment_reminder"
  | "payment_receipt"
  | "prescription_available";

interface EmailInput {
  to: string;
  template: Template;
  data: Record<string, string>;
}

const templates: Record<Template, (d: Record<string, string>) => { subject: string; html: string }> = {
  welcome: (d) => ({
    subject: `Welcome to MediAI, ${d.name}!`,
    html: block(`
      <h1>Welcome, ${d.name} 👋</h1>
      <p>Your MediAI account has been created. Find the right doctor, book smarter, get better care.</p>
    `),
  }),
  reset_password: (d) => ({
    subject: "Reset your MediAI password",
    html: block(`
      <h1>Password reset</h1>
      <p>We received a request to reset your password.</p>
      <p><a href="${d.link}">Reset password</a></p>
      <p>If you didn't request this, ignore this email. The link expires in 30 minutes.</p>
    `),
  }),
  appointment_confirmation: (d) => ({
    subject: `Appointment confirmed — ${d.doctor} on ${d.date}`,
    html: block(`
      <h1>Appointment confirmed ✓</h1>
      <p><strong>Doctor:</strong> ${d.doctor}</p>
      <p><strong>Date:</strong> ${d.date}</p>
      <p><strong>Time:</strong> ${d.time}</p>
      <p><strong>Consultation:</strong> ${d.mode}</p>
      <p><strong>Appointment ID:</strong> ${d.appointmentId}</p>
    `),
  }),
  appointment_cancelled: (d) => ({
    subject: `Appointment cancelled — ${d.doctor}`,
    html: block(`
      <h1>Appointment cancelled</h1>
      <p>Your appointment with ${d.doctor} on ${d.date} at ${d.time} was cancelled.</p>
      ${d.reason ? `<p>Reason: ${d.reason}</p>` : ""}
      ${d.refundNote ? `<p>${d.refundNote}</p>` : ""}
    `),
  }),
  appointment_reminder: (d) => ({
    subject: `Reminder: appointment with ${d.doctor} ${d.when}`,
    html: block(`
      <h1>Appointment reminder</h1>
      <p>You have an appointment with ${d.doctor} ${d.when} (${d.mode}).</p>
      <p>Appointment ID: ${d.appointmentId}</p>
    `),
  }),
  payment_receipt: (d) => ({
    subject: `Payment receipt — ${d.amount}`,
    html: block(`
      <h1>Payment received</h1>
      <p><strong>Amount:</strong> ${d.amount}</p>
      <p><strong>Payment ID:</strong> ${d.paymentId}</p>
      <p><strong>For:</strong> ${d.appointment}</p>
    `),
  }),
  prescription_available: (d) => ({
    subject: `Prescription available from ${d.doctor}`,
    html: block(`
      <h1>Your prescription is ready</h1>
      <p>${d.doctor} has uploaded a prescription for your appointment on ${d.date}.</p>
      <p><a href="${d.link}">View prescription</a></p>
    `),
  }),
};

function block(inner: string): string {
  return `<!doctype html><html><body style="font-family:Georgia,serif;color:#111;background:#fff;padding:24px">
    ${inner}
    <hr style="border:none;border-top:1px solid #eee;margin:24px 0">
    <p style="color:#888;font-size:12px">MediAI — Find the right doctor. Book smarter. Get better care.</p>
  </body></html>`;
}

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.email.host,
      port: env.email.port,
      secure: env.email.port === 465,
      auth: env.email.user ? { user: env.email.user, pass: env.email.password } : undefined,
    });
  }
  return transporter;
}

export async function sendEmail(input: EmailInput): Promise<boolean> {
  const render = templates[input.template];
  if (!render) {
    logger.warn({ template: input.template }, "unknown email template");
    return false;
  }
  const { subject, html } = render(input.data);

  if (env.email.provider === "console" || !env.email.host) {
    // Development adapter — clearly marked, never used in production config.
    logger.info({ to: input.to, subject, template: input.template }, "[DEV EMAIL]");
    return true;
  }

  try {
    await getTransporter().sendMail({
      from: env.email.from,
      to: input.to,
      subject,
      html,
    });
    return true;
  } catch (err) {
    logger.error({ err, to: input.to, template: input.template }, "email delivery failed");
    return false;
  }
}
