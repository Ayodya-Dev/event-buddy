"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Copy, MessageCircle, PhoneCall, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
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
import { Textarea } from "@workspace/ui/components/textarea";
import { listCeremonies } from "@/features/ceremonies/api";
import { createAdminRegistration } from "@/features/registrations/api";
import {
  buildWhatsAppLink,
  formatDateTime,
  formatLkr,
  getPublicWebUrl,
} from "@/lib/format";
import { uploadReceipt } from "@/lib/upload";
import {
  addLeadActivity,
  getLead,
  type LeadActivityType,
  type LeadStatus,
} from "./api";

const LEAD_STATUSES: LeadStatus[] = [
  "NEW",
  "CONTACTED",
  "NEED_CALLBACK",
  "INTERESTED",
  "FORM_SENT",
  "REGISTERED",
  "PAID",
  "NOT_INTERESTED",
  "NO_ANSWER",
];

export function LeadDetailView({ id }: { id: string }) {
  const router = useRouter();
  const qc = useQueryClient();

  const { data: lead, isPending, isError } = useQuery({
    queryKey: ["lead", id],
    queryFn: () => getLead(id),
  });
  const ceremoniesQuery = useQuery({ queryKey: ["ceremonies"], queryFn: listCeremonies });

  const [actType, setActType] = useState<LeadActivityType>("CALL");
  const [actNote, setActNote] = useState("");
  const [actStatus, setActStatus] = useState<string>("__keep__");
  const [actFollowUp, setActFollowUp] = useState("");
  const [logging, setLogging] = useState(false);

  // Convert to registration modal
  const [convertOpen, setConvertOpen] = useState(false);
  const [regPackageId, setRegPackageId] = useState("");
  const [regAddress, setRegAddress] = useState("");
  const [regCity, setRegCity] = useState("");
  const [regReceiptFile, setRegReceiptFile] = useState<File | null>(null);
  const [regBankRef, setRegBankRef] = useState("");
  const [converting, setConverting] = useState(false);

  if (isPending) return <Skeleton className="h-64 w-full" />;
  if (isError || !lead) return <p className="text-destructive">Could not load lead.</p>;

  const ceremony = ceremoniesQuery.data?.find((c) => c.id === lead.ceremonyId);
  const packages = ceremony?.packages ?? [];
  const webUrl = getPublicWebUrl();
  const inviteUrl = `${webUrl}/apply?lead=${encodeURIComponent(lead.publicToken)}`;
  const waMessage = `Hello ${lead.fullName}, here is your Royal Business Excellence Award registration form: ${inviteUrl}`;

  async function handleLogActivity(e: React.FormEvent) {
    e.preventDefault();
    setLogging(true);
    try {
      await addLeadActivity(id, {
        type: actType,
        note: actNote,
        status: actStatus === "__keep__" ? undefined : (actStatus as LeadStatus),
        nextFollowUpAt: actFollowUp ? new Date(actFollowUp).toISOString() : undefined,
      });
      toast.success("Follow-up logged");
      setActNote("");
      setActFollowUp("");
      setActStatus("__keep__");
      await qc.invalidateQueries({ queryKey: ["lead", id] });
      await qc.invalidateQueries({ queryKey: ["leads"] });
      await qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not log follow-up");
    } finally {
      setLogging(false);
    }
  }

  function openConvertModal() {
    setRegPackageId(lead?.interestedPackageId ?? packages[0]?.id ?? "");
    setRegAddress(lead?.address ?? "");
    setRegCity("");
    setRegReceiptFile(null);
    setRegBankRef("");
    setConvertOpen(true);
  }

  async function handleConvert(e: React.FormEvent) {
    e.preventDefault();
    if (!lead || !regPackageId) return;
    setConverting(true);
    try {
      let receiptFileId: string | undefined;
      if (regReceiptFile) {
        const uploaded = await uploadReceipt(regReceiptFile);
        receiptFileId = uploaded.fileId;
      }
      const created = await createAdminRegistration({
        packageId: regPackageId,
        leadId: lead.id,
        assignedWorkerId: lead.assignedWorkerId,
        fullName: lead.fullName,
        businessName: lead.businessName ?? undefined,
        phone: lead.phone,
        whatsappNumber: lead.whatsappNumber ?? lead.phone,
        address: regAddress,
        city: regCity || undefined,
        paymentMethod: "BANK_TRANSFER",
        receiptFileId,
        bankReference: regBankRef || undefined,
      });
      toast.success(`Registered! Ref: ${created.referenceCode}`);
      setConvertOpen(false);
      await qc.invalidateQueries({ queryKey: ["lead", id] });
      await qc.invalidateQueries({ queryKey: ["leads"] });
      await qc.invalidateQueries({ queryKey: ["registrations"] });
      router.push(`/registrations/${created.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not register lead");
    } finally {
      setConverting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Button variant="ghost" size="sm" className="-ml-2" render={<Link href="/leads" />}>
            <ArrowLeft className="size-4" />
            Back to Leads
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading text-3xl font-semibold tracking-tight">{lead.fullName}</h1>
            <Badge>{lead.status.replace(/_/g, " ")}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {lead.businessName ? `${lead.businessName} • ` : ""}
            {lead.phone} • {lead.ceremony.name}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            render={
              <a
                href={buildWhatsAppLink(lead.whatsappNumber ?? lead.phone, waMessage)}
                target="_blank"
                rel="noreferrer"
              />
            }
          >
            <MessageCircle className="size-4" />
            Send Form on WhatsApp
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              void navigator.clipboard.writeText(inviteUrl);
              toast.success("Copied personalized registration link!");
            }}
          >
            <Copy className="size-4" />
            Copy Form Link
          </Button>
          {lead.registration ? (
            <Button render={<Link href={`/registrations/${lead.registration.id}`} />}>
              View Registration ({lead.registration.referenceCode})
            </Button>
          ) : (
            <Button onClick={openConvertModal}>
              <UserCheck className="size-4" />
              Register Manually
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Lead Summary + Log Call/Note */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <PhoneCall className="size-4 text-amber-600" />
                Log Follow-Up Call / WhatsApp Note
              </CardTitle>
              <CardDescription>
                Record what happened and set the next callback reminder if they haven&apos;t
                registered yet.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLogActivity} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-2">
                    <Label>Contact Type</Label>
                    <Select
                      value={actType}
                      onValueChange={(v) => v && setActType(v as LeadActivityType)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="CALL">Phone Call</SelectItem>
                        <SelectItem value="WHATSAPP">WhatsApp Chat</SelectItem>
                        <SelectItem value="NOTE">General Note</SelectItem>
                        <SelectItem value="STATUS_CHANGE">Status Change</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Update Status</Label>
                    <Select value={actStatus} onValueChange={(v) => setActStatus(v ?? "__keep__")}>
                      <SelectTrigger>
                        <SelectValue placeholder="Keep current" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__keep__">Keep ({lead.status})</SelectItem>
                        {LEAD_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s.replace(/_/g, " ")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="act-next">Next Callback Date/Time</Label>
                    <Input
                      id="act-next"
                      type="datetime-local"
                      value={actFollowUp}
                      onChange={(e) => setActFollowUp(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="act-note">Follow-Up Note *</Label>
                  <Textarea
                    id="act-note"
                    required
                    rows={3}
                    placeholder="e.g. Spoke on call, interested in Gold package, asked us to call again Friday afternoon."
                    value={actNote}
                    onChange={(e) => setActNote(e.target.value)}
                  />
                </div>
                <Button type="submit" disabled={logging}>
                  {logging ? "Saving..." : "Save Follow-Up"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Follow-Up Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              {lead.activities.length === 0 ? (
                <p className="text-sm text-muted-foreground">No follow-ups logged yet.</p>
              ) : (
                <div className="space-y-4">
                  {lead.activities.map((a) => (
                    <div key={a.id} className="rounded-lg border p-3.5 text-sm">
                      <div className="flex items-center justify-between gap-2 pb-1">
                        <Badge variant="outline">{a.type}</Badge>
                        <span className="text-xs text-muted-foreground">
                          {a.actor.username} • {formatDateTime(a.createdAt)}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap">{a.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Info Card */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Lead Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Phone</p>
              <p className="font-mono">{lead.phone}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">WhatsApp</p>
              <p className="font-mono">{lead.whatsappNumber ?? lead.phone}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Address</p>
              <p>{lead.address ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Source</p>
              <p>{lead.source.replace(/_/g, " ")}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Interested Package</p>
              <p>
                {lead.interestedPackage
                  ? `${lead.interestedPackage.name} (${formatLkr(lead.interestedPackage.priceCents)})`
                  : "Not decided"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Next Follow-Up</p>
              <p className="font-medium">{formatDateTime(lead.nextFollowUpAt)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Assigned Worker</p>
              <p>
                {lead.assignedWorker.workerProfile?.displayName ?? lead.assignedWorker.username}
              </p>
            </div>
            {lead.notes ? (
              <div className="border-t pt-3">
                <p className="text-xs text-muted-foreground">Initial Notes</p>
                <p className="whitespace-pre-wrap">{lead.notes}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Manual Register Modal */}
      <Dialog open={convertOpen} onOpenChange={setConvertOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Register {lead.fullName} Manually</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleConvert} className="space-y-4">
            <div className="space-y-2">
              <Label>Award Package *</Label>
              <Select value={regPackageId} onValueChange={(v) => v && setRegPackageId(v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose package" />
                </SelectTrigger>
                <SelectContent>
                  {packages.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} — {formatLkr(p.priceCents)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cr-addr">Full Address *</Label>
              <Input
                id="cr-addr"
                required
                value={regAddress}
                onChange={(e) => setRegAddress(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cr-city">City</Label>
              <Input
                id="cr-city"
                value={regCity}
                onChange={(e) => setRegCity(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cr-receipt">Bank Transfer Receipt (Optional — from WhatsApp)</Label>
              <Input
                id="cr-receipt"
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setRegReceiptFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cr-ref">Bank Reference (Optional)</Label>
              <Input
                id="cr-ref"
                value={regBankRef}
                onChange={(e) => setRegBankRef(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setConvertOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={converting}>
                {converting ? "Registering..." : "Create Registration"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
