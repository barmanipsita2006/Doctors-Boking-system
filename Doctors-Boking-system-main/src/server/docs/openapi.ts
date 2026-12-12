/**
 * OpenAPI 3 description of every route handler in this app (§63).
 * Served verbatim from `/api/openapi.json` and rendered by the offline Swagger
 * UI at `/api/docs`. Paths are relative to the `servers` entry (`/api/v1`);
 * `/api/docs` and `/api/openapi.json` live outside that prefix and are listed
 * under `x-meta-paths` for completeness.
 */

const security = [{ cookieAuth: [] }, { bearerAuth: [] }];
const noSecurity: unknown[] = [];

const idParam = {
  name: "id",
  in: "path",
  required: true,
  schema: { type: "string" },
} as const;

const pageQuery = [
  { name: "page", in: "query", schema: { type: "integer", default: 1 } },
  { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
];

const ok = { description: "OK" };
const created = { description: "Created" };

function err(code: string, description: string) {
  return {
    description,
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/Error" },
        example: { success: false, message: description, error: { code } },
      },
    },
  };
}

const errorResponses = {
  400: err("VALIDATION_ERROR", "Validation failed"),
  401: err("UNAUTHENTICATED", "Unauthenticated"),
  403: err("FORBIDDEN", "Forbidden"),
  404: err("NOT_FOUND", "Not found"),
  409: err("CONFLICT", "Conflict"),
  429: err("RATE_LIMITED", "Rate limited"),
  503: err("MAINTENANCE", "Under maintenance"),
};

