"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { academy, type TutorCourseRow } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { DashboardPage, EmptyState, StatusBadge } from "@/components/academy/ui";

export default function TutorCoursesPage() {
  const [rows, setRows] = useState<TutorCourseRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    academy.tutor.courses().then(setRows).catch((e) => setError(errorText(e)));
  }, []);

  return (
    <DashboardPage title="My courses" subtitle="Self-paced courses the Academy team assigned to you. Follow your learners, answer their questions and issue certificates.">
      {error && <p className="ac-d-note mb-4" data-tone="error">{error}</p>}
      {rows === null ? (
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
      ) : rows.length === 0 ? (
        <EmptyState icon={BookOpen} title="No courses assigned yet" text="The Academy team adds you to a course from its page in the admin dashboard." />
      ) : (
        <ul className="ac-d-rows">
          {rows.map((c) => (
            <li key={c.id}>
              <Link href={`/academy/tutor/courses/${c.id}`} className="ac-d-row" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
                <div>
                  <b>{c.title}</b>
                  <small>{c.lessonCount} lessons, {c.learnerCount} learner{c.learnerCount === 1 ? "" : "s"}</small>
                </div>
                <div className="flex items-center gap-2">
                  {c.openQuestions > 0 && <span className="ac-d-pill" data-tone="warn">{c.openQuestions} question{c.openQuestions === 1 ? "" : "s"}</span>}
                  <StatusBadge status={c.isPublished ? "PUBLISHED" : "DRAFT"} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardPage>
  );
}
