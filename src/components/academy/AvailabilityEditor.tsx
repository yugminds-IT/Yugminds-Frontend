"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { AvailabilityWindow } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Weekly IST hours, edited per day and saved as one list (tutor schedule + admin tutor page). */
export function AvailabilityEditor({
  initial,
  onSave,
  savedText = "Saved. Learners can now book these times.",
}: {
  initial: AvailabilityWindow[];
  onSave: (windows: AvailabilityWindow[]) => Promise<AvailabilityWindow[]>;
  savedText?: string;
}) {
  const [windows, setWindows] = useState(initial);
  const [msg, setMsg] = useState("");

  const update = (i: number, patch: Partial<AvailabilityWindow>) =>
    setWindows((w) => w.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const save = async () => {
    setMsg("");
    try {
      setWindows(await onSave(windows));
      setMsg(savedText);
    } catch (e) {
      setMsg(errorText(e));
    }
  };

  return (
    <div className="space-y-4">
      {DAYS.map((name, day) => (
        <div key={day} className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="font-semibold">{name}</p>
            <button
              type="button"
              onClick={() => setWindows([...windows, { dayOfWeek: day, startTime: "16:00", endTime: "19:00" }])}
              className="flex items-center gap-1 text-sm font-medium text-ac-brand hover:underline"
            >
              <Plus className="h-4 w-4" /> Add hours
            </button>
          </div>
          {windows.map((w, i) =>
            w.dayOfWeek === day ? (
              <div key={i} className="mt-3 flex items-center gap-2">
                <input type="time" value={w.startTime} onChange={(e) => update(i, { startTime: e.target.value })} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm" aria-label={`${name} start`} />
                <span className="text-sm text-ac-muted">to</span>
                <input type="time" value={w.endTime} onChange={(e) => update(i, { endTime: e.target.value })} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm" aria-label={`${name} end`} />
                <button type="button" onClick={() => setWindows(windows.filter((_, j) => j !== i))} className="ml-auto rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ) : null,
          )}
        </div>
      ))}
      <div className="flex items-center gap-3">
        <button type="button" onClick={save} className="rounded-lg bg-ac-brand px-6 py-2.5 font-semibold text-white hover:bg-ac-brand-dark">Save availability</button>
        {msg && <span className="text-sm text-ac-muted" role="status">{msg}</span>}
      </div>
    </div>
  );
}
