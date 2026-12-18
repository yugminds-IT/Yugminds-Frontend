"use client";

import Link from "next/link";
import { AlertCircle, CalendarOff, ChevronRight, KeyRound, MessageSquare, School, type LucideIcon } from "lucide-react";
import Droid from "../portal/Droid";
import { initialsOf } from "../portal/notifications";
import type { NeedsAttentionItem } from "./NeedsAttentionPanel";
import { useSchoolPulse, useTeacherReportStatus, type ReportStatusTeacher, type SchoolPulseRow } from "../../hooks/useAdminDashboard";
import "./overview/overview.css";

const TODO_ICON: Record<string, LucideIcon> = { leaves: CalendarOff, "password-resets": KeyRound, "contact-submissions": MessageSquare, "inactive-schools": School };
const STATUS_LABEL = { submitted: "Sent", missing: "Not sent", leave: "On leave", off: "Day off" } as const;
const CELL_LABEL = { submitted: "report sent", missing: "no report", leave: "on leave", off: "not a working day" } as const;
/** "Last sent 8 Dec" from the register, or a note that nothing came this month. */
const lastSent = (t: ReportStatusTeacher, date: string) => {
  const i = t.register.lastIndexOf("submitted");
  if (i < 0) return "No report yet this month";
  return `Last sent ${i + 1} ${new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}`;
};
const schoolLine = (s: string[]) => (s.length > 1 ? `${s[0]} and ${s.length - 1} more` : s[0] ?? "");
const pct = (a: number, b: number) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0);
const shortDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const quietReason = (s: SchoolPulseRow) => (s.reports === 0 ? "No teacher reports this week" : "Under a quarter of students active");

