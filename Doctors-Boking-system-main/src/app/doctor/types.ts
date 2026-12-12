/**
 * Doctor-portal-only response shapes.
 *
 * Anything that already exists in `src/lib/types.ts` (shared with the patient
 * surface) is imported instead of re-declared — this module only adds what the
 * console needs on top. Every field is taken from `docs/API.md` or the route
 * handlers the API contract describes; nothing is invented.
 */
import type {
  AppointmentStatus,
  ConsultationMode,
  DoctorStatus,
  Gender,
  PaymentStatus,
} from "@mediai/shared-types";

// ── Dashboard ─────────────────────────────────────────────────────────────

export interface DoctorStats {
  todayAppointments: number;
  pendingRequests: number;
  totalPatients: number;
  todayEarnings: number;
  monthlyEarnings: number;
}

// ── Availability ──────────────────────────────────────────────────────────

export interface AvailabilityWindow {
  id: string;
  weekday: number; // 0 = Sunday … 6 = Saturday
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  slotDurationMins: number;
  locationType: ConsultationMode;
  clinicId: string | null;
  active?: boolean;
  clinic?: { id: string; name: string } | null;
}

export interface AvailabilityPayload {
  windows: Array<{
    weekday: number;
    startTime: string;
    endTime: string;
    slotDurationMins: number;
    locationType: ConsultationMode;
    clinicId?: string;
  }>;
}

export interface BlockedSlot {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
}

// ── Doctor profile (GET/PATCH /doctors/me/profile) ────────────────────────

export interface DoctorOwnProfile {
  id: string;
  userId: string;
  status: DoctorStatus;
  medicalRegNo: string;
  issuingAuthority?: string | null;
  qualification: string;
  experienceYears: number;
  gender: Gender;
  bio: string | null;
  languages: string[];
  consultationFee: number;
  onlineFee: number;
  rating?: number;
  reviewCount?: number;
  avgResponseMins?: number;
  allowsAudio: boolean;
  allowsVideo: boolean;
  allowsChat: boolean;
  verifiedAt?: string | null;
  createdAt?: string;
  specialization: { id: string; name: string; slug?: string };
  qualifications?: Array<{ id: string; degree: string; institution: string | null; year: number | null }>;
  clinicAssignments?: Array<{
    id?: string;
    isPrimary?: boolean;
    clinic: { id: string; name: string; address?: string; city?: string };
  }>;
  user: { fullName: string; avatarUrl: string | null; email: string; phone?: string | null };
}

export interface DoctorProfilePatch {
  bio?: string;
  languages?: string[];
  consultationFee?: number;
  onlineFee?: number;
  allowsAudio?: boolean;
  allowsVideo?: boolean;
  allowsChat?: boolean;
  qualification?: string;
  experienceYears?: number;
}

// ── Patients (derived from appointments) ──────────────────────────────────

export interface PatientSummary {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  gender: Gender;
  age: number | null;
}

// ── Documents ─────────────────────────────────────────────────────────────

export interface DocumentSummaryResult {
  summary: string;
  cached: boolean;
}

// ── Chat ──────────────────────────────────────────────────────────────────

export interface ChatSender {
  id: string;
  fullName: string;
  avatarUrl: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  attachmentUrl?: string | null;
  readAt: string | null;
  createdAt: string;
  sender?: ChatSender;
}

export interface ConversationDto {
  id: string;
  appointmentId: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
  patient: { fullName: string; avatarUrl: string | null };
  doctor: { fullName: string; avatarUrl: string | null; specialization: string };
  lastMessage: ChatMessage | null;
}

// ── SSE payloads (docs/API.md §Notifications & chat) ──────────────────────

export type StreamEvent =
  | { type: "notification"; payload: unknown }
  | { type: "message"; payload: ChatMessage & { conversationId: string } }
  | { type: "typing"; payload: { conversationId: string; isTyping: boolean; userId: string } }
  | { type: "ping" };

export type Transport = "connecting" | "stream" | "polling" | "offline";

// ── Appointments: doctor-side action vocabulary ───────────────────────────

export type DoctorTransition = Extract<
  AppointmentStatus,
  "CONFIRMED" | "REJECTED" | "COMPLETED" | "NO_SHOW"
>;

export interface PaymentInfo {
  id: string;
  amount: number;
  status: PaymentStatus;
  orderId?: string | null;
  provider?: string;
  currency?: string;
  paidAt?: string | null;
}

/* ── Appointment detail ────────────────────────────────────────────────── */

