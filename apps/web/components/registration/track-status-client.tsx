"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Clock, CreditCard } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@workspace/ui/components/alert";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card";
import {
  initiatePayHere,
  type PayHereCheckoutPayload,
  type PublicRegistrationStatus,
} from "@/lib/api/awards";
import { formatEventDate, formatLkr } from "@/lib/format";
import { BankAccountsList } from "./bank-accounts-list";
import { ReceiptUploadCard } from "./receipt-upload-card";
import { PayHereRedirectForm } from "./payhere-redirect-form";

const PAYMENT_STATUS_LABEL: Record<PublicRegistrationStatus["paymentStatus"], string> = {
  UNPAID: "Awaiting Payment",
  RECEIPT_UPLOADED: "Receipt Uploaded — Pending Review",
  VERIFIED: "Bank Transfer Verified",
  PAID_ONLINE: "Paid Online (PayHere)",
  REJECTED: "Receipt Rejected — Please Re-upload",
  REFUNDED: "Refunded",
};

export function TrackStatusClient({
  status,
  paymentNotice,
}: {
  status: PublicRegistrationStatus;
  paymentNotice?: string;
}) {
  const router = useRouter();
  const [payHerePayload, setPayHerePayload] = useState<PayHereCheckoutPayload | null>(null);
  const [startingPayHere, setStartingPayHere] = useState(false);

  const isPaid =
    status.paymentStatus === "VERIFIED" || status.paymentStatus === "PAID_ONLINE";
  const needsPaymentOrReceipt =
    status.paymentStatus === "UNPAID" || status.paymentStatus === "REJECTED";

  if (payHerePayload) {
    return <PayHereRedirectForm payload={payHerePayload} />;
  }

  async function handlePayOnline() {
    setStartingPayHere(true);
    try {
      const payload = await initiatePayHere(status.referenceCode);
      setPayHerePayload(payload);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start PayHere checkout");
    } finally {
      setStartingPayHere(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {paymentNotice === "return" && !isPaid ? (
        <Alert>
          <Clock className="size-4" />
          <AlertTitle>Payment Processing</AlertTitle>
          <AlertDescription>
            Thank you! We are waiting for PayHere confirmation. Refresh this page in a few moments.
          </AlertDescription>
        </Alert>
      ) : null}

      {paymentNotice === "cancel" && !isPaid ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertTitle>Online Payment Cancelled</AlertTitle>
          <AlertDescription>
            Your PayHere checkout was cancelled. You can retry online payment or complete a manual
            bank transfer below.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <code className="rounded bg-muted px-3 py-1 font-mono text-base font-bold">
              {status.referenceCode}
            </code>
            <div className="flex flex-wrap gap-2">
              <Badge variant={isPaid ? "default" : "secondary"}>
                {PAYMENT_STATUS_LABEL[status.paymentStatus]}
              </Badge>
              <Badge variant="outline">{status.registrationStatus.replace(/_/g, " ")}</Badge>
            </div>
          </div>
          <CardTitle className="pt-2 text-2xl">{status.fullName}</CardTitle>
          <CardDescription>
            {status.businessName ? `${status.businessName} • ` : ""}
            {status.ceremony.name}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 border-t pt-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Award Package</p>
            <p className="font-medium">{status.package.name}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Package Fee</p>
            <p className="font-semibold text-amber-700 dark:text-amber-400">
              {formatLkr(status.packagePriceCents)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Ceremony Date</p>
            <p className="font-medium">{formatEventDate(status.ceremony.eventDate)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Venue</p>
            <p className="font-medium">{status.ceremony.venue ?? "To Be Announced"}</p>
          </div>
        </CardContent>
      </Card>

      {isPaid ? (
        <Alert className="border-emerald-500/40 bg-emerald-500/5">
          <CheckCircle2 className="size-4 text-emerald-600" />
          <AlertTitle>Registration Confirmed!</AlertTitle>
          <AlertDescription>
            Your payment is confirmed. Our Royal Business Excellence Award coordinator will reach
            out on WhatsApp with your event pass and ceremony schedule.
          </AlertDescription>
        </Alert>
      ) : null}

      {status.paymentStatus === "RECEIPT_UPLOADED" ? (
        <Alert className="border-amber-500/40 bg-amber-500/5">
          <Clock className="size-4 text-amber-600" />
          <AlertTitle>Receipt Received — Under Verification</AlertTitle>
          <AlertDescription>
            We have received your bank transfer slip and our accounts team is verifying it. Your
            status will update to Confirmed shortly.
          </AlertDescription>
        </Alert>
      ) : null}

      {status.paymentStatus === "REJECTED" && status.latestPayment?.rejectionReason ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertTitle>Previous Receipt Needs Attention</AlertTitle>
          <AlertDescription>{status.latestPayment.rejectionReason}</AlertDescription>
        </Alert>
      ) : null}

      {needsPaymentOrReceipt ? (
        <div className="space-y-6">
          {status.payHereEnabled ? (
            <Card>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 py-5">
                <div className="flex items-center gap-3">
                  <CreditCard className="size-5 text-amber-600" />
                  <div>
                    <p className="font-medium">Prefer instant online payment?</p>
                    <p className="text-xs text-muted-foreground">
                      Pay {formatLkr(status.packagePriceCents)} securely with PayHere (LKR).
                    </p>
                  </div>
                </div>
                <Button
                  onClick={handlePayOnline}
                  disabled={startingPayHere}
                  className="bg-amber-600 text-white hover:bg-amber-700"
                >
                  {startingPayHere ? "Starting PayHere..." : "Pay Online with PayHere"}
                </Button>
              </CardContent>
            </Card>
          ) : null}

          <div className="space-y-3">
            <h2 className="font-heading text-lg font-semibold">Bank Transfer Details</h2>
            <BankAccountsList
              accounts={status.bankAccounts}
              referenceCode={status.referenceCode}
            />
          </div>

          <ReceiptUploadCard
            referenceCode={status.referenceCode}
            onUploaded={() => router.refresh()}
          />
        </div>
      ) : null}
    </div>
  );
}
