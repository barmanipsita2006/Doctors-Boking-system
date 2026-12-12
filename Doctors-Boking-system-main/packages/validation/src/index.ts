/**
 * Shared runtime validation schemas (Zod) used by the API on every boundary.
 * The React app reuses these for client-side hints — the server never trusts
 * client validation alone.
 */
import { z } from "zod";

// ── Primitives ──

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address");

/** Indian mobile numbers: +91 optionally, then 10 digits starting 6-9. */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(\+91[- ]?)?[6-9]\d{9}$/, "Enter a valid Indian mobile number");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72)
  .regex(/[A-Za-z]/, "Password must contain a letter")
  .regex(/\d/, "Password must contain a number");

export const nameSchema = z
  .string()
  .trim()
  .min(2, "Name is too short")
  .max(120);

export const uuidSchema = z.string().uuid();

export const genderSchema = z.enum([
  "MALE",
  "FEMALE",
  "OTHER",
  "PREFER_NOT_TO_SAY",
]);

export const consultationModeSchema = z.enum([
  "IN_PERSON",
  "VIDEO",
  "AUDIO",
  "CHAT",
]);

// ── Auth ──

export const registerPatientSchema = z.object({
  fullName: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").optional(),
  gender: genderSchema.optional(),
  address: z.string().trim().max(300).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
});

export const registerDoctorSchema = z.object({
  fullName: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  specializationId: uuidSchema,
  medicalRegNo: z.string().trim().min(4, "Medical registration number required").max(60),
  issuingAuthority: z.string().trim().max(120).optional(),
  qualification: z.string().trim().min(2).max(160),
  experienceYears: z.coerce.number().int().min(0).max(60),
  gender: genderSchema.optional(),
  languages: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
  consultationFee: z.coerce.number().int().min(0).max(100000),
  onlineFee: z.coerce.number().int().min(0).max(100000),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({
  email: emailSchema,
  code: z.string().regex(/^\d{6}$/, "6-digit code"),
  password: passwordSchema,
});

export const verifyOtpSchema = z.object({
  email: emailSchema,
  code: z.string().regex(/^\d{6}$/, "6-digit code"),
  purpose: z.literal("RESET_PASSWORD"),
});

// ── Doctor search (§33) ──

export const doctorSearchSchema = z
  .object({
    q: z.string().trim().max(120).optional(),
    specialization: z.string().trim().max(80).optional(),
    location: z.string().trim().max(80).optional(),
    minFee: z.coerce.number().int().min(0).optional(),
    maxFee: z.coerce.number().int().min(0).optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    experience: z.coerce.number().int().min(0).max(60).optional(),
    gender: genderSchema.optional(),
    language: z.string().trim().max(40).optional(),
    consultationType: consultationModeSchema.optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    sort: z
      .enum(["relevance", "rating", "experience", "fee_asc", "fee_desc", "availability"])
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  })
  .strict();

// ── Appointments ──

export const createAppointmentSchema = z.object({
  doctorId: uuidSchema,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM"),
  mode: consultationModeSchema,
  clinicId: uuidSchema.optional(),
  reason: z.string().trim().max(1000).optional(),
  documentIds: z.array(uuidSchema).max(10).optional(),
});

export const rescheduleRequestSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  reason: z.string().trim().max(500).optional(),
});

export const cancelAppointmentSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

// ── Availability ──

export const availabilitySlotSchema = z.object({
  weekday: z.coerce.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  slotDurationMins: z.union([
    z.literal(15), z.literal(20), z.literal(30), z.literal(45), z.literal(60),
  ]),
  clinicId: uuidSchema.optional(),
  locationType: consultationModeSchema,
});

export const blockedSlotSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  reason: z.string().trim().max(200).optional(),
});

// ── Prescription / records / reviews ──

export const prescriptionMedicineSchema = z.object({
  medicine: z.string().trim().min(1).max(160),
  dosage: z.string().trim().min(1).max(80),
  frequency: z.string().trim().min(1).max(80),
  duration: z.string().trim().min(1).max(80),
  instructions: z.string().trim().max(300).optional(),
});

export const createPrescriptionSchema = z.object({
  diagnosis: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(3000).optional(),
  followUp: z.string().trim().max(300).optional(),
  followUpDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  medicines: z.array(prescriptionMedicineSchema).min(1).max(30),
});

export const createReviewSchema = z.object({
  appointmentId: uuidSchema,
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1500).optional(),
});

// ── AI ──

export const aiChatSchema = z.object({
  conversationId: uuidSchema.optional(),
  message: z.string().trim().min(1).max(4000),
});

export const aiRecommendSchema = z.object({
  specialty: z.string().trim().max(80).optional(),
  symptoms: z.string().trim().max(1500).optional(),
  location: z.string().trim().max(80).optional(),
  mode: consultationModeSchema.optional(),
  maxFee: z.coerce.number().int().min(0).optional(),
  language: z.string().trim().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(8).default(5),
});

export const aiToolExecuteSchema = z.object({
  name: z.string().trim().min(1).max(80),
  args: z.record(z.unknown()).default({}),
  confirmed: z.boolean().optional(),
});

export const aiPrepareSchema = z.object({
  appointmentId: uuidSchema,
  answers: z.object({
    mainConcern: z.string().trim().max(1500).optional(),
    started: z.string().trim().max(500).optional(),
    frequency: z.string().trim().max(500).optional(),
    history: z.string().trim().max(1500).optional(),
    medications: z.string().trim().max(1500).optional(),
    reports: z.string().trim().max(1500).optional(),
    questions: z.string().trim().max(1500).optional(),
  }),
});

export const aiCopilotSchema = z.object({
  action: z.enum([
    "summarize_history",
    "structure_notes",
    "format_prescription",
    "follow_up",
    "patient_explanation",
  ]),
  patientId: uuidSchema.optional(),
  text: z.string().trim().max(8000).optional(),
});

export const aiAdminAnalyticsSchema = z.object({
  question: z.string().trim().min(3).max(500),
});

export const aiReviewAnalysisSchema = z.object({
  doctorId: uuidSchema.optional(),
});

// ── Messages ──

export const sendMessageSchema = z.object({
  body: z.string().trim().min(1).max(4000),
});

// ── Types ──

export type RegisterPatientInput = z.infer<typeof registerPatientSchema>;
export type RegisterDoctorInput = z.infer<typeof registerDoctorSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type DoctorSearchInput = z.infer<typeof doctorSearchSchema>;
export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type CreatePrescriptionInput = z.infer<typeof createPrescriptionSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type AiChatInput = z.infer<typeof aiChatSchema>;

export { z };