const errorRef = { $ref: "#/components/schemas/Error" };

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "MediAI API",
    version: "1.0.0",
    description:
      "AI-Powered Doctor Booking & Healthcare Management System. All responses use the envelope `{ success, message, data }` or `{ success, message, error: { code, details? } }`. " +
      "Realtime events (`notification`, `message`, `typing`, `ping`) are delivered over `GET /stream` (SSE) instead of WebSockets.",
  },
  servers: [{ url: "/api/v1" }],
  components: {
    securitySchemes: {
      cookieAuth: { type: "apiKey", in: "cookie", name: "mediai_at" },
      bearerAuth: { type: "http", scheme: "bearer" },
    },
    schemas: {
      Error: {
        type: "object",
        required: ["success", "message", "error"],
        properties: {
          success: { type: "boolean", example: false },
          message: { type: "string" },
          error: {
            type: "object",
            required: ["code"],
            properties: {
              code: { type: "string", example: "SLOT_UNAVAILABLE" },
              details: { type: "array", items: { type: "object" } },
            },
          },
        },
      },
      Success: {
        type: "object",
        required: ["success", "message", "data"],
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string" },
          data: {},
        },
      },
      Pagination: {
        type: "object",
        properties: {
          page: { type: "integer" },
          limit: { type: "integer" },
          total: { type: "integer" },
          totalPages: { type: "integer" },
        },
      },
      Doctor: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          fullName: { type: "string" },
          specialization: { type: "object" },
          rating: { type: "number" },
          consultationFee: { type: "integer", description: "INR" },
          nextAvailable: { type: "object", nullable: true },
        },
      },
      Appointment: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          date: { type: "string", example: "2026-09-28" },
          startTime: { type: "string", example: "10:00" },
          status: {
            type: "string",
            enum: [
              "PENDING",
              "CONFIRMED",
              "COMPLETED",
              "CANCELLED",
              "REJECTED",
              "RESCHEDULED",
              "NO_SHOW",
            ],
          },
          mode: { type: "string", enum: ["IN_PERSON", "VIDEO", "AUDIO", "CHAT"] },
        },
      },
    },
  },
  security,
  paths: {
    // ── Meta / health ──
    "/health": {
      get: {
        security: noSecurity,
        tags: ["meta"],
        summary: "Liveness probe — no auth, no DB",
        responses: { "200": ok },
      },
    },
    "/settings/public": {
      get: {
        security: noSecurity,
        tags: ["meta"],
        summary: "Public platform settings (emergency number, branding, providers)",
        responses: { "200": ok },
      },
    },

    // ── Auth ──
    "/auth/register/patient": {
      post: {
        security: noSecurity,
        tags: ["auth"],
        summary: "Register a patient (sets auth cookies)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["fullName", "email", "phone", "password", "gender"],
                properties: {
                  fullName: { type: "string" },
                  email: { type: "string", format: "email" },
                  phone: { type: "string" },
                  password: { type: "string" },
                  gender: { type: "string", enum: ["MALE", "FEMALE", "OTHER"] },
                },
              },
            },
          },
        },
        responses: { "201": created, 400: errorResponses[400], 409: errorResponses[409] },
      },
    },
    "/auth/register/doctor": {
      post: {
        security: noSecurity,
        tags: ["auth"],
        summary: "Register a doctor (pending verification)",
        responses: { "201": created, 409: errorResponses[409] },
      },
    },
    "/auth/login": {
      post: {
        security: noSecurity,
        tags: ["auth"],
        summary: "Sign in — sets HTTP-only `mediai_at` / `mediai_rt` cookies",
        responses: { "200": ok, 401: errorResponses[401] },
      },
    },
    "/auth/refresh": {
      post: {
        security: noSecurity,
        tags: ["auth"],
        summary: "Rotate the refresh token and issue a new access token",
        responses: { "200": ok, 401: errorResponses[401] },
      },
    },
    "/auth/logout": {
      post: {
        security: noSecurity,
        tags: ["auth"],
        summary: "Revoke the session and clear cookies",
        responses: { "200": ok },
      },
    },
    "/auth/me": {
      get: { tags: ["auth"], summary: "Current user profile", responses: { "200": ok, 401: errorResponses[401] } },
    },
    "/auth/forgot-password": {
      post: {
        security: noSecurity,
        tags: ["auth"],
        summary: "Request a password reset code",
        responses: { "200": ok, 429: errorResponses[429] },
      },
    },
    "/auth/reset-password": {
      post: {
        security: noSecurity,
        tags: ["auth"],
        summary: "Reset a password with a code",
        responses: { "200": ok, 400: errorResponses[400] },
      },
    },

    // ── Doctors ──
    "/doctors": {
      get: {
        security: noSecurity,
        tags: ["doctors"],
        summary: "Search doctors (paginated, DB-backed)",
        parameters: [
          { name: "q", in: "query", schema: { type: "string" } },
          { name: "specialization", in: "query", schema: { type: "string" } },
          { name: "location", in: "query", schema: { type: "string" } },
          { name: "maxFee", in: "query", schema: { type: "integer" } },
          { name: "minRating", in: "query", schema: { type: "number" } },
          { name: "gender", in: "query", schema: { type: "string", enum: ["MALE", "FEMALE"] } },
          {
            name: "consultationType",
            in: "query",
            schema: { type: "string", enum: ["IN_PERSON", "VIDEO", "AUDIO", "CHAT"] },
          },
          {
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: ["relevance", "rating", "experience", "fee_asc", "fee_desc", "availability"],
            },
          },
          ...pageQuery,
        ],
        responses: { "200": { description: "Paginated doctor list" } },
      },
    },
    "/doctors/me/profile": {
      get: { tags: ["doctors"], summary: "Doctor's own profile", responses: { "200": ok, 401: errorResponses[401] } },
      patch: { tags: ["doctors"], summary: "Update own profile", responses: { "200": ok, 403: errorResponses[403] } },
    },
    "/doctors/{id}": {
      get: {
        security: noSecurity,
        tags: ["doctors"],
        summary: "Doctor public profile",
        parameters: [idParam],
        responses: { "200": ok, 404: errorResponses[404] },
      },
    },
    "/doctors/{id}/availability": {
      get: {
        security: noSecurity,
        tags: ["doctors"],
        summary: "Real free slots for a date (DB-backed)",
        parameters: [idParam, { name: "date", in: "query", schema: { type: "string", example: "2026-09-28" } }],
        responses: { "200": ok },
      },
    },
    "/doctors/{id}/availability/range": {
      get: {
        security: noSecurity,
        tags: ["doctors"],
        summary: "Free slots across a date range",
        parameters: [idParam],
        responses: { "200": ok },
      },
    },

    // ── Availability (DOCTOR) ──
    "/availability": {
      get: { tags: ["availability"], summary: "Weekly schedule (DOCTOR)", responses: { "200": ok, 403: errorResponses[403] } },
      put: { tags: ["availability"], summary: "Replace the weekly schedule (DOCTOR)", responses: { "200": ok, 400: errorResponses[400] } },
    },
    "/availability/blocked": {
      get: { tags: ["availability"], summary: "Blocked slots", responses: { "200": ok } },
      post: { tags: ["availability"], summary: "Block a slot/range", responses: { "201": created, 409: errorResponses[409] } },
    },
    "/availability/blocked/{id}": {
      delete: {
        tags: ["availability"],
        summary: "Remove a blocked slot",
        parameters: [idParam],
        responses: { "200": ok, 404: errorResponses[404] },
      },
    },

    // ── Appointments ──
    "/appointments": {
      get: {
        tags: ["appointments"],
        summary: "List appointments (role-scoped)",
        parameters: [
          { name: "status", in: "query", schema: { type: "string" } },
          { name: "from", in: "query", schema: { type: "string" } },
          { name: "to", in: "query", schema: { type: "string" } },
          ...pageQuery,
        ],
        responses: { "200": ok, 401: errorResponses[401] },
      },
      post: {
        tags: ["appointments"],
        summary: "Book an appointment (double-booking protected)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["doctorId", "date", "startTime", "mode"],
                properties: {
                  doctorId: { type: "string", format: "uuid" },
                  date: { type: "string", example: "2026-09-28" },
                  startTime: { type: "string", example: "10:00" },
                  mode: { type: "string", enum: ["IN_PERSON", "VIDEO", "AUDIO", "CHAT"] },
                  reason: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "201": created,
          409: err("SLOT_UNAVAILABLE", "Slot no longer available"),
        },
      },
    },
    "/appointments/stats": {
      get: { tags: ["appointments"], summary: "Role-scoped appointment counts", responses: { "200": ok } },
    },
    "/appointments/{id}": {
      get: {
        tags: ["appointments"],
        summary: "Appointment detail (ownership checked)",
        parameters: [idParam],
        responses: { "200": ok, 403: errorResponses[403], 404: errorResponses[404] },
      },
      delete: {
        tags: ["appointments"],
        summary: "Cancel an appointment",
        parameters: [idParam],
        responses: { "200": ok, 409: err("INVALID_TRANSITION", "Invalid transition") },
      },
    },
    "/appointments/{id}/status": {
      patch: {
        tags: ["appointments"],
        summary: "State machine transition (confirm/reject/complete/cancel/no-show)",
        description:
          "Patient: cancel. Doctor: confirm/reject/complete/no-show. Admin: anything. Invalid transitions → 409 INVALID_TRANSITION.",
        parameters: [idParam],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["status"],
                properties: {
                  status: { type: "string", enum: ["CONFIRMED", "REJECTED", "COMPLETED", "NO_SHOW", "CANCELLED"] },
                  note: { type: "string" },
                },
              },
            },
          },
        },
        responses: { "200": ok, 403: errorResponses[403], 409: err("INVALID_TRANSITION", "Invalid transition") },
      },
    },
    "/appointments/{id}/reschedule": {
      post: {
        tags: ["appointments"],
        summary: "Patient requests a reschedule",
        parameters: [idParam],
        responses: { "200": ok, 403: errorResponses[403] },
      },
    },
    "/appointments/{id}/reschedule/respond": {
      post: {
        tags: ["appointments"],
        summary: "Doctor accepts or declines a reschedule request",
        parameters: [idParam],
        responses: { "200": ok, 409: errorResponses[409] },
      },
    },

    // ── Payments ──
    "/payments/{appointmentId}/order": {
      post: {
        tags: ["payments"],
        summary: "Create a payment order (Razorpay or dev mock)",
        parameters: [{ name: "appointmentId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": ok, 403: errorResponses[403] },
      },
    },
    "/payments/{appointmentId}/verify": {
      post: {
        tags: ["payments"],
        summary: "Verify the payment server-side and confirm the appointment",
        parameters: [{ name: "appointmentId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": ok, 400: err("PAYMENT_FAILED", "Payment verification failed") },
      },
    },
    "/payments/{appointmentId}/refund": {
      post: {
        tags: ["payments"],
        summary: "Request a refund (lifecycle REQUESTED → PROCESSING → REFUNDED)",
        parameters: [{ name: "appointmentId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "201": created, 409: errorResponses[409] },
      },
    },

    // ── Records & prescriptions ──
    "/medical-records": {
      get: {
        tags: ["records"],
        summary: "Structured medical records",
        parameters: [{ name: "patientId", in: "query", schema: { type: "string", format: "uuid" } }],
        responses: { "200": ok, 403: errorResponses[403] },
      },
      post: {
        tags: ["records"],
        summary: "Add a structured record",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["title", "category"],
                properties: {
                  patientId: { type: "string", format: "uuid" },
                  title: { type: "string" },
                  category: { type: "string", enum: ["HISTORY", "LAB_REPORT", "DOCTOR_NOTE", "SUMMARY"] },
                  content: { type: "string" },
                },
              },
            },
          },
        },
        responses: { "201": created, 403: errorResponses[403] },
      },
    },
    "/medical-records/documents": {
      get: {
        tags: ["records"],
        summary: "List medical documents",
        parameters: [{ name: "patientId", in: "query", schema: { type: "string", format: "uuid" } }],
        responses: { "200": ok, 403: errorResponses[403] },
      },
      post: {
        tags: ["records"],
        summary: "Upload a document (multipart `file`, ≤10 MB, PDF/JPG/PNG/WEBP)",
        description: "Private storage — never publicly served; download is authorization-checked.",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["file"],
                properties: {
                  file: { type: "string", format: "binary" },
                  patientId: { type: "string", format: "uuid" },
                  category: { type: "string" },
                },
              },
            },
          },
        },
        responses: { "201": created, 400: errorResponses[400], 403: errorResponses[403] },
      },
    },
    "/medical-records/documents/{id}/download": {
      get: {
        tags: ["records"],
        summary: "Download a document (private, authorized)",
        parameters: [idParam],
        responses: { "200": { description: "File bytes" }, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    "/medical-records/documents/{id}/summarize": {
      post: {
        tags: ["records"],
        summary: "AI document summary (cached; honest “not extracted” fallback)",
        parameters: [idParam],
        responses: { "200": ok, 403: errorResponses[403] },
      },
    },
    "/medical-records/documents/{id}": {
      delete: {
        tags: ["records"],
        summary: "Soft-delete a document",
        parameters: [idParam],
        responses: { "200": ok, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    "/prescriptions": {
      get: { tags: ["records"], summary: "List prescriptions (role-scoped)", responses: { "200": ok } },
      post: {
        tags: ["records"],
        summary: "Create a prescription (DOCTOR) — completes the appointment",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["appointmentId", "medicines"],
                properties: {
                  appointmentId: { type: "string", format: "uuid" },
                  diagnosis: { type: "string" },
                  notes: { type: "string" },
                  followUp: { type: "string" },
                  followUpDate: { type: "string", example: "2026-10-05" },
                  medicines: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["medicine", "dosage", "frequency", "duration"],
                      properties: {
                        medicine: { type: "string" },
                        dosage: { type: "string" },
                        frequency: { type: "string" },
                        duration: { type: "string" },
                        instructions: { type: "string" },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: { "201": created, 403: errorResponses[403], 409: errorResponses[409] },
      },
    },
    "/prescriptions/{id}": {
      get: {
        tags: ["records"],
        summary: "Printable prescription detail",
        parameters: [idParam],
        responses: { "200": ok, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },

    // ── Reviews ──
    "/reviews": {
      post: {
        tags: ["reviews"],
        summary: "Review a completed appointment (once)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["appointmentId", "rating"],
                properties: {
                  appointmentId: { type: "string", format: "uuid" },
                  rating: { type: "integer", minimum: 1, maximum: 5 },
                  comment: { type: "string" },
                },
              },
            },
          },
        },
        responses: { "201": created, 409: errorResponses[409] },
      },
    },
    "/reviews/doctor/{id}": {
      get: {
        security: noSecurity,
        tags: ["reviews"],
        summary: "Public reviews for a doctor",
        parameters: [idParam],
        responses: { "200": ok },
      },
    },

    // ── Notifications & chat ──
    "/notifications": {
      get: {
        tags: ["notifications"],
        summary: "Notification center",
        parameters: [
          { name: "unread", in: "query", schema: { type: "string", enum: ["true"] } },
          { name: "type", in: "query", schema: { type: "string" } },
          ...pageQuery,
        ],
        responses: { "200": ok },
      },
    },
    "/notifications/read-all": {
      patch: { tags: ["notifications"], summary: "Mark everything read", responses: { "200": ok } },
    },
    "/notifications/{id}/read": {
      patch: {
        tags: ["notifications"],
        summary: "Mark one notification read",
        parameters: [idParam],
        responses: { "200": ok, 404: errorResponses[404] },
      },
    },
    "/notifications/{id}": {
      delete: {
        tags: ["notifications"],
        summary: "Delete a notification",
        parameters: [idParam],
        responses: { "200": ok, 404: errorResponses[404] },
      },
    },
    "/messages/conversations": {
      get: { tags: ["chat"], summary: "Chat inbox (unread counts)", responses: { "200": ok } },
      post: {
        tags: ["chat"],
        summary: "Open (or reuse) a conversation",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  doctorId: { type: "string", format: "uuid" },
                  appointmentId: { type: "string", format: "uuid" },
                },
              },
            },
          },
        },
        responses: { "200": ok, "201": created, 403: errorResponses[403] },
      },
    },
    "/messages/conversations/{id}/typing": {
      post: {
        tags: ["Messages"],
        summary: "Broadcast typing indicator",
        description:
          "Marks the caller as typing (or stops) in this conversation; the other participant receives a `typing` SSE event. Clears automatically after 6 seconds.",
        operationId: "sendMessageTyping",
        security: [{ cookieAuth: [] }],
        parameters: [{ $ref: "#/components/parameters/PathId" }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["isTyping"],
                properties: { isTyping: { type: "boolean" } },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Typing indicator broadcast",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string" },
                    data: {
                      type: "object",
                      properties: { isTyping: { type: "boolean" } },
                    },
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "429": { $ref: "#/components/responses/TooManyRequests" },
        },
      },
    },
    "/messages/conversations/{id}/messages": {
      get: {
        tags: ["chat"],
        summary: "Messages in a conversation (marks the other side read)",
        parameters: [
          idParam,
          { name: "before", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "limit", in: "query", schema: { type: "integer", default: 50 } },
        ],
        responses: { "200": ok, 403: errorResponses[403] },
      },
      post: {
        tags: ["chat"],
        summary: "Send a message (pushed to participants over SSE)",
        parameters: [idParam],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { type: "object", required: ["body"], properties: { body: { type: "string" } } },
            },
          },
        },
        responses: { "201": created, 403: errorResponses[403] },
      },
    },
    "/stream": {
      get: {
        tags: ["realtime"],
        summary: "Server-Sent Events stream (Socket.IO replacement)",
        description:
          "`text/event-stream` authenticated by the `mediai_at` cookie. Events: `notification`, `message`, `typing`, `ping` (heartbeat ~25 s). " +
          "Use the browser `EventSource` (auto-reconnects); fall back to 30 s polling of `/notifications?unread=true`.",
        responses: {
          "200": { description: "text/event-stream" },
          401: errorResponses[401],
        },
      },
    },

    // ── AI ──
    "/ai/tools": {
      get: { tags: ["ai"], summary: "Machine-readable capability list", responses: { "200": ok } },
    },
    "/ai/chat": {
      post: {
        tags: ["ai"],
        summary: "MediAI Assistant conversation (20 / 15 min)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["message"],
                properties: { message: { type: "string" }, conversationId: { type: "string", format: "uuid" } },
              },
            },
          },
        },
        responses: { "200": ok, 429: errorResponses[429] },
      },
    },
    "/ai/conversations": {
      get: { tags: ["ai"], summary: "List AI conversations", responses: { "200": ok } },
    },
    "/ai/conversations/{id}": {
      get: { tags: ["ai"], summary: "AI conversation messages", parameters: [idParam], responses: { "200": ok, 404: errorResponses[404] } },
      delete: { tags: ["ai"], summary: "Clear an AI conversation", parameters: [idParam], responses: { "200": ok, 404: errorResponses[404] } },
    },
    "/ai/recommend": {
      post: {
        tags: ["ai"],
        summary: "AI-assisted doctor recommendation (real DB data)",
        responses: { "200": ok, 429: errorResponses[429] },
      },
    },
    "/ai/appointment-search": {
      post: {
        tags: ["ai"],
        summary: "Free text → structured search → real results",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { type: "object", required: ["message"], properties: { message: { type: "string" } } },
            },
          },
        },
        responses: { "200": ok, 400: errorResponses[400] },
      },
    },
    "/ai/appointments/{id}/summary": {
      get: {
        tags: ["ai"],
        summary: "Post-visit summary",
        parameters: [idParam],
        responses: { "200": ok, 403: errorResponses[403] },
      },
    },

    // ── Patients ──
    "/patients/me": {
      get: { tags: ["patients"], summary: "Own patient profile", responses: { "200": ok, 401: errorResponses[401] } },
      patch: { tags: ["patients"], summary: "Update own profile", responses: { "200": ok, 400: errorResponses[400] } },
    },
    "/patients/me/emergency-contacts": {
      get: { tags: ["patients"], summary: "List emergency contacts", responses: { "200": ok } },
      post: { tags: ["patients"], summary: "Add an emergency contact", responses: { "201": created, 400: errorResponses[400] } },
    },
    "/patients/me/emergency-contacts/{id}": {
      delete: {
        tags: ["patients"],
        summary: "Remove an emergency contact",
        parameters: [idParam],
        responses: { "200": ok, 404: errorResponses[404] },
      },
    },
    "/patients/dashboard": {
      get: { tags: ["patients"], summary: "Patient dashboard (upcoming, recent, counts, reviewable)", responses: { "200": ok } },
    },

    // ── Catalog ──
    "/specializations": {
      get: { security: noSecurity, tags: ["catalog"], summary: "List specializations", responses: { "200": ok } },
    },

    // ── Uploads ──
    "/uploads/{documentId}": {
      get: {
        tags: ["records"],
        summary: "Alias → 307 redirect to the authorized download route",
        parameters: [{ name: "documentId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "307": { description: "Redirect" }, 401: errorResponses[401] },
      },
    },

    // ── Admin ──
    "/admin/dashboard": {
      get: { tags: ["admin"], summary: "Dashboard cards", responses: { "200": ok, 403: errorResponses[403] } },
    },
    "/admin/analytics": {
      get: { tags: ["admin"], summary: "Chart series (14 days)", responses: { "200": ok, 403: errorResponses[403] } },
    },
    "/admin/doctors": {
      get: {
        tags: ["admin"],
        summary: "Doctor verification queue",
        parameters: [
          { name: "status", in: "query", schema: { type: "string" } },
          { name: "q", in: "query", schema: { type: "string" } },
          ...pageQuery,
        ],
        responses: { "200": ok, 403: errorResponses[403] },
      },
    },
    "/admin/doctors/{id}/status": {
      patch: {
        tags: ["admin"],
        summary: "Verify / reject / suspend a doctor",
        parameters: [idParam],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["status"],
                properties: {
                  status: { type: "string", enum: ["VERIFIED", "REJECTED", "SUSPENDED", "PENDING_VERIFICATION"] },
                  note: { type: "string" },
                },
              },
            },
          },
        },
        responses: { "200": ok, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    "/admin/patients": {
      get: {
        tags: ["admin"],
        summary: "Patient list",
        parameters: [{ name: "q", in: "query", schema: { type: "string" } }, ...pageQuery],
        responses: { "200": ok, 403: errorResponses[403] },
      },
    },
    "/admin/users/{id}/status": {
      patch: {
        tags: ["admin"],
        summary: "Suspend / reactivate a user",
        parameters: [idParam],
        responses: { "200": ok, 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    "/admin/appointments": {
      get: {
        tags: ["admin"],
        summary: "All appointments",
        parameters: [{ name: "status", in: "query", schema: { type: "string" } }, ...pageQuery],
        responses: { "200": ok, 403: errorResponses[403] },
      },
    },
    "/admin/payments": {
      get: {
        tags: ["admin"],
        summary: "All payments",
        parameters: [{ name: "status", in: "query", schema: { type: "string" } }, ...pageQuery],
        responses: { "200": ok, 403: errorResponses[403] },
      },
    },
    "/admin/refunds": {
      get: { tags: ["admin"], summary: "Refund queue", responses: { "200": ok, 403: errorResponses[403] } },
    },
    "/admin/refunds/{id}/process": {
      post: {
        tags: ["admin"],
        summary: "Process a refund (REQUESTED → PROCESSING → REFUNDED)",
        parameters: [idParam],
        responses: { "200": ok, 404: errorResponses[404] },
      },
    },
    "/admin/reviews": {
      get: { tags: ["admin"], summary: "Review moderation queue", responses: { "200": ok, 403: errorResponses[403] } },
    },
    "/admin/reviews/{id}/status": {
      patch: {
        tags: ["admin"],
        summary: "Approve / reject / re-pend a review",
        parameters: [idParam],
        responses: { "200": ok, 403: errorResponses[403] },
      },
    },
    "/admin/specializations": {
      get: { tags: ["admin"], summary: "Manage specializations", responses: { "200": ok, 403: errorResponses[403] } },
      post: { tags: ["admin"], summary: "Create a specialization", responses: { "201": created, 403: errorResponses[403] } },
    },
    "/admin/specializations/{id}": {
      delete: {
        tags: ["admin"],
        summary: "Delete a specialization (blocked while doctors use it)",
        parameters: [idParam],
        responses: { "200": ok, 409: errorResponses[409] },
      },
    },
    "/admin/clinics": {
      get: { tags: ["admin"], summary: "List clinics", responses: { "200": ok, 403: errorResponses[403] } },
      post: { tags: ["admin"], summary: "Create a clinic", responses: { "201": created, 403: errorResponses[403] } },
    },
    "/admin/ai/usage": {
      get: { tags: ["admin"], summary: "AI observability stats", responses: { "200": ok, 403: errorResponses[403] } },
    },
    "/admin/audit-logs": {
      get: {
        tags: ["admin"],
        summary: "Immutable audit trail",
        parameters: [{ name: "action", in: "query", schema: { type: "string" } }, ...pageQuery],
        responses: { "200": ok, 403: errorResponses[403] },
      },
    },
    "/admin/settings": {
      get: { tags: ["admin"], summary: "Platform settings", responses: { "200": ok, 403: errorResponses[403] } },
      put: {
        tags: ["admin"],
        summary: "Update settings (incl. `maintenance_mode`)",
        responses: { "200": ok, 403: errorResponses[403] },
      },
    },
  },
  "x-meta-paths": {
    "/api/docs": "Swagger UI (this page)",
    "/api/openapi.json": "This document",
  },
  "x-error-envelope": errorRef,
} as const;

/** Endpoint count helper — used by the smoke check in tests. */
export const OPENAPI_PATH_COUNT = Object.keys(openApiSpec.paths).length;
