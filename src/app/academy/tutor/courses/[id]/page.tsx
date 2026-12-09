"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Award, ExternalLink, Users } from "lucide-react";
import { academy, type BuilderCourse, type CourseLearner } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { DashboardPage, EmptyState, Panel, ProgressBar, StatusBadge } from "@/components/academy/ui";
import { Button } from "@/components/ui/button";
import { confirmDialog } from "@/components/ui/confirm-dialog";

type Data = { course: BuilderCourse; learners: Omit<CourseLearner, "email">[] };
const TYPE: Record<string, string> = { VIDEO: "Video", PDF: "PDF", TEXT: "Reading", QUIZ: "Quiz", LINK: "Link" };

export default function TutorCoursePage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    academy.tutor.course(id).then(setData).catch((e) => setError(errorText(e)));
  }, [id]);
  useEffect(load, [load]);

  const certify = async (learnerId: string, name: string) => {
    if (!data) return;
    if (await confirmDialog({ title: `Issue ${name} a certificate?`, description: "Use this when they finished the course with you another way. It marks the course complete for them.", confirmText: "Issue certificate" })) {
      setError("");
      try {
        await academy.tutor.issueCertificate(learnerId, data.course.id);
        load();
      } catch (e) {
        setError(errorText(e));
      }
    }
  };

  if (!data) return <DashboardPage title="Course">{error ? <p className="ac-d-note" data-tone="error">{error}</p> : <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />}</DashboardPage>;
  const { course, learners } = data;

  return (
    <DashboardPage
      title={course.title}
      subtitle={<>View only: the Academy team edits course content. <Link href="/academy/tutor/courses" className="underline">All my courses</Link></>}
      action={<StatusBadge status={course.isPublished ? "PUBLISHED" : "DRAFT"} />}
    >
      {error && <p className="ac-d-note mb-4" data-tone="error">{error}</p>}
      <div className="ac-d-grid ac-d-grid--two">
        <Panel title={`Learners (${learners.length})`}>
          {learners.length === 0 ? (
            <EmptyState icon={Users} title="No learners yet" />
          ) : (
            <ul className="space-y-4">
              {learners.map((l) => (
                <li key={l.learnerId}>
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`/academy/tutor/learners/${l.learnerId}`} className="font-semibold underline-offset-2 hover:underline">{l.fullName}</Link>
                    {l.certificateId ? (
                      <Link href={`/academy/verify/${l.certificateId}`} target="_blank" className="ac-d-pill" data-tone="good"><Award size={14} /> Certified</Link>
                    ) : (
                      <span className="flex items-center gap-2 text-xs text-muted-foreground">
                        {l.completedLessons}/{l.totalLessons} lessons
                        <Button size="sm" variant="outline" onClick={() => certify(l.learnerId, l.fullName)}>Certify</Button>
                      </span>
                    )}
                  </div>
                  <ProgressBar value={l.progress} label={`${l.fullName} progress`} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Outline">
          {course.description && <p className="mb-3 text-sm text-muted-foreground">{course.description}</p>}
          <div className="space-y-4">
            {course.modules.map((m) => (
              <div key={m.id}>
                <h3 className="text-sm font-bold">{m.title}</h3>
                <ol className="mt-1 space-y-1 text-sm">
                  {m.lessons.map((l) => (
                    <li key={l.id} className="flex items-center justify-between gap-2">
                      <span>{l.title} <span className="text-xs text-muted-foreground">{TYPE[l.type] ?? l.type}{l.durationMinutes ? `, ${l.durationMinutes} min` : ""}</span></span>
                      {l.contentUrl && <a href={l.contentUrl} target="_blank" rel="noopener noreferrer" className="text-slate-500 hover:text-ac-brand" aria-label={`Open ${l.title}`}><ExternalLink size={14} /></a>}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </DashboardPage>
  );
}
