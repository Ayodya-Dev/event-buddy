"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ClipboardList,
  Copy,
  MessageCircle,
  PhoneCall,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card";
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
import {
  buildWhatsAppLink,
  formatDateTime,
  formatLkr,
  getPublicWebUrl,
} from "@/lib/format";
import { getDashboardSummary } from "./api";

export function DashboardOverview() {
  const [ceremonyId, setCeremonyId] = useState<string>("");

  const { data, isPending, isError } = useQuery({
    queryKey: ["dashboard-summary", ceremonyId],
    queryFn: () => getDashboardSummary(ceremonyId || undefined),
  });

  if (isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return <p className="text-destructive">Could not load dashboard metrics.</p>;
  }

  const webUrl = getPublicWebUrl();
  const myRefLink = data.myWorkerProfile?.referralCode
    ? `${webUrl}/apply?ref=${encodeURIComponent(data.myWorkerProfile.referralCode)}`
    : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            {data.isGlobal ? "Operations Dashboard" : "My Sales & Follow-Up Desk"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {data.selectedCeremony?.name ?? "Royal Business Excellence Award"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {data.ceremonies.length > 0 ? (
            <Select
              value={ceremonyId || data.selectedCeremony?.id || ""}
              onValueChange={(v) => setCeremonyId(v ?? "")}
            >
              <SelectTrigger className="w-72">
                <SelectValue placeholder="Select ceremony" />
              </SelectTrigger>
              <SelectContent>
                {data.ceremonies.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} {c.isActive ? "(Active)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
          <Button render={<Link href="/leads" />}>Open Leads CRM</Button>
        </div>
      </div>

      {myRefLink ? (
        <Card className="border-amber-500/35 bg-amber-500/[0.04]">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="space-y-0.5">
              <p className="text-xs font-medium uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Your Personal Registration Link ({data.myWorkerProfile?.displayName})
              </p>
              <code className="block break-all font-mono text-sm">{myRefLink}</code>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(myRefLink);
                toast.success("Copied your registration link!");
              }}
            >
              <Copy className="size-3.5" />
              Copy Link
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Leads</CardTitle>
            <Users className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="font-heading text-3xl font-bold">{data.kpis.totalLeads}</p>
            <p className="text-xs text-muted-foreground">
              {data.kpis.unregisteredLeads} not registered yet
            </p>
          </CardContent>
        </Card>

        <Card className={data.kpis.callbacksDue > 0 ? "border-amber-500/50" : undefined}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Need Callback / Due
            </CardTitle>
            <PhoneCall className="size-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <p className="font-heading text-3xl font-bold">{data.kpis.callbacksDue}</p>
            <p className="text-xs text-muted-foreground">
              {data.kpis.overdueCallbacks} overdue follow-ups
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Registrations
            </CardTitle>
            <ClipboardList className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="font-heading text-3xl font-bold">{data.kpis.totalRegistrations}</p>
            <p className="text-xs text-muted-foreground">
              {data.kpis.paidRegistrations} confirmed paid
            </p>
          </CardContent>
        </Card>

        <Card className={data.kpis.pendingReceiptApprovals > 0 ? "border-amber-500/50" : undefined}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Confirmed Revenue
            </CardTitle>
            <Banknote className="size-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <p className="font-heading text-2xl font-bold">
              {formatLkr(data.kpis.confirmedRevenueCents)}
            </p>
            <div className="mt-1 flex items-center gap-1.5 text-xs">
              {data.kpis.pendingReceiptApprovals > 0 ? (
                <Link
                  href="/payments"
                  className="inline-flex items-center gap-1 font-medium text-amber-600 hover:underline"
                >
                  <AlertTriangle className="size-3.5" />
                  {data.kpis.pendingReceiptApprovals} receipt(s) pending approval
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1 text-emerald-600">
                  <CheckCircle2 className="size-3.5" />
                  All receipts reviewed
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Due Callbacks Queue */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Need to Call Again / Follow-Ups Due</CardTitle>
            <CardDescription>
              People who inquired on WhatsApp or Facebook and haven&apos;t registered yet.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" render={<Link href="/leads?filter=due" />}>
            View All Leads
          </Button>
        </CardHeader>
        <CardContent>
          {data.dueLeads.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              No overdue or due callbacks right now. Great job!
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Person</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Next Follow-Up</TableHead>
                  {data.isGlobal ? <TableHead>Worker</TableHead> : null}
                  <TableHead className="text-right">Quick Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.dueLeads.map((lead) => {
                  const inviteUrl = `${webUrl}/apply?lead=${encodeURIComponent(lead.publicToken)}`;
                  const waMsg = `Hello ${lead.fullName}, here is your Royal Business Excellence Award registration link: ${inviteUrl}`;
                  return (
                    <TableRow key={lead.id}>
                      <TableCell>
                        <Link href={`/leads/${lead.id}`} className="font-medium hover:underline">
                          {lead.fullName}
                        </Link>
                        {lead.businessName ? (
                          <div className="text-xs text-muted-foreground">{lead.businessName}</div>
                        ) : null}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{lead.phone}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{lead.status.replace(/_/g, " ")}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDateTime(lead.nextFollowUpAt)}
                      </TableCell>
                      {data.isGlobal ? (
                        <TableCell className="text-xs">
                          {lead.assignedWorker.workerProfile?.displayName ??
                            lead.assignedWorker.username}
                        </TableCell>
                      ) : null}
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            render={
                              <a
                                href={buildWhatsAppLink(lead.whatsappNumber ?? lead.phone, waMsg)}
                                target="_blank"
                                rel="noreferrer"
                              />
                            }
                          >
                            <MessageCircle className="size-3.5" />
                            Send Form
                          </Button>
                          <Button size="sm" variant="ghost" render={<Link href={`/leads/${lead.id}`} />}>
                            Log Call
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Owner/Admin Worker Performance Breakdown */}
      {data.isGlobal ? (
        <Card>
          <CardHeader>
            <CardTitle>Worker Performance Breakdown</CardTitle>
            <CardDescription>
              Leads, callbacks, registrations, and verified revenue across your WhatsApp team.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Worker</TableHead>
                  <TableHead>WhatsApp</TableHead>
                  <TableHead>Ref Code</TableHead>
                  <TableHead className="text-right">Leads</TableHead>
                  <TableHead className="text-right">Callbacks Due</TableHead>
                  <TableHead className="text-right">Registered</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Confirmed Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.workerBreakdown.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-muted-foreground">
                      No worker accounts found yet. Add workers under Staff &amp; Workers.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.workerBreakdown.map((w) => (
                    <TableRow key={w.workerId}>
                      <TableCell className="font-medium">{w.displayName}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {w.whatsappNumber ?? "—"}
                      </TableCell>
                      <TableCell>
                        {w.referralCode ? (
                          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
                            {w.referralCode}
                          </code>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-right">{w.totalLeads}</TableCell>
                      <TableCell className="text-right">{w.callbacksDue}</TableCell>
                      <TableCell className="text-right">{w.registrations}</TableCell>
                      <TableCell className="text-right font-medium text-emerald-600">
                        {w.paidRegistrations}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatLkr(w.revenueCents)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
