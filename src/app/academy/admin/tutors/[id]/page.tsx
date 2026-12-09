"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { KeyRound, Upload } from "lucide-react";
import { academy, type Booking, type OneTimeLogin, type TutorAdminRow } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { DashboardPage, OneTimeLoginNotice, Panel, StatusBadge } from "@/components/academy/ui";
import { AvailabilityEditor } from "@/components/academy/AvailabilityEditor";
import { TimeOffPanel } from "@/components/academy/TimeOffPanel";
import { whenLabel } from "@/components/academy/SlotPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

type Form = { headline: string; bio: string; subjects: string; photoUrl: string; defaultMeetingLink: string };

const formOf = (t: TutorAdminRow): Form => ({
  headline: t.headline ?? "",
  bio: t.bio ?? "",
  subjects: t.subjects.join(", "),
  photoUrl: t.photoUrl ?? "",
  defaultMeetingLink: t.defaultMeetingLink ?? "",
});

export default function TutorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [tutor, setTutor] = useState<TutorAdminRow | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [classes, setClasses] = useState<Booking[]>([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [login, setLogin] = useState<OneTimeLogin | null>(null);

  const load = useCallback(() => {
    academy.admin
      .tutors()
      .then((rows) => {
        const t = rows.find((r) => r.id === id);
        if (!t) throw new Error("Tutor not found");
        setTutor(t);
        setForm(formOf(t));
        return academy.admin.bookings({ from: new Date().toISOString(), tutorId: t.accountId });
      })
      .then((b) => setClasses(b.filter((x) => x.status === "CONFIRMED")))
      .catch((e) => setError(errorText(e)));
  }, [id]);
  useEffect(load, [load]);
  const timeOffApi = useMemo(
    () => ({
      list: () => academy.admin.tutorTimeOff.list(id),
      add: (d: { startsAt: string; endsAt: string; reason?: string }) => academy.admin.tutorTimeOff.add(id, d),
      remove: (offId: string) => academy.admin.tutorTimeOff.remove(id, offId),
    }),
    [id],
  );

  if (!tutor || !form) {
    return (
      <DashboardPage title="Tutor">
        {error ? <p className="ac-d-note" data-tone="error">{error}</p> : <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />}
      </DashboardPage>
    );
  }

  const set = (patch: Partial<Form>) => setForm({ ...form, ...patch });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMsg("");
    try {
      await academy.admin.updateTutor(tutor.id, {
        headline: form.headline.trim(),
        bio: form.bio.trim(),
        subjects: form.subjects.split(",").map((s) => s.trim()).filter(Boolean),
        photoUrl: form.photoUrl.trim(),
        defaultMeetingLink: form.defaultMeetingLink.trim(), // "" removes the link
      });
      setMsg("Profile saved");
      load();
    } catch (err) {
      setError(errorText(err));
    }
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const { url } = await academy.admin.upload(file);
      set({ photoUrl: url });
    } catch (e) {
      setError(errorText(e));
    }
  };

  const toggle = async () => {
    setError("");
    try {
      await academy.admin.updateTutor(tutor.id, { isActive: !tutor.isActive });
      load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const resetPassword = async () => {
    try {
      setLogin(await academy.admin.resetPassword(tutor.accountId));
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <DashboardPage
      title={tutor.account?.fullName ?? "Tutor"}
      subtitle={`${tutor.account?.email ?? ""}${tutor.account?.phone ? `, ${tutor.account.phone}` : ""}. ${tutor.ratingCount ? `★ ${tutor.avgRating?.toFixed(1)} from ${tutor.ratingCount} rating${tutor.ratingCount === 1 ? "" : "s"}` : "No ratings yet"}`}
      action={
        <>
          <label className="flex items-center gap-2 text-sm font-semibold">
            {tutor.isActive ? "Listed on the storefront" : "Hidden"}
            <Switch checked={tutor.isActive} onCheckedChange={toggle} aria-label="Listed on the storefront" />
          </label>
          <Button variant="outline" onClick={resetPassword}><KeyRound /> Reset password</Button>
        </>
      }
    >
      <p className="mb-4 text-sm"><Link href="/academy/admin/tutors" className="underline">All tutors</Link></p>
      {error && <p className="ac-d-note mb-4 whitespace-pre-line" data-tone="error">{error}</p>}
      <OneTimeLoginNotice login={login} who="the tutor" />

      <div className="ac-d-grid ac-d-grid--two">
        <Panel title="Profile">
          <form onSubmit={save} className="space-y-3">
            <div className="space-y-1.5"><Label htmlFor="t-headline">Headline</Label><Input id="t-headline" value={form.headline} maxLength={150} onChange={(e) => set({ headline: e.target.value })} placeholder="Robotics & Python tutor" /></div>
            <div className="space-y-1.5"><Label htmlFor="t-bio">Bio</Label><Textarea id="t-bio" rows={5} value={form.bio} maxLength={5000} onChange={(e) => set({ bio: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="t-subjects">Subjects (comma separated)</Label><Input id="t-subjects" value={form.subjects} onChange={(e) => set({ subjects: e.target.value })} /></div>
            <div className="space-y-1.5">
              <Label htmlFor="t-photo">Photo</Label>
              <div className="flex gap-2">
                <Input id="t-photo" value={form.photoUrl} onChange={(e) => set({ photoUrl: e.target.value })} placeholder="https://" />
                <label className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 px-3 text-sm font-medium">
                  <Upload className="h-4 w-4" /> Upload
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
                </label>
              </div>
            </div>
            <div className="space-y-1.5"><Label htmlFor="t-link">Default meeting link</Label><Input id="t-link" type="url" value={form.defaultMeetingLink} onChange={(e) => set({ defaultMeetingLink: e.target.value })} placeholder="https://meet.google.com/…" /></div>
            <div className="flex items-center gap-3">
              <Button type="submit" className="bg-ac-brand">Save profile</Button>
              {msg && <span className="text-sm text-muted-foreground" role="status">{msg}</span>}
            </div>
          </form>
        </Panel>

        <Panel title={`Upcoming classes (${classes.length})`} action={<Link href="/academy/admin/bookings" className="text-sm font-semibold underline">All bookings</Link>}>
          {classes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No upcoming classes.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {classes.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2">
                  <span><b>{whenLabel(b.startsAt)}</b>, {b.learner?.fullName ?? "Learner"}</span>
                  {!b.meetingLink && <StatusBadge status="NO_SHOW" label="No link" />}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <h2 className="mb-1 mt-8 text-xl font-bold">Weekly availability</h2>
      <p className="mb-4 text-sm text-muted-foreground">Times are in IST. Learners can book these hours from 12 hours ahead, up to two weeks out.</p>
      <AvailabilityEditor initial={tutor.availability} onSave={(w) => academy.admin.setTutorAvailability(tutor.id, w)} savedText="Saved." />
      <div className="mt-8"><TimeOffPanel api={timeOffApi} /></div>
    </DashboardPage>
  );
}
