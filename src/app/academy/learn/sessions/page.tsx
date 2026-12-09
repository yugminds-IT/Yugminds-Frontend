"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, CalendarPlus, Star, Video } from "lucide-react";
import { academy, type Booking, type Credit } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { downloadIcs } from "@/lib/academy/ics";
import { SlotPicker, whenLabel } from "@/components/academy/SlotPicker";
import { DashboardPage, EmptyState } from "@/components/academy/ui";
import { confirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const JOIN_EARLY_MS = 10 * 60_000;
const DAY_MS = 86_400_000;
const minutesOf = (b: Booking) => Math.round((new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime()) / 60_000);

function Stars({ value, onPick }: { value: number; onPick?: (n: number) => void }) {
  return (
    <span style={{ display: "inline-flex", gap: "0.15rem" }} role={onPick ? "radiogroup" : "img"} aria-label={onPick ? "Rating" : `${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) =>
        onPick ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => onPick(n)} style={{ padding: "0.15rem", background: "none", border: 0, cursor: "pointer" }}>
            <Star size={26} fill={n <= value ? "var(--rh-amber, #f59e0b)" : "none"} color="var(--rh-amber, #f59e0b)" aria-hidden="true" />
          </button>
        ) : (
          <Star key={n} size={14} fill={n <= value ? "var(--rh-amber, #f59e0b)" : "none"} color="var(--rh-amber, #f59e0b)" aria-hidden="true" />
        ),
      )}
    </span>
  );
}

export default function LearnerSessionsPage() {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [credits, setCredits] = useState<Credit[]>([]);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [moving, setMoving] = useState<Booking | null>(null);
  const [rating, setRating] = useState<{ b: Booking; stars: number; text: string } | null>(null);
  const [dialogError, setDialogError] = useState("");

  const load = useCallback(() => {
    academy.me.bookings().then(setBookings).catch((e) => setError(errorText(e)));
    academy.me.credits().then(setCredits).catch(() => {});
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [load]);

  const cancel = async (b: Booking) => {
    const freeCancel = new Date(b.startsAt).getTime() - now >= DAY_MS;
    const ok = await confirmDialog({
      title: "Cancel this class?",
      description: freeCancel
        ? "Your class credit will be returned. You can also reschedule instead."
        : "This class starts in less than 24 hours, so the credit will NOT be returned.",
      confirmText: "Cancel class",
      variant: "danger",
    });
    if (!ok) return;
    try {
      await academy.me.cancel(b.id);
      load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const saveRating = async () => {
    if (!rating) return;
    setDialogError("");
    try {
      await academy.me.rate(rating.b.id, rating.stars, rating.text.trim() || undefined);
      setRating(null);
      load();
    } catch (e) {
      setDialogError(errorText(e));
    }
  };

  const remaining = credits.reduce((n, c) => n + c.remaining, 0);
  const upcoming = (bookings ?? []).filter((b) => b.status === "CONFIRMED" && new Date(b.endsAt).getTime() > now).reverse();
  const past = (bookings ?? []).filter((b) => !upcoming.includes(b));

  return (
    <DashboardPage
      title="1:1 classes"
      subtitle={`${remaining} class credit${remaining === 1 ? "" : "s"} left. Times are IST.`}
      action={<Link href={remaining ? "/academy/learn/book" : "/academy/courses"} className="rh-btn rh-btn--primary">{remaining ? "Book a class" : "Buy a class pack"}</Link>}
    >
      {error && <p className="ac-d-note" data-tone="error" role="alert" style={{ marginBottom: "1rem" }}>{error}</p>}

      <h2 className="ac-d-sub" style={{ marginTop: 0 }}>Upcoming</h2>
      {bookings === null && !error && <span className="ac-spin" role="status" aria-label="Loading your classes" />}
      {bookings && upcoming.length === 0 && (
        <EmptyState icon={CalendarClock} title="No upcoming classes" text={remaining ? "Pick a tutor and a time." : "Buy a class pack to book your first class."} />
      )}
      {upcoming.length > 0 && (
        <div className="ac-d-rows">
          {upcoming.map((b) => {
            const startsIn = new Date(b.startsAt).getTime() - now;
            const canJoin = Boolean(b.meetingLink) && startsIn <= JOIN_EARLY_MS;
            const canMove = startsIn >= DAY_MS && Boolean(b.tutorProfileId);
            return (
              <div key={b.id} className="ac-d-row" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
                <span>
                  <b>{whenLabel(b.startsAt)}</b>
                  <small>{minutesOf(b)} min with {b.tutorName}</small>
                  {!b.meetingLink && <small>Your tutor will add the class link before it starts.</small>}
                  {!canMove && startsIn > 0 && <small>Less than 24 hours to go: message the Academy team if you need to change it.</small>}
                  <span className="ac-d-actions" style={{ marginTop: "0.5rem" }}>
                    <button type="button" onClick={() => downloadIcs(b)} className="rh-btn rh-btn--ghost"><CalendarPlus size={16} aria-hidden="true" style={{ marginRight: "0.4rem" }} /> Add to calendar</button>
                    {canMove && <button type="button" onClick={() => { setDialogError(""); setMoving(b); }} className="rh-btn rh-btn--ghost">Reschedule</button>}
                    <button type="button" onClick={() => cancel(b)} className="rh-btn rh-btn--ghost">Cancel</button>
                  </span>
                </span>
                <span className="ac-d-actions" style={{ justifyContent: "flex-end" }}>
                  {canJoin ? (
                    <a href={b.meetingLink!} target="_blank" rel="noopener noreferrer" className="rh-btn rh-btn--primary"><Video size={16} aria-hidden="true" style={{ marginRight: "0.4rem" }} /> Join class</a>
                  ) : (
                    <span className="ac-d-pill">Join opens 10 min before</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {past.length > 0 && (
        <>
          <h2 className="ac-d-sub">Past and cancelled</h2>
          <div className="ac-d-rows">
            {past.map((b) => {
              const canRate = b.status === "COMPLETED" && now - new Date(b.endsAt).getTime() <= 30 * DAY_MS;
              return (
                <div key={b.id} className="ac-d-row" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
                  <span>
                    <b style={{ fontSize: "var(--rh-t-small)" }}>{whenLabel(b.startsAt)}</b>
                    <small>with {b.tutorName}</small>
                    {b.summary && <small style={{ whiteSpace: "pre-line" }}><b>From your tutor:</b> {b.summary}</small>}
                    {b.rating ? (
                      <small><Stars value={b.rating} /> {b.feedback ? `"${b.feedback}"` : ""}{canRate && <> <button type="button" className="rh-link" onClick={() => { setDialogError(""); setRating({ b, stars: b.rating!, text: b.feedback ?? "" }); }}>Change</button></>}</small>
                    ) : (
                      canRate && <span style={{ marginTop: "0.4rem" }}><button type="button" className="rh-btn rh-btn--ghost" onClick={() => { setDialogError(""); setRating({ b, stars: 0, text: "" }); }}>Rate this class</button></span>
                    )}
                  </span>
                  <span className="ac-d-pill" data-tone={b.status === "COMPLETED" ? "good" : undefined}>{b.status === "COMPLETED" ? "attended" : b.status === "NO_SHOW" ? "missed" : b.status.toLowerCase()}</span>
                </div>
              );
            })}
          </div>
        </>
      )}

      <Dialog open={!!moving} onOpenChange={(o) => !o && setMoving(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>Move your class with {moving?.tutorName}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Now: {moving && whenLabel(moving.startsAt)}. Pick a new time with the same tutor.</p>
          {dialogError && <p className="ac-d-note" data-tone="error">{dialogError}</p>}
          {moving?.tutorProfileId && (
            <SlotPicker
              tutorId={moving.tutorProfileId}
              minutes={minutesOf(moving)}
              verb="Move to"
              onBook={async (startsAt) => {
                await academy.me.reschedule(moving.id, startsAt);
                setMoving(null);
                load();
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!rating} onOpenChange={(o) => !o && setRating(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>How was your class with {rating?.b.tutorName}?</DialogTitle></DialogHeader>
          {rating && (
            <>
              <Stars value={rating.stars} onPick={(n) => setRating({ ...rating, stars: n })} />
              <label className="text-sm font-medium" htmlFor="rate-text">Anything to add? (optional)</label>
              <textarea id="rate-text" rows={3} maxLength={2000} value={rating.text} onChange={(e) => setRating({ ...rating, text: e.target.value })} className="w-full rounded-lg border border-slate-300 p-2 text-sm" />
              <p className="text-xs text-muted-foreground">Your tutor and the Academy team see this.</p>
              {dialogError && <p className="ac-d-note" data-tone="error">{dialogError}</p>}
              <button type="button" className="rh-btn rh-btn--primary" disabled={!rating.stars} onClick={saveRating}>Send rating</button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </DashboardPage>
  );
}
