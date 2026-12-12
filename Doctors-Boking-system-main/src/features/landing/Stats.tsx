"use client";

/**
 * Landing counters. Every value comes from the API:
 *  - `total`   ← `pagination.total` of `GET /doctors`
 *  - `specialties` ← `GET /specializations`.length
 *  - `video`   ← `pagination.total` of `GET /doctors?consultationType=VIDEO`
 *
 * The final number is rendered as plain text first, so reduced-motion users
 * (and no-JS crawlers) always see the real value; GSAP counts up from zero
 * only inside `(prefers-reduced-motion: no-preference)`.
 */
export interface StatsProps {
  total: number | null;
  specialties: number | null;
  video: number | null;
  loading: boolean;
}

function StatSkeleton() {
  return (
    <div className="card p-6" aria-hidden="true">
      <div className="h-9 w-24 rounded-md bg-bone" />
      <div className="mt-3 h-3 w-32 rounded bg-bone" />
    </div>
  );
}

export function Stats({ total, specialties, video, loading }: StatsProps) {
  const items: Array<{ value: number; label: string; hint: string }> = [
    {
      value: total ?? 0,
      label: "Doctors in the directory",
      hint: "Every one credential-checked",
    },
    {
      value: specialties ?? 0,
      label: "Specialities covered",
      hint: "From dermatology to cardiology",
    },
    {
      value: video ?? 0,
      label: "Offer video consultations",
      hint: "Meet them from home",
    },
  ];

  if (loading) {
    return (
      <section aria-label="Platform statistics" className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatSkeleton />
          <StatSkeleton />
          <StatSkeleton />
        </div>
      </section>
    );
  }

  if (total === null && specialties === null && video === null) return null;

  return (
    <section aria-label="Platform statistics" className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <dl className="grid gap-4 sm:grid-cols-3">
        {items.map((item) => (
          <div key={item.label} data-reveal className="card p-6">
            <dt className="label-eyebrow">{item.label}</dt>
            <dd
              data-count-to={item.value}
              className="tabular mt-2 font-display text-4xl font-extrabold tracking-tight text-primary-ink"
            >
              {item.value.toLocaleString("en-IN")}
            </dd>
            <p className="mt-1 text-sm text-muted">{item.hint}</p>
          </div>
        ))}
      </dl>
    </section>
  );
}
