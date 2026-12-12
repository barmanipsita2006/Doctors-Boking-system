/**
 * Doctor-portal query keys.
 *
 * Prefixed with "doctor" so portal invalidation can never trip the patient
 * surface's cache entries (and vice versa).
 */
export const dk = {
  me: ["doctor", "me"] as const,
  stats: ["doctor", "stats"] as const,
  appointments: (params: Record<string, unknown>) => ["doctor", "appointments", params] as const,
  appointment: (id: string) => ["doctor", "appointment", id] as const,
  availability: ["doctor", "availability"] as const,
  blocked: ["doctor", "blocked"] as const,
  patients: ["doctor", "patients"] as const,
  patient: (id: string) => ["doctor", "patient", id] as const,
  documents: (patientId: string) => ["doctor", "documents", patientId] as const,
  prescriptions: ["doctor", "prescriptions"] as const,
  prescription: (id: string) => ["doctor", "prescription", id] as const,
  conversations: ["doctor", "conversations"] as const,
  thread: (conversationId: string) => ["doctor", "thread", conversationId] as const,
  notifications: ["doctor", "notifications"] as const,
  unread: ["doctor", "notifications", "unread"] as const,
  profile: ["doctor", "profile"] as const,
} as const;
