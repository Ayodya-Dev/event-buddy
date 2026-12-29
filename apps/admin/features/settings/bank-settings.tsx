"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, CreditCard, Plus, Trash2 } from "lucide-react";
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
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Textarea } from "@workspace/ui/components/textarea";
import {
  createBankAccount,
  deleteBankAccount,
  getPaymentSettingsStatus,
  listBankAccounts,
  updateBankAccount,
  type BankAccount,
} from "@/features/ceremonies/api";

export function BankSettings({ canWrite }: { canWrite: boolean }) {
  const qc = useQueryClient();
  const banksQuery = useQuery({ queryKey: ["bank-accounts"], queryFn: listBankAccounts });
  const payHereQuery = useQuery({
    queryKey: ["payment-settings-status"],
    queryFn: getPaymentSettingsStatus,
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BankAccount | null>(null);
  const [bankName, setBankName] = useState("");
  const [branchName, setBranchName] = useState("");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [instructions, setInstructions] = useState("");
  const [saving, setSaving] = useState(false);

  function openNew() {
    setEditing(null);
    setBankName("");
    setBranchName("");
    setAccountName("Royal Business Excellence Award");
    setAccountNumber("");
    setInstructions(
      "Include your Registration Reference Code in the bank transfer remarks and upload the transfer slip.",
    );
    setDialogOpen(true);
  }

  function openEdit(acc: BankAccount) {
    setEditing(acc);
    setBankName(acc.bankName);
    setBranchName(acc.branchName ?? "");
    setAccountName(acc.accountName);
    setAccountNumber(acc.accountNumber);
    setInstructions(acc.instructions ?? "");
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await updateBankAccount(editing.id, {
          bankName,
          branchName,
          accountName,
          accountNumber,
          instructions,
        });
        toast.success("Bank account updated");
      } else {
        await createBankAccount({
          bankName,
          branchName: branchName || undefined,
          accountName,
          accountNumber,
          instructions: instructions || undefined,
        });
        toast.success("Bank account added");
      }
      setDialogOpen(false);
      await qc.invalidateQueries({ queryKey: ["bank-accounts"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save bank account");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(acc: BankAccount) {
    try {
      await deleteBankAccount(acc.id);
      toast.success("Bank account removed");
      await qc.invalidateQueries({ queryKey: ["bank-accounts"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove bank account");
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          Bank Details &amp; Payment Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure the bank accounts displayed for manual bank transfers and check PayHere gateway
          status.
        </p>
      </div>

      {/* PayHere Gateway Status */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <CreditCard className="size-4 text-amber-600" />
              PayHere Online Payment Gateway (Sri Lanka / LKR)
            </CardTitle>
            <CardDescription>
              Configured via backend environment variables (`PAYHERE_MERCHANT_ID`,
              `PAYHERE_MERCHANT_SECRET`, `PAYHERE_SANDBOX`).
            </CardDescription>
          </div>
          {payHereQuery.data ? (
            <div className="flex items-center gap-2">
              <Badge variant={payHereQuery.data.payHereEnabled ? "default" : "secondary"}>
                {payHereQuery.data.payHereEnabled ? "Enabled" : "Not Configured"}
              </Badge>
              {payHereQuery.data.payHereEnabled ? (
                <Badge variant="outline">
                  {payHereQuery.data.payHereSandbox ? "Sandbox Mode" : "Live Mode"}
                </Badge>
              ) : null}
            </div>
          ) : null}
        </CardHeader>
      </Card>

      {/* Bank Accounts */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-xl font-semibold">Manual Bank Transfer Accounts</h2>
          {canWrite ? (
            <Button onClick={openNew}>
              <Plus className="size-4" />
              Add Bank Account
            </Button>
          ) : null}
        </div>

        {banksQuery.isPending ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {(banksQuery.data ?? []).map((acc) => (
              <Card key={acc.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Building2 className="size-4 text-amber-600" />
                      {acc.bankName}
                    </CardTitle>
                    <Badge variant={acc.isActive ? "default" : "outline"}>
                      {acc.isActive ? "Shown on Checkout" : "Hidden"}
                    </Badge>
                  </div>
                  {acc.branchName ? <CardDescription>{acc.branchName}</CardDescription> : null}
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div>
                    <span className="text-muted-foreground">Account Name: </span>
                    <span className="font-medium">{acc.accountName}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Account Number: </span>
                    <code className="rounded bg-muted px-1.5 py-0.5 font-mono font-semibold">
                      {acc.accountNumber}
                    </code>
                  </div>
                  {acc.instructions ? (
                    <p className="text-xs text-muted-foreground">{acc.instructions}</p>
                  ) : null}
                  {canWrite ? (
                    <div className="flex gap-2 pt-3">
                      <Button size="sm" variant="outline" onClick={() => openEdit(acc)}>
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await updateBankAccount(acc.id, { isActive: !acc.isActive });
                          await qc.invalidateQueries({ queryKey: ["bank-accounts"] });
                        }}
                      >
                        {acc.isActive ? "Hide" : "Show"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(acc)}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Bank Account" : "Add Bank Account"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="b-bank">Bank Name *</Label>
              <Input
                id="b-bank"
                required
                placeholder="Commercial Bank of Ceylon PLC"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="b-branch">Branch</Label>
              <Input
                id="b-branch"
                placeholder="Colombo City Branch"
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="b-accname">Account Holder Name *</Label>
              <Input
                id="b-accname"
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="b-accnum">Account Number *</Label>
              <Input
                id="b-accnum"
                required
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="b-inst">Transfer Instructions</Label>
              <Textarea
                id="b-inst"
                rows={3}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Bank Account"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
