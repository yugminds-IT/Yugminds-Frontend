"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, BookOpen, CalendarClock, CheckCircle2, Sparkles, Video } from "lucide-react";
import { academy, type Booking, type Certificate, type HelpTicket, type MyCourse, type PlayerCourse, type Question } from "@/lib/academy/api";
import { useAccount } from "@/components/academy/AcademyShell";
import { CourseCard } from "@/components/academy/CourseCard";
import { DashboardPage, EmptyState, Panel, StatTile } from "@/components/academy/ui";
import { NextLesson } from "@/components/academy/NextLesson";
import { whenLabel } from "@/components/academy/SlotPicker";

export default function LearnHome() {
  const { account } = useAccount();
  const [courses, setCourses] = useState<MyCourse[] | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [credits, setCredits] = useState(0);
  const [now] = useState(() => Date.now());
  const [nextCourse, setNextCourse] = useState<PlayerCourse | null>(null);
  const [answers, setAnswers] = useState<Question[]>([]);
  const [help, setHelp] = useState<HelpTicket[]>([]);

  useEffect(() => {
    academy.me
      .courses()
      .then((list) => {
        setCourses(list);
        const active = list.find((c) => !c.completedAt);
        if (active) academy.me.course(active.id).then(setNextCourse).catch(() => {});
      })
      .catch(() => setCourses([]));
    academy.me.bookings().then(setBookings).catch(() => {});
    academy.me.certificates().then(setCerts).catch(() => {});
    academy.me.credits().then((c) => setCredits(c.reduce((n, x) => n + x.remaining, 0))).catch(() => {});
    academy.me.allQuestions().then((q) => setAnswers(q.filter((x) => x.answer).slice(0, 3))).catch(() => {});
    academy.me.help.list().then(setHelp).catch(() => {});
  }, []);

  const inProgress = courses?.filter((c) => !c.completedAt) ?? [];
  const completed = courses?.filter((c) => c.completedAt).length ?? 0;
  const upcoming = bookings
    .filter((b) => b.status === "CONFIRMED" && new Date(b.endsAt).getTime() > now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const latestSummary = bookings.find((b) => b.summary);

  return (
    <DashboardPage
      title={`Hi ${account.fullName.split(" ")[0]}`}
      subtitle="Here is where you left off."
      action={<Link href="/academy/courses" className="rh-btn rh-btn--primary"><Sparkles size={16} aria-hidden="true" style={{ marginRight: "0.4rem" }} /> Browse courses</Link>}
    >
      {help.some((t) => t.status === "ANSWERED") && (
        <p className="ac-d-note" data-tone="good" style={{ marginBottom: "1rem" }}>
          The Academy team replied to your help request. <Link href="/academy/learn/help" className="rh-link">Read it</Link>
        </p>
      )}
      {nextCourse && <NextLesson course={nextCourse} />}

      <div className="ac-d-grid ac-d-grid--stats" style={{ marginBottom: "clamp(0.9rem, 2vw, 1.5rem)" }}>
        <StatTile label="Courses in progress" value={courses ? inProgress.length : "–"} icon={BookOpen} href="/academy/learn/courses" />
        <StatTile label="Courses completed" value={courses ? completed : "–"} icon={CheckCircle2} href="/academy/learn/courses" />
        <StatTile label="Certificates" value={certs.length} icon={Award} href="/academy/learn/certificates" />
        <StatTile label="Class credits" value={credits} hint="live 1:1 classes to book" icon={Video} href="/academy/learn/sessions" />
      </div>

      <div className="ac-d-grid ac-d-grid--split">
        <Panel title="Continue learning" action={<Link href="/academy/learn/courses" className="rh-link">All courses</Link>}>
          {courses === null ? (
            <span className="ac-spin" role="status" aria-label="Loading your courses" />
          ) : inProgress.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title={courses.length ? "All your courses are complete" : "You have not started a course yet"}
              text="Start with a free demo course, or pick from the full catalogue."
              action={<Link href="/academy/courses" className="rh-btn rh-btn--primary">Browse courses</Link>}
            />
          ) : (
            <div className="ac-d-rows">
              {inProgress.map((c) => <CourseCard key={c.id} course={c} />)}
            </div>
          )}
        </Panel>

        <Panel title="Upcoming 1:1 classes" action={<Link href="/academy/learn/sessions" className="rh-link">Manage</Link>}>
          {upcoming.length ? (
            <div className="ac-d-rows">
              {upcoming.slice(0, 4).map((b) => (
                <div key={b.id} className="ac-d-row" style={{ gridTemplateColumns: "auto minmax(0, 1fr)" }}>
                  <i className="ac-d-chip"><CalendarClock size={18} aria-hidden="true" /></i>
                  <span><b>{whenLabel(b.startsAt)}</b><small>with {b.tutorName}</small></span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={CalendarClock}
              title="No class booked"
              action={<Link href={credits ? "/academy/learn/book" : "/academy/courses"} className="rh-btn rh-btn--ghost">{credits ? "Book a class" : "Get a class pack"}</Link>}
            />
          )}
        </Panel>
      </div>

      {(latestSummary || answers.length > 0) && (
        <div className="ac-d-grid ac-d-grid--split" style={{ marginTop: "clamp(0.9rem, 2vw, 1.5rem)" }}>
          {latestSummary && (
            <Panel title="Latest class summary" action={<Link href="/academy/learn/sessions" className="rh-link">All classes</Link>}>
              <p className="ac-hint">{whenLabel(latestSummary.startsAt)} with {latestSummary.tutorName}</p>
              <p style={{ whiteSpace: "pre-line", marginTop: "0.4rem" }}>{latestSummary.summary}</p>
            </Panel>
          )}
          {answers.length > 0 && (
            <Panel title="Answers from your tutor" action={<Link href="/academy/learn/questions" className="rh-link">All questions</Link>}>
              <div className="ac-d-rows">
                {answers.map((q) => (
                  <Link key={q.id} href={`/academy/learn/courses/${q.courseId}?lesson=${q.lessonId}`} className="ac-d-row" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
                    <span><b>{q.body.length > 90 ? `${q.body.slice(0, 90)}…` : q.body}</b><small>{q.answer && q.answer.length > 140 ? `${q.answer.slice(0, 140)}…` : q.answer}</small></span>
                  </Link>
                ))}
              </div>
            </Panel>
          )}
        </div>
      )}
    </DashboardPage>
  );
}
