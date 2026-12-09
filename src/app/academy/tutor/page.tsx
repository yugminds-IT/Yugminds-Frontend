"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, MessageCircleQuestion, Users, Video } from "lucide-react";
import { academy, type Booking, type Question } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { useAccount } from "@/components/academy/AcademyShell";
import { DashboardPage, EmptyState, Panel, StatTile } from "@/components/academy/ui";
import { timeLabel, whenLabel } from "@/components/academy/SlotPicker";

const DAY_MS = 86_400_000;
const istDay = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

type Data = { upcoming: Booking[]; past: Booking[]; open: Question[]; learners: number };

export default function TutorHomePage() {
  const { account } = useAccount();
  const [data, setData] = useState<Data | null>(null);
  const [now] = useState(() => Date.now());
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([academy.tutor.bookings("upcoming"), academy.tutor.bookings("past"), academy.tutor.questions(true), academy.tutor.learners()])
      .then(([upcoming, past, open, learners]) => setData({ upcoming, past, open, learners: learners.length }))
      .catch((e) => setError(errorText(e)));
  }, []);

  const today = data?.upcoming.filter((b) => istDay(new Date(b.startsAt).getTime()) === istDay(now)) ?? [];
  const noLink = data?.upcoming.filter((b) => !b.meetingLink && new Date(b.startsAt).getTime() - now < 2 * DAY_MS) ?? [];
  const noSummary = data?.past.filter((b) => b.status !== "CANCELLED" && b.status !== "NO_SHOW" && !b.summary && now - new Date(b.startsAt).getTime() < 7 * DAY_MS) ?? [];
  const todo = [
    ...noLink.map((b) => ({ key: `l${b.id}`, href: "/academy/tutor/classes", text: `Add a meeting link: ${whenLabel(b.startsAt)} with ${b.learner?.fullName ?? "learner"}` })),
    ...noSummary.map((b) => ({ key: `s${b.id}`, href: "/academy/tutor/classes", text: `Write a summary: ${whenLabel(b.startsAt)} with ${b.learner?.fullName ?? "learner"}` })),
    ...(data?.open ?? []).slice(0, 5).map((q) => ({ key: `q${q.id}`, href: "/academy/tutor/questions", text: `Answer ${q.learnerName}: "${q.body.slice(0, 80)}${q.body.length > 80 ? "…" : ""}"` })),
  ];

  return (
    <DashboardPage title={`Hello, ${account.fullName.split(" ")[0]}`} subtitle="Your 1:1 classes and courses at a glance. Times are IST.">
      {error && <p className="ac-d-note mb-4" data-tone="error">{error}</p>}
      <div className="ac-d-grid mb-6" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
        <StatTile label="Classes today" value={data ? today.length : "…"} icon={Video} href="/academy/tutor/classes" />
        <StatTile label="Upcoming classes" value={data ? data.upcoming.length : "…"} icon={CalendarClock} tone="sky" href="/academy/tutor/classes" />
        <StatTile label="Open questions" value={data ? data.open.length : "…"} icon={MessageCircleQuestion} tone={data?.open.length ? "amber" : "emerald"} href="/academy/tutor/questions" />
        <StatTile label="Learners" value={data ? data.learners : "…"} icon={Users} tone="emerald" href="/academy/tutor/learners" />
      </div>
      <div className="ac-d-grid ac-d-grid--two">
        <Panel title="Needs you">
          {!data ? (
            <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
          ) : todo.length === 0 ? (
            <p className="text-sm text-muted-foreground">All caught up.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {todo.map((t) => <li key={t.key}><Link href={t.href} className="underline-offset-2 hover:underline">{t.text}</Link></li>)}
            </ul>
          )}
        </Panel>
        <Panel title="Today" action={<Link href="/academy/tutor/classes" className="text-sm underline">All classes</Link>}>
          {!data ? (
            <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
          ) : today.length === 0 ? (
            <EmptyState icon={CalendarClock} title="No classes today" />
          ) : (
            <ul className="space-y-3 text-sm">
              {today.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2">
                  <span><b>{timeLabel(b.startsAt)}</b> with {b.learner?.fullName ?? "learner"}</span>
                  {b.meetingLink ? <a href={b.meetingLink} target="_blank" rel="noopener noreferrer" className="rh-btn rh-btn--primary">Start class</a> : <Link href="/academy/tutor/classes" className="text-amber-700 underline">Add link</Link>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </DashboardPage>
  );
}
