"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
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
import { updateWorkerProfile, type StaffMember } from "./api";

export function EditWorkerDialog({
  member,
  open,
  onOpenChange,
}: {
  member: StaffMember;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const qc = useQueryClient();
  const [displayName, setDisplayName] = useState(
    member.workerProfile?.displayName ?? member.username,
  );
  const [whatsappNumber, setWhatsappNumber] = useState(
    member.workerProfile?.whatsappNumber ?? "",
  );
  const [referralCode, setReferralCode] = useState(
    member.workerProfile?.referralCode ?? "",
  );
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateWorkerProfile(member.id, {
        displayName,
        whatsappNumber,
        referralCode,
      });
      toast.success("Worker WhatsApp profile updated");
      await qc.invalidateQueries({ queryKey: ["staff"] });
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save profile");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>WhatsApp &amp; Referral Profile — {member.username}</DialogTitle>
          <DialogDescription>
            Configure this worker&apos;s WhatsApp number and referral code for tracking their
            registrations.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="wp-name">Desk / Display Name</Label>
            <Input
              id="wp-name"
              required
              placeholder="e.g. WhatsApp Desk 1"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wp-wa">WhatsApp Number</Label>
            <Input
              id="wp-wa"
              required
              placeholder="0771000001"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wp-ref">Referral Code (short, unique)</Label>
            <Input
              id="wp-ref"
              required
              placeholder="w1"
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Profile"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
