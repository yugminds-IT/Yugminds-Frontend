"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Users } from "lucide-react";
import { academy, type Tutor } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { TutorAvatar } from "@/components/academy/TutorAvatar";
import { TutorBooking } from "@/components/academy/TutorBooking";
import { DashboardPage, EmptyState, Panel } from "@/components/academy/ui";

export default function BookClassPage() {
  const [tutors, setTutors] = useState<Tutor[] | null>(null);
  const [picked, setPicked] = useState<Tutor | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    academy.catalog
      .tutors()
      .then((list) => {
        setTutors(list);
        // A course's "Book your tutor" link lands here with ?tutor=<profile id>.
        const want = new URLSearchParams(window.location.search).get("tutor");
        setPicked(list.find((t) => t.id === want) ?? (list.length === 1 ? list[0] : null));
      })
      .catch((e) => setError(errorText(e)));
  }, []);

  return (
    <DashboardPage title="Book a class" subtitle="Pick a tutor, then a time. Each class uses one credit. Times are IST.">
      {error && <p className="ac-d-note" data-tone="error" role="alert">{error}</p>}
      {tutors === null && !error && <span className="ac-spin" role="status" aria-label="Loading tutors" />}
      {tutors?.length === 0 && <EmptyState icon={Users} title="No tutors are taking classes right now" text="Please check back soon." />}
      {tutors && tutors.length > 0 && (
        <div className="ac-d-grid ac-d-grid--split">
          <Panel title="Tutors">
            <div className="ac-d-rows">
              {tutors.map((t) => (
                <button key={t.id} type="button" onClick={() => setPicked(t)} aria-pressed={picked?.id === t.id} className="ac-d-row" style={{ gridTemplateColumns: "auto minmax(0, 1fr)", textAlign: "left", outline: picked?.id === t.id ? "2px solid var(--rh-blue, #2563eb)" : undefined }}>
                  <TutorAvatar tutor={t} size="2.75rem" />
                  <span>
                    <b>{t.name}</b>
                    {t.headline && <small>{t.headline}</small>}
                    {t.subjects.length > 0 && <small>{t.subjects.join(", ")}</small>}
                  </span>
                </button>
              ))}
            </div>
          </Panel>
          <Panel title={picked ? `Book ${picked.name}` : "Pick a tutor"} action={picked && <Link href={`/academy/tutors/${picked.id}`} className="rh-link">About {picked.name.split(" ")[0]}</Link>}>
            {picked ? <TutorBooking key={picked.id} tutorId={picked.id} /> : <p className="ac-hint">Choose a tutor on the left to see their open times.</p>}
          </Panel>
        </div>
      )}
    </DashboardPage>
  );
}
