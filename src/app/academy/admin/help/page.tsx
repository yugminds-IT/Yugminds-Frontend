"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { academy, type HelpStatus, type HelpTicket } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { HELP_STATUS_LABEL, HELP_TOPIC_LABEL, HelpThread } from "@/components/academy/HelpThread";
import { DashboardPage, EmptyState } from "@/components/academy/ui";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function AdminHelpPage() {
  const [status, setStatus] = useState<HelpStatus>("OPEN");
  const [rows, setRows] = useState<HelpTicket[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    academy.admin.help.list(status).then(setRows).catch((e) => setError(errorText(e)));
  }, [status]);
  useEffect(load, [load]);

  const close = async (id: string) => {
    setError("");
    try {
      await academy.admin.help.close(id);
      load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <DashboardPage title="Help requests" subtitle="Learners and parents writing to the Academy team. Oldest waiting first.">
      <Tabs value={status} onValueChange={(v) => { setRows(null); setStatus(v as HelpStatus); }} className="mb-4">
        <TabsList>
          <TabsTrigger value="OPEN">Waiting for us</TabsTrigger>
          <TabsTrigger value="ANSWERED">Answered</TabsTrigger>
          <TabsTrigger value="CLOSED">Closed</TabsTrigger>
        </TabsList>
      </Tabs>
      {error && <p className="ac-d-note mb-4" data-tone="error">{error}</p>}
      {rows === null ? (
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
      ) : rows.length === 0 ? (
        <EmptyState icon={LifeBuoy} title={status === "OPEN" ? "Nothing waiting" : `No ${HELP_STATUS_LABEL[status].toLowerCase()} requests`} />
      ) : (
        <ul className="ac-d-rows">
          {rows.map((t) => (
            <li key={t.id} className="ac-d-row" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <button type="button" className="text-left" onClick={() => setOpenId(openId === t.id ? null : t.id)} aria-expanded={openId === t.id}>
                  <b>{t.subject}</b>
                  <small>
                    {HELP_TOPIC_LABEL[t.topic]}, from{" "}
                    {t.learner ? <Link href={`/academy/admin/learners/${t.learner.id}`} className="underline" onClick={(e) => e.stopPropagation()}>{t.learner.fullName}</Link> : "a learner"}
                    {t.learner?.phone ? `, ${t.learner.phone}` : ""}. Last update {new Date(t.updatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                  </small>
                </button>
                {t.status !== "CLOSED" && <Button size="sm" variant="ghost" onClick={() => close(t.id)}>Close</Button>}
              </div>
              {openId === t.id && (
                <div className="mt-3">
                  <HelpThread ticket={t} reply={(body) => academy.admin.help.reply(t.id, body)} onReplied={load} teamLabel="Academy team" meLabel={t.learner?.fullName ?? "Learner"} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </DashboardPage>
  );
}