/** Everything on the Overview tab that is not the hero: what needs the admin, which schools are quiet, who sent today's teacher report. */
export default function AdminOverviewTab({
  todos,
}: {
  todos: NeedsAttentionItem[];
}) {
  const reportQ = useTeacherReportStatus();
  const rs = reportQ.data;
  const notSent = rs ? rs.teachers.filter((t) => t.status === "missing") : [];

  const pulseQ = useSchoolPulse();
  const sp = pulseQ.data;

  return (
    <div className="so-grid">
      <div className="so-col">
        <section className="sd-panel" aria-labelledby="ao-todo">
          <div className="sd-panel-head"><div><h2 id="ao-todo">Needs your attention</h2><p>Each one opens where you can deal with it.</p></div></div>
          {todos.length === 0 ? (
            <div className="so-clear">
              <span className="so-clear-droid"><Droid /></span>
              <div><b>You are all caught up</b><p>Leave requests, password resets, contact messages and system alerts show up here.</p></div>
            </div>
          ) : (
            <div>
              {todos.map((t) => {
                const Icon = TODO_ICON[t.id] ?? AlertCircle;
                const body = (
                  <>
                    <span className="so-todo-ico" aria-hidden="true"><Icon /></span>
                    <span className="so-todo-text"><b>{t.label}</b></span>
                    <span className="so-count">{t.count}</span>
                    {t.href ? <ChevronRight aria-hidden="true" /> : <span />}
                  </>
                );
                return t.href ? (
                  <Link key={t.id} href={t.href} className="so-todo" data-tone={t.tone === "red" ? "red" : undefined}>{body}</Link>
                ) : (
                  <div key={t.id} className="so-todo" data-tone={t.tone === "red" ? "red" : undefined}>{body}</div>
                );
              })}
            </div>
          )}
        </section>

        <section className="sd-panel" aria-labelledby="ao-pulse">
          <div className="sd-panel-head">
            <div><h2 id="ao-pulse">Schools this week</h2><p>Last 7 days, quietest first</p></div>
            <Link href="/lms/admin/schools" className="sd-link">All schools</Link>
          </div>
          {pulseQ.isLoading ? (
            <div className="sd-empty"><p>Loading school activity…</p></div>
          ) : pulseQ.isError || !sp ? (
            <div className="sd-empty"><b>School activity didn&apos;t load</b><p>Refresh the page to try again.</p></div>
          ) : sp.schools.length === 0 ? (
            <div className="sd-empty"><b>No active schools</b><p>Add a school and its activity shows up here.</p></div>
          ) : (
            <>
              <div className="ao-rep-today">
                <p className="ao-rep-big">
                  <b>{sp.active.toLocaleString("en-IN")}</b>{` of ${sp.students.toLocaleString("en-IN")} students were active`}
                </p>
                <p className="ao-rep-note">
                  {sp.active === 0 && sp.last_student_activity
                    ? `No student has signed in, moved through a lesson or handed in work since ${shortDate(sp.last_student_activity.slice(0, 10))}.`
                    : "Active means they signed in, moved through a lesson or handed in work."}{" "}
                  {sp.quiet === 0 ? "No school looks quiet." : `${sp.quiet} ${sp.quiet === 1 ? "school looks" : "schools look"} quiet.`}
                </p>
              </div>
              <ul className="ao-pulse">
                {sp.schools.map((s) => (
                  <li key={s.id} data-quiet={s.quiet || undefined} data-empty={s.students === 0 || undefined}>
                    <div className="ao-pulse-top">
                      <b>{s.name}</b>
                      {s.students > 0 && <span className="ao-pulse-num">{s.active}<small>/{s.students} students</small></span>}
                    </div>
                    {s.students > 0 && (
                      <span className="sd-meter" data-t={s.quiet ? "low" : undefined}>
                        <i style={{ "--p": `${pct(s.active, s.students)}%` } as React.CSSProperties} />
                      </span>
                    )}
                    <p className="ao-pulse-meta">
                      {s.quiet && <span className="ao-pulse-flag">{quietReason(s)}</span>}
                      {s.students === 0 && <span>No students added yet</span>}
                      <span>{s.reports === 1 ? "1 teacher report" : `${s.reports} teacher reports`}</span>
                      {s.next_closure && <span>Closed {shortDate(s.next_closure.date)} for {s.next_closure.name}</span>}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      <div className="so-col">
        <section className="sd-panel" aria-labelledby="ao-reports">
          <div className="sd-panel-head">
            <div>
              <h2 id="ao-reports">Teacher reports</h2>
              <p>{rs ? new Date(`${rs.date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : "Today"}</p>
            </div>
            <Link href="/lms/admin/reports" className="sd-link">Open reports</Link>
          </div>
          {reportQ.isLoading ? (
            <div className="sd-empty"><p>Loading today&apos;s reports…</p></div>
          ) : reportQ.isError || !rs ? (
            <div className="sd-empty"><b>Report status didn&apos;t load</b><p>Refresh the page to try again.</p></div>
          ) : rs.teachers.length === 0 ? (
            <div className="sd-empty"><b>No teachers yet</b><p>Link a teacher to a school and their reports show up here.</p></div>
          ) : (
            <>
              <div className="ao-rep-today">
                {rs.today.submitted + rs.today.missing === 0 ? (
                  <p className="ao-rep-note">
                    No one is expected to send a report today.{rs.today.leave > 0 && ` ${rs.today.leave} on leave.`}
                  </p>
                ) : (<>
                <p className="ao-rep-big">
                  <b>{rs.today.submitted}</b>{` of ${rs.today.submitted + rs.today.missing} teachers sent today's report`}
                </p>
                <p className="ao-rep-note">
                  {rs.today.missing === 0
                    ? "Everyone working today has sent theirs."
                    : `${rs.today.missing} still to send. Reports sent before 8 pm count toward attendance.`}
                  {rs.today.leave > 0 && ` ${rs.today.leave} on leave today.`}
                </p>
                <span className="sd-meter" data-t={rs.today.missing > 0 ? "low" : undefined}>
                  <i style={{ "--p": `${pct(rs.today.submitted, rs.today.submitted + rs.today.missing)}%` } as React.CSSProperties} />
                </span>
                </>)}
                <p className="ao-rep-note">
                  This month: <b>{rs.month.reported} of {rs.month.expected}</b> working days have a report ({pct(rs.month.reported, rs.month.expected)}%).
                </p>
              </div>
              {notSent.length > 0 && (
                <div className="ao-rep-alert" role="region" aria-labelledby="ao-notsent">
                  <h3 id="ao-notsent"><AlertCircle aria-hidden="true" />Not sent today <span>{notSent.length}</span></h3>
                  <ul>
                    {notSent.map((t) => (
                      <li key={t.id}>
                        <Link href={`/lms/admin/reports?teacher_id=${t.id}`}>
                          <span className="sd-avatar" aria-hidden="true">{initialsOf(t.name)}</span>
                          <span className="ao-rep-who"><b>{t.name}</b><small title={t.schools.join(", ")}>{schoolLine(t.schools)}</small></span>
                          <span className="ao-rep-last" data-none={t.register.includes("submitted") ? undefined : true}>{lastSent(t, rs.date)}</span>
                          <ChevronRight aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <h3 className="ao-rep-sub">All teachers this month</h3>
              <ul className="ao-rep-list">
                  {rs.teachers.map((t) => (
                    <li key={t.id}>
                      <Link href={`/lms/admin/reports?teacher_id=${t.id}`} className="ao-rep-row">
                        <span className="sd-avatar" aria-hidden="true">{initialsOf(t.name)}</span>
                        <span className="ao-rep-who"><b>{t.name}</b><small title={t.schools.join(", ")}>{schoolLine(t.schools)}</small></span>
                        <span className="ao-rep-tag" data-s={t.status}>{STATUS_LABEL[t.status]}</span>
                        <span className="ao-rep-reg" role="img" aria-label={`${t.month_reported} of ${t.month_expected} working days reported this month`}>
                          {t.register.map((d, i) => (
                            <i key={i} data-s={d} data-today={i === t.register.length - 1 || undefined} title={`${i + 1} ${new Date(`${rs.date}T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}: ${CELL_LABEL[d]}`} />
                          ))}
                        </span>
                        <span className="ao-rep-count">{t.month_reported}/{t.month_expected} days</span>
                      </Link>
                    </li>
                  ))}
              </ul>
              <p className="ao-rep-key" aria-hidden="true">
                <span><i data-s="submitted" />Report sent</span>
                <span><i data-s="missing" />No report</span>
                <span><i data-s="leave" />On leave</span>
                <span><i data-s="off" />Not a working day</span>
                <span><i data-s="off" data-today />Today</span>
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
