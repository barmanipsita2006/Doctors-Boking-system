/**
 * MediAI seed data — clearly fake/demo data for development.
 *
 * Run: npm run db:seed
 *
 * Demo accounts (development only — never use in production):
 *   patient@example.com / Patient@123
 *   doctor@example.com  / Doctor@123
 *   admin@example.com   / Admin@123
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const SPECIALIZATIONS = [
  { name: "General Physician", slug: "general-physician", icon: "stethoscope" },
  { name: "Dermatologist", slug: "dermatologist", icon: "sparkles" },
  { name: "Cardiologist", slug: "cardiologist", icon: "heart" },
  { name: "Neurologist", slug: "neurologist", icon: "brain" },
  { name: "Orthopedic", slug: "orthopedic", icon: "bone" },
  { name: "Pediatrician", slug: "pediatrician", icon: "baby" },
  { name: "Gynecologist", slug: "gynecologist", icon: "flower" },
  { name: "ENT Specialist", slug: "ent-specialist", icon: "ear" },
  { name: "Dentist", slug: "dentist", icon: "tooth" },
  { name: "Psychiatrist", slug: "psychiatrist", icon: "mind" },
];

const CITIES = [
  { city: "Kolkata", state: "West Bengal", lat: 22.5726, lng: 88.3639 },
  { city: "Mumbai", state: "Maharashtra", lat: 19.076, lng: 72.8777 },
  { city: "Delhi", state: "Delhi", lat: 28.6139, lng: 77.209 },
  { city: "Bengaluru", state: "Karnataka", lat: 12.9716, lng: 77.5946 },
  { city: "Chennai", state: "Tamil Nadu", lat: 13.0827, lng: 80.2707 },
];

const DOCTORS = [
  { name: "Arjun Mehta", spec: 0, fee: 600, online: 400, exp: 12, gender: "MALE", city: 0 },
  { name: "Priya Sen", spec: 1, fee: 800, online: 600, exp: 9, gender: "FEMALE", city: 0 },
  { name: "Rahul Verma", spec: 2, fee: 1200, online: 900, exp: 18, gender: "MALE", city: 1 },
  { name: "Ananya Iyer", spec: 3, fee: 1100, online: 850, exp: 14, gender: "FEMALE", city: 3 },
  { name: "Vikram Singh", spec: 4, fee: 900, online: 700, exp: 11, gender: "MALE", city: 2 },
  { name: "Meera Krishnan", spec: 5, fee: 700, online: 500, exp: 8, gender: "FEMALE", city: 4 },
  { name: "Sneha Kapoor", spec: 6, fee: 950, online: 750, exp: 10, gender: "FEMALE", city: 2 },
  { name: "Arun Pillai", spec: 7, fee: 650, online: 450, exp: 7, gender: "MALE", city: 4 },
  { name: "Rohan Gupta", spec: 8, fee: 550, online: 400, exp: 6, gender: "MALE", city: 1 },
  { name: "Kavita Rao", spec: 9, fee: 1000, online: 800, exp: 15, gender: "FEMALE", city: 3 },
  { name: "Dev Malhotra", spec: 0, fee: 500, online: 350, exp: 4, gender: "MALE", city: 2 }, // PENDING_VERIFICATION
];

const CLINICS = [
  { name: "CityCare Clinic", address: "12 Park Street", city: "Kolkata", state: "West Bengal" },
  { name: "Apollo Multispeciality", address: "57 Gariahat Road", city: "Kolkata", state: "West Bengal" },
  { name: "Lifeline Hospital", address: "44 Andheri East", city: "Mumbai", state: "Maharashtra" },
  { name: "HealthFirst Centre", address: "9 Indiranagar 100ft Rd", city: "Bengaluru", state: "Karnataka" },
  { name: "CarePlus Clinic", address: "21 T. Nagar", city: "Chennai", state: "Tamil Nadu" },
];

const FIRST = ["Aarav", "Vivaan", "Aditya", "Ishaan", "Diya", "Ananya", "Saanvi", "Myra", "Rohan", "Kabir",
  "Ira", "Nisha", "Tara", "Zoya", "Arjun", "Riya", "Neel", "Sara", "Yash", "Pooja"];
const LAST = ["Sharma", "Patel", "Gupta", "Singh", "Reddy", "Nair", "Banerjee", "Chopra", "Das", "Joshi"];

const REASONS = [
  "Persistent fever for 4 days with body ache",
  "Skin rash not resolving for 2 weeks",
  "Follow-up after blood test results",
  "Migraine episodes increasing in frequency",
  "Knee pain while climbing stairs",
  "Annual health check-up",
];

function pick<T>(arr: T[], i: number): T {
  return arr[i % arr.length];
}

async function main(): Promise<void> {
  console.log("🌱 Seeding MediAI demo data...");

  // Wipe in dependency order (dev only).
  await prisma.$transaction([
    prisma.aIRequestLog.deleteMany(),
    prisma.aIMessage.deleteMany(),
    prisma.aIConversation.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.message.deleteMany(),
    prisma.conversation.deleteMany(),
    prisma.review.deleteMany(),
    prisma.prescriptionMedicine.deleteMany(),
    prisma.prescription.deleteMany(),
    prisma.medicalDocument.deleteMany(),
    prisma.medicalRecord.deleteMany(),
    prisma.refund.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.appointmentStatusHistory.deleteMany(),
    prisma.appointment.deleteMany(),
    prisma.blockedSlot.deleteMany(),
    prisma.doctorAvailability.deleteMany(),
    prisma.doctorClinic.deleteMany(),
    prisma.clinic.deleteMany(),
    prisma.hospital.deleteMany(),
    prisma.qualification.deleteMany(),
    prisma.emergencyContact.deleteMany(),
    prisma.refreshToken.deleteMany(),
    prisma.otpCode.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.doctor.deleteMany(),
    prisma.patient.deleteMany(),
    prisma.admin.deleteMany(),
    prisma.user.deleteMany(),
    prisma.specialization.deleteMany(),
    prisma.systemSetting.deleteMany(),
  ]);

  const specializations = [];
  for (const [i, s] of SPECIALIZATIONS.entries()) {
    specializations.push(
      await prisma.specialization.create({ data: { ...s, sortOrder: i, description: `${s.name} specialists across India` } })
    );
  }

  const clinics = [];
  for (const c of CLINICS) {
    clinics.push(await prisma.clinic.create({ data: { ...c, latitude: CITIES.find((x) => x.city === c.city)?.lat, longitude: CITIES.find((x) => x.city === c.city)?.lng } }));
  }

  const password = await bcrypt.hash("Password@123", 10);

  // ── Demo admin ──
  const adminUser = await prisma.user.create({
    data: {
      email: "admin@example.com",
      fullName: "Platform Admin",
      passwordHash: await bcrypt.hash("Admin@123", 10),
      role: "ADMIN",
      emailVerified: true,
      admin: { create: { title: "Super Admin" } },
    },
  });
  await prisma.admin.update({ where: { userId: adminUser.id }, data: { title: "Super Admin" } });

  // ── Patients ──
  const patients = [];
  for (let i = 0; i < 20; i++) {
    const email = i === 0 ? "patient@example.com" : `patient${i + 1}@example.com`;
    const hash = i === 0 ? await bcrypt.hash("Patient@123", 10) : password;
    const user = await prisma.user.create({
      data: {
        email,
        fullName: `${pick(FIRST, i)} ${pick(LAST, i + 3)}`,
        phone: `98${String(10000000 + i * 137).slice(0, 8)}`,
        passwordHash: hash,
        role: "PATIENT",
        emailVerified: true,
        patient: {
          create: {
            gender: i % 2 === 0 ? "MALE" : "FEMALE",
            dateOfBirth: new Date(Date.UTC(1990 - (i % 25), i % 12, 5)),
            city: pick(CITIES, i).city,
            state: pick(CITIES, i).state,
            address: `${10 + i} Demo Street`,
            bloodGroup: pick(["O+", "A+", "B+", "AB+"], i),
          },
        },
      },
      include: { patient: true },
    });
    patients.push(user.patient!);

    if (i < 5) {
      await prisma.emergencyContact.create({
        data: {
          patientId: user.patient!.id,
          name: `${pick(FIRST, i + 5)} ${pick(LAST, i)}`,
          phone: `97${String(10000000 + i * 991).slice(0, 8)}`,
          relation: pick(["Spouse", "Parent", "Sibling", "Friend"], i),
        },
      });
    }
  }

  // ── Doctors ──
  const doctors = [];
  for (const [i, d] of DOCTORS.entries()) {
    const user = await prisma.user.create({
      data: {
        email: i === 0 ? "doctor@example.com" : `doctor${i + 1}@example.com`,
        fullName: `Dr. ${d.name}`,
        phone: `99${String(10000000 + i * 733).slice(0, 8)}`,
        passwordHash: i === 0 ? await bcrypt.hash("Doctor@123", 10) : password,
        role: "DOCTOR",
        emailVerified: true,
        doctor: {
          create: {
            specializationId: specializations[d.spec].id,
            medicalRegNo: `WB/MC/${2010 + i}/${1000 + i * 7}`,
            issuingAuthority: "State Medical Council",
            qualification: pick(["MBBS, MD", "MBBS, MS", "MBBS, DNB", "BDS, MDS"], i),
            experienceYears: d.exp,
            gender: d.gender as never,
            languages: pick([["English", "Hindi", "Bengali"], ["English", "Hindi"], ["English", "Tamil"], ["English", "Hindi", "Kannada"]], i),
            consultationFee: d.fee,
            onlineFee: d.online,
            status: i === DOCTORS.length - 1 ? "PENDING_VERIFICATION" : "VERIFIED",
            verifiedAt: i === DOCTORS.length - 1 ? null : new Date(),
            bio: `${d.exp}+ years of clinical experience. Focused on evidence-based, patient-first care.`,
            allowsAudio: true,
            allowsVideo: true,
            allowsChat: i % 2 === 0,
            rating: 0,
            reviewCount: 0,
          },
        },
      },
      include: { doctor: true },
    });
    doctors.push(user.doctor!);

    const clinic = pick(clinics, d.city);
    await prisma.doctorClinic.create({
      data: { doctorId: user.doctor!.id, clinicId: clinic.id, isPrimary: true },
    });
    // Second clinic for a few doctors (multi-clinic support §81).
    if (i % 3 === 0) {
      await prisma.doctorClinic.create({
        data: { doctorId: user.doctor!.id, clinicId: clinics[(i + 2) % clinics.length].id },
      });
    }

    // Availability: weekday mornings + evenings; a few get an online Saturday block.
    for (const weekday of [1, 2, 3, 4, 5]) {
      await prisma.doctorAvailability.createMany({
        data: [
          { doctorId: user.doctor!.id, weekday, startTime: "09:00", endTime: "13:00", slotDurationMins: 30, locationType: "IN_PERSON", clinicId: clinic.id },
          { doctorId: user.doctor!.id, weekday, startTime: "16:00", endTime: "20:00", slotDurationMins: 30, locationType: "VIDEO" },
        ],
      });
    }
    if (i % 2 === 0) {
      await prisma.doctorAvailability.create({
        data: { doctorId: user.doctor!.id, weekday: 6, startTime: "10:00", endTime: "14:00", slotDurationMins: 30, locationType: "VIDEO" },
      });
    }
  }

  // ── Appointments across statuses ──
  const today = new Date();
  let booked = 0;
  for (let i = 0; i < 24; i++) {
    const doctor = doctors[i % doctors.length];
    if (doctor.status !== "VERIFIED") continue;
    const patient = patients[i % patients.length];
    const dayOffset = i < 6 ? i - 3 : (i % 10) - 8; // mix of past & future
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + dayOffset));
    const startTime = ["09:00", "09:30", "10:00", "16:00", "16:30", "17:00", "11:00", "18:00"][i % 8];
    const [h, m] = startTime.split(":").map(Number);
    const status = dayOffset < 0
      ? pick(["COMPLETED", "COMPLETED", "NO_SHOW", "CANCELLED"], i)
      : pick(["CONFIRMED", "PENDING", "CONFIRMED"], i);

    const appointment = await prisma.appointment.create({
      data: {
        patientId: patient.id,
        doctorId: doctor.id,
        clinicId: (await prisma.doctorClinic.findFirst({ where: { doctorId: doctor.id } }))?.clinicId ?? null,
        date,
        startTime,
        endTime: `${String(h + 1).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
        mode: i % 3 === 0 ? "VIDEO" : "IN_PERSON",
        status: status as never,
        reason: pick(REASONS, i),
        slotKey: ["CANCELLED", "NO_SHOW"].includes(status) ? null : `${doctor.id}|${date.toISOString().slice(0, 10)}|${startTime}`,
        doctorNotes: status === "COMPLETED" ? "Advised rest, hydration and a follow-up review next week." : null,
        meetingRoom: i % 3 === 0 ? `mediai-demo${i}${Date.now().toString().slice(-6)}` : null,
        createdAt: new Date(Date.now() - (24 - i) * 3600_000),
      },
    });
    booked++;

    await prisma.appointmentStatusHistory.create({
      data: { appointmentId: appointment.id, toStatus: "PENDING", note: "Booked via patient app" },
    });
    if (status !== "PENDING") {
      await prisma.appointmentStatusHistory.create({
        data: { appointmentId: appointment.id, fromStatus: "PENDING", toStatus: status as never },
      });
    }

    if (status === "COMPLETED") {
      const payment = await prisma.payment.create({
        data: {
          appointmentId: appointment.id,
          userId: patient.userId,
          provider: "mock",
          orderId: `order_mock_seed${i}`,
          paymentId: `pay_mock_seed${i}`,
          amount: i % 3 === 0 ? doctor.onlineFee : doctor.consultationFee,
          status: "PAID",
          paidAt: appointment.date,
        },
      });
      void payment;

      await prisma.prescription.create({
        data: {
          appointmentId: appointment.id,
          doctorId: doctor.id,
          patientId: patient.id,
          diagnosis: "Viral fever with mild dehydration",
          notes: "Continue paracetamol only if temperature exceeds 100°F.",
          followUp: "Review after 5 days if symptoms persist.",
          medicines: {
            create: [
              { medicine: "Paracetamol", dosage: "500 mg", frequency: "3 times/day", duration: "5 days", instructions: "After food" },
              { medicine: "ORS solution", dosage: "1 sachet", frequency: "as needed", duration: "5 days", instructions: "With water, after each loose motion" },
            ],
          },
        },
      });

      await prisma.medicalRecord.create({
        data: {
          patientId: patient.id,
          appointmentId: appointment.id,
          title: "Consultation notes",
          category: "DOCTOR_NOTE",
          content: "Patient presented with fever for 4 days. Advised supportive care and hydration.",
        },
      });

      if (i % 4 === 0) {
        await prisma.review.create({
          data: {
            appointmentId: appointment.id,
            doctorId: doctor.id,
            patientId: patient.id,
            rating: pick([5, 4, 5, 3], i),
            comment: pick(
              ["Very thorough and patient while explaining.", "Quick consultation, clear advice.", "Waited a while but the doctor was attentive.", "Helpful and polite."],
              i
            ),
          },
        });
      }
    }
  }

  // Recompute ratings from seeded reviews.
  for (const doctor of doctors) {
    const agg = await prisma.review.aggregate({
      where: { doctorId: doctor.id },
      _avg: { rating: true },
      _count: { _all: true },
    });
    await prisma.doctor.update({
      where: { id: doctor.id },
      data: { rating: Number((agg._avg.rating ?? 4.6).toFixed(2)) || 4.6, reviewCount: agg._count._all },
    });
  }

  // ── Guarantee demo patients have upcoming appointments (dev only) ──
  for (const patientIdx of [0, 1, 2]) {
    const doctor = doctors[patientIdx];
    if (doctor.status !== "VERIFIED") continue;
    const patient = patients[patientIdx];
    const [h, m] = ["16:00", "16:30", "17:00"][patientIdx].split(":").map(Number);
    const futureDate = new Date(Date.UTC(
      today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + patientIdx + 2
    ));
    const startTime = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    const created = await prisma.appointment.create({
      data: {
        patientId: patient.id,
        doctorId: doctor.id,
        date: futureDate,
        startTime,
        endTime: `${String(h + 1).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
        mode: patientIdx === 1 ? "IN_PERSON" : "VIDEO",
        status: "CONFIRMED",
        reason: REASONS[patientIdx],
        slotKey: `${doctor.id}|${futureDate.toISOString().slice(0, 10)}|${startTime}`,
        meetingRoom: patientIdx === 1 ? null : `mediai-demo-future${patientIdx}`,
      },
    });
    await prisma.appointmentStatusHistory.createMany({
      data: [
        { appointmentId: created.id, toStatus: "PENDING", note: "Booked via patient app" },
        { appointmentId: created.id, fromStatus: "PENDING", toStatus: "CONFIRMED", note: "Confirmed by doctor" },
      ],
    });
    booked++;
  }

  await prisma.systemSetting.createMany({
    data: [
      { key: "platform_name", value: "MediAI" },
      { key: "emergency_number", value: "112" },
      { key: "currency", value: "INR" },
      { key: "timezone", value: "Asia/Kolkata" },
      { key: "maintenance_mode", value: false },
      { key: "demo_mode", value: true },
      { key: "cancellation_free_hours", value: 24 },
      { key: "reminder_offsets_minutes", value: [1440, 60, 15] },
      { key: "cancellation_policy", value: "Free cancellation up to 24 hours before the appointment." },
      { key: "refund_policy", value: "Refunds are processed to the original payment method within 5-7 business days." },
    ],
  });

  console.log(`✅ Seed complete:
   • ${specializations.length} specializations
   • ${clinics.length} clinics
   • ${doctors.length} doctors (1 pending verification)
   • ${patients.length} patients
   • ${booked} appointments
   • Demo logins: patient@example.com / doctor@example.com / admin@example.com (Password per docs)`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
