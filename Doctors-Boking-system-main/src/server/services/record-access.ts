import { prisma } from "../lib/prisma";

/**
 * Access rule (§29): a doctor may touch a patient's records only through an
 * active care relationship (a shared appointment). Patients own their records;
 * admins bypass.
 */
export async function assertRecordAccess(
  patientId: string,
  user: { id: string; role: string }
): Promise<boolean> {
  if (user.role === "ADMIN") return true;

  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    select: { userId: true },
  });
  if (!patient) return false;
  if (patient.userId === user.id) return true;

  if (user.role === "DOCTOR") {
    const doctor = await prisma.doctor.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!doctor) return false;
    const shared = await prisma.appointment.count({
      where: {
        patientId,
        doctorId: doctor.id,
        status: { notIn: ["CANCELLED", "REJECTED"] },
      },
    });
    return shared > 0;
  }
  return false;
}
