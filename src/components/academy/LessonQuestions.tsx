"use client";

import { useEffect, useState } from "react";
import { academy, type Question } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";

/** Under a lesson: ask the course's tutor, and see your own questions and their answers. */
export function LessonQuestions({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const [mine, setMine] = useState<Question[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    academy.me.questions(courseId).then((qs) => setMine(qs.filter((q) => q.lessonId === lessonId))).catch(() => setMine([]));
  }, [courseId, lessonId]);

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const q = await academy.me.ask(lessonId, text);
      setMine((m) => [q, ...m]);
      setText("");
      setMsg("Sent. Your tutor's answer will show up here.");
    } catch (err) {
      setMsg(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="ac-d-panel" aria-labelledby="ask-title">
      <div className="ac-d-panel-head"><h2 id="ask-title">Ask your tutor</h2></div>
      <div className="ac-d-panel-body">
        <form onSubmit={ask} style={{ display: "grid", gap: "0.5rem" }}>
          <textarea className="ac-d-input" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Stuck on something in this lesson? Ask here." aria-label="Your question" style={{ width: "100%", padding: "0.6rem", borderRadius: "0.6rem", border: "1px solid var(--rh-line, #cbd5e1)" }} />
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
            <button type="submit" className="rh-btn rh-btn--primary" disabled={busy || !text.trim()} aria-busy={busy}>Send question</button>
            {msg && <small role="status">{msg}</small>}
          </div>
        </form>
        {mine.length > 0 && (
          <ul style={{ marginTop: "1rem", display: "grid", gap: "0.75rem" }}>
            {mine.map((q) => (
              <li key={q.id}>
                <p style={{ fontWeight: 600, whiteSpace: "pre-line" }}>{q.body}</p>
                {q.answer ? (
                  <p className="ac-d-note" data-tone="good" style={{ whiteSpace: "pre-line", marginTop: "0.35rem" }}>{q.answer}</p>
                ) : (
                  <small>Waiting for your tutor</small>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
