import type { Metadata } from "next";
import { ReviewsView } from "./view";

export const metadata: Metadata = {
  title: "Reviews",
  description: "Moderate patient reviews before they appear on doctor profiles.",
};

export default function AdminReviewsPage() {
  return <ReviewsView />;
}
