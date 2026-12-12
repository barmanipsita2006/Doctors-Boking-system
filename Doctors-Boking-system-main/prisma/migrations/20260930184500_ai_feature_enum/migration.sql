-- Additional AI observability features (prep, copilot, admin analytics, reviews).
ALTER TYPE "AIRequestFeature" ADD VALUE IF NOT EXISTS 'APPOINTMENT_PREP';
ALTER TYPE "AIRequestFeature" ADD VALUE IF NOT EXISTS 'DOCTOR_COPILOT';
ALTER TYPE "AIRequestFeature" ADD VALUE IF NOT EXISTS 'ADMIN_ANALYTICS';
ALTER TYPE "AIRequestFeature" ADD VALUE IF NOT EXISTS 'REVIEW_ANALYSIS';
