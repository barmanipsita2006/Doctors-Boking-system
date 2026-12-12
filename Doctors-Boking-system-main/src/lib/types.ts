/**
 * Response shapes of the MediAI API (docs/API.md). Where the server re-uses a
 * shared type, it is re-exported so the app has exactly one source of truth.
 */
import type {
  AppointmentStatus,
  ConsultationMode,
  DoctorCardDto,
  Gender,
  Pagination,
  PaymentStatus,
  UserStatus,
  UserRole,
} from "@mediai/shared-types";

export type { DoctorCardDto, ConsultationMode, AppointmentStatus, Gender, Pagination, PaymentStatus };

// ── Meta ───────────────────────────────────────────────────────────────────

export interface PublicSettings {
  emergencyNumber: string;
  platformName: string;
  demoMode: boolean;
  currency: string;
  timezone: string;
  mapProvider: string;
  videoProvider: string;
  paymentProvider: "mock" | "razorpay";
  aiProvider: string;
}

export interface SpecializationDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  doctorCount: number;
}

// ── Auth / session ─────────────────────────────────────────────────────────

export interface SessionPatient {
  id: string;
  gender: Gender | null;
  dateOfBirth: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  bloodGroup: string | null;
}

export interface SessionUser {
  id: string;
  email: string;
  phone: string | null;
  fullName: string;
  role: UserRole;
  avatarUrl: string | null;
  emailVerified: boolean;
  status: UserStatus;
  createdAt: string;
  patient?: SessionPatient;
  doctor?: {
    id: string;
    status: string;
    specialization: { id: string; name: string; slug: string } | null;
    qualification: string;
    experienceYears: number;
    consultationFee: number;
    onlineFee: number;
    medicalRegNo: string;
  };
}

export interface LoginResponse {
  user: SessionUser;
  accessToken: string;
}

// ── Doctors ────────────────────────────────────────────────────────────────

export interface DoctorListResponse {
  data: DoctorCardDto[];
  pagination: Pagination;
}

export interface DoctorClinicDto {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  phone: string | null;
  latitude: number | null;
  longitude: number | null;
  isPrimary: boolean;
  openingHours: string | null;
}

export interface DoctorQualificationDto {
  id: string;
  degree: string;
  institution: string | null;
  year: number | null;
}

export interface ReviewDto {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  patientName: string;
}

export interface DoctorProfileDto {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  verified: boolean;
  verifiedAt: string | null;
  specialization: { id: string; name: string; slug: string };
  qualifications: DoctorQualificationDto[];
  qualification: string;
  experienceYears: number;
  gender: Gender;
  languages: string[];
  bio: string | null;
  medicalRegNo: string;
  consultationFee: number;
  onlineFee: number;
  rating: number;
  reviewCount: number;
  allowsAudio: boolean;
  allowsVideo: boolean;
  allowsChat: boolean;
  avgResponseMins: number | null;
  clinics: DoctorClinicDto[];
  reviews: ReviewDto[];
  ratingBreakdown: { star: number; count: number }[];
  nextAvailable: { date: string; time: string } | null;
}

export interface SlotDto {
  start: string;
  end: string;
  available: boolean;
  mode: ConsultationMode;
}

export interface AvailabilityResponse {
  date: string;
  slots: SlotDto[];
}

export interface AvailabilityDay {
  date: string;
  slots: SlotDto[];
}

// ── Appointments ───────────────────────────────────────────────────────────

export interface AppointmentDoctorSummary {
  id: string;
  fullName: string;
  specialization: string;
  avatarUrl: string | null;
  consultationFee: number;
}

export interface AppointmentPatientSummary {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  gender: Gender;
  age: number | null;
}

export interface PaymentSummary {
  id: string;
  amount: number;
  status: PaymentStatus;
}

export interface AppointmentListItem {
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
  rescheduleRequestDate: string | null;
  rescheduleRequestTime: string | null;
  originalDate: string | null;
  originalStartTime: string | null;
  doctor: AppointmentDoctorSummary;
  patient: AppointmentPatientSummary;
  clinic: { id: string; name: string; address: string; city: string } | null;
  payment: PaymentSummary | null;
}

export interface AppointmentListResponse {
  data: AppointmentListItem[];
  pagination: Pagination;
}

export interface StatusHistoryEntry {
  id: string;
  fromStatus: AppointmentStatus | null;
  toStatus: AppointmentStatus;
  note: string | null;
  createdAt: string;
  actorUserId: string;
}

export interface PrescriptionMedicine {
  id: string;
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string | null;
}

