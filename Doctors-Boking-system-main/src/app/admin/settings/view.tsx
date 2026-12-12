"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Cpu, Mail, Map, MessageSquare, ShieldCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { friendlyMessage } from "@/lib/errors";
import { enterMaintenance, exitMaintenance, useMaintenanceMode } from "@/lib/maintenance";
import { ak } from "../_lib/keys";
import { fetchPublicSettings, fetchSettings, saveSettings } from "../_lib/api";
import type { AdminSettings, ProviderInfo } from "../_lib/types";
import { Page, Panel } from "../_components/Page";
import { ConfirmDialog } from "../_components/ConfirmDialog";

export function SettingsView() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const maintenanceOn = useMaintenanceMode();

  const settings = useQuery({ queryKey: ak.settings, queryFn: fetchSettings });
  const publicInfo = useQuery({
    queryKey: [...ak.settings, "public"],
    queryFn: fetchPublicSettings,
    staleTime: 5 * 60_000,
  });

  const [form, setForm] = useState<AdminSettings>({ platformName: "", emergencyNumber: "", demoMode: null, maintenanceMode: null });
  const [dirty, setDirty] = useState(false);
  const [confirmMaintenance, setConfirmMaintenance] = useState<"on" | "off" | null>(null);

  // Seed the form once the API answers (and re-seed after a successful save).
  useEffect(() => {
    if (settings.data && !dirty) setForm(settings.data);
  }, [settings.data, dirty]);

  const save = useMutation({
    mutationFn: () =>
      saveSettings({
        platformName: form.platformName ?? undefined,
        emergencyNumber: form.emergencyNumber ?? undefined,
        demoMode: form.demoMode ?? undefined,
        maintenanceMode: confirmMaintenance === null ? undefined : confirmMaintenance === "on",
      }),
    onSuccess: (next) => {
      setForm(next);
      setDirty(false);
      toast.success("Settings saved", "The platform configuration is up to date.");
      void queryClient.invalidateQueries({ queryKey: ak.settings });
      if (next.maintenanceMode === true) enterMaintenance();
      else if (next.maintenanceMode === false) exitMaintenance();
      setConfirmMaintenance(null);
    },
    onError: (error) => toast.error("Save failed", friendlyMessage(error)),
  });

  const patch = (change: Partial<AdminSettings>) => {
    setForm((prev) => ({ ...prev, ...change }));
    setDirty(true);
  };

  return (
    <Page
      eyebrow="Platform"
      title="Settings"
      description="General configuration, integration inventory and the kill switch. Changes here affect every user immediately."
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel
            title="General"
            description={settings.isError ? undefined : "Shown across the patient and doctor apps."}
          >
            {settings.isError ? (
              <p role="alert" className="text-sm text-accent-ink">
                Couldn’t load settings: {friendlyMessage(settings.error)}
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Platform name"
                  value={form.platformName ?? ""}
                  disabled={settings.isPending}
                  onChange={(event) => patch({ platformName: event.target.value })}
                  hint="Branding in the header, emails and invoices."
                />
                <Input
                  label="Emergency number"
                  type="tel"
                  value={form.emergencyNumber ?? ""}
                  disabled={settings.isPending}
                  onChange={(event) => patch({ emergencyNumber: event.target.value })}
                  hint="Surfaced by the AI triage emergency banner."
                />
                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface-2 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">Demo mode</p>
                    <p className="text-xs text-muted">
                      Disables outbound emails and payment capture while the backend is being built.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={form.demoMode ? "primary" : "secondary"}
                    aria-pressed={form.demoMode === true}
                    disabled={settings.isPending}
                    onClick={() => patch({ demoMode: !form.demoMode })}
                  >
                    {form.demoMode ? "On" : "Off"}
                  </Button>
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-xs text-muted" aria-live="polite">
                {dirty ? "You have unsaved changes." : "No unsaved changes."}
              </p>
              <Button
                onClick={() => save.mutate()}
                loading={save.isPending}
                disabled={!dirty || settings.isPending}
              >
                Save changes
              </Button>
            </div>
          </Panel>

          <Panel
            title="Maintenance mode"
            description="Blocks every non-admin route with the MAINTENANCE screen. Admins keep working."
          >
            <div
              className={`flex gap-3 rounded-card border px-4 py-3 ${
                maintenanceOn ? "ops-danger-panel border-accent/40" : "border-line bg-surface-2"
              }`}
            >
              <AlertTriangle
                className={`mt-0.5 h-5 w-5 shrink-0 ${maintenanceOn ? "text-accent-ink" : "text-marigold-ink"}`}
                aria-hidden="true"
              />
              <div className="min-w-0 text-sm leading-relaxed">
                <p className="font-medium text-ink">
                  The platform is{" "}
                  <span className={maintenanceOn ? "text-accent-ink" : "text-ink"}>
                    {maintenanceOn ? "OFFLINE to patients" : "live"}
                  </span>
                  .
                </p>
                <p className="mt-1 text-muted">
                  Turning it on immediately redirects patients, doctors and guests to the 503 screen.
                  Only an admin session can browse. This is intentionally hard to trigger — you must
                  type the confirmation word.
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {!maintenanceOn ? (
                <Button variant="danger" onClick={() => setConfirmMaintenance("on")}>
                  Enable maintenance mode
                </Button>
              ) : (
                <Button onClick={() => setConfirmMaintenance("off")}>Bring platform back online</Button>
              )}
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel
            title="Integrations"
            description="Read from GET /settings/public — the same payload the patient app uses."
          >
            {publicInfo.isError ? (
              <p role="alert" className="text-sm text-accent-ink">
                Couldn’t load integrations: {friendlyMessage(publicInfo.error)}
              </p>
            ) : publicInfo.isPending ? (
              <p className="text-sm text-muted">Loading integration inventory…</p>
            ) : (
              <ProviderList info={publicInfo.data} />
            )}
          </Panel>

          <Panel title="Admin actions" description="Every change lands in the audit log.">
            <ul className="space-y-2 text-sm text-muted">
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                Settings writes are recorded as <code className="ops-mono">SETTINGS_UPDATED</code>.
              </li>
              <li className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-marigold-ink" aria-hidden="true" />
                Maintenance toggles are recorded with the previous and next state.
              </li>
            </ul>
            <a href="/admin/audit" className="ops-link mt-3 inline-block text-sm">
              Open the audit log →
            </a>
          </Panel>
        </div>
      </div>

      <ConfirmDialog
        open={confirmMaintenance !== null}
        title={confirmMaintenance === "on" ? "Take the platform offline?" : "Bring the platform back online?"}
        tone={confirmMaintenance === "on" ? "danger" : "default"}
        confirmLabel={confirmMaintenance === "on" ? "Enable maintenance" : "Go live"}
        requireText={confirmMaintenance === "on" ? "ENABLE" : undefined}
        loading={save.isPending}
        description={
          confirmMaintenance === "on" ? (
            <>
              <p>
                Every patient, doctor and guest session will immediately see the{" "}
                <strong>503 MAINTENANCE</strong> screen instead of the app.
              </p>
              <p className="mt-2 text-muted">
                Bookings in flight may fail. Payment webhooks keep arriving and will be replayed, but
                you should only do this during a known-good window. Admin sessions are unaffected.
              </p>
            </>
          ) : (
            <>
              <p>Return the platform to normal service for all roles.</p>
              <p className="mt-2 text-muted">Patients will be able to browse and book again immediately.</p>
            </>
          )
        }
        onConfirm={() => {
          // The maintenance store flips in `onSuccess`, only after the PUT lands.
          save.mutate();
        }}
        onClose={() => setConfirmMaintenance(null)}
      />
    </Page>
  );
}

const PROVIDERS: Array<{
  key: keyof ProviderInfo;
  label: string;
  icon: typeof Wallet;
}> = [
  { key: "paymentProvider", label: "Payments", icon: Wallet },
  { key: "aiProvider", label: "AI", icon: Cpu },
  { key: "videoProvider", label: "Video calls", icon: MessageSquare },
  { key: "mapProvider", label: "Maps", icon: Map },
  { key: "emailProvider", label: "Email", icon: Mail },
];

function ProviderList({ info }: { info: ProviderInfo | undefined }) {
  return (
    <dl className="space-y-2.5">
      {PROVIDERS.map((entry) => {
        const value = info?.[entry.key] ?? null;
        const Icon = entry.icon;
        return (
          <div key={entry.key} className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2 text-sm text-muted">
              <Icon className="h-4 w-4" aria-hidden="true" />
              {entry.label}
            </dt>
            <dd className="text-sm">
              {value ? (
                <span className="ops-mono text-ink">{value}</span>
              ) : (
                <span className="text-muted" title="Not present in GET /settings/public">
                  —
                </span>
              )}
            </dd>
          </div>
        );
      })}
      <div className="flex items-center justify-between gap-3 border-t border-line pt-2.5">
        <dt className="text-sm text-muted">Currency · timezone</dt>
        <dd className="ops-mono text-sm text-ink">
          {info?.currency ?? "—"} · {info?.timezone ?? "—"}
        </dd>
      </div>
    </dl>
  );
}
