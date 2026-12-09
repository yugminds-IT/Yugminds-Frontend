"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Booking, TimeOff } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { fromIstInput, whenLabel } from "@/components/academy/SlotPicker";
import { Panel } from "@/components/academy/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Api = {
  list: () => Promise<TimeOff[]>;
  add: (data: { startsAt: string; endsAt: string; reason?: string }) => Promise<{ timeOff: TimeOff; clashes: Booking[] }>;
  remove: (id: string) => Promise<unknown>;
};

/**
 * Holidays and leave: learners can't book inside these (tutor schedule + admin tutor page).
 * `api` must be stable (a module-level object or useMemo), it drives the load effect.
 */
export function TimeOffPanel({ api, title = "Time off" }: { api: Api; title?: string }) {
  const [rows, setRows] = useState<TimeOff[] | null>(null);
  const [form, setForm] = useState({ from: "", to: "", reason: "" });
  const [adding, setAdding] = useState(false);
  const [clashes, setClashes] = useState<Booking[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api.list().then(setRows).catch((e) => setError(errorText(e)));
  }, [api]);
  useEffect(load, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setClashes([]);
    try {
      const r = await api.add({ startsAt: fromIstInput(form.from), endsAt: fromIstInput(form.to), reason: form.reason.trim() || undefined });
      setClashes(r.clashes);
      setForm({ from: "", to: "", reason: "" });
      setAdding(false);
      load();
    } catch (err) {
      setError(errorText(err));
    }
  };

  const remove = async (id: string) => {
    setError("");
    try {
      await api.remove(id);
      load();
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <Panel title={title} action={!adding && <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus /> Add time off</Button>}>
      <p className="mb-3 text-sm text-muted-foreground">Learners can&apos;t book these times. Classes already booked inside them stay until you move or cancel them.</p>
      {clashes.length > 0 && (
        <div className="ac-d-note mb-3" data-tone="warn">
          <p><b>{clashes.length} booked class{clashes.length === 1 ? " is" : "es are"} inside this time off.</b> Reschedule or cancel {clashes.length === 1 ? "it" : "them"}:</p>
          <ul className="mt-1 list-disc pl-5">
            {clashes.map((b) => <li key={b.id}>{whenLabel(b.startsAt)}, {b.learner?.fullName ?? "learner"}</li>)}
          </ul>
        </div>
      )}
      {adding && (
        <form onSubmit={add} className="mb-4 grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5"><Label htmlFor="off-from">From (IST)</Label><Input id="off-from" type="datetime-local" required value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="off-to">Until (IST)</Label><Input id="off-to" type="datetime-local" required value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} /></div>
          <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="off-reason">Reason (optional)</Label><Input id="off-reason" maxLength={200} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Holiday, exams, leave" /></div>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" className="bg-ac-brand">Save time off</Button>
            <Button type="button" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
          </div>
        </form>
      )}
      {error && <p className="ac-d-note mb-3" data-tone="error">{error}</p>}
      {rows === null ? (
        <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No time off planned.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {rows.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3">
              <span><b>{whenLabel(t.startsAt)}</b> until <b>{whenLabel(t.endsAt)}</b>{t.reason ? `, ${t.reason}` : ""}</span>
              <button type="button" onClick={() => remove(t.id)} className="rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove time off"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
