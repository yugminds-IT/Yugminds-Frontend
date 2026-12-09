"use client";

import { useEffect, useState } from "react";
import { academy, type AvailabilityWindow } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { DashboardPage, Panel } from "@/components/academy/ui";
import { AvailabilityEditor } from "@/components/academy/AvailabilityEditor";
import { TimeOffPanel } from "@/components/academy/TimeOffPanel";

export default function TutorSchedulePage() {
  const [windows, setWindows] = useState<AvailabilityWindow[] | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    academy.tutor.me().then((t) => setWindows(t.availability)).catch((e) => setMsg(errorText(e)));
  }, []);

  return (
    <DashboardPage title="Hours and time off" subtitle="Times are in IST. Learners can book from 12 hours ahead, up to two weeks out.">
      {msg && <p className="ac-d-note mb-4" data-tone="error">{msg}</p>}
      <div className="space-y-6">
        <Panel title="Weekly hours">
          {windows === null ? <div className="h-24 animate-pulse rounded-2xl bg-slate-100" /> : <AvailabilityEditor initial={windows} onSave={academy.tutor.setAvailability} />}
        </Panel>
        <TimeOffPanel api={academy.tutor.timeOff} />
      </div>
    </DashboardPage>
  );
}
