"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Container } from "@/components/layout/container";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { useLanguage } from "@/lib/i18n";

export default function TrackLookupPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [code, setCode] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/track/${encodeURIComponent(cleaned)}`);
  }

  return (
    <Container className="py-16">
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <CardTitle className="font-heading text-2xl">{t("trackTitle")}</CardTitle>
          <CardDescription>{t("trackDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="refCode">{t("refCodeLabel")}</Label>
              <Input
                id="refCode"
                required
                placeholder="RBEA-2026-0001"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="font-mono uppercase"
              />
            </div>
            <Button type="submit" className="w-full bg-amber-600 text-white hover:bg-amber-700">
              <Search className="size-4" />
              {t("checkStatus")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </Container>
  );
}
