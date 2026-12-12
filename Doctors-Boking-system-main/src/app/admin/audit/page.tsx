import type { Metadata } from "next";
import { AuditView } from "./view";

export const metadata: Metadata = {
  title: "Audit log",
  description: "Who did what, when and from where.",
};

export default function AdminAuditPage() {
  return <AuditView />;
}
