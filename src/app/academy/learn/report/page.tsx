"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { academy, type Booking, type Certificate, type MyCourse } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { useAccount } from "@/components/academy/AcademyShell";
import { whenLabel } from "@/components/academy/SlotPicker";
import { DashboardPage, Panel, ProgressBar } from "@/components/academy/ui";

type Data = { courses: MyCourse[]; classes: Booking[]; certificates: Certificate[]; credits: number };
const date = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { dateStyle: "medium" });

/** One printable page for parents: courses, classes with tutor summaries, certificates. */
export default function ProgressReportPage() {
  const { account } = useAccount();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([academy.me.courses(), academy.me.bookings(), academy.me.certificates(), academy.me.credits()])
      .then(([courses, bookings, certificates, credits]) =>
        setData({
          courses,
          classes: bookings.filter((b) => b.status === "COMPLETED" || b.status === "NO_SHOW"),
          certificates,
          credits: credits.reduce((n, c) => n + c.remaining, 0),
        }),
      )
      .catch((e) => setError(errorText(e)));
  }, []);

  const attended = data?.classes.filter((b) => b.status === "COMPLETED").length ?? 0;
  const missed = data?.classes.filter((b) => b.status === "NO_SHOW").length ?? 0;

  return (
    <DashboardPage
      title={`Progress report: ${account.fullName}`}
      subtitle={<>{account.parentName ? `Parent: ${account.parentName}. ` : ""}RoboCoders Academy, {date(new Date().toISOString())}</>}
      action={<button type="button" onClick={() => window.print()} className="rh-btn rh-btn--primary ac-no-print"><Printer size={16} aria-hidden="true" style={{ marginRight: "0.4rem" }} /> Print or save as PDF</button>}
    >
      <style>{"@media print { .ac-no-print { display: none !important; } }"}</style>
      {error && <p className="ac-d-note" data-tone="error" role="alert">{error}</p>}
      {!data && !error && <span className="ac-spin" role="status" aria-label="Loading your report" />}
      {data && (
        <div style={{ display: "grid", gap: "1.25rem" }}>
          <Panel title="Courses">
            {data.courses.length === 0 ? (
              <p className="ac-hint">No courses yet.</p>
            ) : (
              <ul style={{ display: "grid", gap: "0.9rem" }}>
                {data.courses.map((c) => (
                  <li key={c.id}>
                    <b>{c.title}</b>{" "}
                    <small className="ac-hint">
                      {c.completedLessons} of {c.totalLessons} lessons{c.completedAt ? `, completed ${date(c.completedAt)}` : ""}
                      {c.tutors?.length ? `. Tutor: ${c.tutors.map((t) => t.fullName).join(", ")}` : ""}
                    </small>
                    <ProgressBar value={c.progress} label={`${c.title} progress`} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title={`1:1 classes: ${attended} attended${missed ? `, ${missed} missed` : ""}, ${data.credits} credit${data.credits === 1 ? "" : "s"} left`}>
            {data.classes.length === 0 ? (
              <p className="ac-hint">No classes yet.</p>
            ) : (
              <ul style={{ display: "grid", gap: "0.8rem" }}>
                {data.classes.map((b) => (
                  <li key={b.id}>
                    <b>{whenLabel(b.startsAt)}</b> <small className="ac-hint">with {b.tutorName}, {b.status === "COMPLETED" ? "attended" : "missed"}</small>
                    {b.summary && <p style={{ whiteSpace: "pre-line", marginTop: "0.2rem" }}>{b.summary}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Certificates">
            {data.certificates.length === 0 ? (
              <p className="ac-hint">No certificates yet.</p>
            ) : (
              <ul style={{ display: "grid", gap: "0.5rem" }}>
                {data.certificates.map((c) => (
                  <li key={c.shortId}>
                    <b>{c.courseTitle}</b> <small className="ac-hint">{date(c.issuedAt)}. Verify at </small>
                    <Link href={`/academy/verify/${c.shortId}`} className="rh-link">{typeof window === "undefined" ? "" : window.location.origin}/academy/verify/{c.shortId}</Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </DashboardPage>
  );
}
