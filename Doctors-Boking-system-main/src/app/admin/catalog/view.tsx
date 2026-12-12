"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Tabs, type TabItem } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { friendlyMessage } from "@/lib/errors";
import { ak } from "../_lib/keys";
import {
  createClinic,
  createSpecialization,
  deleteSpecialization,
  fetchClinics,
  fetchSpecializations,
} from "../_lib/api";
import { useTableParams } from "../_lib/hooks";import type { AdminClinicRow } from "../_lib/types";
import type { SpecializationDto } from "@/lib/types";
import { Page, Panel } from "../_components/Page";
import { DataTable, type Column } from "../_components/DataTable";
import { PaginationBar } from "../_components/PaginationBar";
import { ConfirmDialog } from "../_components/ConfirmDialog";

const DEFAULTS = { q: "", page: "1" };

export function CatalogView() {
  const params = useTableParams(DEFAULTS);
  const [tab, setTab] = useState("specializations");

  const items: TabItem[] = [
    {
      id: "specializations",
      label: "Specializations",
      content: <SpecializationsPanel params={params} />,
    },
    { id: "clinics", label: "Clinics", content: <ClinicsPanel params={params} /> },
  ];

  return (
    <Page
      eyebrow="Reference data"
      title="Catalog"
      description="Specializations power search filters and AI recommendations; clinics are where offline consultations happen."
    >
      <Tabs
        label="Catalog sections"
        items={items}
        value={tab}
        onChange={setTab}
      />
    </Page>
  );
}

type Params = ReturnType<typeof useTableParams<typeof DEFAULTS>>;

