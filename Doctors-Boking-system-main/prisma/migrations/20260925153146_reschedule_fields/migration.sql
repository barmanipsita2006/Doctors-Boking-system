-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "rescheduleReason" TEXT,
ADD COLUMN     "rescheduleRequestDate" DATE,
ADD COLUMN     "rescheduleRequestTime" TEXT;
