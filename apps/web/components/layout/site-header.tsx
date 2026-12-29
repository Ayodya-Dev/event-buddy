"use client";

import Link from "next/link";
import { Award } from "lucide-react";
import { Container } from "./container";
import { Button } from "@workspace/ui/components/button";
import { LanguageToggle, useLanguage } from "@/lib/i18n";
import { site } from "@/lib/site";

export function SiteHeader() {
  const { t } = useLanguage();

  return (
    <header className="sticky top-0 z-40 border-b border-amber-500/20 bg-background/85 backdrop-blur">
      <Container className="flex h-16 items-center justify-between gap-3">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 font-heading text-base font-semibold tracking-tight sm:text-lg"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Award className="size-4" />
          </span>
          <span className="truncate">{site.name}</span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          <Link
            href="/"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {t("navHome")}
          </Link>
          <Link
            href="/apply"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {t("navApply")}
          </Link>
          <Link
            href="/track"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {t("navTrack")}
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <LanguageToggle />
          <Button
            size="sm"
            className="bg-amber-600 text-white hover:bg-amber-700"
            render={<Link href="/apply" />}
          >
            {t("registerNow")}
          </Button>
        </div>
      </Container>
    </header>
  );
}
