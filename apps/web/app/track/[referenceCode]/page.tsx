import Link from "next/link";
import { Container } from "@/components/layout/container";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { TrackStatusClient } from "@/components/registration/track-status-client";
import { fetchRegistrationStatusServer } from "@/lib/api/awards";

export const dynamic = "force-dynamic";

export default async function TrackReferencePage({
  params,
  searchParams,
}: {
  params: Promise<{ referenceCode: string }>;
  searchParams: Promise<{ payment?: string }>;
}) {
  const { referenceCode } = await params;
  const { payment } = await searchParams;
  const status = await fetchRegistrationStatusServer(referenceCode);

  if (!status) {
    return (
      <Container className="py-16">
        <Card className="mx-auto max-w-lg text-center">
          <CardHeader>
            <CardTitle>Reference Code Not Found</CardTitle>
            <CardDescription>
              We couldn&apos;t find a registration matching{" "}
              <code className="font-mono font-semibold text-foreground">{referenceCode}</code>.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center gap-3">
            <Button variant="outline" render={<Link href="/track" />}>
              Try Another Code
            </Button>
            <Button
              className="bg-amber-600 text-white hover:bg-amber-700"
              render={<Link href="/apply" />}
            >
              Register Now
            </Button>
          </CardContent>
        </Card>
      </Container>
    );
  }

  return (
    <Container className="py-12">
      <TrackStatusClient status={status} paymentNotice={payment} />
    </Container>
  );
}
