import { FormSkeleton } from "@/components/ui/Skeleton";

/** Suspense fallback for auth screens that read `useSearchParams`. */
export function AuthFormSkeleton() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-12">
      <div className="space-y-3">
        <div className="h-3 w-28 rounded bg-bone" aria-hidden="true" />
        <div className="h-8 w-3/4 rounded-md bg-bone" aria-hidden="true" />
        <div className="h-3 w-full rounded bg-bone" aria-hidden="true" />
      </div>
      <div className="mt-7">
        <FormSkeleton fields={3} />
      </div>
    </div>
  );
}
