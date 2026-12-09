"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Award, BookOpen, CalendarDays, KeyRound, Plus, Receipt, Ticket, UserX } from "lucide-react";
import { academy, formatINR, isOfflineOrder, type CourseRow, type LearnerDetail, type OneTimeLogin } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { DashboardPage, EmptyState, OneTimeLoginNotice, Panel, StatusBadge } from "@/components/academy/ui";
import { whenLabel } from "@/components/academy/SlotPicker";
import { OfflinePaymentDialog } from "@/components/academy/OfflinePaymentDialog";
import { Button } from "@/components/ui/button";
import { confirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NumberField } from "@/components/ui/number-field";
import { Input } from "@/components/ui/input";

const date = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { dateStyle: "medium" });

export default function LearnerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<LearnerDetail | null>(null);
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [error, setError] = useState("");
  const [login, setLogin] = useState<OneTimeLogin | null>(null);
  const [giving, setGiving] = useState(false);
  const [courseId, setCourseId] = useState("");
  const [crediting, setCrediting] = useState(false);
  const [credit, setCredit] = useState({ count: 1, minutes: 60 });
  const [paying, setPaying] = useState(false);

  const load = useCallback(() => {
    academy.admin.learner(id).then(setData).catch((e) => setError(errorText(e)));
  }, [id]);
  useEffect(() => {
    load();
    academy.admin.courses().then(setCourses).catch(() => {});
  }, [load]);

  // Every action: run, reload, show the error in one place.
  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    try {
      await fn();
      load();
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    }
  };

  if (!data) {
    return (
      <DashboardPage title="Learner">
        {error ? <p className="ac-d-note" data-tone="error">{error}</p> : <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />}
      </DashboardPage>
    );
  }

  const { account: a } = data;
  const owned = new Set(data.courses.map((c) => c.id));
  const certFor = new Map(data.certificates.map((c) => [c.courseId, c.shortId]));
  const creditsLeft = data.credits.reduce((n, c) => n + c.remaining, 0);
  const orderAmount = new Map(data.orders.map((o) => [o.id, o.amountInPaise]));
  const howOwned = (c: (typeof data.courses)[number]) =>
    c.source === "GRANT" ? "Given free" : c.orderId && orderAmount.get(c.orderId) === 0 ? "Claimed free" : "Bought";

  const resetPassword = async () => {
    if (await confirmDialog({ title: `Reset ${a.fullName}'s password?`, description: "They get a one-time password and must choose a new one at sign-in. Their devices are signed out.", confirmText: "Reset password" })) {
      await run(async () => setLogin(await academy.admin.resetPassword(a.id)));
    }
  };

  const toggleActive = async () => {
    if (a.isActive && !(await confirmDialog({ title: `Disable ${a.fullName}?`, description: "They are signed out and can't sign in until you enable the account again.", confirmText: "Disable", variant: "danger" }))) return;
    await run(() => academy.admin.setActive(a.id, !a.isActive));
  };

  const revoke = async (courseIdToRevoke: string, title: string) => {
    if (await confirmDialog({ title: `Remove ${title}?`, description: "The learner loses access. Their progress is kept if you give it back later.", confirmText: "Remove access", variant: "danger" })) {
      await run(() => academy.admin.revokeCourse(a.id, courseIdToRevoke));
    }
  };

  const certify = async (courseIdToCertify: string, title: string) => {
    if (await confirmDialog({ title: `Issue a certificate for ${title}?`, description: "Use this when the learner finished the course another way. It marks the course complete.", confirmText: "Issue certificate" })) {
      await run(() => academy.admin.issueCertificate(a.id, courseIdToCertify));
    }
  };

  return (
    <DashboardPage
      title={a.fullName}
      subtitle={
        <>
          {a.email}
          {a.phone ? `, ${a.phone}` : ""}
          {a.parentName ? `. Parent: ${a.parentName}` : ""}
          {". "}Joined {date(a.createdAt)}
        </>
      }
      action={
        <>
          <StatusBadge status={a.isActive ? "ACTIVE" : "DISABLED"} />
          <Button variant="outline" onClick={resetPassword}><KeyRound /> Reset password</Button>
          <Button variant="outline" onClick={toggleActive}><UserX /> {a.isActive ? "Disable" : "Enable"}</Button>
        </>
      }
    >
      <p className="mb-4 text-sm"><Link href="/academy/admin/learners" className="underline">All learners</Link></p>
      {error && <p className="ac-d-note mb-4" data-tone="error">{error}</p>}
      <OneTimeLoginNotice login={login} who="the learner" />

      <div className="ac-d-grid">
        <Panel
          title="Courses"
          action={<Button size="sm" className="bg-ac-brand" onClick={() => { setCourseId(""); setGiving(true); }}><Plus /> Give a course</Button>}
        >
          {data.courses.length === 0 ? (
            <EmptyState icon={BookOpen} title="No courses yet" text="Give one for free, or record an offline payment." />
          ) : (
            <div className="ac-d-rows">
              {data.courses.map((c) => {
                const cert = certFor.get(c.id);
                return (
                  <div key={c.id} className="ac-d-row" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
                    <div>
                      <b>{c.title}</b>
                      <small>
                        {howOwned(c)}. {c.completedLessons} of {c.totalLessons} lessons
                        {c.completedAt ? `, completed ${date(c.completedAt)}` : ""}
                      </small>
                      <div className="ac-d-bar" role="progressbar" aria-valuenow={c.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${c.title} progress`}>
                        <i style={{ "--p": `${c.progress}%` } as React.CSSProperties} />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {cert ? (
                        <Link href={`/academy/verify/${cert}`} target="_blank" className="ac-d-pill" data-tone="good"><Award size={14} /> {cert}</Link>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => certify(c.id, c.title)}>Issue certificate</Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => revoke(c.id, c.title)}>Remove</Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <div className="ac-d-grid ac-d-grid--two">
          <Panel
            title={`Class credits (${creditsLeft} left)`}
            action={<Button size="sm" variant="outline" onClick={() => setCrediting(true)}><Ticket /> Give credits</Button>}
          >
            {data.credits.length === 0 ? (
              <p className="text-sm text-muted-foreground">No 1:1 class credits. They come with a class pack, or you can give some.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {data.credits.map((c) => (
                  <li key={c.id}>{c.remaining} of {c.total} left, {c.minutes}-minute classes</li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Certificates">
            {data.certificates.length === 0 ? (
              <p className="text-sm text-muted-foreground">None yet. Certificates are issued when every lesson is done.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {data.certificates.map((c) => (
                  <li key={c.shortId}>
                    <Link href={`/academy/verify/${c.shortId}`} target="_blank" className="font-semibold underline">{c.courseTitle}</Link>, {date(c.issuedAt)}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <Panel title="1:1 classes" action={<Link href="/academy/admin/bookings" className="text-sm font-semibold underline">Schedule</Link>}>
          {data.bookings.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No classes yet" />
          ) : (
            <div className="ac-d-rows">
              {data.bookings.map((b) => (
                <div key={b.id} className="ac-d-row" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
                  <div>
                    <b>{whenLabel(b.startsAt)}</b>
                    <small>With {b.tutorName}{b.summary ? `. ${b.summary}` : ""}</small>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel title="Orders" action={<Button size="sm" variant="outline" onClick={() => setPaying(true)}><Receipt /> Record offline payment</Button>}>
          {data.orders.length === 0 ? (
            <p className="text-sm text-muted-foreground">No orders.</p>
          ) : (
            <div className="ac-d-rows">
              {data.orders.map((o) => (
                <div key={o.id} className="ac-d-row" style={{ gridTemplateColumns: "minmax(0, 1fr) auto auto" }}>
                  <div>
                    <b>{o.product.title}</b>
                    <small>{o.receiptNo}, {date(o.paidAt ?? o.createdAt)}{isOfflineOrder(o) ? `. Offline (${o.razorpayPaymentId ?? ""})` : ""}</small>
                  </div>
                  <span className="tabular-nums">{o.amountInPaise === 0 ? "Free" : formatINR(o.amountInPaise)}</span>
                  <StatusBadge status={o.status} />
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <Dialog open={giving} onOpenChange={setGiving}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Give a course for free</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{a.fullName} gets access without paying (scholarship, support case).</p>
          <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" aria-label="Course">
            <option value="">Pick a course</option>
            {courses.filter((c) => !owned.has(c.id)).map((c) => <option key={c.id} value={c.id}>{c.title}{c.isPublished ? "" : " (draft)"}</option>)}
          </select>
          <Button className="bg-ac-brand" disabled={!courseId} onClick={async () => { if (await run(() => academy.admin.grant(a.id, courseId))) setGiving(false); }}>Give access</Button>
        </DialogContent>
      </Dialog>

      <Dialog open={crediting} onOpenChange={setCrediting}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Give free class credits</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">For a trial, a make-up class or compensation. No order is created.</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="cr-count">Classes</Label><NumberField as={Input} id="cr-count" min={1} max={50} value={credit.count} onChange={(count) => setCredit((c) => ({ ...c, count }))} /></div>
            <div className="space-y-1.5"><Label htmlFor="cr-min">Minutes each</Label><NumberField as={Input} id="cr-min" min={15} max={240} value={credit.minutes} onChange={(minutes) => setCredit((c) => ({ ...c, minutes }))} /></div>
          </div>
          <Button className="bg-ac-brand" onClick={async () => { if (await run(() => academy.admin.grantCredits(a.id, credit.count, credit.minutes))) setCrediting(false); }}>Give credits</Button>
        </DialogContent>
      </Dialog>

      <OfflinePaymentDialog open={paying} onOpenChange={setPaying} learner={{ id: a.id, fullName: a.fullName }} onDone={load} />
    </DashboardPage>
  );
}
