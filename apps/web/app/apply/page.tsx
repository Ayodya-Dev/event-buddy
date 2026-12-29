import { Suspense } from "react";
import { Container } from "@/components/layout/container";
import { RegistrationFlow } from "@/components/registration/registration-flow";
import { fetchActiveCeremonyServer } from "@/lib/api/awards";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Award Registration",
  description: "Register for the Royal Business Excellence Award and complete payment.",
};

export default async function ApplyPage() {
  const context = await fetchActiveCeremonyServer();

  return (
    <Container className="py-12">
      <div className="mb-8 space-y-2">
        <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
          Award Registration
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Complete your nomination details below to reserve your award package.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading form...</p>}>
        <RegistrationFlow context={context} />
      </Suspense>
    </Container>
  );
}
