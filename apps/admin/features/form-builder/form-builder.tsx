"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Languages,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Checkbox } from "@workspace/ui/components/checkbox";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { listCeremonies } from "@/features/ceremonies/api";
import { getPublicWebUrl } from "@/lib/format";
import {
  createFormField,
  deleteFormField,
  listFormFields,
  reorderFormFields,
  updateFormField,
  type CeremonyFormField,
  type FormFieldOption,
  type FormFieldType,
} from "./api";

const FIELD_TYPES: Array<{ value: FormFieldType; label: string }> = [
  { value: "SHORT_TEXT", label: "Short Answer (Text)" },
  { value: "LONG_TEXT", label: "Paragraph (Long Text)" },
  { value: "NUMBER", label: "Number" },
  { value: "SELECT", label: "Dropdown Menu" },
  { value: "RADIO", label: "Multiple Choice (Single Select)" },
  { value: "CHECKBOX", label: "Checkboxes (Multi Select)" },
  { value: "DATE", label: "Date Picker" },
  { value: "FILE", label: "File / Photo Upload (JPG, PNG, PDF)" },
];

const HAS_OPTIONS = new Set<FormFieldType>(["SELECT", "RADIO", "CHECKBOX"]);

export function FormBuilderManager() {
  const qc = useQueryClient();
  const ceremoniesQuery = useQuery({ queryKey: ["ceremonies"], queryFn: listCeremonies });

  const ceremonies = ceremoniesQuery.data ?? [];
  const defaultCeremonyId = ceremonies.find((c) => c.isActive)?.id ?? ceremonies[0]?.id ?? "";
  const [selectedCeremonyId, setSelectedCeremonyId] = useState("");
  const ceremonyId = selectedCeremonyId || defaultCeremonyId;

  const fieldsQuery = useQuery({
    queryKey: ["form-fields", ceremonyId],
    queryFn: () => listFormFields(ceremonyId),
    enabled: Boolean(ceremonyId),
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CeremonyFormField | null>(null);
  const [label, setLabel] = useState("");
  const [labelSi, setLabelSi] = useState("");
  const [helpText, setHelpText] = useState("");
  const [helpTextSi, setHelpTextSi] = useState("");
  const [type, setType] = useState<FormFieldType>("SHORT_TEXT");
  const [required, setRequired] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [options, setOptions] = useState<FormFieldOption[]>([{ label: "", labelSi: "" }]);
  const [saving, setSaving] = useState(false);

  function openNew() {
    setEditing(null);
    setLabel("");
    setLabelSi("");
    setHelpText("");
    setHelpTextSi("");
    setType("SHORT_TEXT");
    setRequired(false);
    setIsActive(true);
    setOptions([{ label: "", labelSi: "" }]);
    setModalOpen(true);
  }

  function openEdit(f: CeremonyFormField) {
    setEditing(f);
    setLabel(f.label);
    setLabelSi(f.labelSi ?? "");
    setHelpText(f.helpText ?? "");
    setHelpTextSi(f.helpTextSi ?? "");
    setType(f.type);
    setRequired(f.required);
    setIsActive(f.isActive);
    setOptions(
      Array.isArray(f.options) && f.options.length > 0
        ? f.options.map((o) => ({ label: o.label, labelSi: o.labelSi ?? "" }))
        : [{ label: "", labelSi: "" }],
    );
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!ceremonyId) return;
    const cleanOptions = HAS_OPTIONS.has(type)
      ? options
          .map((o) => ({
            label: o.label.trim(),
            ...(o.labelSi?.trim() ? { labelSi: o.labelSi.trim() } : {}),
          }))
          .filter((o) => o.label.length > 0)
      : undefined;

    if (HAS_OPTIONS.has(type) && (!cleanOptions || cleanOptions.length === 0)) {
      toast.error("Please add at least one choice option.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateFormField(editing.id, {
          label,
          labelSi: labelSi.trim() || null,
          helpText: helpText.trim() || null,
          helpTextSi: helpTextSi.trim() || null,
          type,
          options: cleanOptions,
          required,
          isActive,
        });
        toast.success("Question updated");
      } else {
        await createFormField(ceremonyId, {
          label,
          labelSi: labelSi.trim() || undefined,
          helpText: helpText.trim() || undefined,
          helpTextSi: helpTextSi.trim() || undefined,
          type,
          options: cleanOptions,
          required,
          isActive,
        });
        toast.success("Question added to registration form");
      }
      setModalOpen(false);
      await qc.invalidateQueries({ queryKey: ["form-fields", ceremonyId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save question");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(field: CeremonyFormField) {
    try {
      await deleteFormField(field.id);
      toast.success(`Removed "${field.label}"`);
      await qc.invalidateQueries({ queryKey: ["form-fields", ceremonyId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete question");
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const items = fieldsQuery.data ?? [];
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(target, 0, moved);
    try {
      await reorderFormFields(
        ceremonyId,
        next.map((f) => f.id),
      );
      await qc.invalidateQueries({ queryKey: ["form-fields", ceremonyId] });
    } catch {
      toast.error("Could not reorder questions");
    }
  }

  const publicFormUrl = `${getPublicWebUrl()}/apply`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Registration Form Builder
          </h1>
          <p className="text-sm text-muted-foreground">
            Create &amp; edit custom questions in <strong>English</strong> and{" "}
            <strong>සිංහල (Sinhala)</strong> for your website registration form — no Google Forms
            needed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {ceremonies.length > 0 ? (
            <Select value={ceremonyId} onValueChange={(v) => v && setSelectedCeremonyId(v)}>
              <SelectTrigger className="w-72">
                <SelectValue placeholder="Select ceremony" />
              </SelectTrigger>
              <SelectContent>
                {ceremonies.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} {c.isActive ? "(Active)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
          <Button
            variant="outline"
            render={<a href={publicFormUrl} target="_blank" rel="noreferrer" />}
          >
            <ExternalLink className="size-4" />
            Preview Live Form
          </Button>
          <Button onClick={openNew} disabled={!ceremonyId}>
            <Plus className="size-4" />
            Add Question
          </Button>
        </div>
      </div>

      {/* Built-in sections overview */}
      <Card className="border-amber-500/30 bg-amber-500/[0.04]">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Languages className="size-4 text-amber-600" />
            Always Included Automatically (English + සිංහල)
          </CardTitle>
          <CardDescription>
            Every registration form automatically includes: <strong>Award Package Selection</strong>
            , <strong>Core Nominee Details</strong> (Full Name, Business, Phone, WhatsApp, Address,
            City, Guests), and <strong>Payment Method</strong> (PayHere Online OR Bank Details +{" "}
            <strong>Direct Bank Transfer Receipt Upload</strong> right inside the form).
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Custom Questions List */}
      <div className="space-y-3">
        <h2 className="font-heading text-lg font-semibold">Custom Questions on This Form</h2>

        {fieldsQuery.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : (fieldsQuery.data ?? []).length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No custom questions yet. Click <strong>Add Question</strong> to add fields like Trophy
              Engraving Name, Awardee Photo, Business Category, or anything else in English &amp;
              සිංහල.
            </CardContent>
          </Card>
        ) : (
          (fieldsQuery.data ?? []).map((field, index, arr) => (
            <Card key={field.id} className={!field.isActive ? "opacity-60" : undefined}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{field.label}</span>
                    {field.required ? <Badge>Required</Badge> : <Badge variant="outline">Optional</Badge>}
                    <Badge variant="secondary">
                      {FIELD_TYPES.find((t) => t.value === field.type)?.label ?? field.type}
                    </Badge>
                    {!field.isActive ? <Badge variant="destructive">Hidden</Badge> : null}
                  </div>
                  {field.labelSi ? (
                    <p className="text-sm text-amber-800 dark:text-amber-300">{field.labelSi}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">No Sinhala translation set yet</p>
                  )}
                  {field.helpText || field.helpTextSi ? (
                    <p className="text-xs text-muted-foreground">
                      {field.helpText}
                      {field.helpText && field.helpTextSi ? " • " : ""}
                      {field.helpTextSi}
                    </p>
                  ) : null}
                  {Array.isArray(field.options) && field.options.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {field.options.map((opt, idx) => (
                        <Badge key={idx} variant="outline" className="text-[11px]">
                          {opt.label}
                          {opt.labelSi ? ` / ${opt.labelSi}` : ""}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={index === 0}
                    onClick={() => handleMove(index, -1)}
                    title="Move up"
                  >
                    <ArrowUp className="size-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={index === arr.length - 1}
                    onClick={() => handleMove(index, 1)}
                    title="Move down"
                  >
                    <ArrowDown className="size-3.5" />
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => openEdit(field)}>
                    <Pencil className="size-3.5" />
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(field)}>
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Add / Edit Question Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Form Question" : "Add Form Question"}</DialogTitle>
            <DialogDescription>
              Add both English and සිංහල (Sinhala) text so applicants see the question in their
              chosen language.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label>Question Type *</Label>
              <Select value={type} onValueChange={(v) => v && setType(v as FormFieldType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FIELD_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="q-en">Question Label (English) *</Label>
                <Input
                  id="q-en"
                  required
                  placeholder="e.g. Years in Business"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="q-si">Question Label (සිංහල)</Label>
                <Input
                  id="q-si"
                  placeholder="උදා: ව්‍යාපාරයේ පළපුරුද්ද (වසර)"
                  value={labelSi}
                  onChange={(e) => setLabelSi(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="h-en">Help / Placeholder (English)</Label>
                <Input
                  id="h-en"
                  placeholder="Optional hint..."
                  value={helpText}
                  onChange={(e) => setHelpText(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="h-si">Help / Placeholder (සිංහල)</Label>
                <Input
                  id="h-si"
                  placeholder="විකල්ප උපදෙස්..."
                  value={helpTextSi}
                  onChange={(e) => setHelpTextSi(e.target.value)}
                />
              </div>
            </div>

            {HAS_OPTIONS.has(type) ? (
              <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                <div className="flex items-center justify-between">
                  <Label>Choice Options (English &amp; සිංහල)</Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setOptions([...options, { label: "", labelSi: "" }])}
                  >
                    <Plus className="size-3.5" />
                    Add Option
                  </Button>
                </div>
                <div className="space-y-2">
                  {options.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Input
                        placeholder={`Option ${idx + 1} (English)`}
                        value={opt.label}
                        onChange={(e) => {
                          const next = [...options];
                          next[idx] = { ...opt, label: e.target.value };
                          setOptions(next);
                        }}
                      />
                      <Input
                        placeholder="සිංහල (optional)"
                        value={opt.labelSi ?? ""}
                        onChange={(e) => {
                          const next = [...options];
                          next[idx] = { ...opt, labelSi: e.target.value };
                          setOptions(next);
                        }}
                      />
                      {options.length > 1 ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setOptions(options.filter((_, i) => i !== idx))}
                        >
                          <X className="size-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={required} onCheckedChange={(v) => setRequired(v === true)} />
                Required question
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={isActive} onCheckedChange={(v) => setIsActive(v === true)} />
                Visible on public form
              </label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : editing ? "Save Changes" : "Add Question"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
