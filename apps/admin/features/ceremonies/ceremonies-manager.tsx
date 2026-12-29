"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Textarea } from "@workspace/ui/components/textarea";
import { formatDate, formatLkr } from "@/lib/format";
import {
  createCeremony,
  createPackage,
  deletePackage,
  listCeremonies,
  updateCeremony,
  updatePackage,
  type AwardPackage,
  type Ceremony,
} from "./api";

export function CeremoniesManager() {
  const qc = useQueryClient();
  const { data: ceremonies, isPending, isError } = useQuery({
    queryKey: ["ceremonies"],
    queryFn: listCeremonies,
  });

  const [newCeremonyOpen, setNewCeremonyOpen] = useState(false);
  const [ceremonyName, setCeremonyName] = useState("");
  const [ceremonyVenue, setCeremonyVenue] = useState("");
  const [ceremonyDate, setCeremonyDate] = useState("");
  const [ceremonyTagline, setCeremonyTagline] = useState("");
  const [savingCeremony, setSavingCeremony] = useState(false);

  const [pkgModal, setPkgModal] = useState<{
    ceremonyId: string;
    editing: AwardPackage | null;
  } | null>(null);
  const [pkgName, setPkgName] = useState("");
  const [pkgPriceLkr, setPkgPriceLkr] = useState("");
  const [pkgGuests, setPkgGuests] = useState("1");
  const [pkgDesc, setPkgDesc] = useState("");
  const [pkgFeatures, setPkgFeatures] = useState("");
  const [savingPkg, setSavingPkg] = useState(false);

  function openNewPackage(ceremonyId: string) {
    setPkgModal({ ceremonyId, editing: null });
    setPkgName("");
    setPkgPriceLkr("");
    setPkgGuests("1");
    setPkgDesc("");
    setPkgFeatures("");
  }

  function openEditPackage(ceremonyId: string, pkg: AwardPackage) {
    setPkgModal({ ceremonyId, editing: pkg });
    setPkgName(pkg.name);
    setPkgPriceLkr(String(pkg.priceCents / 100));
    setPkgGuests(String(pkg.maxGuests));
    setPkgDesc(pkg.description ?? "");
    setPkgFeatures(pkg.features.join("\n"));
  }

  async function handleCreateCeremony(e: React.FormEvent) {
    e.preventDefault();
    setSavingCeremony(true);
    try {
      await createCeremony({
        name: ceremonyName,
        venue: ceremonyVenue || undefined,
        tagline: ceremonyTagline || undefined,
        eventDate: ceremonyDate ? new Date(ceremonyDate).toISOString() : undefined,
        isActive: false,
        registrationOpen: true,
      });
      toast.success("Ceremony edition created");
      setNewCeremonyOpen(false);
      setCeremonyName("");
      setCeremonyVenue("");
      setCeremonyDate("");
      setCeremonyTagline("");
      await qc.invalidateQueries({ queryKey: ["ceremonies"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create ceremony");
    } finally {
      setSavingCeremony(false);
    }
  }

  async function handleToggleActive(c: Ceremony) {
    try {
      await updateCeremony(c.id, { isActive: true });
      toast.success(`"${c.name}" is now the active public ceremony`);
      await qc.invalidateQueries({ queryKey: ["ceremonies"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update ceremony");
    }
  }

  async function handleToggleOpen(c: Ceremony) {
    try {
      await updateCeremony(c.id, { registrationOpen: !c.registrationOpen });
      toast.success(
        c.registrationOpen ? "Public registrations paused" : "Public registrations reopened",
      );
      await qc.invalidateQueries({ queryKey: ["ceremonies"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update ceremony");
    }
  }

  async function handleSavePackage(e: React.FormEvent) {
    e.preventDefault();
    if (!pkgModal) return;
    const priceCents = Math.round((Number(pkgPriceLkr) || 0) * 100);
    const features = pkgFeatures
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    setSavingPkg(true);
    try {
      if (pkgModal.editing) {
        await updatePackage(pkgModal.editing.id, {
          name: pkgName,
          priceCents,
          maxGuests: Math.max(1, Number(pkgGuests) || 1),
          description: pkgDesc,
          features,
        });
        toast.success("Package updated");
      } else {
        await createPackage({
          ceremonyId: pkgModal.ceremonyId,
          name: pkgName,
          priceCents,
          maxGuests: Math.max(1, Number(pkgGuests) || 1),
          description: pkgDesc || undefined,
          features,
        });
        toast.success("Package added");
      }
      setPkgModal(null);
      await qc.invalidateQueries({ queryKey: ["ceremonies"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save package");
    } finally {
      setSavingPkg(false);
    }
  }

  async function handleDeletePackage(pkg: AwardPackage) {
    try {
      await deletePackage(pkg.id);
      toast.success(`Removed "${pkg.name}"`);
      await qc.invalidateQueries({ queryKey: ["ceremonies"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete package");
    }
  }

  if (isPending) return <Skeleton className="h-48 w-full" />;
  if (isError || !ceremonies) return <p className="text-destructive">Failed to load ceremonies.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Ceremonies &amp; Award Packages
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage award ceremony editions and the LKR packages shown on the public registration
            form.
          </p>
        </div>
        <Button onClick={() => setNewCeremonyOpen(true)}>
          <Plus className="size-4" />
          New Ceremony Edition
        </Button>
      </div>

      <div className="space-y-6">
        {ceremonies.map((c) => (
          <Card key={c.id} className={c.isActive ? "border-amber-500/50" : undefined}>
            <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-xl">{c.name}</CardTitle>
                  {c.isActive ? <Badge className="bg-amber-600 text-white">Active</Badge> : null}
                  <Badge variant={c.registrationOpen ? "secondary" : "outline"}>
                    {c.registrationOpen ? "Registration Open" : "Registration Closed"}
                  </Badge>
                </div>
                <CardDescription>
                  {c.eventDate ? formatDate(c.eventDate) : "Date TBD"}
                  {c.venue ? ` • ${c.venue}` : ""}
                  {c._count
                    ? ` • ${c._count.leads} leads • ${c._count.registrations} registrations`
                    : ""}
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                {!c.isActive ? (
                  <Button size="sm" variant="outline" onClick={() => handleToggleActive(c)}>
                    Set Active
                  </Button>
                ) : null}
                <Button size="sm" variant="outline" onClick={() => handleToggleOpen(c)}>
                  {c.registrationOpen ? "Pause Registrations" : "Open Registrations"}
                </Button>
                <Button size="sm" onClick={() => openNewPackage(c.id)}>
                  <Plus className="size-3.5" />
                  Add Package
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {c.packages.length === 0 ? (
                <p className="text-sm text-muted-foreground">No packages added to this edition.</p>
              ) : (
                <div className="grid gap-4 md:grid-cols-3">
                  {c.packages.map((pkg) => (
                    <div
                      key={pkg.id}
                      className="flex flex-col justify-between rounded-lg border p-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-semibold">{pkg.name}</h3>
                          <Badge variant={pkg.isActive ? "secondary" : "outline"}>
                            {pkg.maxGuests} {pkg.maxGuests === 1 ? "seat" : "seats"}
                          </Badge>
                        </div>
                        <p className="font-heading text-xl font-bold text-amber-700 dark:text-amber-400">
                          {formatLkr(pkg.priceCents)}
                        </p>
                        {pkg.description ? (
                          <p className="text-xs text-muted-foreground">{pkg.description}</p>
                        ) : null}
                        <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                          {pkg.features.map((f) => (
                            <li key={f}>{f}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="mt-4 flex gap-2 border-t pt-3">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() => openEditPackage(c.id, pkg)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeletePackage(pkg)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* New Ceremony Dialog */}
      <Dialog open={newCeremonyOpen} onOpenChange={setNewCeremonyOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Award Ceremony Edition</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateCeremony} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="c-name">Ceremony Name *</Label>
              <Input
                id="c-name"
                required
                placeholder="Royal Business Excellence Award 2027"
                value={ceremonyName}
                onChange={(e) => setCeremonyName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="c-tagline">Tagline</Label>
              <Input
                id="c-tagline"
                placeholder="Honoring Visionary Leaders"
                value={ceremonyTagline}
                onChange={(e) => setCeremonyTagline(e.target.value)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="c-date">Event Date</Label>
                <Input
                  id="c-date"
                  type="date"
                  value={ceremonyDate}
                  onChange={(e) => setCeremonyDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="c-venue">Venue</Label>
                <Input
                  id="c-venue"
                  placeholder="Shangri-La Hotel, Colombo"
                  value={ceremonyVenue}
                  onChange={(e) => setCeremonyVenue(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewCeremonyOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingCeremony}>
                {savingCeremony ? "Creating..." : "Create Edition"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Package Add/Edit Dialog */}
      <Dialog open={pkgModal !== null} onOpenChange={(o) => !o && setPkgModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{pkgModal?.editing ? "Edit Package" : "Add Award Package"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSavePackage} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="p-name">Package Name *</Label>
              <Input
                id="p-name"
                required
                placeholder="Gold Excellence Package"
                value={pkgName}
                onChange={(e) => setPkgName(e.target.value)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="p-price">Price (LKR) *</Label>
                <Input
                  id="p-price"
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  placeholder="45000"
                  value={pkgPriceLkr}
                  onChange={(e) => setPkgPriceLkr(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-guests">Included Seats</Label>
                <Input
                  id="p-guests"
                  type="number"
                  min={1}
                  value={pkgGuests}
                  onChange={(e) => setPkgGuests(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-desc">Short Description</Label>
              <Input
                id="p-desc"
                value={pkgDesc}
                onChange={(e) => setPkgDesc(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-features">Included Perks (one per line)</Label>
              <Textarea
                id="p-features"
                rows={4}
                placeholder={"Official Trophy & Framed Certificate\n2 Gala Dinner Seats"}
                value={pkgFeatures}
                onChange={(e) => setPkgFeatures(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPkgModal(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingPkg}>
                {savingPkg ? "Saving..." : "Save Package"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
