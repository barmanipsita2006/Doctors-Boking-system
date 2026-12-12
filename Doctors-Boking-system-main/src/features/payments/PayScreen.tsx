"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, IndianRupee, RefreshCw, ShieldCheck } from "lucide-react";
import { http } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { friendlyMessage, getErrorCode } from "@/lib/errors";
import { formatDate, formatInr, formatTime, MODE_LABEL } from "@/lib/format";
import type { AppointmentDetail, PaymentOrder, PaymentVerifyResult } from "@/lib/types";
import { useAuth } from "@/features/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { useToast } from "@/components/ui/Toast";

interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayHandle {
  open(): void;
  close?(): void;
}

interface RazorpayWindow {
  Razorpay?: new (options: Record<string, unknown>) => RazorpayHandle;
}

/**
 * Loads Razorpay's checkout bundle on demand — only ever requested when the
 * payment order reports `provider === "razorpay"`. Returns false when the
 * script is blocked (CSP / offline) so the UI can say so honestly.
 */
function loadRazorpayCheckout(): Promise<boolean> {
  return new Promise((resolve) => {
    const target = window as unknown as RazorpayWindow;
    if (target.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    const timer = window.setTimeout(() => resolve(Boolean(target.Razorpay)), 8000);
    script.addEventListener("load", () => {
      window.clearTimeout(timer);
      resolve(Boolean(target.Razorpay));
    });
    script.addEventListener("error", () => {
      window.clearTimeout(timer);
      script.remove();
      resolve(false);
    });
    document.head.appendChild(script);
  });
}

export function PayScreen({ appointmentId }: { appointmentId: string }) {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [orderError, setOrderError] = useState<unknown>(null);
  const [creating, setCreating] = useState(true);
  const [paying, setPaying] = useState(false);

  const appointmentQuery = useQuery({
    queryKey: qk.appointments.detail(appointmentId),
    queryFn: () => http.get<AppointmentDetail>(`/appointments/${appointmentId}`),
  });

  const verifyMutation = useMutation({
    mutationFn: (payload: { orderId: string; paymentId?: string; signature?: string }) =>
      http.post<PaymentVerifyResult>(`/payments/${appointmentId}/verify`, payload),
    onSuccess: (result) => {
      setPaying(false);
      toast.success(
        result.alreadyPaid ? "Already paid" : "Payment successful",
        "Your appointment is confirmed."
      );
      void appointmentQuery.refetch();
      router.push(`/appointments/${appointmentId}`);
    },
    onError: (error) => {
      setPaying(false);
      toast.error(
        "Payment didn't complete",
        getErrorCode(error) === "PAYMENT_FAILED"
          ? "The provider declined it — no money was deducted. Please retry."
          : friendlyMessage(error)
      );
    },
  });

  const createOrder = useCallback(async () => {
    setCreating(true);
    setOrderError(null);
    try {
      const created = await http.post<PaymentOrder>(`/payments/${appointmentId}/order`);
      setOrder(created);
    } catch (error) {
      setOrderError(error);
    } finally {
      setCreating(false);
    }
  }, [appointmentId]);

  useEffect(() => {
    void createOrder();
  }, [createOrder]);

  const startPayment = async () => {
    if (!order) return;
    setPaying(true);

    if (order.provider === "razorpay") {
      const ready = await loadRazorpayCheckout();
      const target = window as unknown as RazorpayWindow;
      if (!ready || !target.Razorpay) {
        setPaying(false);
        toast.error(
          "Checkout could not load",
          "The payment provider's script was blocked. Disable the blocker or try again."
        );
        return;
      }
      const handle = new target.Razorpay({
        key: order.keyId ?? order.orderId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "MediAI",
        description: `Appointment ${appointmentId}`,
        prefill: {
          name: user?.fullName ?? "",
          email: user?.email ?? "",
          contact: user?.phone ?? "",
        },
        theme: { color: "#0F5132" },
        handler: (response: RazorpayResponse) => {
          verifyMutation.mutate({
            orderId: order.orderId,
            paymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
          });
        },
        modal: {
          ondismiss: () => setPaying(false),
        },
      });
      handle.open();
      return;
    }

    // Mock provider (development default): one click, server verifies.
    verifyMutation.mutate({ orderId: order.orderId });
  };

  const appointment = appointmentQuery.data;
  const alreadyPaid = appointment?.payment?.status === "PAID";

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 lg:py-12">
      <Link
        href={`/appointments/${appointmentId}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-primary-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to appointment
      </Link>

      <section aria-labelledby="pay-title" className="card mt-4 overflow-hidden">
        <header className="border-b border-line bg-primary-soft px-5 py-5 sm:px-6">
          <p className="label-eyebrow">Secure payment</p>
          <h1 id="pay-title" className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
            Confirm your booking
          </h1>
        </header>

        <div className="px-5 py-5 sm:px-6">
          {appointmentQuery.isPending ? (
            <div className="space-y-3" aria-hidden="true">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ) : appointment ? (
            <dl className="divide-y divide-line rounded-card border border-line">
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <dt className="text-sm text-muted">Doctor</dt>
                <dd className="text-sm font-medium text-ink">
                  {appointment.doctor.fullName} · {appointment.doctor.specialization.name}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <dt className="text-sm text-muted">When</dt>
                <dd className="tabular text-sm font-medium text-ink">
                  {formatDate(appointment.date)} · {formatTime(appointment.startTime)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <dt className="text-sm text-muted">Mode</dt>
                <dd className="text-sm font-medium text-ink">
                  {MODE_LABEL[appointment.mode]}
                </dd>
              </div>
            </dl>
          ) : null}

          {creating ? (
            <div className="mt-5" aria-hidden="true">
              <Skeleton className="h-24 rounded-card" />
            </div>
          ) : orderError ? (
            <div className="mt-5">
              <ErrorState error={orderError} onRetry={() => void createOrder()} compact />
            </div>
          ) : order ? (
            <div className="mt-5 rounded-card border border-line bg-surface-2 p-4">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="label-eyebrow">Amount due</p>
                  <p className="tabular font-display text-3xl font-extrabold text-ink">
                    {formatInr(order.amount)}
                  </p>
                </div>
                <p className="font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
                  provider · {order.provider}
                </p>
              </div>

              <p className="tabular mt-2 break-all font-mono text-[0.68rem] text-muted">
                order {order.orderId}
              </p>

              {alreadyPaid ? (
                <p className="mt-4 flex items-center gap-2 rounded-lg border border-primary/30 bg-primary-soft px-3 py-2.5 text-sm font-medium text-primary-ink">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  This appointment is already paid for.
                </p>
              ) : (
                <Button
                  className="mt-4"
                  size="lg"
                  fullWidth
                  loading={paying || verifyMutation.isPending}
                  onClick={() => void startPayment()}
                  iconLeft={<IndianRupee className="h-4 w-4" aria-hidden="true" />}
                >
                  Pay {formatInr(order.amount)}
                </Button>
              )}
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Verified server-side — the provider confirms the signature.
            </p>
            <Button
              variant="quiet"
              size="sm"
              onClick={() => void appointmentQuery.refetch()}
              iconLeft={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            >
              Refresh status
            </Button>
          </div>

          <p className="mt-4 text-center text-sm text-muted">
            Payment taken care of?{" "}
            <Link href={`/appointments/${appointmentId}`} className="font-medium text-primary-ink hover:underline">
              Open the appointment
            </Link>
          </p>
        </div>
      </section>

      <p className="mt-6 text-center text-sm text-muted">
        Problems paying? Your card is never charged twice — retry, or open the appointment to see
        its live payment state.
      </p>
    </div>
  );
}
