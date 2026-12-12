import type { ConsultationMode, Gender, SpecializationDto } from "../../lib/types";

export interface SearchFilters {
  q: string;
  specialization: string;
  minFee: string;
  maxFee: string;
  minRating: string;
  experience: string;
  gender: string;
  language: string;
  consultationType: string;
  date: string;
  sort: string;
  page: string;
}

export const EMPTY_FILTERS: SearchFilters = {
  q: "",
  specialization: "",
  minFee: "",
  maxFee: "",
  minRating: "",
  experience: "",
  gender: "",
  language: "",
  consultationType: "",
  date: "",
  sort: "rating",
  page: "1",
};

export const SORT_OPTIONS = [
  { value: "rating", label: "Top rated" },
  { value: "relevance", label: "Most relevant" },
  { value: "experience", label: "Most experienced" },
  { value: "fee_asc", label: "Fee: low to high" },
  { value: "fee_desc", label: "Fee: high to low" },
  { value: "availability", label: "Earliest availability" },
];

export const GENDER_OPTIONS = [
  { value: "", label: "Any gender" },
  { value: "FEMALE", label: "Female doctor" },
  { value: "MALE", label: "Male doctor" },
  { value: "OTHER", label: "Other" },
  { value: "PREFER_NOT_TO_SAY", label: "Prefer not to say" },
];

export const RATING_OPTIONS = [
  { value: "", label: "Any rating" },
  { value: "4", label: "4.0 and above" },
  { value: "4.5", label: "4.5 and above" },
];

export const EXPERIENCE_OPTIONS = [
  { value: "", label: "Any experience" },
  { value: "3", label: "3+ years" },
  { value: "5", label: "5+ years" },
  { value: "10", label: "10+ years" },
  { value: "15", label: "15+ years" },
];

export const MODE_OPTIONS = [
  { value: "", label: "Any mode" },
  { value: "VIDEO", label: "Video consultation" },
  { value: "IN_PERSON", label: "Clinic visit" },
  { value: "AUDIO", label: "Audio consultation" },
  { value: "CHAT", label: "Chat consultation" },
];

const FEE_OPTIONS = [
  { value: "", label: "Any fee" },
  { value: "300", label: "Under ₹300" },
  { value: "500", label: "Under ₹500" },
  { value: "800", label: "Under ₹800" },
  { value: "1500", label: "Under ₹1,500" },
];
export { FEE_OPTIONS };

/** Reads the canonical filter state out of the URL (single source of truth). */
export function filtersFromParams(params: URLSearchParams): SearchFilters {
  const read = (key: keyof SearchFilters, fallback = "") =>
    params.get(key)?.trim() ?? fallback;
  return {
    q: read("q"),
    specialization: read("specialization"),
    minFee: read("minFee"),
    maxFee: read("maxFee"),
    minRating: read("minRating"),
    experience: read("experience"),
    gender: read("gender"),
    language: read("language"),
    consultationType: read("consultationType"),
    date: read("date"),
    sort: read("sort", "rating"),
    page: read("page", "1"),
  };
}

/** Only non-default values reach the API (keeps query keys tidy). */
export function apiParamsFromFilters(filters: SearchFilters): Record<string, string | number> {
  const params: Record<string, string | number> = { limit: 12 };
  const push = (key: string, value: string) => {
    if (value) params[key] = value;
  };
  push("q", filters.q);
  push("specialization", filters.specialization);
  push("minFee", filters.minFee);
  push("maxFee", filters.maxFee);
  push("minRating", filters.minRating);
  push("experience", filters.experience);
  push("gender", filters.gender);
  push("language", filters.language);
  push("consultationType", filters.consultationType);
  push("date", filters.date);
  push("sort", filters.sort === "rating" ? "" : filters.sort);
  const page = Number(filters.page);
  if (page > 1) params.page = page;
  return params;
}

export function activeFilterCount(filters: SearchFilters): number {
  return (
    ["q", "specialization", "minFee", "maxFee", "minRating", "experience", "gender", "language", "consultationType", "date"] as const
  ).filter((key) => filters[key]).length;
}

export function specializationOptions(items: SpecializationDto[]): Array<{ value: string; label: string }> {
  return [
    { value: "", label: "All specialities" },
    ...items.map((item) => ({
      value: item.slug,
      label: `${item.name} (${item.doctorCount})`,
    })),
  ];
}

export type { ConsultationMode, Gender };
