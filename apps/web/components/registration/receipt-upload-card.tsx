"use client";

import { useState } from "react";
import { CheckCircle2, FileText, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { uploadPublicReceipt } from "@/lib/api/awards";
import { useLanguage } from "@/lib/i18n";

export function ReceiptUploadCard({
  referenceCode,
  onUploaded,
}: {
  referenceCode: string;
  onUploaded?: () => void;
}) {
  const { t } = useLanguage();
  const [file, setFile] = useState<File | null>(null);
  const [bankReference, setBankReference] = useState("");
  const [transferDate, setTransferDate] = useState(new Date().toISOString().slice(0, 10));
  const [uploading, setUploading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Please select your bank transfer receipt photo or PDF.");
      return;
    }
    setError(null);
    setUploading(true);
    try {
      await uploadPublicReceipt({
        referenceCode,
        file,
        bankReference,
        transferDate,
      });
      setDone(true);
      toast.success("Bank transfer receipt uploaded! Our team will verify it shortly.");
      onUploaded?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not upload receipt.";
      setError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  }

  if (done) {
    return (
      <Card className="border-emerald-500/40 bg-emerald-500/5">
        <CardContent className="flex items-start gap-3 py-6">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
          <div className="space-y-1">
            <p className="font-medium text-emerald-900 dark:text-emerald-200">
              Receipt uploaded successfully!
            </p>
            <p className="text-sm text-muted-foreground">
              Our team is reviewing your bank transfer slip for{" "}
              <code className="font-mono font-semibold text-foreground">{referenceCode}</code>. You
              can check your confirmation status anytime on this page.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Upload className="size-4 text-amber-600" />
          {t("uploadReceiptTitle")}
        </CardTitle>
        <CardDescription>{t("uploadReceiptDesc")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="receipt-file">{t("receiptFileLabel")} *</Label>
            <Input
              id="receipt-file"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              required
            />
            {file ? (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <FileText className="size-3.5" />
                {file.name} ({(file.size / 1024).toFixed(0)} KB)
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="bank-ref">{t("bankRefLabel")}</Label>
              <Input
                id="bank-ref"
                placeholder="e.g. CB-8849201"
                value={bankReference}
                onChange={(e) => setBankReference(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="transfer-date">{t("transferDateLabel")}</Label>
              <Input
                id="transfer-date"
                type="date"
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
              />
            </div>
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          <Button
            type="submit"
            disabled={uploading}
            className="w-full bg-amber-600 text-white hover:bg-amber-700"
          >
            {uploading ? t("uploadingReceipt") : t("uploadReceiptBtn")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
