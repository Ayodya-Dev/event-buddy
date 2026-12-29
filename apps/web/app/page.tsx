import Link from "next/link";
import { Award, CalendarDays, Check, MapPin, ShieldCheck, Upload } from "lucide-react";
import { Container } from "@/components/layout/container";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { fetchActiveCeremonyServer } from "@/lib/api/awards";
import { formatEventDate, formatLkr } from "@/lib/format";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { ceremony } = await fetchActiveCeremonyServer();
  const packages = ceremony?.packages ?? [];

  return (
    <div className="space-y-20 pb-12">
      {/* Hero */}
      <section className="border-b border-amber-500/20 bg-gradient-to-b from-amber-500/10 via-background to-background py-20 sm:py-28">
        <Container className="flex flex-col items-start gap-6">
          <Badge className="gap-1.5 bg-amber-600/15 text-amber-800 hover:bg-amber-600/20 dark:text-amber-300">
            <Award className="size-3.5" />
            {ceremony?.name ?? site.name}
          </Badge>

          <h1 className="max-w-3xl font-heading text-4xl font-bold tracking-tight text-balance sm:text-6xl">
            {site.name}
          </h1>

          <p className="max-w-2xl text-lg text-pretty text-muted-foreground">
            {ceremony?.description ?? site.description}
          </p>

          {ceremony ? (
            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <CalendarDays className="size-4 text-amber-600" />
                {formatEventDate(ceremony.eventDate)}
              </span>
              {ceremony.venue ? (
                <span className="flex items-center gap-1.5">
                  <MapPin className="size-4 text-amber-600" />
                  {ceremony.venue}
                </span>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              size="lg"
              className="bg-amber-600 text-white hover:bg-amber-700"
              render={<Link href="/apply" />}
            >
              Register for Your Award
            </Button>
            <Button size="lg" variant="outline" render={<Link href="/track" />}>
              Track Status / Upload Bank Receipt
            </Button>
          </div>
        </Container>
      </section>

      {/* Packages */}
      <section>
        <Container className="space-y-8">
          <div className="space-y-2">
            <h2 className="font-heading text-3xl font-semibold tracking-tight">
              Official Award Packages
            </h2>
            <p className="max-w-2xl text-muted-foreground">
              Choose the recognition tier that fits your brand and register online in minutes.
            </p>
          </div>

          {packages.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-muted-foreground">
                Award packages will be announced shortly.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 md:grid-cols-3">
              {packages.map((pkg, idx) => {
                const featured = idx === 1;
                return (
                  <Card
                    key={pkg.id}
                    className={
                      featured
                        ? "flex flex-col justify-between border-amber-500/60 shadow-md"
                        : "flex flex-col justify-between"
                    }
                  >
                    <div>
                      <CardHeader>
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle className="text-xl">{pkg.name}</CardTitle>
                          {featured ? (
                            <Badge className="bg-amber-600 text-white">Popular</Badge>
                          ) : null}
                        </div>
                        <p className="pt-2 font-heading text-3xl font-bold text-amber-700 dark:text-amber-400">
                          {formatLkr(pkg.priceCents)}
                        </p>
                        {pkg.description ? (
                          <CardDescription className="pt-1">{pkg.description}</CardDescription>
                        ) : null}
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-2 text-sm">
                          {pkg.features.map((feature) => (
                            <li key={feature} className="flex items-start gap-2">
                              <Check className="mt-0.5 size-4 shrink-0 text-amber-600" />
                              <span>{feature}</span>
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </div>
                    <CardContent className="pt-2">
                      <Button
                        className={
                          featured
                            ? "w-full bg-amber-600 text-white hover:bg-amber-700"
                            : "w-full"
                        }
                        variant={featured ? "default" : "outline"}
                        render={<Link href={`/apply?package=${encodeURIComponent(pkg.id)}`} />}
                      >
                        Select {pkg.name}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </Container>
      </section>

      {/* How it works */}
      <section>
        <Container className="grid gap-6 md:grid-cols-3">
          <Card>
            <CardHeader>
              <Award className="mb-2 size-6 text-amber-600" />
              <CardTitle className="text-base">1. Complete Registration</CardTitle>
              <CardDescription>
                Fill in your name, business details, and chosen package on our official form.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <Upload className="mb-2 size-6 text-amber-600" />
              <CardTitle className="text-base">2. Pay Online or Upload Slip</CardTitle>
              <CardDescription>
                Pay instantly via PayHere (LKR) or transfer to our bank account and upload your
                receipt directly on the site.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <ShieldCheck className="mb-2 size-6 text-amber-600" />
              <CardTitle className="text-base">3. Verified &amp; Confirmed</CardTitle>
              <CardDescription>
                Track your approval status anytime with your unique reference code and receive your
                gala invitation.
              </CardDescription>
            </CardHeader>
          </Card>
        </Container>
      </section>
    </div>
  );
}
