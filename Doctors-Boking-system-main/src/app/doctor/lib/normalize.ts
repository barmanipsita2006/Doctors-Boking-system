import type {
  AppointmentDetailRaw,
  NormalizedAppointmentDetail,
  PrescriptionDetailRaw,
  PrescriptionListRaw,
  PrescriptionListRow,
} from "../types";
import { ageFromDob } from "./utils";

/**
 * Flattens `GET /appointments/:id`.
 *
 * The endpoint hydrates the row (`patient.user.fullName`, `doctor.user…`)
 * while the list endpoint returns a pre-mapped DTO. Reading through this
 * normalizer means the detail UI works with either shape and never renders
 * "undefined" on screen.
 */
export function normalizeAppointmentDetail(
  raw: AppointmentDetailRaw
): NormalizedAppointmentDetail {
  const doctorUser = raw.doctor?.user;
  const patientUser = raw.patient?.user;
  const dateOfBirth = raw.patient?.dateOfBirth ?? null;

  return {
    id: raw.id,
    date: String(raw.date ?? "").slice(0, 10),
    startTime: raw.startTime,
    endTime: raw.endTime,
    mode: raw.mode,
    status: raw.status,
    reason: raw.reason ?? null,
    doctorNotes: raw.doctorNotes ?? null,
    meetingRoom: raw.meetingRoom ?? null,
    createdAt: raw.createdAt,
    cancelReason: raw.cancelReason ?? null,
    rescheduleRequestDate: raw.rescheduleRequestDate
      ? String(raw.rescheduleRequestDate).slice(0, 10)
      : null,
    rescheduleRequestTime: raw.rescheduleRequestTime ?? null,
    rescheduleReason: raw.rescheduleReason ?? null,
    originalDate: raw.originalDate ? String(raw.originalDate).slice(0, 10) : null,
    originalStartTime: raw.originalStartTime ?? null,
    doctor: {
      id: raw.doctor?.id ?? "",
      fullName: raw.doctor?.fullName ?? doctorUser?.fullName ?? "Doctor",
      specialization: raw.doctor?.specialization?.name ?? "—",
      qualification: raw.doctor?.qualification ?? "",
      consultationFee: raw.doctor?.consultationFee ?? 0,
      onlineFee: raw.doctor?.onlineFee ?? 0,
    },
    patient: {
      id: raw.patient?.id ?? "",
      fullName: raw.patient?.fullName ?? patientUser?.fullName ?? "Patient",
      email: raw.patient?.email ?? patientUser?.email ?? "",
      phone: raw.patient?.phone ?? patientUser?.phone ?? null,
      gender: raw.patient?.gender ?? null,
      age: ageFromDob(dateOfBirth),
    },
    clinic: raw.clinic ?? null,
    payment: raw.payment ?? null,
    prescriptionId: raw.prescription?.id ?? null,
    statusHistory: (raw.statusHistory ?? []).map((entry) => ({
      id: entry.id,
      fromStatus: entry.fromStatus ?? null,
      toStatus: entry.toStatus,
      note: entry.note ?? null,
      actorUserId: entry.actorUserId ?? null,
      createdAt: entry.createdAt,
    })),
  };
}

/**
 * `GET /prescriptions` → names flattened for the archive table.
 *
 * The list endpoint embeds the doctor but **not** the patient (only
 * `patientId`), so `patientNameFallback` carries the name resolved by joining
 * on `appointmentId` against the appointment ledger.
 */
export function normalizePrescriptionListRow(
  raw: PrescriptionListRaw,
  patientNameFallback?: string
): PrescriptionListRow {
  return {
    id: raw.id,
    diagnosis: raw.diagnosis ?? null,
    notes: raw.notes ?? null,
    followUp: raw.followUp ?? null,
    followUpDate: raw.followUpDate ? String(raw.followUpDate).slice(0, 10) : null,
    createdAt: raw.createdAt,
    medicines: raw.medicines ?? [],
    patientName:
      raw.patient?.fullName ?? raw.patient?.user?.fullName ?? patientNameFallback ?? "Patient",
    doctorName: raw.doctor?.fullName ?? raw.doctor?.user?.fullName ?? "Doctor",
    appointment: raw.appointment ?? null,
  };
}

/** `GET /prescriptions/:id` → flattened printable view model. */
export function normalizePrescriptionDetail(raw: PrescriptionDetailRaw) {
  const doctor = raw.doctor;
  const patient = raw.patient;
  const appointment = raw.appointment;

  return {
    id: raw.id,
    diagnosis: raw.diagnosis ?? null,
    notes: raw.notes ?? null,
    followUp: raw.followUp ?? null,
    followUpDate: raw.followUpDate ? String(raw.followUpDate).slice(0, 10) : null,
    createdAt: raw.createdAt,
    medicines: raw.medicines ?? [],
    doctorName: doctor?.fullName ?? doctor?.user?.fullName ?? "Doctor",
    doctorQualification: doctor?.qualification ?? "",
    specialization: doctor?.specialization?.name ?? "",
    patientName: patient?.fullName ?? patient?.user?.fullName ?? "Patient",
    appointmentDate: appointment?.date ? String(appointment.date).slice(0, 10) : null,
    appointmentTime: appointment?.startTime ?? null,
    appointmentReason: appointment?.reason ?? null,
    appointmentLabel: appointment?.dateLabel ?? null,
    appointmentId: appointment?.id ?? null,
  };
}
