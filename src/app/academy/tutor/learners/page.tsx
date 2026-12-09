"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Users } from "lucide-react";
import { academy, type TutorLearnerRow } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { DashboardPage, EmptyState } from "@/components/academy/ui";
import { whenLabel } from "@/components/academy/SlotPicker";
import { Input } from "@/components/ui/input";

export default function TutorLearnersPage() {
  const [rows, setRows] = useState<TutorLearnerRow[] | null>(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    academy.tutor.learners().then(setRows).catch((e) => setError(errorText(e)));
  }, []);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => !needle || `${r.fullName} ${r.parentName ?? ""} ${r.phone ?? ""}`.toLowerCase().includes(needle));
  }, [rows, q]);

  return (
    <DashboardPage title="Learners" subtitle="Everyone you teach 1:1 or who is in one of your courses.">
      {error && <p className="ac-d-note mb-4" data-tone="error">{error}</p>}
      {rows === null ? (
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
      ) : rows.length === 0 ? (
        <EmptyState icon={Users} title="No learners yet" text="Learners appear here once they book you or join one of your courses." />
      ) : (
        <>
          <Input className="mb-4 max-w-sm" placeholder="Search by name, parent or phone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search learners" />
          <ul className="ac-d-rows">
            {shown.map((r) => (
              <li key={r.id}>
                <Link href={`/academy/tutor/learners/${r.id}`} className="ac-d-row" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
                  <div>
                    <b>{r.fullName}</b>
                    <small>{[r.parentName && `Parent ${r.parentName}`, r.phone].filter(Boolean).join(", ") || "No contact details"}</small>
                    {r.courses.length > 0 && <small>{r.courses.map((c) => `${c.title} ${c.progress}%`).join(", ")}</small>}
                  </div>
                  <div className="text-right text-xs text-muted-foreground">
                    <div>{r.classes} class{r.classes === 1 ? "" : "es"} with you</div>
                    {r.nextClassAt ? <div className="font-semibold text-slate-700">Next {whenLabel(r.nextClassAt)}</div> : r.lastClassAt && <div>Last {whenLabel(r.lastClassAt)}</div>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </DashboardPage>
  );
}
