import type { Metadata } from "next";
import { AdminChrome } from "./_components/AdminChrome";
import "./admin.css";

export const metadata: Metadata = {
  title: {
    default: "Ops console",
    template: "%s · MediAI Ops",
  },
  description:
    "MediAI administrator console — verification, bookings, payments, moderation and platform settings.",
  robots: { index: false, follow: false },
};

/**
 * Admin segment root: owns `admin.css` and the ops shell. The shell itself is
 * a client component (it needs the pathname to decide between the bare login
 * route and the guarded console).
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminChrome>{children}</AdminChrome>;
}
