"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MessageCircleQuestion } from "lucide-react";
import type { Question } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { EmptyState } from "@/components/academy/ui";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

function QuestionRow({ q, answer, learnerHref, onDone }: { q: Question; answer: (id: string, text: string) => Promise<unknown>; learnerHref?: (id: string) => string; onDone: () => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    setError("");
    try {
      await answer(q.id, text);
      onDone();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="ac-d-row" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
      <div>
        <small>{q.courseTitle}, {q.lessonTitle}</small>
        <p className="mt-1 whitespace-pre-line font-semibold">{q.body}</p>
        <small>
          {learnerHref ? <Link href={learnerHref(q.learnerId)} className="underline">{q.learnerName}</Link> : q.learnerName}, {when(q.createdAt)}
        </small>
        {q.answer ? (
          <div className="ac-d-note mt-3">
            <p className="whitespace-pre-line">{q.answer}</p>
            <p className="mt-1 text-xs text-muted-foreground">{q.answererName ?? "Answered"}{q.answeredAt ? `, ${when(q.answeredAt)}` : ""}</p>
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            <Textarea rows={3} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Your answer. The learner sees it under the lesson." aria-label={`Answer to: ${q.body.slice(0, 60)}`} />
            {error && <p className="ac-d-note" data-tone="error">{error}</p>}
            <Button size="sm" className="bg-ac-brand" disabled={busy || !text.trim()} onClick={send}>Send answer</Button>
          </div>
        )}
      </div>
    </li>
  );
}

/** Lesson questions: open first, answer inline (tutor and admin). `load` must be stable. */
export function QuestionsInbox({
  load,
  answer,
  learnerHref,
}: {
  load: (open: boolean) => Promise<Question[]>;
  answer: (id: string, text: string) => Promise<unknown>;
  learnerHref?: (id: string) => string;
}) {
  const [open, setOpen] = useState(true);
  const [rows, setRows] = useState<Question[] | null>(null);
  const [error, setError] = useState("");

  const refresh = useCallback(() => {
    load(open).then(setRows).catch((e) => setError(errorText(e)));
  }, [load, open]);
  useEffect(refresh, [refresh]);

  return (
    <>
      <Tabs value={open ? "open" : "answered"} onValueChange={(v) => { setRows(null); setOpen(v === "open"); }} className="mb-4">
        <TabsList>
          <TabsTrigger value="open">Waiting for an answer</TabsTrigger>
          <TabsTrigger value="answered">Answered</TabsTrigger>
        </TabsList>
      </Tabs>
      {error && <p className="ac-d-note mb-4" data-tone="error">{error}</p>}
      {rows === null ? (
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
      ) : rows.length === 0 ? (
        <EmptyState icon={MessageCircleQuestion} title={open ? "No questions waiting" : "No answered questions yet"} text={open ? "Learners ask questions under a lesson. They show up here." : undefined} />
      ) : (
        <ul className="ac-d-rows">
          {rows.map((q) => <QuestionRow key={q.id} q={q} answer={answer} learnerHref={learnerHref} onDone={refresh} />)}
        </ul>
      )}
    </>
  );
}
