"use client";

import { useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, Eye, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Skeleton } from "@workspace/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs";
import { Textarea } from "@workspace/ui/components/textarea";
import { Pagination } from "@/components/data/pagination";
import { formatDateTime, formatLkr } from "@/lib/format";
import { hasPermission, type Role } from "@/lib/permissions";
import {
  approvePayment,
  listPayments,
  rejectPayment,
  type PaymentItem,
  type PaymentStatus,
} from "./api";

export function PaymentsQueue({ roles }: { roles: Role[] }) {
  const qc = useQueryClient();
  const canVerify = hasPermission(roles, "PAYMENTS_VERIFY");

  const [tab, setTab] = useState<string>("PENDING_VERIFICATION");
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [reviewing, setReviewing] = useState<PaymentItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [acting, setActing] = useState(false);

  const query = {
    page,
    status: tab === "ALL" ? undefined : (tab as PaymentStatus),
    q: q.trim() || undefined,
  };

  const { data, isPending, isError, isFetching } = useQuery({
    queryKey: ["payments", query],
    queryFn: () => listPayments(query),
    placeholderData: keepPreviousData,
  });

  async function handleApprove(item: PaymentItem) {
    setActing(true);
    try {
      await approvePayment(item.id);
      toast.success(`Approved ${item.registration.referenceCode}!`);
      setReviewing(null);
      await qc.invalidateQueries({ queryKey: ["payments"] });
      await qc.invalidateQueries({ queryKey: ["registrations"] });
      await qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not approve payment");
    } finally {
      setActing(false);
    }
  }

  async function handleReject(item: PaymentItem) {
    if (!rejectReason.trim()) {
      toast.error("Please enter a reason so the applicant knows what to fix.");
      return;
    }
    setActing(true);
    try {
      await rejectPayment(item.id, rejectReason.trim());
      toast.success(`Rejected receipt for ${item.registration.referenceCode}`);
      setReviewing(null);
      setRejectReason("");
      await qc.invalidateQueries({ queryKey: ["payments"] });
      await qc.invalidateQueries({ queryKey: ["registrations"] });
      await qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reject payment");
    } finally {
      setActing(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          Payment &amp; Receipt Approvals
        </h1>
        <p className="text-sm text-muted-foreground">
          Verify uploaded manual bank transfer slips and track online PayHere payments.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v);
            setPage(1);
          }}
        >
          <TabsList>
            <TabsTrigger value="PENDING_VERIFICATION">Pending Receipts</TabsTrigger>
            <TabsTrigger value="SUCCEEDED">Approved / Paid</TabsTrigger>
            <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
            <TabsTrigger value="ALL">All</TabsTrigger>
          </TabsList>
        </Tabs>

        <Input
          placeholder="Search ref code, name, bank ref..."
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          className="max-w-xs"
        />
      </div>

      {isPending ? (
        <Skeleton className="h-56 w-full" />
      ) : isError ? (
        <p className="text-destructive">Could not load payments.</p>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Applicant</TableHead>
                <TableHead>Package / Amount</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    No payments in this queue.
                  </TableCell>
                </TableRow>
              ) : (
                data.items.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Link
                        href={`/registrations/${p.registration.id}`}
                        className="font-mono text-xs font-semibold hover:underline"
                      >
                        {p.registration.referenceCode}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{p.registration.fullName}</div>
                      <div className="text-xs text-muted-foreground">{p.registration.phone}</div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <div>{p.registration.package.name}</div>
                      <div className="font-semibold">{formatLkr(p.amountCents)}</div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <div>{p.method.replace(/_/g, " ")}</div>
                      {p.bankReference ? (
                        <code className="text-[11px] text-muted-foreground">{p.bankReference}</code>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          p.status === "SUCCEEDED"
                            ? "default"
                            : p.status === "REJECTED"
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {p.status.replace(/_/g, " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(p.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant={p.status === "PENDING_VERIFICATION" ? "default" : "outline"}
                        onClick={() => {
                          setRejectReason("");
                          setReviewing(p);
                        }}
                      >
                        <Eye className="size-3.5" />
                        {p.status === "PENDING_VERIFICATION" && canVerify ? "Review" : "View"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          <Pagination meta={data.meta} onPageChange={setPage} disabled={isFetching} />
        </>
      )}

      {/* Receipt Review Modal */}
      <Dialog open={reviewing !== null} onOpenChange={(o) => !o && setReviewing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {reviewing ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  Payment Review — {reviewing.registration.referenceCode}
                </DialogTitle>
                <DialogDescription>
                  {reviewing.registration.fullName} • {reviewing.registration.package.name} •{" "}
                  <strong>{formatLkr(reviewing.amountCents)}</strong>
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid gap-3 rounded-lg border bg-muted/30 p-3 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Payment Method</p>
                    <p className="font-medium">{reviewing.method.replace(/_/g, " ")}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Bank Reference / Order ID</p>
                    <p className="font-mono text-xs">
                      {reviewing.bankReference ?? reviewing.gatewayOrderId ?? "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Worker</p>
                    <p>
                      {reviewing.registration.assignedWorker
                        ? (reviewing.registration.assignedWorker.workerProfile?.displayName ??
                          reviewing.registration.assignedWorker.username)
                        : "Direct Website"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Status</p>
                    <Badge>{reviewing.status.replace(/_/g, " ")}</Badge>
                  </div>
                </div>

                {reviewing.receipt ? (
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Uploaded Bank Transfer Slip</p>
                    {reviewing.receipt.mimeType.startsWith("image/") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={reviewing.receipt.accessUrl}
                        alt="Uploaded bank transfer slip"
                        className="max-h-96 w-full rounded-lg border bg-muted/20 object-contain"
                      />
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      render={
                        <a
                          href={reviewing.receipt.accessUrl}
                          target="_blank"
                          rel="noreferrer"
                        />
                      }
                    >
                      <ExternalLink className="size-3.5" />
                      Open Original File ({reviewing.receipt.originalName})
                    </Button>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No receipt file attached to this payment record.
                  </p>
                )}

                {canVerify && reviewing.status === "PENDING_VERIFICATION" ? (
                  <div className="space-y-2 border-t pt-4">
                    <Label htmlFor="rej-reason">Rejection Reason (only if rejecting)</Label>
                    <Textarea
                      id="rej-reason"
                      rows={2}
                      placeholder="e.g. Slip is cropped / amount transferred does not match package fee."
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                    />
                  </div>
                ) : null}
              </div>

              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setReviewing(null)}>
                  Close
                </Button>
                {canVerify && reviewing.status === "PENDING_VERIFICATION" ? (
                  <>
                    <Button
                      variant="destructive"
                      disabled={acting}
                      onClick={() => handleReject(reviewing)}
                    >
                      <XCircle className="size-4" />
                      Reject
                    </Button>
                    <Button disabled={acting} onClick={() => handleApprove(reviewing)}>
                      <CheckCircle2 className="size-4" />
                      Approve &amp; Confirm
                    </Button>
                  </>
                ) : null}
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
