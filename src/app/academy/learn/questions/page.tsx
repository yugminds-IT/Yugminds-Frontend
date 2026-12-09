"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MessageCircleQuestion } from "lucide-react";
import { academy, type Question } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { DashboardPage, EmptyState } from "@/components/academy/ui";

const when = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { dateStyle: "medium" });

export default function MyQuestionsPage() {
  const [rows, setRows] = useState<Question[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    academy.me.allQuestions().then(setRows).catch((e) => setError(errorText(e)));
  }, []);

  return (
    <DashboardPage title="My questions" subtitle="Questions you asked under a lesson, and your tutor's answers. Ask a new one from any lesson.">
      {error && <p className="ac-d-note" data-tone="error" role="alert">{error}</p>}
      {rows === null && !error && <span className="ac-spin" role="status" aria-label="Loading your questions" />}
      {rows?.length === 0 && (
        <EmptyState icon={MessageCircleQuestion} title="No questions yet" text="Stuck on a lesson? Open it and use the Ask your tutor box under it." action={<Link href="/academy/learn/courses" className="rh-btn rh-btn--ghost">My courses</Link>} />
      )}
      {rows && rows.length > 0 && (
        <div className="ac-d-rows">
          {rows.map((q) => (
            <Link key={q.id} href={`/academy/learn/courses/${q.courseId}?lesson=${q.lessonId}`} className="ac-d-row" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
              <span>
                <small>{q.courseTitle}, {q.lessonTitle}, {when(q.createdAt)}</small>
                <b style={{ whiteSpace: "pre-line" }}>{q.body}</b>
                {q.answer && <span className="ac-d-note" data-tone="good" style={{ display: "block", marginTop: "0.4rem", whiteSpace: "pre-line" }}>{q.answer}{q.answererName ? ` (${q.answererName})` : ""}</span>}
              </span>
              <span className="ac-d-pill" data-tone={q.answer ? "good" : "warn"}>{q.answer ? "Answered" : "Waiting"}</span>
            </Link>
          ))}
        </div>
      )}
    </DashboardPage>
  );
}
