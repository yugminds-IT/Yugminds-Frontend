"use client";

import { useCallback, useEffect, useState } from "react";
import { LifeBuoy } from "lucide-react";
import { academy, type HelpTicket, type HelpTopic } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { HELP_STATUS_LABEL, HELP_TOPIC_LABEL, HelpThread } from "@/components/academy/HelpThread";
import { DashboardPage, EmptyState, Panel } from "@/components/academy/ui";

const field = { width: "100%", padding: "0.6rem", borderRadius: "0.6rem", border: "1px solid #cbd5e1" } as const;

export default function HelpPage() {
  const [tickets, setTickets] = useState<HelpTicket[] | null>(null);
  const [form, setForm] = useState<{ topic: HelpTopic; subject: string; body: string }>({ topic: "CLASSES", subject: "", body: "" });
  const [openId, setOpenId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "good" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    academy.me.help.list().then(setTickets).catch((e) => setMsg({ tone: "error", text: errorText(e) }));
  }, []);
  useEffect(load, [load]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const t = await academy.me.help.open(form);
      setForm({ topic: form.topic, subject: "", body: "" });
      setOpenId(t.id);
      setMsg({ tone: "good", text: "Sent. The Academy team will reply here, usually within a working day." });
      load();
    } catch (err) {
      setMsg({ tone: "error", text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardPage title="Help" subtitle="Questions about payments, classes or the website? Write to the Academy team. For a lesson, ask your tutor under the lesson instead.">
      <div className="ac-d-grid ac-d-grid--split">
        <Panel title="New request">
          <form onSubmit={send} style={{ display: "grid", gap: "0.7rem" }}>
            <label className="ac-d-field">
              <span>Topic</span>
              <select value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value as HelpTopic })} style={field}>
                {Object.entries(HELP_TOPIC_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="ac-d-field">
              <span>Subject</span>
              <input required minLength={3} maxLength={150} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} style={field} placeholder="e.g. Can't join my class" />
            </label>
            <label className="ac-d-field">
              <span>Message</span>
              <textarea required rows={5} maxLength={5000} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} style={field} />
            </label>
            {msg && <p className="ac-d-note" data-tone={msg.tone} role="status">{msg.text}</p>}
            <div><button type="submit" className="rh-btn rh-btn--primary" disabled={busy}>{busy ? "Sending…" : "Send to the Academy team"}</button></div>
          </form>
        </Panel>
        <Panel title="Your requests">
          {tickets === null ? (
            <span className="ac-spin" role="status" aria-label="Loading your requests" />
          ) : tickets.length === 0 ? (
            <EmptyState icon={LifeBuoy} title="No requests yet" />
          ) : (
            <div className="ac-d-rows">
              {tickets.map((t) => (
                <div key={t.id} className="ac-d-row" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
                  <button type="button" onClick={() => setOpenId(openId === t.id ? null : t.id)} aria-expanded={openId === t.id} style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem", textAlign: "left", background: "none", border: 0, padding: 0, cursor: "pointer" }}>
                    <span><b>{t.subject}</b><small>{HELP_TOPIC_LABEL[t.topic]}, {t.messages.length} message{t.messages.length === 1 ? "" : "s"}</small></span>
                    <span className="ac-d-pill" data-tone={t.status === "ANSWERED" ? "good" : t.status === "OPEN" ? "warn" : undefined}>{t.status === "ANSWERED" ? "New reply" : HELP_STATUS_LABEL[t.status]}</span>
                  </button>
                  {openId === t.id && <div style={{ marginTop: "0.75rem" }}><HelpThread ticket={t} reply={(body) => academy.me.help.reply(t.id, body)} onReplied={load} /></div>}
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </DashboardPage>
  );
}
