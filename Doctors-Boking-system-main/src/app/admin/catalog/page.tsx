import type { Metadata } from "next";
import { CatalogView } from "./view";

export const metadata: Metadata = {
  title: "Catalog",
  description: "Specializations and clinics that back search, booking and AI triage.",
};

export default function AdminCatalogPage() {
  return <CatalogView />;
}
