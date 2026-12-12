import { useSyncExternalStore } from "react";

/**
 * Maintenance mode: any 503/`MAINTENANCE` response flips the whole app into a
 * dedicated screen instead of showing a wall of failed queries.
 */

let active = false;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

export function enterMaintenance(): void {
  if (active) return;
  active = true;
  emit();
}

export function exitMaintenance(): void {
  if (!active) return;
  active = false;
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useMaintenanceMode(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => active,
    () => false
  );
}
