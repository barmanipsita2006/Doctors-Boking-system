/**
 * Central query-key factory — every cache entry in the app is derived from
 * here so invalidation after mutations is predictable.
 */
export const qk = {
  auth: {
    me: ["auth", "me"] as const,
  },
  settings: {
    public: ["settings", "public"] as const,
  },
  specializations: ["specializations"] as const,
  doctors: {
    search: (params: Record<string, unknown>) => ["doctors", "search", params] as const,
    detail: (id: string) => ["doctors", "detail", id] as const,
    availability: (id: string, date: string, mode: string) =>
      ["doctors", "availability", id, date, mode] as const,
    range: (id: string, from: string, days: number) =>
      ["doctors", "range", id, from, days] as const,
  },
  reviews: {
    doctor: (id: string) => ["reviews", "doctor", id] as const,
  },
  appointments: {
    list: (params: Record<string, unknown>) => ["appointments", "list", params] as const,
    detail: (id: string) => ["appointments", "detail", id] as const,
  },
  dashboard: ["patients", "dashboard"] as const,
  profile: {
    me: ["patients", "me"] as const,
    contacts: ["patients", "emergency-contacts"] as const,
  },
  records: {
    documents: ["records", "documents"] as const,
    structured: ["records", "structured"] as const,
  },
  prescriptions: {
    list: ["prescriptions", "list"] as const,
    detail: (id: string) => ["prescriptions", "detail", id] as const,
  },
  notifications: {
    list: ["notifications", "list"] as const,
    unread: ["notifications", "unread"] as const,
  },
  ai: {
    conversations: ["ai", "conversations"] as const,
    conversation: (id: string) => ["ai", "conversation", id] as const,
  },
} as const;
