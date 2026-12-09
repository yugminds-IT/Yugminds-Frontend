"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, Video } from "lucide-react";
import { academy, type Booking, type BookingStatus } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { DashboardPage, EmptyState, StatusBadge } from "@/components/academy/ui";
import { fromIstInput, toIstInput, whenLabel } from "@/components/academy/SlotPicker";
import { Button } from "@/components/ui/button";
import { confirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

type Scope = "upcoming" | "past";
const minutesOf = (b: Booking) => Math.round((new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime()) / 60_000);

export default function TutorClassesPage() {
  const [scope, setScope] = useState<Scope>("upcoming");
  const [rows, setRows] = useState<Booking[] | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [noting, setNoting] = useState<Booking | null>(null);
  const [notes, setNotes] = useState({ meetingLink: "", summary: "", tutorNotes: "" });
  const [moving, setMoving] = useState<Booking | null>(null);
  const [moveAt, setMoveAt] = useState("");
  const [dialogError, setDialogError] = useState("");

  const load = useCallback(() => {
    academy.tutor
      .bookings(scope)
      .then((r) => {
        setNow(Date.now());
        setRows(r);
      })
      .catch((e) => setError(errorText(e)));
  }, [scope]);
  useEffect(load, [load]);

  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    try {
      await fn();
      load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const submit = async (fn: () => Promise<unknown>, close: () => void) => {
    setDialogError("");
    try {
      await fn();
      close();
      load();
    } catch (e) {
      setDialogError(errorText(e));
    }
  };

  const mark = (b: Booking, status: BookingStatus) => run(() => academy.tutor.updateBooking(b.id, { status }));

  const cancel = async (b: Booking) => {
    if (await confirmDialog({ title: "Cancel this class?", description: "The learner gets the class credit back. Let them know why, or reschedule instead.", confirmText: "Cancel class", variant: "danger" })) {
      await run(() => academy.tutor.cancel(b.id));
    }
  };

  const openNotes = (b: Booking) => {
    setDialogError("");
    setNotes({ meetingLink: b.meetingLink ?? "", summary: b.summary ?? "", tutorNotes: b.tutorNotes ?? "" });
    setNoting(b);
  };

  return (
    <DashboardPage title="My classes" subtitle="Add the meeting link before each class: the learner sees a Join button 10 minutes before it starts. Times are IST.">
      <Tabs value={scope} onValueChange={(v) => { setRows(null); setScope(v as Scope); }} className="mb-4">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="past">Past and cancelled</TabsTrigger>
        </TabsList>
      </Tabs>
      {error && <p className="ac-d-note mb-4" data-tone="error">{error}</p>}
      {rows === null ? (
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title={scope === "upcoming" ? "No upcoming classes" : "No past classes yet"}
          text={scope === "upcoming" ? "Keep your weekly hours up to date so learners can book you." : undefined}
          action={scope === "upcoming" ? <Link href="/academy/tutor/schedule" className="rh-btn rh-btn--ghost">Hours and time off</Link> : undefined}
        />
      ) : (
        <ul className="ac-d-rows">
          {rows.map((b) => {
            const started = new Date(b.startsAt).getTime() <= now;
            const live = b.status === "CONFIRMED";
            return (
              <li key={b.id} className="ac-d-row" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
                <div>
                  <b>{whenLabel(b.startsAt)}</b>
                  <small>
                    {minutesOf(b)} min with{" "}
                    <Link href={`/academy/tutor/learners/${b.learnerId}`} className="underline">{b.learner?.fullName ?? "learner"}</Link>
                    {b.learner?.parentName ? `, parent ${b.learner.parentName}` : ""}
                    {b.learner?.phone ? `, ${b.learner.phone}` : ""}
                  </small>
                  {live && !started && !b.meetingLink && <small className="font-semibold text-amber-700">No meeting link yet</small>}
                  {b.summary && <small>Summary: {b.summary}</small>}
                  {b.rating ? <small>Learner rated it {"★".repeat(b.rating)}{"☆".repeat(5 - b.rating)}{b.feedback ? `: "${b.feedback}"` : ""}</small> : null}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => openNotes(b)}>{started ? "Summary and notes" : "Link and notes"}</Button>
                    {live && !started && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => { setDialogError(""); setMoveAt(toIstInput(b.startsAt)); setMoving(b); }}>Reschedule</Button>
                        <Button size="sm" variant="ghost" onClick={() => cancel(b)}>Cancel</Button>
                      </>
                    )}
                    {started && b.status !== "CANCELLED" && b.status !== "COMPLETED" && <Button size="sm" variant="outline" onClick={() => mark(b, "COMPLETED")}>Mark attended</Button>}
                    {started && b.status !== "CANCELLED" && b.status !== "NO_SHOW" && <Button size="sm" variant="ghost" onClick={() => mark(b, "NO_SHOW")}>Learner didn&apos;t join</Button>}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <StatusBadge status={b.status} label={b.status === "COMPLETED" ? "Attended" : undefined} />
                  {live && b.meetingLink && (
                    <a href={b.meetingLink} target="_blank" rel="noopener noreferrer" className="rh-btn rh-btn--primary"><Video size={16} aria-hidden="true" style={{ marginRight: "0.4rem" }} /> Start class</a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={!!noting} onOpenChange={(o) => !o && setNoting(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Class with {noting?.learner?.fullName}</DialogTitle></DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="c-link">Meeting link</Label>
            <Input id="c-link" type="url" value={notes.meetingLink} onChange={(e) => setNotes((n) => ({ ...n, meetingLink: e.target.value }))} placeholder="https://meet.google.com/…" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-summary">Summary for the learner</Label>
            <Textarea id="c-summary" rows={3} maxLength={5000} value={notes.summary} onChange={(e) => setNotes((n) => ({ ...n, summary: e.target.value }))} placeholder="What we covered, homework, what's next" />
            <p className="text-xs text-muted-foreground">The learner and their parent can read this.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-notes">Private notes</Label>
            <Textarea id="c-notes" rows={3} maxLength={5000} value={notes.tutorNotes} onChange={(e) => setNotes((n) => ({ ...n, tutorNotes: e.target.value }))} />
            <p className="text-xs text-muted-foreground">Only you and the Academy team see these.</p>
          </div>
          {dialogError && <p className="ac-d-note" data-tone="error">{dialogError}</p>}
          <Button
            className="bg-ac-brand"
            onClick={() =>
              noting &&
              submit(
                () => academy.tutor.updateBooking(noting.id, { meetingLink: notes.meetingLink.trim(), summary: notes.summary.trim(), tutorNotes: notes.tutorNotes.trim() }),
                () => setNoting(null),
              )
            }
          >
            Save
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={!!moving} onOpenChange={(o) => !o && setMoving(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Reschedule the class with {moving?.learner?.fullName}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Any free time works, outside your time off. The class keeps its length. Let the learner know the new time.</p>
          <div className="space-y-1.5">
            <Label htmlFor="c-at">New start (IST)</Label>
            <Input id="c-at" type="datetime-local" value={moveAt} onChange={(e) => setMoveAt(e.target.value)} />
          </div>
          {dialogError && <p className="ac-d-note" data-tone="error">{dialogError}</p>}
          <Button className="bg-ac-brand" disabled={!moveAt} onClick={() => moving && submit(() => academy.tutor.reschedule(moving.id, fromIstInput(moveAt)), () => setMoving(null))}>
            Move class
          </Button>
        </DialogContent>
      </Dialog>
    </DashboardPage>
  );
}