export interface PrescriptionDetail {
  id: string;
  diagnosis: string | null;
  notes: string | null;
  followUp: string | null;
  followUpDate: string | null;
  createdAt: string;
  medicines: PrescriptionMedicine[];
  doctor: {
    id: string;
    fullName: string;
    qualification: string;
    specialization: { name: string };
  } | null;
  patient?: { id: string; fullName: string };
  appointment: { id: string; date: string; startTime: string; reason: string | null; dateLabel?: string } | null;
}

export interface PrescriptionListItem {
  id: string;
  diagnosis: string | null;
  notes: string | null;
  followUp: string | null;
  followUpDate: string | null;
  createdAt: string;
  medicines: PrescriptionMedicine[];
  doctor: {
    id: string;
    fullName: string;
    qualification?: string;
    specialization?: { name: string };
    user?: { fullName: string };
  } | null;
  appointment: { id: string; date: string; startTime: string; status: AppointmentStatus } | null;
}

export interface AppointmentDetail {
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
  slotKey: string | null;
  cancelReason: string | null;
  rescheduleRequestDate: string | null;
  rescheduleRequestTime: string | null;
  rescheduleReason: string | null;
  originalDate: string | null;
  originalStartTime: string | null;
  doctor: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    specialization: { id: string; name: string; slug: string };
    consultationFee: number;
    onlineFee: number;
  };
  patient: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    dateOfBirth: string | null;
    gender: Gender;
  };
  clinic: DoctorClinicDto | null;
  payment: (PaymentSummary & {
    orderId: string | null;
    provider: string;
    currency: string;
    paidAt: string | null;
  }) | null;
  prescription: (Omit<PrescriptionDetail, "doctor" | "appointment"> & { id: string }) | null;
  statusHistory: StatusHistoryEntry[];
}

// ── Patient ────────────────────────────────────────────────────────────────

export interface PatientProfile {
  id: string;
  userId: string;
  gender: Gender | null;
  dateOfBirth: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  bloodGroup: string | null;
  allergies: string | null;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    avatarUrl: string | null;
    emailVerified: boolean;
    createdAt: string;
  };
  emergencyContacts: EmergencyContact[];
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relation: string | null;
  createdAt?: string;
}

export interface DashboardUpcoming {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  mode: ConsultationMode;
  status: AppointmentStatus;
  reason: string | null;
  meetingRoom: string | null;
  clinic?: { name: string; address: string } | null;
  doctor: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    specialization: string;
    consultationFee: number;
    onlineFee: number;
  };
}

export interface DashboardRecent {
  id: string;
  date: string;
  startTime: string;
  status: AppointmentStatus;
  mode: ConsultationMode;
  doctor: { fullName: string; avatarUrl: string | null; specialization: string };
}

export interface PatientDashboard {
  upcoming: DashboardUpcoming | null;
  recent: DashboardRecent[];
  counts: { records: number; prescriptions: number; pendingReview: number };
  reviewable: { id: string }[];
}

// ── Records ────────────────────────────────────────────────────────────────

export type DocumentCategory = "HISTORY" | "LAB_REPORT" | "DOCTOR_NOTE" | "SUMMARY" | "OTHER";
export type RecordCategory = "HISTORY" | "LAB_REPORT" | "DOCTOR_NOTE" | "SUMMARY";

export interface MedicalDocument {
  id: string;
  category: DocumentCategory;
  originalName: string;
  mimeType: string;
  size: number;
  aiSummary: string | null;
  createdAt: string;
}

export interface MedicalRecord {
  id: string;
  title: string;
  category: RecordCategory;
  content: string | null;
  recordedAt: string;
  createdAt: string;
}

// ── Payments ───────────────────────────────────────────────────────────────

export interface PaymentOrder {
  paymentId: string;
  orderId: string;
  amount: number;
  currency: string;
  provider: "mock" | "razorpay";
  keyId?: string;
}

export interface PaymentVerifyResult {
  alreadyPaid: boolean;
  appointment: { id: string; status: AppointmentStatus };
}

// ── Notifications ──────────────────────────────────────────────────────────

export interface NotificationDto {
  id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationListResponse {
  data: NotificationDto[];
  unreadCount: number;
  pagination: Pagination;
}

// ── AI ─────────────────────────────────────────────────────────────────────

export interface AiChatResponse {
  conversationId: string;
  reply: string;
  emergency: boolean;
  sources?: { doctors?: DoctorCardDto[] };
}

export interface AiConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
}

export interface AiConversationDetail {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: AiMessage[];
}

export interface AiRecommendation {
  recommendedDoctors: DoctorCardDto[];
  reasoning: string;
  specialty: string;
  confidence: number;
  note: string;
}
