"use client";

import { Building2, Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card";
import type { PublicBankAccount } from "@/lib/api/awards";

export function BankAccountsList({
  accounts,
  referenceCode,
}: {
  accounts: PublicBankAccount[];
  referenceCode?: string;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function copy(text: string, id: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success(`${label} copied`);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      toast.error("Could not copy automatically");
    }
  }

  if (accounts.length === 0) {
    return (
      <Card>
        <CardContent className="py-6 text-sm text-muted-foreground">
          Bank account details will be provided by our WhatsApp coordinator.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4">
      {accounts.map((acc) => (
        <Card key={acc.id} className="border-amber-500/30 bg-amber-500/[0.03]">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="size-4 text-amber-600" />
              {acc.bankName}
              {acc.branchName ? (
                <span className="text-xs font-normal text-muted-foreground">
                  — {acc.branchName}
                </span>
              ) : null}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground">Account Name</span>
              <span className="font-medium">{acc.accountName}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground">Account Number</span>
              <div className="flex items-center gap-2">
                <code className="rounded bg-muted px-2 py-0.5 font-mono text-sm font-semibold">
                  {acc.accountNumber}
                </code>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => copy(acc.accountNumber, acc.id, "Account number")}
                >
                  {copiedId === acc.id ? (
                    <Check className="size-3.5" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                  Copy
                </Button>
              </div>
            </div>
            {referenceCode ? (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-muted-foreground">Transfer Remark / Reference</span>
                <div className="flex items-center gap-2">
                  <code className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-sm font-semibold text-amber-700 dark:text-amber-300">
                    {referenceCode}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => copy(referenceCode, `ref-${acc.id}`, "Reference code")}
                  >
                    {copiedId === `ref-${acc.id}` ? (
                      <Check className="size-3.5" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                    Copy
                  </Button>
                </div>
              </div>
            ) : null}
            {acc.instructions ? (
              <p className="pt-2 text-xs text-muted-foreground">{acc.instructions}</p>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
