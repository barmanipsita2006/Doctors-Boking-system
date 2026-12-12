import { notFound } from "next/navigation";

/**
 * Unmatched `/admin/*` URLs fall through to Next's built-in 404 (the root
 * `app/not-found.tsx` owns unmatched URLs, and the root is not ours to edit).
 * Throwing `notFound()` from inside this segment renders the ops-branded
 * `admin/not-found.tsx` instead, with a real 404 status.
 */
export const dynamic = "force-dynamic";

export default function AdminCatchAllPage() {
  notFound();
}
