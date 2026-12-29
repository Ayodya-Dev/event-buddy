"use client";

import { useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { Pagination } from "@/components/data/pagination";
import { listCeremonies } from "@/features/ceremonies/api";
import { listWorkers } from "@/features/staff/api";
import { formatDate, formatLkr } from "@/lib/format";
import { hasPermission, type Role } from "@/lib/permissions";
import { uploadReceipt } from "@/lib/upload";
import {
  createAdminRegistration,
  exportRegistrationsCsv,
  listRegistrations,
  type PaymentMethod,
  type RegistrationPaymentStatus,
  type RegistrationsQuery,
} from "./api";

const PAYMENT_STATUSES: RegistrationPaymentStatus[] = [
  "UNPAID",
  "RECEIPT_UPLOADED",
  "VERIFIED",
  "PAID_ONLINE",
  "REJECTED",
  "REFUNDED",
];

export function RegistrationsTable({ roles }: { roles: Role[] }) {
  const qc = useQueryClient();
  const canReadAll = hasPermission(roles, "REGISTRATIONS_READ_ALL");
  const canWrite = hasPermission(roles, "REGISTRATIONS_WRITE");

  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [ceremonyId, setCeremonyId] = useState("__all__");
  const [paymentStatus, setPaymentStatus] = useState("__all__");
  const [workerId, setWorkerId] = useState("__all__");

  // Manual register dialog
  const [addOpen, setAddOpen] = useState(false);
  const [pkgId, setPkgId] = useState("");
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("BANK_TRANSFER");
  const [bankRef, setBankRef] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const ceremoniesQuery = useQuery({ queryKey: ["ceremonies"], queryFn: listCeremonies });
  const workersQuery = useQuery({
    queryKey: ["workers"],
    queryFn: listWorkers,
    enabled: canReadAll,
  });

  const activeCeremony =
    ceremoniesQuery.data?.find((c) => c.isActive) ?? ceremoniesQuery.data?.[0];

  const query: RegistrationsQuery = {
    page,
    q: q.trim() || undefined,
    ceremonyId: ceremonyId === "__all__" ? undefined : ceremonyId,
    paymentStatus:
      paymentStatus === "__all__"
        ? undefined
        : (paymentStatus as RegistrationPaymentStatus),
    assignedWorkerId: workerId === "__all__" ? undefined : workerId,
  };

  const { data, isPending, isError, isFetching } = useQuery({
    queryKey: ["registrations", query],
    queryFn: () => listRegistrations(query),
    placeholderData: keepPreviousData,
  });

  function openAdd() {
    setPkgId(activeCeremony?.packages[0]?.id ?? "");
    setFullName("");
    setBusinessName("");
    setPhone("");
    setAddress("");
    setCity("");
    setMethod("BANK_TRANSFER");
    setBankRef("");
    setReceiptFile(null);
    setAddOpen(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!pkgId) {
      toast.error("Please select an award package");
      return;
    }
    setSaving(true);
    try {
      let receiptFileId: string | undefined;
      if (receiptFile) {
        const uploaded = await uploadReceipt(receiptFile);
        receiptFileId = uploaded.fileId;
      }
      const created = await createAdminRegistration({
        packageId: pkgId,
        fullName,
        businessName: businessName || undefined,
        phone,
        address,
        city: city || undefined,
        paymentMethod: method,
        receiptFileId,
        bankReference: bankRef || undefined,
      });
      toast.success(`Registration created: ${created.referenceCode}`);
      setAddOpen(false);
      await qc.invalidateQueries({ queryKey: ["registrations"] });
      await qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create registration");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Award Registrations
          </h1>
          <p className="text-sm text-muted-foreground">
            All nominee registrations, payment status, and Excel-ready exports.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() =>
              exportRegistrationsCsv(query).catch(() => toast.error("Export failed"))
            }
          >
            <Download className="size-4" />
            Export Excel CSV
          </Button>
          {canWrite ? (
            <Button onClick={openAdd}>
              <Plus className="size-4" />
              Register Manually
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search ref code, name, phone, business..."
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          className="max-w-xs"
        />

        <Select
          value={paymentStatus}
          onValueChange={(v) => {
            setPaymentStatus(v ?? "__all__");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-52">
            <SelectValue placeholder="All payment statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All payment statuses</SelectItem>
            {PAYMENT_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s.replace(/_/g, " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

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
        <p className="text-destructive">Could not load registrations.</p>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Awardee / Business</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Package</TableHead>
                <TableHead>Payment</TableHead>
                {canReadAll ? <TableHead>Worker</TableHead> : null}
                <TableHead>Date</TableHead>
                <TableHead className="w-0" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={canReadAll ? 8 : 7} className="py-8 text-center text-muted-foreground">
                    No registrations found.
                  </TableCell>
                </TableRow>
              ) : (
                data.items.map((reg) => {
                  const isPaid =
                    reg.paymentStatus === "VERIFIED" || reg.paymentStatus === "PAID_ONLINE";
                  return (
                    <TableRow key={reg.id}>
                      <TableCell>
                        <Link
                          href={`/registrations/${reg.id}`}
                          className="font-mono text-xs font-semibold hover:underline"
                        >
                          {reg.referenceCode}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{reg.fullName}</div>
                        {reg.businessName ? (
                          <div className="text-xs text-muted-foreground">{reg.businessName}</div>
                        ) : null}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{reg.phone}</TableCell>
                      <TableCell className="text-xs">
                        <div>{reg.package.name}</div>
                        <div className="font-medium">{formatLkr(reg.packagePriceCents)}</div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Badge
                            variant={
                              isPaid
                                ? "default"
                                : reg.paymentStatus === "REJECTED"
                                  ? "destructive"
                                  : "secondary"
                            }
                          >
                            {reg.paymentStatus.replace(/_/g, " ")}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground">
                            {reg.paymentMethod.replace(/_/g, " ")}
                          </span>
                        </div>
                      </TableCell>
                      {canReadAll ? (
                        <TableCell className="text-xs">
                          {reg.assignedWorker
                            ? (reg.assignedWorker.workerProfile?.displayName ??
                              reg.assignedWorker.username)
                            : "Direct"}
                        </TableCell>
                      ) : null}
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDate(reg.createdAt)}
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="outline"
                          render={<Link href={`/registrations/${reg.id}`} />}
                        >
                          Open
                        </Button>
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

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Register Awardee Manually</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-2">
              <Label>Award Package *</Label>
              <Select value={pkgId} onValueChange={(v) => v && setPkgId(v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose package" />
                </SelectTrigger>
                <SelectContent>
                  {(activeCeremony?.packages ?? []).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} — {formatLkr(p.priceCents)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="r-name">Full Name *</Label>
                <Input
                  id="r-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="r-biz">Business Name</Label>
                <Input
                  id="r-biz"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="r-phone">Phone *</Label>
                <Input
                  id="r-phone"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Payment Method</Label>
                <Select value={method} onValueChange={(v) => v && setMethod(v as PaymentMethod)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                    <SelectItem value="CASH">Cash</SelectItem>
                    <SelectItem value="PAYHERE">PayHere</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="r-addr">Address *</Label>
                <Input
                  id="r-addr"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="r-city">City</Label>
                <Input
                  id="r-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="r-file">Attach Bank Receipt (Optional)</Label>
              <Input
                id="r-file"
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="r-bankref">Bank Reference (Optional)</Label>
              <Input
                id="r-bankref"
                value={bankRef}
                onChange={(e) => setBankRef(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Create Registration"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
