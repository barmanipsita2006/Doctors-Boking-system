import { redirect } from "next/navigation";

/**
 * `/admin` is the console's home — the dashboard lives at its own route so
 * it can carry its own metadata, so the index just forwards there.
 */
export default function AdminIndexPage() {
  redirect("/admin/dashboard");
}
