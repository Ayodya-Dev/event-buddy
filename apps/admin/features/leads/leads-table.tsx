"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Copy,
  Download,
  MessageCircle,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@workspace/ui/components/alert";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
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
import { listCeremonies } from "@/features/ceremonies/api";
import { listWorkers } from "@/features/staff/api";
import {
  buildWhatsAppLink,
  formatDateTime,
  formatLkr,
  getPublicWebUrl,
} from "@/lib/format";
import { hasPermission, type Role } from "@/lib/permissions";
import {
  checkDuplicateLead,
  createLead,
  exportLeadsCsv,
  listLeads,
  type LeadSource,
  type LeadStatus,
  type LeadsQuery,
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

const LEAD_SOURCES: LeadSource[] = [
  "FACEBOOK_AD",
  "WHATSAPP_DIRECT",
  "REFERRAL",
  "WEBSITE",
  "WALK_IN",
  "OTHER",
];

export function LeadsTable({ roles }: { roles: Role[] }) {
  const qc = useQueryClient();
  const searchParams = useSearchParams();
  const canReadAll = hasPermission(roles, "LEADS_READ_ALL");
  const canWrite = hasPermission(roles, "LEADS_WRITE");

  const initialTab =
    (searchParams.get("filter") as LeadsQuery["followUpFilter"] | null) ?? "all";

  const [tab, setTab] = useState<string>(initialTab);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [ceremonyId, setCeremonyId] = useState("__all__");
  const [workerId, setWorkerId] = useState("__all__");
  const [addOpen, setAddOpen] = useState(false);

  // Add lead form state
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [address, setAddress] = useState("");
  const [source, setSource] = useState<LeadSource>("FACEBOOK_AD");
  const [status, setStatus] = useState<LeadStatus>("NEED_CALLBACK");
  const [interestedPackageId, setInterestedPackageId] = useState("__none__");
  const [assignedWorkerId, setAssignedWorkerId] = useState("__self__");
  const [nextFollowUpAt, setNextFollowUpAt] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [duplicates, setDuplicates] = useState<
    Array<{ id: string; fullName: string; phone: string; status: string; worker: string }>
  >([]);

  const ceremoniesQuery = useQuery({ queryKey: ["ceremonies"], queryFn: listCeremonies });
  const workersQuery = useQuery({
    queryKey: ["workers"],
    queryFn: listWorkers,
    enabled: canReadAll,
  });

  const activeCeremony =
    ceremoniesQuery.data?.find((c) => c.isActive) ?? ceremoniesQuery.data?.[0];

  const query: LeadsQuery = {
    page,
    q: q.trim() || undefined,
    ceremonyId: ceremonyId === "__all__" ? undefined : ceremonyId,
    assignedWorkerId: workerId === "__all__" ? undefined : workerId,
    followUpFilter:
      tab === "all" ? undefined : (tab as LeadsQuery["followUpFilter"]),
  };

  const { data, isPending, isError, isFetching } = useQuery({
    queryKey: ["leads", query],
    queryFn: () => listLeads(query),
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    const cleaned = phone.trim();
    if (!addOpen || cleaned.replace(/\D/g, "").length < 7) {
      return;
    }
    const timer = setTimeout(() => {
      checkDuplicateLead(cleaned, activeCeremony?.id)
        .then((res) => {
          setDuplicates(
            res.duplicates.map((d) => ({
              id: d.id,
              fullName: d.fullName,
              phone: d.phone,
              status: d.status,
              worker:
                d.assignedWorker.workerProfile?.displayName ?? d.assignedWorker.username,
            })),
          );
        })
        .catch(() => setDuplicates([]));
    }, 350);
    return () => clearTimeout(timer);
  }, [phone, addOpen, activeCeremony?.id]);

  const visibleDuplicates =
    addOpen && phone.trim().replace(/\D/g, "").length >= 7 ? duplicates : [];

  async function handleCreateLead(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await createLead({
        ceremonyId: activeCeremony?.id,
        assignedWorkerId:
          canReadAll && assignedWorkerId !== "__self__" ? assignedWorkerId : undefined,
        fullName,
        phone,
        whatsappNumber: whatsappNumber || undefined,
        businessName: businessName || undefined,
        address: address || undefined,
        source,
        status,
        interestedPackageId:
          interestedPackageId === "__none__" ? undefined : interestedPackageId,
        nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt).toISOString() : undefined,
        notes: notes || undefined,
      });
      toast.success(`Added lead: ${fullName}`);
      setAddOpen(false);
      setFullName("");
      setPhone("");
      setWhatsappNumber("");
      setBusinessName("");
      setAddress("");
      setNextFollowUpAt("");
      setNotes("");
      setDuplicates([]);
      await qc.invalidateQueries({ queryKey: ["leads"] });
      await qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add lead");
    } finally {
      setSaving(false);
    }
  }

  const webUrl = getPublicWebUrl();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Leads &amp; Follow-Ups
          </h1>
          <p className="text-sm text-muted-foreground">
            Track WhatsApp &amp; Facebook inquiries, mark who needs a callback, and send
            personalized registration links.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() =>
              exportLeadsCsv(query).catch(() => toast.error("Could not export CSV"))
            }
          >
            <Download className="size-4" />
            Export Excel CSV
          </Button>
          {canWrite ? (
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="size-4" />
              Add Lead
            </Button>
          ) : null}
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={(v) => {
          setTab(v);
          setPage(1);
        }}
      >
        <TabsList className="flex-wrap">
          <TabsTrigger value="all">All Leads</TabsTrigger>
          <TabsTrigger value="due">Due / Callbacks</TabsTrigger>
          <TabsTrigger value="overdue">Overdue</TabsTrigger>
          <TabsTrigger value="callback">Need Callback</TabsTrigger>
          <TabsTrigger value="unregistered">Not Registered Yet</TabsTrigger>
          <TabsTrigger value="converted">Registered / Paid</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search name, phone, or business..."
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          className="max-w-xs"
        />

        {ceremoniesQuery.data && ceremoniesQuery.data.length > 1 ? (
          <Select
            value={ceremonyId}
            onValueChange={(v) => {
              setCeremonyId(v ?? "__all__");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-60">
              <SelectValue placeholder="All ceremonies" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All ceremonies</SelectItem>
              {ceremoniesQuery.data.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}

        {canReadAll && workersQuery.data ? (
          <Select
            value={workerId}
            onValueChange={(v) => {
              setWorkerId(v ?? "__all__");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-52">
              <SelectValue placeholder="All workers" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All workers</SelectItem>
              {workersQuery.data.map((w) => (
                <SelectItem key={w.id} value={w.id}>
                  {w.workerProfile?.displayName ?? w.username}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
      </div>

      {isPending ? (
        <Skeleton className="h-56 w-full" />
      ) : isError ? (
        <p className="text-destructive">Could not load leads.</p>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Person / Business</TableHead>
                <TableHead>Phone / WhatsApp</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Next Follow-Up</TableHead>
                <TableHead>Interested Package</TableHead>
                {canReadAll ? <TableHead>Worker</TableHead> : null}
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={canReadAll ? 7 : 6} className="py-8 text-center text-muted-foreground">
                    No leads match this filter yet.
                  </TableCell>
                </TableRow>
              ) : (
                data.items.map((lead) => {
                  const inviteUrl = `${webUrl}/apply?lead=${encodeURIComponent(lead.publicToken)}`;
                  const waMessage = `Hello ${lead.fullName}, thank you for contacting Royal Business Excellence Award! Please complete your award registration here: ${inviteUrl}`;
                  const isOverdue =
                    lead.nextFollowUpAt &&
                    new Date(lead.nextFollowUpAt) < new Date() &&
                    !["REGISTERED", "PAID", "NOT_INTERESTED"].includes(lead.status);

                  return (
                    <TableRow key={lead.id}>
                      <TableCell>
                        <Link
                          href={`/leads/${lead.id}`}
                          className="font-medium hover:underline"
                        >
                          {lead.fullName}
                        </Link>
                        {lead.businessName ? (
                          <div className="text-xs text-muted-foreground">
                            {lead.businessName}
                          </div>
                        ) : null}
                        {lead.registration ? (
                          <Link
                            href={`/registrations/${lead.registration.id}`}
                            className="mt-0.5 inline-block font-mono text-[11px] text-emerald-600 hover:underline"
                          >
                            {lead.registration.referenceCode}
                          </Link>
                        ) : null}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{lead.phone}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            lead.status === "PAID"
                              ? "default"
                              : lead.status === "NEED_CALLBACK"
                                ? "destructive"
                                : "secondary"
                          }
                        >
                          {lead.status.replace(/_/g, " ")}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        <span className={isOverdue ? "font-medium text-destructive" : "text-muted-foreground"}>
                          {formatDateTime(lead.nextFollowUpAt)}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {lead.interestedPackage ? (
                          <div>
                            <div>{lead.interestedPackage.name}</div>
                            <div>{formatLkr(lead.interestedPackage.priceCents)}</div>
                          </div>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      {canReadAll ? (
                        <TableCell className="text-xs">
                          {lead.assignedWorker.workerProfile?.displayName ??
                            lead.assignedWorker.username}
                        </TableCell>
                      ) : null}
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            title="Send personalized registration form via WhatsApp"
                            render={
                              <a
                                href={buildWhatsAppLink(
                                  lead.whatsappNumber ?? lead.phone,
                                  waMessage,
                                )}
                                target="_blank"
                                rel="noreferrer"
                              />
                            }
                          >
                            <MessageCircle className="size-3.5" />
                            WhatsApp
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Copy personalized registration link"
                            onClick={() => {
                              void navigator.clipboard.writeText(inviteUrl);
                              toast.success("Copied personalized form link!");
                            }}
                          >
                            <Copy className="size-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            render={<Link href={`/leads/${lead.id}`} />}
                          >
                            Open
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>

          <Pagination meta={data.meta} onPageChange={setPage} disabled={isFetching} />
        </>
      )}

      {/* Add Lead Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add New Lead / WhatsApp Inquiry</DialogTitle>
            <DialogDescription>
              Log someone who messaged on WhatsApp or Facebook so you never lose track of a
              follow-up.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateLead} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="l-name">Full Name *</Label>
                <Input
                  id="l-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="l-phone">Phone Number *</Label>
                <Input
                  id="l-phone"
                  required
                  placeholder="0771234567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            {visibleDuplicates.length > 0 ? (
              <Alert variant="destructive">
                <AlertTriangle className="size-4" />
                <AlertTitle>Possible Duplicate Phone Number</AlertTitle>
                <AlertDescription className="space-y-1 text-xs">
                  {visibleDuplicates.map((d) => (
                    <div key={d.id}>
                      <strong>{d.fullName}</strong> ({d.phone}) — Status: {d.status} — Assigned to:{" "}
                      <strong>{d.worker}</strong>
                    </div>
                  ))}
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="l-wa">WhatsApp Number (if different)</Label>
                <Input
                  id="l-wa"
                  placeholder="Same as phone"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="l-biz">Business Name</Label>
                <Input
                  id="l-biz"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="l-addr">Address / City</Label>
              <Input
                id="l-addr"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={status} onValueChange={(v) => v && setStatus(v as LeadStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LEAD_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s.replace(/_/g, " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Source</Label>
                <Select value={source} onValueChange={(v) => v && setSource(v as LeadSource)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LEAD_SOURCES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s.replace(/_/g, " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Interested Package</Label>
                <Select
                  value={interestedPackageId}
                  onValueChange={(v) => setInterestedPackageId(v ?? "__none__")}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Not decided yet" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Not decided yet</SelectItem>
                    {(activeCeremony?.packages ?? []).map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} ({formatLkr(p.priceCents)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="l-followup">Next Call / Follow-Up</Label>
                <Input
                  id="l-followup"
                  type="datetime-local"
                  value={nextFollowUpAt}
                  onChange={(e) => setNextFollowUpAt(e.target.value)}
                />
              </div>
            </div>

            {canReadAll && workersQuery.data ? (
              <div className="space-y-2">
                <Label>Assign to Worker</Label>
                <Select
                  value={assignedWorkerId}
                  onValueChange={(v) => setAssignedWorkerId(v ?? "__self__")}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Assign to me" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__self__">Assign to me</SelectItem>
                    {workersQuery.data.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.workerProfile?.displayName ?? w.username}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="l-notes">Notes</Label>
              <Textarea
                id="l-notes"
                rows={3}
                placeholder="What did they ask? When should we call back?"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Lead"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
