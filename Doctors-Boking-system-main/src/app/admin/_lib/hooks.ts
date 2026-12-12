"use client";

/**
 * Small client hooks used across the admin portal.
 *
 * `useTableParams` keeps list filters in the URL *without* `useSearchParams`
 * (which would force a Suspense boundary on every route): it hydrates from
 * `location.search` after mount, writes with `history.replaceState`, and
 * re-hydrates on `popstate`.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/motion";

export interface TableParams<T extends Record<string, string>> {
  values: T;
  page: number;
  set: (key: string, value: string) => void;
  setMany: (patch: Partial<Record<keyof T, string>>) => void;
  setPage: (page: number) => void;
  reset: () => void;
}

function readSearch<T extends Record<string, string>>(defaults: T): Partial<T> {
  const params = new URLSearchParams(window.location.search);
  const next: Partial<T> = {};
  for (const key of Object.keys(defaults) as Array<keyof T>) {
    const fromUrl = params.get(String(key));
    if (fromUrl !== null) next[key] = fromUrl as T[keyof T];
  }
  return next;
}

/**
 * @param defaults module-level object (stable identity) of URL-backed filters.
 */
export function useTableParams<T extends Record<string, string>>(defaults: T): TableParams<T> {
  const [values, setValues] = useState<T>(defaults);

  // Hydrate once on the client — SSR always renders the defaults, so there is
  // no hydration mismatch.
  useEffect(() => {
    setValues((prev) => ({ ...prev, ...readSearch(prev) }));
  }, []);

  // Keep the address bar shareable/bookmarkable.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    for (const key of Object.keys(defaults)) {
      const value = values[key];
      if (value && value !== defaults[key]) params.set(key, value);
      else params.delete(key);
    }
    const qs = params.toString();
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", url);
  }, [values]);

  // Back/forward restores the filters.
  useEffect(() => {
    const onPop = () => setValues((prev) => ({ ...prev, ...readSearch(prev) }));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const set = useCallback(
    (key: string, value: string) => {
      setValues((prev) => {
        const next: Record<string, string> = { ...prev };
        next[key] = value;
        if (key !== "page") next.page = defaults.page;
        return next as T;
      });
    },
    [defaults]
  );

  const setMany = useCallback(
    (patch: Partial<Record<keyof T, string>>) => {
      setValues((prev) => {
        const next: Record<string, string> = { ...prev, ...patch };
        if (patch.page === undefined) next.page = defaults.page;
        return next as T;
      });
    },
    [defaults]
  );

  const setPage = useCallback((page: number) => {
    setValues((prev) => ({ ...prev, page: String(Math.max(1, page)) }));
  }, []);

  const reset = useCallback(() => setValues(defaults), [defaults]);

  return {
    values,
    page: Math.max(1, Number(values.page) || 1),
    set,
    setMany,
    setPage,
    reset,
  };
}

/** Debounces fast-changing input (search boxes) before it hits the API. */
export function useDebouncedValue<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/**
 * Search box wired to a `useTableParams` key: it hydrates from `?q=` on
 * mount (so deep links and the initial value agree) and pushes debounced
 * edits back into the URL. Returns `[value, setValue]`.
 */
export function useSearchInput<T extends Record<string, string>>(
  params: TableParams<T>,
  key = "q"
): [string, (value: string) => void] {
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 350);
  const values = params.values as Record<string, string>;

  // Read the URL directly so the box and the query agree on the first paint.
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get(key);
    if (fromUrl) setSearch(fromUrl);
  }, [key]);

  useEffect(() => {
    if (debounced !== values[key]) params.set(key, debounced);
  }, [debounced, key]);

  return [search, setSearch];
}

/** Media-query hook — SSR-safe (first client render matches the server). */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia(query);
    setMatches(mql.matches);
    const listener = (event: MediaQueryListEvent) => setMatches(event.matches);
    mql.addEventListener("change", listener);
    return () => mql.removeEventListener("change", listener);
  }, [query]);
  return matches;
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mql.matches);
    const listener = (event: MediaQueryListEvent) => setReduced(event.matches);
    mql.addEventListener("change", listener);
    return () => mql.removeEventListener("change", listener);
  }, []);
  return reduced;
}

/**
 * rAF count-up for KPI numbers. Reduced-motion users (and `null` targets)
 * jump straight to the final value — nothing ever animates for them.
 */
export function useCountUp(target: number | null, duration = 850): number | null {
  const [value, setValue] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    if (target === null || !Number.isFinite(target)) return;
    if (prefersReducedMotion()) {
      fromRef.current = target;
      setValue(target);
      return;
    }
    const from = fromRef.current;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(from + (target - from) * eased);
      fromRef.current = current;
      setValue(current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return target === null ? null : value;
}
