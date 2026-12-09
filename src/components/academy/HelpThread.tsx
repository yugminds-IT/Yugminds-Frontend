"use client";

import { useState } from "react";
import type { HelpTicket } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
export const HELP_TOPIC_LABEL: Record<string, string> = { BILLING: "Payments", CLASSES: "1:1 classes", TECHNICAL: "Technical", OTHER: "Other" };
export const HELP_STATUS_LABEL: Record<string, string> = { OPEN: "Waiting for the team", ANSWERED: "Answered", CLOSED: "Closed" };

/** One help request: its messages and a reply box (learner and admin). */
export function HelpThread({ ticket, reply, onReplied, teamLabel = "Academy team", meLabel = "You" }: { ticket: HelpTicket; reply: (body: string) => Promise<unknown>; onReplied: () => void; teamLabel?: string; meLabel?: string }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await reply(text);
      setText("");
      onReplied();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: "0.6rem" }}>
      {ticket.messages.map((m) => (
        <div key={m.id} className="ac-d-note" data-tone={m.fromTeam ? "good" : undefined}>
          <small style={{ display: "block", fontWeight: 600 }}>{m.fromTeam ? teamLabel : meLabel}, {when(m.createdAt)}</small>
          <span style={{ whiteSpace: "pre-line" }}>{m.body}</span>
        </div>
      ))}
      <form onSubmit={send} style={{ display: "grid", gap: "0.5rem" }}>
        <textarea rows={3} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a reply" aria-label="Reply" style={{ width: "100%", padding: "0.6rem", borderRadius: "0.6rem", border: "1px solid #cbd5e1" }} />
        {error && <p className="ac-d-note" data-tone="error" role="alert">{error}</p>}
        <div><button type="submit" className="rh-btn rh-btn--primary" disabled={busy || !text.trim()}>{ticket.status === "CLOSED" ? "Reply and reopen" : "Send reply"}</button></div>
      </form>
    </div>
  );
}
