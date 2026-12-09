"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Award, BookOpen, CalendarClock, MessageCircleQuestion } from "lucide-react";
import { academy, type TutorLearnerDetail } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { DashboardPage, EmptyState, Panel, ProgressBar, StatusBadge } from "@/components/academy/ui";
import { whenLabel } from "@/components/academy/SlotPicker";
import { Button } from "@/components/ui/button";
import { confirmDialog } from "@/components/ui/confirm-dialog";

export default function TutorLearnerPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<TutorLearnerDetail | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    academy.tutor.learner(id).then(setData).catch((e) => setError(errorText(e)));
  }, [id]);
  useEffect(load, [load]);

  const certify = async (courseId: string, title: string) => {
    if (await confirmDialog({ title: `Issue a certificate for ${title}?`, description: "Use this when the learner finished the course with you another way. It marks the course complete.", confirmText: "Issue certificate" })) {
      setError("");
      try {
        await academy.tutor.issueCertificate(id, courseId);
        load();
      } catch (e) {
        setError(errorText(e));
      }
    }
  };

  if (!data?.account) return <DashboardPage title="Learner">{error ? <p className="ac-d-note" data-tone="error">{error}</p> : <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />}</DashboardPage>;
  const a = data.account;
  const certFor = new Map(data.certificates.map((c) => [c.courseId, c.shortId]));

  return (
    <DashboardPage
      title={a.fullName}
      subtitle={<>{[a.parentName && `Parent ${a.parentName}`, a.phone].filter(Boolean).join(", ")}{a.parentName || a.phone ? ". " : ""}{data.creditsLeft} class credit{data.creditsLeft === 1 ? "" : "s"} left. <Link href="/academy/tutor/learners" className="underline">All learners</Link></>}
    >
      {error && <p className="ac-d-note mb-4" data-tone="error">{error}</p>}
      <div className="space-y-6">
        <Panel title="Your courses">
          {data.courses.length === 0 ? (
            <EmptyState icon={BookOpen} title="Not in any of your courses" />
          ) : (
            <div className="ac-d-rows">
              {data.courses.map((c) => {
                const cert = certFor.get(c.id);
                return (
                  <div key={c.id} className="ac-d-row" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
                    <div>
                      <b>{c.title}</b>
                      <small>{c.completedLessons} of {c.totalLessons} lessons{c.completedAt ? ", completed" : ""}</small>
                      <ProgressBar value={c.progress} label={`${c.title} progress`} />
                    </div>
                    {cert ? (
                      <Link href={`/academy/verify/${cert}`} target="_blank" className="ac-d-pill" data-tone="good"><Award size={14} /> {cert}</Link>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => certify(c.id, c.title)}>Issue certificate</Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <div className="ac-d-grid ac-d-grid--two">
          <Panel title="Classes with you">
            {data.classes.length === 0 ? (
              <EmptyState icon={CalendarClock} title="No 1:1 classes yet" />
            ) : (
              <ul className="space-y-3 text-sm">
                {data.classes.map((b) => (
                  <li key={b.id}>
                    <div className="flex items-center justify-between gap-2"><b>{whenLabel(b.startsAt)}</b><StatusBadge status={b.status} label={b.status === "COMPLETED" ? "Attended" : undefined} /></div>
                    {b.summary && <p className="mt-1">Summary: {b.summary}</p>}
                    {b.tutorNotes && <p className="mt-1 text-muted-foreground">Private notes: {b.tutorNotes}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Questions" action={<Link href="/academy/tutor/questions" className="text-sm underline">Inbox</Link>}>
            {data.questions.length === 0 ? (
              <EmptyState icon={MessageCircleQuestion} title="No questions yet" />
            ) : (
              <ul className="space-y-3 text-sm">
                {data.questions.map((q) => (
                  <li key={q.id}>
                    <p className="font-semibold">{q.body}</p>
                    {q.answer ? <p className="mt-1 text-muted-foreground">Answer: {q.answer}</p> : <span className="ac-d-pill mt-1" data-tone="warn">Waiting for an answer</span>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </DashboardPage>
  );
}
