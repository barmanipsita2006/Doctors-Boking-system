import { redirect } from "next/navigation";

/**
 * `/doctor` is the portal root. The portal's landing screen is the dashboard,
 * so keep the bare segment a cheap server-side redirect (no client JS, no data
 * fetching, no layout flicker).
 */
export default function DoctorIndexPage() {
  redirect("/doctor/dashboard");
}
