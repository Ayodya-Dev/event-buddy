"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  FileText,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { Textarea } from "@workspace/ui/components/textarea";
import {
  fetchLeadPrefill,
  submitPublicRegistration,
  uploadPublicFormFile,
  type PublicCeremonyContext,
  type PublicFormField,
  type PublicRegistrationResponse,
} from "@/lib/api/awards";
import { formatEventDate, formatLkr } from "@/lib/format";
import { LanguageToggle, useLanguage } from "@/lib/i18n";
import { BankAccountsList } from "./bank-accounts-list";
import { ReceiptUploadCard } from "./receipt-upload-card";
import { PayHereRedirectForm } from "./payhere-redirect-form";

export function RegistrationFlow({ context }: { context: PublicCeremonyContext }) {
  const { lang, t } = useLanguage();
  const searchParams = useSearchParams();
  const refParam = searchParams.get("ref") ?? "";
  const leadParam = searchParams.get("lead") ?? "";
  const packageParam = searchParams.get("package") ?? "";

  const ceremony = context.ceremony;
  const packages = ceremony?.packages ?? [];
  const formFields = ceremony?.formFields ?? [];

  const [selectedPackageId, setSelectedPackageId] = useState<string>(
    packages.find((p) => p.id === packageParam)?.id ?? packages[0]?.id ?? "",
  );
  const [paymentMethod, setPaymentMethod] = useState<"PAYHERE" | "BANK_TRANSFER">(
    context.payHereEnabled ? "PAYHERE" : "BANK_TRANSFER",
  );
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [designation, setDesignation] = useState("");
  const [awardCategory, setAwardCategory] = useState("");
  const [phone, setPhone] = useState("");
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [nicOrPassport, setNicOrPassport] = useState("");
  const [guestCount, setGuestCount] = useState(1);
  const [notes, setNotes] = useState("");

  // Dynamic custom question answers
  const [customAnswers, setCustomAnswers] = useState<Record<string, string | string[]>>({});
  const [customFileNames, setCustomFileNames] = useState<Record<string, string>>({});
  const [uploadingFieldKey, setUploadingFieldKey] = useState<string | null>(null);

  // Inline bank transfer receipt right on the form
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [bankReference, setBankReference] = useState("");
  const [transferDate, setTransferDate] = useState(new Date().toISOString().slice(0, 10));

  const [coordinatorBadge, setCoordinatorBadge] = useState<string | null>(
    refParam ? `Coordinator Ref: ${refParam}` : null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PublicRegistrationResponse | null>(null);

  useEffect(() => {
    if (!leadParam) return;
    fetchLeadPrefill(leadParam)
      .then((prefill) => {
        setFullName((v) => v || prefill.fullName);
        setPhone((v) => v || prefill.phone);
        if (prefill.whatsappNumber && prefill.whatsappNumber !== prefill.phone) {
          setSameAsPhone(false);
          setWhatsappNumber(prefill.whatsappNumber);
        }
        if (prefill.businessName) setBusinessName((v) => v || prefill.businessName!);
        if (prefill.address) setAddress((v) => v || prefill.address!);
        if (prefill.interestedPackageId) {
          setSelectedPackageId(prefill.interestedPackageId);
        }
        setCoordinatorBadge(`Invited by ${prefill.workerName}`);
      })
      .catch(() => {
        // Fallback smoothly to blank form
      });
  }, [leadParam]);

  if (!ceremony || !ceremony.registrationOpen) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>Registrations Currently Closed</CardTitle>
          <CardDescription>
            There is no active award ceremony open for online registration right now. Please contact
            our WhatsApp team for details.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const selectedPackage = packages.find((p) => p.id === selectedPackageId) ?? packages[0];

  if (result?.payHereCheckout) {
    return <PayHereRedirectForm payload={result.payHereCheckout} />;
  }

  if (result) {
    const reg = result.registration;
    const alreadyUploadedReceipt = reg.paymentStatus === "RECEIPT_UPLOADED";
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Card className="border-amber-500/40 bg-amber-500/[0.04]">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge className={alreadyUploadedReceipt ? "bg-emerald-600 text-white" : "bg-amber-600 text-white"}>
                {alreadyUploadedReceipt ? t("receiptReceivedBadge") : t("registrationReceived")}
              </Badge>
              <code className="rounded-md bg-background px-3 py-1 font-mono text-base font-bold tracking-wide">
                {reg.referenceCode}
              </code>
            </div>
            <CardTitle className="pt-2 text-2xl">
              {t("thankYou")}, {reg.fullName}!
            </CardTitle>
            <CardDescription>
              {alreadyUploadedReceipt ? (
                t("receiptUnderReviewNote")
              ) : (
                <>
                  <strong>{reg.ceremony.name}</strong> ({reg.package.name} —{" "}
                  <strong>{formatLkr(reg.packagePriceCents)}</strong>) {t("reservedPending")}
                </>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
            <span className="text-muted-foreground">{t("saveRefNote")}</span>
            <Button
              variant="outline"
              size="sm"
              render={<Link href={`/track/${encodeURIComponent(reg.referenceCode)}`} />}
            >
              {t("openTracking")}
            </Button>
          </CardContent>
        </Card>

        {!alreadyUploadedReceipt ? (
          <>
            <div className="space-y-3">
              <h2 className="font-heading text-lg font-semibold">
                {t("transferStepHeading")} ({formatLkr(reg.packagePriceCents)})
              </h2>
              <BankAccountsList
                accounts={result.bankAccounts}
                referenceCode={reg.referenceCode}
              />
            </div>

            <div className="space-y-3">
              <h2 className="font-heading text-lg font-semibold">{t("uploadStepHeading")}</h2>
              <ReceiptUploadCard referenceCode={reg.referenceCode} />
            </div>
          </>
        ) : null}
      </div>
    );
  }

  async function handleCustomFileChange(field: PublicFormField, file: File | null) {
    if (!file) {
      setCustomAnswers((prev) => {
        const next = { ...prev };
        delete next[field.key];
        return next;
      });
      setCustomFileNames((prev) => {
        const next = { ...prev };
        delete next[field.key];
        return next;
      });
      return;
    }

    setUploadingFieldKey(field.key);
    try {
      const uploaded = await uploadPublicFormFile("form-attachment", file);
      setCustomAnswers((prev) => ({ ...prev, [field.key]: uploaded.assetId }));
      setCustomFileNames((prev) => ({ ...prev, [field.key]: uploaded.originalName }));
      toast.success(`${t("fileUploaded")} ${uploaded.originalName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload file");
    } finally {
      setUploadingFieldKey(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPackage) {
      setError("Please select an award package.");
      return;
    }

    // Validate required custom fields client-side for immediate feedback
    for (const field of formFields) {
      if (!field.required) continue;
      const val = customAnswers[field.key];
      const ok = Array.isArray(val) ? val.length > 0 : Boolean(val?.trim());
      if (!ok) {
        const qLabel = lang === "si" && field.labelSi ? field.labelSi : field.label;
        const msg =
          lang === "si"
            ? `කරුණාකර මෙම ප්‍රශ්නයට පිළිතුරු සපයන්න: "${qLabel}"`
            : `Please answer the required question: "${qLabel}"`;
        setError(msg);
        toast.error(msg);
        return;
      }
    }

    setError(null);
    setSubmitting(true);
    try {
      let receiptAssetId: string | undefined;
      if (paymentMethod === "BANK_TRANSFER" && receiptFile) {
        const uploadedReceipt = await uploadPublicFormFile("receipt", receiptFile);
        receiptAssetId = uploadedReceipt.assetId;
      }

      const response = await submitPublicRegistration({
        packageId: selectedPackage.id,
        fullName,
        businessName: businessName || undefined,
        designation: designation || undefined,
        awardCategory: awardCategory || undefined,
        phone,
        whatsappNumber: sameAsPhone ? phone : whatsappNumber || phone,
        email: email || undefined,
        address,
        city: city || undefined,
        nicOrPassport: nicOrPassport || undefined,
        guestCount,
        notes: notes || undefined,
        paymentMethod,
        referralCode: refParam || undefined,
        leadToken: leadParam || undefined,
        customAnswers: Object.keys(customAnswers).length > 0 ? customAnswers : undefined,
        receiptAssetId,
        bankReference: receiptAssetId && bankReference.trim() ? bankReference.trim() : undefined,
        transferDate: receiptAssetId && transferDate ? transferDate : undefined,
      });
      setResult(response);
      toast.success(`Registration submitted! Ref: ${response.registration.referenceCode}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not complete registration.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  const paymentStepNum = formFields.length > 0 ? 4 : 3;

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.04] p-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-amber-700 dark:text-amber-400">
            {t("activeEdition")}
          </p>
          <h2 className="font-heading text-lg font-semibold">{ceremony.name}</h2>
          <p className="text-xs text-muted-foreground">
            {formatEventDate(ceremony.eventDate)}
            {ceremony.venue ? ` • ${ceremony.venue}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {coordinatorBadge ? (
            <Badge variant="secondary" className="gap-1.5">
              <Sparkles className="size-3.5 text-amber-600" />
              {coordinatorBadge}
            </Badge>
          ) : null}
          <LanguageToggle />
        </div>
      </div>

      {/* Step 1: Select Award Package */}
      <section className="space-y-3">
        <div>
          <h3 className="font-heading text-lg font-semibold">{t("step1Title")}</h3>
          <p className="text-sm text-muted-foreground">{t("step1Desc")}</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {packages.map((pkg) => {
            const active = pkg.id === selectedPackage?.id;
            return (
              <button
                key={pkg.id}
                type="button"
                onClick={() => {
                  setSelectedPackageId(pkg.id);
                  setGuestCount(pkg.maxGuests);
                }}
                className={`flex flex-col justify-between rounded-xl border p-5 text-left transition-all ${
                  active
                    ? "border-amber-600 bg-amber-500/[0.06] ring-2 ring-amber-500/30"
                    : "border-border hover:border-amber-500/50"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-heading text-base font-semibold">{pkg.name}</span>
                    {active ? (
                      <CheckCircle2 className="size-5 shrink-0 text-amber-600" />
                    ) : null}
                  </div>
                  <p className="font-heading text-2xl font-bold text-amber-700 dark:text-amber-400">
                    {formatLkr(pkg.priceCents)}
                  </p>
                  {pkg.description ? (
                    <p className="text-xs text-muted-foreground">{pkg.description}</p>
                  ) : null}
                  <ul className="space-y-1.5 pt-1 text-xs">
                    {pkg.features.map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <Check className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-4 flex items-center gap-1.5 border-t pt-3 text-xs text-muted-foreground">
                  <Users className="size-3.5" />
                  {t("seatsIncluded")} {pkg.maxGuests} {pkg.maxGuests === 1 ? t("seat") : t("seats")}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Awardee Details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("step2Title")}</CardTitle>
          <CardDescription>{t("step2Desc")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="fullName">{t("fullName")}</Label>
            <Input
              id="fullName"
              required
              placeholder="e.g. Kasun Perera"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="businessName">{t("businessName")}</Label>
            <Input
              id="businessName"
              placeholder="e.g. Perera Holdings (Pvt) Ltd"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="designation">{t("designation")}</Label>
            <Input
              id="designation"
              placeholder="e.g. Founder / Managing Director"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="awardCategory">{t("awardCategory")}</Label>
            <Input
              id="awardCategory"
              placeholder="e.g. Retail, Construction, Beauty & Wellness"
              value={awardCategory}
              onChange={(e) => setAwardCategory(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">{t("phone")}</Label>
            <Input
              id="phone"
              required
              type="tel"
              placeholder="077 123 4567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="whatsapp">{t("whatsapp")}</Label>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Checkbox
                  checked={sameAsPhone}
                  onCheckedChange={(v) => setSameAsPhone(v === true)}
                />
                {t("sameAsPhone")}
              </label>
            </div>
            <Input
              id="whatsapp"
              type="tel"
              disabled={sameAsPhone}
              placeholder="077 123 4567"
              value={sameAsPhone ? phone : whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">{t("email")}</Label>
            <Input
              id="email"
              type="email"
              placeholder="name@company.lk"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="nic">{t("nic")}</Label>
            <Input
              id="nic"
              placeholder="e.g. 901234567V"
              value={nicOrPassport}
              onChange={(e) => setNicOrPassport(e.target.value)}
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="address">{t("address")}</Label>
            <Input
              id="address"
              required
              placeholder="No. 42, Galle Road, Colombo 03"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="city">{t("city")}</Label>
            <Input
              id="city"
              placeholder="Colombo"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="guestCount">{t("guestCount")}</Label>
            <Input
              id="guestCount"
              type="number"
              min={1}
              max={20}
              value={guestCount}
              onChange={(e) => setGuestCount(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="notes">{t("notes")}</Label>
            <Textarea
              id="notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Step 3: Dynamic Bilingual Custom Questions (Built in Admin Form Builder) */}
      {formFields.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">3. {t("stepCustomTitle")}</CardTitle>
            <CardDescription>{t("stepCustomDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {formFields.map((field) => {
              const fieldLabel = lang === "si" && field.labelSi ? field.labelSi : field.label;
              const fieldHelp =
                lang === "si" && field.helpTextSi ? field.helpTextSi : field.helpText;
              const val = customAnswers[field.key];
              const strVal = typeof val === "string" ? val : "";
              const arrVal = Array.isArray(val) ? val : [];
              const opts = Array.isArray(field.options) ? field.options : [];

              return (
                <div key={field.id} className="space-y-2">
                  <Label htmlFor={`cf-${field.key}`}>
                    {fieldLabel} {field.required ? "*" : ""}
                  </Label>
                  {fieldHelp ? (
                    <p className="text-xs text-muted-foreground">{fieldHelp}</p>
                  ) : null}

                  {field.type === "SHORT_TEXT" ? (
                    <Input
                      id={`cf-${field.key}`}
                      required={field.required}
                      value={strVal}
                      onChange={(e) =>
                        setCustomAnswers((p) => ({ ...p, [field.key]: e.target.value }))
                      }
                    />
                  ) : null}

                  {field.type === "LONG_TEXT" ? (
                    <Textarea
                      id={`cf-${field.key}`}
                      required={field.required}
                      rows={3}
                      value={strVal}
                      onChange={(e) =>
                        setCustomAnswers((p) => ({ ...p, [field.key]: e.target.value }))
                      }
                    />
                  ) : null}

                  {field.type === "NUMBER" ? (
                    <Input
                      id={`cf-${field.key}`}
                      type="number"
                      required={field.required}
                      value={strVal}
                      onChange={(e) =>
                        setCustomAnswers((p) => ({ ...p, [field.key]: e.target.value }))
                      }
                    />
                  ) : null}

                  {field.type === "DATE" ? (
                    <Input
                      id={`cf-${field.key}`}
                      type="date"
                      required={field.required}
                      value={strVal}
                      onChange={(e) =>
                        setCustomAnswers((p) => ({ ...p, [field.key]: e.target.value }))
                      }
                    />
                  ) : null}

                  {field.type === "SELECT" ? (
                    <Select
                      value={strVal}
                      onValueChange={(v) =>
                        setCustomAnswers((p) => ({ ...p, [field.key]: v ?? "" }))
                      }
                    >
                      <SelectTrigger id={`cf-${field.key}`}>
                        <SelectValue placeholder={t("chooseOption")} />
                      </SelectTrigger>
                      <SelectContent>
                        {opts.map((opt) => (
                          <SelectItem key={opt.label} value={opt.label}>
                            {lang === "si" && opt.labelSi ? opt.labelSi : opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : null}

                  {field.type === "RADIO" ? (
                    <div className="space-y-2 pt-1">
                      {opts.map((opt) => {
                        const display = lang === "si" && opt.labelSi ? opt.labelSi : opt.label;
                        return (
                          <label key={opt.label} className="flex items-center gap-2 text-sm">
                            <input
                              type="radio"
                              name={`cf-${field.key}`}
                              value={opt.label}
                              checked={strVal === opt.label}
                              onChange={() =>
                                setCustomAnswers((p) => ({ ...p, [field.key]: opt.label }))
                              }
                            />
                            <span>{display}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : null}

                  {field.type === "CHECKBOX" ? (
                    <div className="space-y-2 pt-1">
                      {opts.map((opt) => {
                        const display = lang === "si" && opt.labelSi ? opt.labelSi : opt.label;
                        const checked = arrVal.includes(opt.label);
                        return (
                          <label key={opt.label} className="flex items-center gap-2 text-sm">
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(c) => {
                                const next =
                                  c === true
                                    ? [...arrVal, opt.label]
                                    : arrVal.filter((v) => v !== opt.label);
                                setCustomAnswers((p) => ({ ...p, [field.key]: next }));
                              }}
                            />
                            <span>{display}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : null}

                  {field.type === "FILE" ? (
                    <div className="space-y-1.5">
                      <Input
                        id={`cf-${field.key}`}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        disabled={uploadingFieldKey === field.key}
                        onChange={(e) =>
                          handleCustomFileChange(field, e.target.files?.[0] ?? null)
                        }
                      />
                      {uploadingFieldKey === field.key ? (
                        <p className="text-xs text-muted-foreground">{t("uploadingFile")}</p>
                      ) : customFileNames[field.key] ? (
                        <p className="flex items-center gap-1.5 text-xs text-emerald-600">
                          <CheckCircle2 className="size-3.5" />
                          {t("fileUploaded")} {customFileNames[field.key]}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      {/* Payment Method + Inline Bank Transfer Receipt Upload */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            {paymentStepNum}. {t("paymentStepTitle")}
          </CardTitle>
          <CardDescription>{t("paymentStepDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPaymentMethod("BANK_TRANSFER")}
              className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all ${
                paymentMethod === "BANK_TRANSFER"
                  ? "border-amber-600 bg-amber-500/[0.06] ring-2 ring-amber-500/30"
                  : "border-border hover:border-amber-500/40"
              }`}
            >
              <Building2 className="mt-0.5 size-5 shrink-0 text-amber-600" />
              <div className="space-y-1">
                <p className="font-medium">{t("bankTransferTitle")}</p>
                <p className="text-xs text-muted-foreground">{t("bankTransferDesc")}</p>
              </div>
            </button>

            <button
              type="button"
              disabled={!context.payHereEnabled}
              onClick={() => setPaymentMethod("PAYHERE")}
              className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all disabled:cursor-not-allowed disabled:opacity-55 ${
                paymentMethod === "PAYHERE"
                  ? "border-amber-600 bg-amber-500/[0.06] ring-2 ring-amber-500/30"
                  : "border-border hover:border-amber-500/40"
              }`}
            >
              <CreditCard className="mt-0.5 size-5 shrink-0 text-amber-600" />
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <p className="font-medium">{t("payHereTitle")}</p>
                  {!context.payHereEnabled ? (
                    <Badge variant="outline" className="text-[10px]">
                      {t("comingSoon")}
                    </Badge>
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground">{t("payHereDesc")}</p>
              </div>
            </button>
          </div>

          {paymentMethod === "BANK_TRANSFER" ? (
            <div className="space-y-5 pt-2">
              <div className="space-y-2">
                <p className="text-sm font-medium">{t("bankDetailsHeading")}</p>
                <BankAccountsList accounts={context.bankAccounts} />
              </div>

              {/* Inline Bank Transfer Receipt Upload right inside the form */}
              <div className="space-y-4 rounded-xl border border-dashed border-amber-500/50 bg-amber-500/[0.03] p-4">
                <div className="space-y-1">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <Upload className="size-4 text-amber-600" />
                    {t("inlineReceiptTitle")}
                  </p>
                  <p className="text-xs text-muted-foreground">{t("inlineReceiptDesc")}</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="inline-receipt">{t("receiptFileLabel")}</Label>
                  <Input
                    id="inline-receipt"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                  />
                  {receiptFile ? (
                    <p className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                      <FileText className="size-3.5" />
                      {receiptFile.name} ({(receiptFile.size / 1024).toFixed(0)} KB)
                    </p>
                  ) : null}
                </div>

                {receiptFile ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="inline-bank-ref">{t("bankRefLabel")}</Label>
                      <Input
                        id="inline-bank-ref"
                        placeholder="e.g. CB-8849201"
                        value={bankReference}
                        onChange={(e) => setBankReference(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="inline-transfer-date">{t("transferDateLabel")}</Label>
                      <Input
                        id="inline-transfer-date"
                        type="date"
                        value={transferDate}
                        onChange={(e) => setTransferDate(e.target.value)}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          <div className="flex flex-col items-stretch justify-between gap-4 border-t pt-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs text-muted-foreground">{t("totalFee")}</p>
              <p className="font-heading text-2xl font-bold">
                {selectedPackage ? formatLkr(selectedPackage.priceCents) : "—"}
              </p>
            </div>
            <Button
              type="submit"
              size="lg"
              disabled={submitting || Boolean(uploadingFieldKey)}
              className="bg-amber-600 text-white hover:bg-amber-700"
            >
              {submitting
                ? t("submitting")
                : paymentMethod === "PAYHERE"
                  ? t("submitPayHere")
                  : receiptFile
                    ? t("submitWithReceipt")
                    : t("submitBankTransfer")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
