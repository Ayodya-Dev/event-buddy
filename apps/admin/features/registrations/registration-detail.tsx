"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Copy, ExternalLink, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { approvePayment, rejectPayment } from "@/features/payments/api";
import { formatDateTime, formatLkr, getPublicWebUrl } from "@/lib/format";
import { hasPermission, type Role } from "@/lib/permissions";
import { uploadReceipt } from "@/lib/upload";
import {
  attachAdminReceipt,
  getRegistration,
  updateRegistration,
  type RegistrationStatus,
} from "./api";

export function RegistrationDetailView({ id, roles }: { id: string; roles: Role[] }) {
  const qc = useQueryClient();
  const canVerify = hasPermission(roles, "PAYMENTS_VERIFY");
  const canAdminStatus = hasPermission(roles, "REGISTRATIONS_READ_ALL");

  const { data: reg, isPending, isError } = useQuery({
    queryKey: ["registration", id],
    queryFn: () => getRegistration(id),
  });

  const [file, setFile] = useState<File | null>(null);
  const [bankRef, setBankRef] = useState("");
  const [uploading, setUploading] = useState(false);

  if (isPending) return <Skeleton className="h-64 w-full" />;
  if (isError || !reg) return <p className="text-destructive">Could not load registration.</p>;

  const trackUrl = `${getPublicWebUrl()}/track/${encodeURIComponent(reg.referenceCode)}`;

  async function handleAttachReceipt(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    try {
      const { fileId } = await uploadReceipt(file);
      await attachAdminReceipt(id, { assetId: fileId, bankReference: bankRef || undefined });
      toast.success("Receipt attached and queued for verification");
      setFile(null);
      setBankRef("");
      await qc.invalidateQueries({ queryKey: ["registration", id] });
      await qc.invalidateQueries({ queryKey: ["payments"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not attach receipt");
    } finally {
      setUploading(false);
    }
  }

  async function handleApprove(paymentId: string) {
    try {
      await approvePayment(paymentId);
      toast.success("Payment approved & registration confirmed!");
      await qc.invalidateQueries({ queryKey: ["registration", id] });
      await qc.invalidateQueries({ queryKey: ["payments"] });
      await qc.invalidateQueries({ queryKey: ["registrations"] });
      await qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not approve payment");
    }
  }

  async function handleReject(paymentId: string) {
    const reason = window.prompt("Reason for rejecting this receipt:");
    if (!reason?.trim()) return;
    try {
      await rejectPayment(paymentId, reason.trim());
      toast.success("Receipt rejected");
      await qc.invalidateQueries({ queryKey: ["registration", id] });
      await qc.invalidateQueries({ queryKey: ["payments"] });
      await qc.invalidateQueries({ queryKey: ["registrations"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reject receipt");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Button variant="ghost" size="sm" className="-ml-2" render={<Link href="/registrations" />}>
            <ArrowLeft className="size-4" />
            Back to Registrations
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading text-3xl font-semibold tracking-tight">{reg.fullName}</h1>
            <code className="rounded bg-muted px-2 py-0.5 font-mono text-sm font-bold">
              {reg.referenceCode}
            </code>
            <Badge>{reg.paymentStatus.replace(/_/g, " ")}</Badge>
            <Badge variant="outline">{reg.registrationStatus.replace(/_/g, " ")}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {reg.ceremony.name} • {reg.package.name} ({formatLkr(reg.packagePriceCents)})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void navigator.clipboard.writeText(trackUrl);
              toast.success("Copied public tracking / receipt upload link!");
            }}
          >
            <Copy className="size-3.5" />
            Copy Tracking Link
          </Button>
          {canAdminStatus ? (
            <Select
              value={reg.registrationStatus}
              onValueChange={async (val) => {
                if (!val) return;
                await updateRegistration(id, {
                  registrationStatus: val as RegistrationStatus,
                });
                toast.success(`Status updated to ${val}`);
                await qc.invalidateQueries({ queryKey: ["registration", id] });
              }}
            >
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PENDING_PAYMENT">Pending Payment</SelectItem>
                <SelectItem value="CONFIRMED">Confirmed</SelectItem>
                <SelectItem value="ATTENDED">Attended</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Nominee Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Business / Designation</p>
              <p>
                {reg.businessName ?? "—"}
                {reg.designation ? ` (${reg.designation})` : ""}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Award Category</p>
              <p>{reg.awardCategory ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Phone / WhatsApp</p>
              <p className="font-mono">
                {reg.phone}
                {reg.whatsappNumber && reg.whatsappNumber !== reg.phone
                  ? ` / WA: ${reg.whatsappNumber}`
                  : ""}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Email</p>
              <p>{reg.email ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Address</p>
              <p>
                {reg.address}
                {reg.city ? `, ${reg.city}` : ""}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">NIC / Passport &amp; Guests</p>
              <p>
                {reg.nicOrPassport ?? "—"} • {reg.guestCount} guest(s)
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Assigned Worker</p>
              <p>
                {reg.assignedWorker
                  ? (reg.assignedWorker.workerProfile?.displayName ?? reg.assignedWorker.username)
                  : "Direct Website"}
              </p>
            </div>
            {reg.lead ? (
              <div className="pt-2">
                <Button
                  size="sm"
                  variant="outline"
                  render={<Link href={`/leads/${reg.lead.id}`} />}
                >
                  Open Linked Lead
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          {reg.customAnswerViews && reg.customAnswerViews.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Custom Registration Questions</CardTitle>
                <CardDescription>
                  Answers &amp; attachments submitted on the registration form.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {reg.customAnswerViews.map((ans) => (
                  <div key={ans.key} className="space-y-1 rounded-lg border p-3">
                    <p className="text-xs font-medium text-muted-foreground">
                      {ans.label}
                      {ans.labelSi ? ` / ${ans.labelSi}` : ""}
                    </p>
                    {ans.file ? (
                      <div className="space-y-2 pt-1">
                        {ans.file.mimeType.startsWith("image/") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={ans.file.accessUrl}
                            alt={ans.label}
                            className="max-h-56 rounded-md border object-contain"
                          />
                        ) : null}
                        <Button
                          size="sm"
                          variant="outline"
                          render={<a href={ans.file.accessUrl} target="_blank" rel="noreferrer" />}
                        >
                          <ExternalLink className="size-3.5" />
                          Open {ans.file.originalName}
                        </Button>
                      </div>
                    ) : (
                      <p className="font-medium whitespace-pre-wrap">
                        {Array.isArray(ans.value) ? ans.value.join(", ") : ans.value}
                      </p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payments &amp; Transfer Receipts</CardTitle>
              <CardDescription>
                Review uploaded bank slips or PayHere transactions for this registration.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {reg.payments.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No payment or receipt submitted yet.
                </p>
              ) : (
                reg.payments.map((p) => (
                  <div key={p.id} className="space-y-3 rounded-lg border p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge>{p.status.replace(/_/g, " ")}</Badge>
                        <span className="font-medium">{p.method.replace(/_/g, " ")}</span>
                        <span className="font-semibold">{formatLkr(p.amountCents)}</span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(p.createdAt)}
                      </span>
                    </div>

                    {p.bankReference ? (
                      <p className="text-xs text-muted-foreground">
                        Bank Ref: <code className="font-mono text-foreground">{p.bankReference}</code>
                      </p>
                    ) : null}

                    {p.rejectionReason ? (
                      <p className="text-xs text-destructive">
                        Rejection reason: {p.rejectionReason}
                      </p>
                    ) : null}

                    {p.receipt ? (
                      <div className="space-y-2">
                        {p.receipt.mimeType.startsWith("image/") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.receipt.accessUrl}
                            alt="Bank transfer receipt"
                            className="max-h-72 rounded-md border object-contain"
                          />
                        ) : null}
                        <Button
                          size="sm"
                          variant="outline"
                          render={<a href={p.receipt.accessUrl} target="_blank" rel="noreferrer" />}
                        >
                          <ExternalLink className="size-3.5" />
                          Open Receipt ({p.receipt.originalName})
                        </Button>
                      </div>
                    ) : null}

                    {canVerify && p.status === "PENDING_VERIFICATION" ? (
                      <div className="flex gap-2 pt-2">
                        <Button size="sm" onClick={() => handleApprove(p.id)}>
                          Approve Payment
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleReject(p.id)}
                        >
                          Reject Receipt
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {reg.paymentStatus !== "VERIFIED" && reg.paymentStatus !== "PAID_ONLINE" ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Upload className="size-4" />
                  Attach Bank Transfer Receipt (From WhatsApp)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAttachReceipt} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="att-file">Receipt Image / PDF *</Label>
                      <Input
                        id="att-file"
                        type="file"
                        required
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="att-ref">Bank Reference</Label>
                      <Input
                        id="att-ref"
                        value={bankRef}
                        onChange={(e) => setBankRef(e.target.value)}
                      />
                    </div>
                  </div>
                  <Button type="submit" disabled={uploading}>
                    {uploading ? "Uploading..." : "Upload & Queue for Approval"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
