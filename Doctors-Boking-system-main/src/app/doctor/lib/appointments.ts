import { http } from "@/lib/api";
import type { AppointmentListItem, AppointmentListResponse } from "@/lib/types";

const PAGE_SIZE = 100;
/** Hard cap on pagination fan-out — the console only needs name lookups. */
const MAX_PAGES = 5;

/**
 * Reads the doctor's appointment ledger as one flat list.
 *
 * The API has no doctor-facing patient index and `GET /prescriptions` does not
 * embed the patient, so the portal derives names by joining on `appointmentId`.
 * Page 1 is always fetched; the remaining pages only when they exist (capped).
 */
export async function fetchAppointmentLedger(): Promise<AppointmentListItem[]> {
  const first = await http.get<AppointmentListResponse>("/appointments", {
    params: { page: 1, limit: PAGE_SIZE },
  });

  const pages = Math.min(first.pagination?.totalPages ?? 1, MAX_PAGES);
  const rest =
    pages > 1
      ? await Promise.all(
          Array.from({ length: pages - 1 }, (_, index) =>
            http.get<AppointmentListResponse>("/appointments", {
              params: { page: index + 2, limit: PAGE_SIZE },
            })
          )
        )
      : [];

  return [...first.data, ...rest.flatMap((page) => page.data)];
}

/** `appointmentId → patient display name`, for rows that only carry the id. */
export function buildPatientNameIndex(rows: AppointmentListItem[]): Map<string, string> {
  const index = new Map<string, string>();
  for (const row of rows) {
    if (!index.has(row.id)) index.set(row.id, row.patient.fullName);
  }
  return index;
}
