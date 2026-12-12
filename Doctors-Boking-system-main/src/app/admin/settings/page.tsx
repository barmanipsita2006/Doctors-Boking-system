import type { Metadata } from "next";
import { SettingsView } from "./view";

export const metadata: Metadata = {
  title: "Settings",
  description: "Platform settings, integrations and the maintenance switch.",
};

export default function AdminSettingsPage() {
  return <SettingsView />;
}
