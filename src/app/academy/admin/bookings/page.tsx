"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, CheckCircle2, NotebookPen, Plus, UserX, XCircle } from "lucide-react";
import { academy, type Booking, type BookingStatus, type LearnerRow, type TutorAdminRow } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { DashboardPage, StatusBadge } from "@/components/academy/ui";
import { fromIstInput, toIstInput, whenLabel } from "@/components/academy/SlotPicker";
import { ManagementTable, type ManagementTableColumn } from "@/components/ui/management-table";
import { confirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Row = Booking & { tutorName: string };
type Scope = "upcoming" | "past";

const DAY_MS = 86_400_000;
const select = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";
const started = (b: Row) => new Date(b.startsAt).getTime() <= Date.now();

const COLUMNS: ManagementTableColumn<Row>[] = [
  { id: "when", header: "When (IST)", sortable: true, sortValue: (b) => b.startsAt, render: (b) => <span className="whitespace-nowrap font-medium text-gray-900">{whenLabel(b.startsAt)}</span> },
  { id: "tutor", header: "Tutor", sortable: true, sortValue: (b) => b.tutorName, searchValue: (b) => b.tutorName, filterable: true, filterValue: (b) => b.tutorName, render: (b) => b.tutorName },
  {
    id: "learner",
    header: "Learner",
    searchValue: (b) => `${b.learner?.fullName ?? ""} ${b.learner?.phone ?? ""}`,
    render: (b) => (
      <div>
        <Link href={`/academy/admin/learners/${b.learnerId}`} className="underline-offset-2 hover:underline">{b.learner?.fullName ?? "—"}</Link>
        <p className="text-xs text-muted-foreground">{b.learner?.phone}</p>
      </div>
    ),
  },
  {
    id: "notes",
    header: "Link and notes",
    render: (b) => (
      <div className="flex flex-wrap gap-1">
        {b.meetingLink ? <StatusBadge status="ACTIVE" label="Link" /> : b.status === "CONFIRMED" ? <StatusBadge status="NO_SHOW" label="No link" /> : null}
        {b.summary && <StatusBadge status="CREATED" label="Summary" />}
        {b.tutorNotes && <StatusBadge status="CREATED" label="Notes" />}
        {b.rating ? <StatusBadge status={b.rating >= 4 ? "PAID" : b.rating <= 2 ? "FAILED" : "CREATED"} label={`★ ${b.rating}`} /> : null}
      </div>
    ),
  },
  { id: "status", header: "Status", filterable: true, filterValue: (b) => b.status.toLowerCase(), render: (b) => <StatusBadge status={b.status} label={b.status === "COMPLETED" ? "Attended" : undefined} /> },
];

export default function BookingsAdminPage() {
  const [scope, setScope] = useState<Scope>("upcoming");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tutors, setTutors] = useState<TutorAdminRow[]>([]);
  const [learners, setLearners] = useState<LearnerRow[]>([]);
  // Dialogs
  const [scheduling, setScheduling] = useState(false);
  const [plan, setPlan] = useState({ learnerId: "", tutorId: "", at: "" });
  const [creditsLeft, setCreditsLeft] = useState<number | null>(null);
  const [moving, setMoving] = useState<Row | null>(null);
  const [move, setMove] = useState({ tutorId: "", at: "" });
  const [noting, setNoting] = useState<Row | null>(null);
  const [notes, setNotes] = useState({ meetingLink: "", tutorNotes: "", summary: "" });
  const [dialogError, setDialogError] = useState("");

  const load = useCallback(() => {
    const now = new Date();
    const params =
      scope === "upcoming"
        ? { from: now.toISOString() }
        : { from: new Date(now.getTime() - 30 * DAY_MS).toISOString(), to: now.toISOString() };
    setRows(null);
    academy.admin.bookings(params).then(setRows).catch((e) => setError(errorText(e)));
  }, [scope]);
  useEffect(load, [load]);
  useEffect(() => {
    academy.admin.tutors().then(setTutors).catch(() => {});
    academy.admin.learners().then(setLearners).catch(() => {});
  }, []);

  const activeTutors = tutors.filter((t) => t.isActive);
  const profileOf = (accountId: string) => tutors.find((t) => t.accountId === accountId);

  const act = async (b: Row, fn: () => Promise<unknown>) => {
    setError("");
    setBusyId(b.id);
    try {
      await fn();
      load();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusyId(null);
    }
  };

  // Dialog submit: run, close on success, keep the error inside the dialog.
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

  const pickLearner = (learnerId: string) => {
    setPlan((p) => ({ ...p, learnerId }));
    setCreditsLeft(null);
    if (learnerId)
      academy.admin
        .learner(learnerId)
        .then((d) => setCreditsLeft(d.credits.reduce((n, c) => n + c.remaining, 0)))
        .catch(() => {});
  };

  const setStatus = (b: Row, status: BookingStatus) => act(b, () => academy.admin.updateBooking(b.id, { status }));

  const cancel = async (b: Row) => {
    const ok = await confirmDialog({
      title: started(b) ? "Cancel a class that already started?" : "Cancel this class?",
      description: started(b)
        ? "Use this when the tutor didn't turn up. The class is cancelled and the learner gets the credit back."
        : "The learner gets the class credit back. Let them and the tutor know.",
      confirmText: "Cancel class",
      variant: "danger",
    });
    if (ok) await act(b, () => academy.admin.cancelBooking(b.id));
  };

  return (
    <DashboardPage
      title="1:1 bookings"
      subtitle="Schedule, move and cancel classes, and record attendance and notes. Times are IST."
      action={<Button className="bg-ac-brand" onClick={() => { setDialogError(""); setPlan({ learnerId: "", tutorId: "", at: "" }); setCreditsLeft(null); setScheduling(true); }}><Plus /> Schedule class</Button>}
    >
      {error && <p className="ac-d-note mb-4" data-tone="error">{error}</p>}
      <ManagementTable
        rows={rows ?? []}
        loading={rows === null}
        columns={COLUMNS}
        entityName="booking"
        searchPlaceholder="Search tutor or learner…"
        emptyMessage={scope === "upcoming" ? "No upcoming classes." : "No classes in the last 30 days."}
        enableSelection={false}
        actionLoadingId={busyId}
        getRowLabel={(b) => whenLabel(b.startsAt)}
        toolbarExtra={
          <select value={scope} onChange={(e) => setScope(e.target.value as Scope)} className="rounded-md border border-input bg-white px-3 py-2 text-sm" aria-label="Which classes">
            <option value="upcoming">Upcoming</option>
            <option value="past">Last 30 days</option>
          </select>
        }
        rowActions={[
          {
            id: "move",
            label: "Reschedule or change tutor",
            icon: <CalendarClock className="h-4 w-4" />,
            hidden: (b) => b.status !== "CONFIRMED" || started(b),
            onClick: (b) => { setDialogError(""); setMove({ tutorId: profileOf(b.tutorId)?.id ?? "", at: toIstInput(b.startsAt) }); setMoving(b); },
          },
          { id: "attended", label: "Mark attended", icon: <CheckCircle2 className="h-4 w-4" />, hidden: (b) => !started(b) || b.status === "COMPLETED" || b.status === "CANCELLED", onClick: (b) => setStatus(b, "COMPLETED") },
          { id: "noshow", label: "Learner didn't show", icon: <UserX className="h-4 w-4" />, hidden: (b) => !started(b) || b.status === "NO_SHOW" || b.status === "CANCELLED", onClick: (b) => setStatus(b, "NO_SHOW") },
          {
            id: "notes",
            label: "Link, notes and summary",
            icon: <NotebookPen className="h-4 w-4" />,
            hidden: (b) => b.status === "CANCELLED",
            onClick: (b) => { setDialogError(""); setNotes({ meetingLink: b.meetingLink ?? "", tutorNotes: b.tutorNotes ?? "", summary: b.summary ?? "" }); setNoting(b); },
          },
          { id: "cancel", label: "Cancel and return credit", icon: <XCircle className="h-4 w-4" />, destructive: true, separatorBefore: true, hidden: (b) => b.status === "CANCELLED", onClick: cancel },
        ]}
      />

      <Dialog open={scheduling} onOpenChange={setScheduling}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Schedule a 1:1 class</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Any future time works; the tutor&apos;s weekly hours aren&apos;t enforced here. Uses one of the learner&apos;s class credits.</p>
          <div className="space-y-1.5">
            <Label htmlFor="s-learner">Learner</Label>
            <select id="s-learner" value={plan.learnerId} onChange={(e) => pickLearner(e.target.value)} className={select}>
              <option value="">Pick a learner</option>
              {learners.map((l) => <option key={l.id} value={l.id}>{l.fullName} ({l.email})</option>)}
            </select>
            {creditsLeft !== null && (
              <p className={`text-xs ${creditsLeft ? "text-muted-foreground" : "font-semibold text-amber-700"}`}>
                {creditsLeft ? `${creditsLeft} class credit${creditsLeft === 1 ? "" : "s"} left` : "No credits left. Give credits or record a class pack payment on the learner's page."}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-tutor">Tutor</Label>
            <select id="s-tutor" value={plan.tutorId} onChange={(e) => setPlan((p) => ({ ...p, tutorId: e.target.value }))} className={select}>
              <option value="">Pick a tutor</option>
              {activeTutors.map((t) => <option key={t.id} value={t.id}>{t.account?.fullName ?? t.account?.email}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-at">Starts at (IST)</Label>
            <Input id="s-at" type="datetime-local" value={plan.at} onChange={(e) => setPlan((p) => ({ ...p, at: e.target.value }))} />
          </div>
          {dialogError && <p className="ac-d-note" data-tone="error">{dialogError}</p>}
          <Button
            className="bg-ac-brand"
            disabled={!plan.learnerId || !plan.tutorId || !plan.at}
            onClick={() => submit(() => academy.admin.scheduleBooking({ learnerId: plan.learnerId, tutorId: plan.tutorId, startsAt: fromIstInput(plan.at) }), () => setScheduling(false))}
          >
            Schedule class
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={!!moving} onOpenChange={(o) => !o && setMoving(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Reschedule {moving?.learner?.fullName}&apos;s class</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">The class keeps its length. Changing the tutor also switches to the new tutor&apos;s meeting link. Let everyone know.</p>
          <div className="space-y-1.5">
            <Label htmlFor="m-at">Starts at (IST)</Label>
            <Input id="m-at" type="datetime-local" value={move.at} onChange={(e) => setMove((m) => ({ ...m, at: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-tutor">Tutor</Label>
            <select id="m-tutor" value={move.tutorId} onChange={(e) => setMove((m) => ({ ...m, tutorId: e.target.value }))} className={select}>
              {activeTutors.map((t) => <option key={t.id} value={t.id}>{t.account?.fullName ?? t.account?.email}</option>)}
            </select>
          </div>
          {dialogError && <p className="ac-d-note" data-tone="error">{dialogError}</p>}
          <Button
            className="bg-ac-brand"
            disabled={!move.at}
            onClick={() =>
              moving &&
              submit(
                () =>
                  academy.admin.updateBooking(moving.id, {
                    startsAt: fromIstInput(move.at),
                    ...(move.tutorId && move.tutorId !== profileOf(moving.tutorId)?.id ? { tutorId: move.tutorId } : {}),
                  }),
                () => setMoving(null),
              )
            }
          >
            Save changes
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={!!noting} onOpenChange={(o) => !o && setNoting(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Class with {noting?.learner?.fullName}</DialogTitle></DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="n-link">Meeting link</Label>
            <Input id="n-link" type="url" value={notes.meetingLink} onChange={(e) => setNotes((n) => ({ ...n, meetingLink: e.target.value }))} placeholder="https://meet.google.com/…" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="n-summary">Summary for the learner</Label>
            <Textarea id="n-summary" rows={3} maxLength={5000} value={notes.summary} onChange={(e) => setNotes((n) => ({ ...n, summary: e.target.value }))} placeholder="What we covered, homework, what's next" />
            <p className="text-xs text-muted-foreground">The learner and parent can read this.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="n-notes">Private notes</Label>
            <Textarea id="n-notes" rows={3} maxLength={5000} value={notes.tutorNotes} onChange={(e) => setNotes((n) => ({ ...n, tutorNotes: e.target.value }))} />
            <p className="text-xs text-muted-foreground">Only tutors and admins see these.</p>
          </div>
          {dialogError && <p className="ac-d-note" data-tone="error">{dialogError}</p>}
          <Button
            className="bg-ac-brand"
            onClick={() =>
              noting &&
              submit(
                () =>
                  academy.admin.updateBooking(noting.id, {
                    meetingLink: notes.meetingLink.trim(), // "" removes the link
                    tutorNotes: notes.tutorNotes.trim(),
                    summary: notes.summary.trim(),
                  }),
                () => setNoting(null),
              )
            }
          >
            Save
          </Button>
        </DialogContent>
      </Dialog>
    </DashboardPage>
  );
}