/**
 * `GET /appointments/:id` returns the hydrated row (doctor/patient `user`
 * nesting included). The normalizer below flattens it so the UI never has to
 * care which shape the server chose.
 */
export interface AppointmentDetailRaw {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  mode: ConsultationMode;
  status: AppointmentStatus;
  reason: string | null;
  doctorNotes: string | null;
  meetingRoom: string | null;
  createdAt: string;
  slotKey?: string | null;
  cancelReason?: string | null;
  rescheduleRequestDate?: string | null;
  rescheduleRequestTime?: string | null;
  rescheduleReason?: string | null;
  originalDate?: string | null;
  originalStartTime?: string | null;
  doctor: {
    id: string;
    fullName?: string;
    qualification?: string;
    consultationFee?: number;
    onlineFee?: number;
    user?: { fullName?: string; avatarUrl?: string | null };
    specialization?: { id?: string; name: string; slug?: string };
  };
  patient: {
    id: string;
    userId?: string;
    gender?: Gender;
    dateOfBirth?: string | null;
    fullName?: string;
    email?: string;
    phone?: string | null;
    user?: { fullName?: string; email?: string; phone?: string | null; avatarUrl?: string | null };
  };
  clinic?: {
    id: string;
    name: string;
    address?: string;
    city?: string;
    phone?: string | null;
  } | null;
  payment?: PaymentInfo | null;
  prescription?: { id: string; diagnosis?: string | null } | null;
  statusHistory?: Array<{
    id: string;
    fromStatus: AppointmentStatus | null;
    toStatus: AppointmentStatus;
    note: string | null;
    actorUserId?: string | null;
    createdAt: string;
  }>;
}

export interface NormalizedAppointmentDetail {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  mode: ConsultationMode;
  status: AppointmentStatus;
  reason: string | null;
  doctorNotes: string | null;
  meetingRoom: string | null;
  createdAt: string;
  cancelReason: string | null;
  rescheduleRequestDate: string | null;
  rescheduleRequestTime: string | null;
  rescheduleReason: string | null;
  originalDate: string | null;
  originalStartTime: string | null;
  doctor: {
    id: string;
    fullName: string;
    specialization: string;
    qualification: string;
    consultationFee: number;
    onlineFee: number;
  };
  patient: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    gender: Gender | null;
    age: number | null;
  };
  clinic: { id: string; name: string; address?: string; city?: string; phone?: string | null } | null;
  payment: PaymentInfo | null;
  prescriptionId: string | null;
  statusHistory: Array<{
    id: string;
    fromStatus: AppointmentStatus | null;
    toStatus: AppointmentStatus;
    note: string | null;
    actorUserId: string | null;
    createdAt: string;
  }>;
}

/* ── Prescriptions ─────────────────────────────────────────────────────── */

/** One editable medicine line (POST /prescriptions body shape). */
export interface MedicineDraft {
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface MedicineRow extends MedicineDraft {
  id: string;
}

export interface PrescriptionListRow {
  id: string;
  diagnosis: string | null;
  notes: string | null;
  followUp: string | null;
  followUpDate: string | null;
  createdAt: string;
  medicines: Array<{
    id?: string;
    medicine: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions?: string | null;
  }>;
  patientName: string;
  doctorName: string;
  appointment: { id: string; date: string; startTime: string; status: AppointmentStatus } | null;
}

/** Raw `GET /prescriptions` row before names are flattened. */
export interface PrescriptionListRaw {
  id: string;
  appointmentId?: string | null;
  diagnosis?: string | null;
  notes?: string | null;
  followUp?: string | null;
  followUpDate?: string | null;
  createdAt: string;
  medicines?: PrescriptionListRow["medicines"];
  patient?: { fullName?: string; user?: { fullName?: string } } | null;
  doctor?: { fullName?: string; user?: { fullName?: string } } | null;
  appointment?: PrescriptionListRow["appointment"];
}

export interface PrescriptionDetailRaw {
  id: string;
  diagnosis: string | null;
  notes: string | null;
  followUp: string | null;
  followUpDate: string | null;
  createdAt: string;
  medicines: Array<{
    id?: string;
    medicine: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions?: string | null;
  }>;
  doctor?: {
    id?: string;
    fullName?: string;
    qualification?: string;
    specialization?: { name: string } | null;
    user?: { fullName?: string };
  } | null;
  patient?: {
    id?: string;
    fullName?: string;
    user?: { fullName?: string };
  } | null;
  appointment?: {
    id?: string;
    date?: string;
    startTime?: string;
    reason?: string | null;
    dateLabel?: string;
  } | null;
}
