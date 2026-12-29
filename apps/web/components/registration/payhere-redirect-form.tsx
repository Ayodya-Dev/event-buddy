"use client";

import { useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card";
import type { PayHereCheckoutPayload } from "@/lib/api/awards";

export function PayHereRedirectForm({
  payload,
  autoSubmit = true,
}: {
  payload: PayHereCheckoutPayload;
  autoSubmit?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (autoSubmit && formRef.current) {
      formRef.current.submit();
    }
  }, [autoSubmit, payload]);

  return (
    <Card className="mx-auto max-w-lg text-center">
      <CardHeader>
        <CardTitle className="flex items-center justify-center gap-2">
          <Loader2 className="size-5 animate-spin text-amber-600" />
          Redirecting to PayHere...
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          You are being securely redirected to{" "}
          {payload.sandbox ? "PayHere Sandbox" : "PayHere Checkout"} to complete your LKR payment.
        </p>
        <form ref={formRef} method="POST" action={payload.checkoutUrl}>
          {Object.entries(payload.fields).map(([key, value]) => (
            <input key={key} type="hidden" name={key} value={value} />
          ))}
          <Button type="submit" className="bg-amber-600 text-white hover:bg-amber-700">
            Continue to PayHere Now
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