function SpecializationsPanel({ params }: { params: Params }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [removing, setRemoving] = useState<SpecializationDto | null>(null);

  const query = useMemo(
    () => ({ q: params.values.q, page: params.page, limit: 20 }),
    [params.values.q, params.page]
  );

  const specializations = useQuery({
    queryKey: ak.specializations(query),
    queryFn: () => fetchSpecializations(query),
  });

  const create = useMutation({
    mutationFn: () => createSpecialization({ name: name.trim(), description: description.trim() }),
    onSuccess: () => {
      toast.success("Specialization created", `"${name.trim()}" is now selectable by doctors.`);
      void queryClient.invalidateQueries({ queryKey: ["admin", "specializations"] });
      setCreating(false);
      setName("");
      setDescription("");
    },
    onError: (error) => toast.error("Creation failed", friendlyMessage(error)),
  });

  const remove = useMutation({
    mutationFn: (target: SpecializationDto) => deleteSpecialization(target.id),
    onSuccess: (_data, target) => {
      toast.success("Specialization deleted", `"${target.name}" was removed from the catalog.`);
      void queryClient.invalidateQueries({ queryKey: ["admin", "specializations"] });
      setRemoving(null);
    },
    onError: (error) => toast.error("Delete failed", friendlyMessage(error)),
  });

  const columns: Array<Column<SpecializationDto>> = [
    {
      key: "name",
      header: "Specialization",
      render: (row) => (
        <div className="min-w-[12rem]">
          <p className="font-medium text-ink">{row.name}</p>
          <p className="text-xs text-muted">{row.description ?? "No description"}</p>
        </div>
      ),
    },
    {
      key: "doctors",
      header: "Doctors",
      align: "right",
      render: (row) => <span className="ops-num">{row.doctorCount ?? "—"}</span>,
    },
    {
      key: "slug",
      header: "Slug",
      hideBelow: "md",
      render: (row) => <span className="ops-mono text-muted">{row.slug ?? "—"}</span>,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (row) => (
        <Button
          size="sm"
          variant="ghost"
          aria-label={`Delete ${row.name}`}
          onClick={() => setRemoving(row)}
          iconLeft={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Delete
        </Button>
      ),
    },
  ];

  const rows = specializations.data?.data ?? [];

  return (
    <Panel
      title="Specializations"
      description={
        specializations.data
          ? `${specializations.data.pagination.total} spec${specializations.data.pagination.total === 1 ? "" : "ializations"} in the catalog`
          : "Loading specializations…"
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Input
            label="Search specializations"
            labelHidden
            type="search"
            placeholder="Filter…"
            value={params.values.q}
            onChange={(event) => params.set("q", event.target.value)}
            className="w-48"
          />
          <Button
            size="sm"
            onClick={() => setCreating(true)}
            iconLeft={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            New
          </Button>
        </div>
      }
      flush
    >
      <div className="mt-4">
        <DataTable
          caption="Specialization catalog"
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          isLoading={specializations.isPending}
          error={specializations.isError ? specializations.error : undefined}
          onRetry={() => specializations.refetch()}
          minWidth={640}
          emptyTitle={params.values.q ? "No specializations match" : "No specializations yet"}
          emptyDescription={
            params.values.q
              ? "Clear the filter to see the whole catalog."
              : "Add the first one so doctors can register against it."
          }
          emptyAction={
            params.values.q ? (
              <Button variant="secondary" size="sm" onClick={() => params.set("q", "")}>
                Clear filter
              </Button>
            ) : (
              <Button size="sm" onClick={() => setCreating(true)}>
                Add specialization
              </Button>
            )
          }
        />
        {specializations.data ? (
          <PaginationBar
            pagination={specializations.data.pagination}
            page={params.page}
            onPageChange={params.setPage}
            label="specializations"
          />
        ) : null}
      </div>

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="New specialization"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreating(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => create.mutate()}
              loading={create.isPending}
              disabled={name.trim().length < 2}
            >
              Create
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Name"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Cardiology"
            hint="Shown to patients in search filters."
          />
          <Input
            label="Description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="One-line summary (optional)"
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={removing !== null}
        title="Delete this specialization?"
        tone="danger"
        confirmLabel="Delete"
        requireText="DELETE"
        loading={remove.isPending}
        description={
          removing ? (
            <>
              <p>
                Remove <strong>{removing.name}</strong> from the catalog?
              </p>
              <p className="mt-2 text-muted">
                {removing.doctorCount
                  ? `${removing.doctorCount} doctor(s) currently list it — they keep their profile but the link breaks.`
                  : "No doctors are attached to it right now."}{" "}
                Existing appointments are unaffected.
              </p>
            </>
          ) : null
        }
        onConfirm={() => {
          if (removing) remove.mutate(removing);
        }}
        onClose={() => setRemoving(null)}
      />
    </Panel>
  );
}

function ClinicsPanel({ params }: { params: Params }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", address: "", city: "", state: "", phone: "" });

  const query = useMemo(
    () => ({ q: params.values.q, page: params.page, limit: 20 }),
    [params.values.q, params.page]
  );

  const clinics = useQuery({
    queryKey: ak.clinics(query),
    queryFn: () => fetchClinics(query),
  });

  const create = useMutation({
    mutationFn: () => createClinic(form),
    onSuccess: () => {
      toast.success("Clinic added", "Doctors can now attach it to offline slots.");
      void queryClient.invalidateQueries({ queryKey: ["admin", "clinics"] });
      setCreating(false);
      setForm({ name: "", address: "", city: "", state: "", phone: "" });
    },
    onError: (error) => toast.error("Creation failed", friendlyMessage(error)),
  });

  const columns: Array<Column<AdminClinicRow>> = [
    {
      key: "name",
      header: "Clinic",
      render: (row) => (
        <div className="min-w-[14rem]">
          <p className="font-medium text-ink">{row.name}</p>
          <p className="text-xs text-muted">{row.address ?? "address not set"}</p>
        </div>
      ),
    },
    {
      key: "location",
      header: "City / state",
      render: (row) => (
        <span className="text-sm">
          {row.city ?? "—"}
          {row.state ? <span className="text-muted"> · {row.state}</span> : null}
        </span>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      hideBelow: "md",
      render: (row) => <span className="ops-mono">{row.phone ?? "—"}</span>,
    },
    {
      key: "doctors",
      header: "Doctors",
      align: "right",
      hideBelow: "lg",
      render: (row) => <span className="ops-num">{row.doctorCount ?? "—"}</span>,
    },
    {
      key: "specialty",
      header: "Focus",
      hideBelow: "lg",
      render: (row) => <span className="text-sm text-muted">{row.specializationName ?? "—"}</span>,
    },
  ];

  const rows = clinics.data?.data ?? [];

  return (
    <Panel
      title="Clinics"
      description={
        clinics.data
          ? `${clinics.data.pagination.total} location${clinics.data.pagination.total === 1 ? "" : "s"} where doctors see patients offline`
          : "Loading clinics…"
      }
      actions={
        <Button
          size="sm"
          onClick={() => setCreating(true)}
          iconLeft={<Plus className="h-4 w-4" aria-hidden="true" />}
        >
          New clinic
        </Button>
      }
      flush
    >
      <div className="mt-4">
        <DataTable
          caption="Clinic locations"
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          isLoading={clinics.isPending}
          error={clinics.isError ? clinics.error : undefined}
          onRetry={() => clinics.refetch()}
          minWidth={760}
          emptyTitle="No clinics yet"
          emptyDescription="Add a location so doctors can offer in-person slots."
          emptyAction={
            <Button size="sm" onClick={() => setCreating(true)}>
              Add clinic
            </Button>
          }
        />
        {clinics.data ? (
          <PaginationBar
            pagination={clinics.data.pagination}
            page={params.page}
            onPageChange={params.setPage}
            label="clinics"
          />
        ) : null}
      </div>

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="Add a clinic"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreating(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => create.mutate()}
              loading={create.isPending}
              disabled={!form.name.trim() || !form.address.trim() || !form.city.trim() || !form.state.trim()}
            >
              Add clinic
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Name"
            required
            value={form.name}
            onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
            className="sm:col-span-2"
            placeholder="e.g. Sanjeevani City Clinic"
          />
          <Input
            label="Address"
            required
            value={form.address}
            onChange={(event) => setForm((prev) => ({ ...prev, address: event.target.value }))}
            className="sm:col-span-2"
            placeholder="Street, area"
          />
          <Input
            label="City"
            required
            value={form.city}
            onChange={(event) => setForm((prev) => ({ ...prev, city: event.target.value }))}
          />
          <Input
            label="State"
            required
            value={form.state}
            onChange={(event) => setForm((prev) => ({ ...prev, state: event.target.value }))}
          />
          <Input
            label="Phone"
            type="tel"
            value={form.phone}
            onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
            hint="Optional reception number."
          />
        </div>
      </Modal>
    </Panel>
  );
}
