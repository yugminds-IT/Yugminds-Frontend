"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Modal from "@/components/portal/Modal";
import { useToast } from "@/components/ui/toast";
import { erpApi, type InstalmentState } from "@/lib/api/erp.api";
import { Empty, ErpHero, Field, Loading, date, errorText, money, titleCase, todayIso, useCan } from "@/components/erp/ui";

const STATE: Record<InstalmentState, string> = {
  NOT_BILLED: "Not billed", DRAFT: "Draft invoice", ISSUED: "Issued", PART_PAID: "Part paid", PAID: "Paid", CANCELLED: "Invoice cancelled",
};

export default function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["erp", "contracts", id], queryFn: () => erpApi.contracts.get(id) });
  const [revising, setRevising] = useState(false);
  const [rev, setRev] = useState({ delta: "", dueDate: todayIso(), note: "" });
  const [adding, setAdding] = useState(false);
  const [pay, setPay] = useState({ label: "", dueDate: todayIso(), amount: "" });
  const done = () => void qc.invalidateQueries({ queryKey: ["erp", "contracts"] });
  const fail = (e: unknown) => toast.error(errorText(e));
  const activate = useMutation({ mutationFn: () => erpApi.contracts.activate(id), onSuccess: () => { toast.success("Contract activated."); done(); }, onError: fail });
  const invoice = useMutation({ mutationFn: (iid: string) => erpApi.contracts.invoice(iid), onSuccess: () => { toast.success("Draft invoice created."); done(); }, onError: fail });
  const add = useMutation({
    mutationFn: () => erpApi.contracts.addInstalment(id, { label: pay.label.trim(), dueDate: pay.dueDate, amount: Number(pay.amount) }),
    onSuccess: () => { toast.success("Payment added."); setAdding(false); setPay({ label: "", dueDate: todayIso(), amount: "" }); done(); },
    onError: fail,
  });
  const cancel = useMutation({ mutationFn: (reason: string) => erpApi.contracts.cancel(id, reason), onSuccess: () => { toast.success("Contract cancelled."); done(); }, onError: fail });
  const revise = useMutation({
    mutationFn: () => erpApi.contracts.revise(id, { deltaStudents: Number(rev.delta), dueDate: Number(rev.delta) > 0 ? rev.dueDate : undefined, note: rev.note.trim() || undefined }),
    onSuccess: () => { toast.success("Contract revised."); setRevising(false); setRev({ delta: "", dueDate: todayIso(), note: "" }); done(); },
    onError: fail,
  });

  const c = q.data;
  if (q.isLoading) return <Loading />;
  if (!c) return <Empty title="Did not load">{errorText(q.error)}</Empty>;
  const s = c.summary;
  const manage = can("contracts.manage");
  const d = Number(rev.delta);

  return (
    <>
      <ErpHero title={`${c.erpSchool.name} — ${c.name} ${c.academicYear}`} sub={`${titleCase(c.status)} · ${c.students} students × ${money(c.ratePerStudent)} + ${Number(c.gstRate)}% GST`}>
        {manage && c.status === "DRAFT" ? (
          <>
            <Link className="sd-btn sd-btn--ghost-dark" href={`/lms/admin/erp/contracts/${id}/edit`}>Edit</Link>
            <button className="sd-btn sd-btn--ghost-dark" disabled={activate.isPending} onClick={() => activate.mutate()}>Activate</button>
          </>
        ) : null}
        {manage && c.status === "ACTIVE" && Number(c.summary.unscheduled) > 0 ? <button className="sd-btn sd-btn--ghost-dark" onClick={() => setAdding(true)}>Add payment</button> : null}
        {manage && c.status === "ACTIVE" ? <button className="sd-btn sd-btn--ghost-dark" onClick={() => setRevising(true)}>Change students</button> : null}
        {manage && (c.status === "DRAFT" || c.status === "ACTIVE") ? (
          <button className="sd-btn sd-btn--ghost-dark" onClick={() => { const r = window.prompt("Reason for cancelling this contract?"); if (r && r.trim().length >= 3) cancel.mutate(r.trim()); }}>Cancel contract</button>
        ) : null}
      </ErpHero>
      <div className="sd-ledger">
        <div><span className="sd-l">Contract (excl. GST)</span><span className="sd-n">{money(s.contracted)}</span></div>
        {Number(s.unscheduled) > 0 ? <div><span className="sd-l">Unscheduled (excl. GST)</span><span className="sd-n">{money(s.unscheduled)}</span></div> : null}
        <div><span className="sd-l">Still to bill (excl. GST)</span><span className="sd-n">{money(s.toBill)}</span></div>
        <div><span className="sd-l">Billed (incl. GST)</span><span className="sd-n">{money(s.billed)}</span></div>
        <div><span className="sd-l">Collected</span><span className="sd-n">{money(s.collected)}</span></div>
        <div><span className="sd-l">Outstanding</span><span className="sd-n" style={{ color: Number(s.overdue) > 0 ? "var(--sd-late)" : undefined }}>{money(s.outstanding)}</span></div>
      </div>
      {c.students !== s.lmsStudents ? <p className="sd-status" style={{ margin: "0 0 1rem" }}>Contract covers {c.students} students; {s.lmsStudents} are enrolled in the LMS.</p> : null}

      <section className="sd-panel">
        <div className="sd-panel-head"><h2>Instalments</h2></div>
        <div className="erp-table-wrap">
          <table className="erp-table">
            <thead><tr><th>#</th><th>Instalment</th><th>Due</th><th className="r">Amount (excl. GST)</th><th>Status</th><th className="r">Paid</th><th /></tr></thead>
            <tbody>
              {c.instalments.map((i) => (
                <tr key={i.id}>
                  <td>{i.seq}</td>
                  <td>{i.label}</td>
                  <td>{date(i.dueDate)}</td>
                  <td className="r">{money(i.amount)}</td>
                  <td>{STATE[i.state]}</td>
                  <td className="r">{i.paid ? money(i.paid) : "-"}</td>
                  <td className="r">
                    {i.invoiceId && i.state !== "CANCELLED" ? (
                      <Link href={`/lms/admin/erp/sales/${i.invoiceId}`}>{i.invoiceNumber ?? "Open draft"}</Link>
                    ) : manage && c.status === "ACTIVE" ? (
                      <button className="sd-btn sd-btn--line" disabled={invoice.isPending} onClick={() => invoice.mutate(i.id)}>Generate invoice</button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {c.revisions.length ? (
        <section className="sd-panel">
          <div className="sd-panel-head"><h2>Revisions</h2></div>
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead><tr><th>Date</th><th className="r">Students</th><th className="r">Rate</th><th>Note</th></tr></thead>
              <tbody>
                {c.revisions.map((r) => (
                  <tr key={r.id}><td>{date(r.date)}</td><td className="r">{r.deltaStudents > 0 ? "+" : ""}{r.deltaStudents}</td><td className="r">{money(r.ratePerStudent)}</td><td>{r.note ?? ""}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {adding ? (
        <Modal
          open
          onClose={() => setAdding(false)}
          title="Add payment"
          subtitle={`Up to ${money(c.summary.unscheduled)} (before GST) is not yet scheduled.`}
          footer={
            <>
              <button className="sd-btn sd-btn--line" onClick={() => setAdding(false)}>Cancel</button>
              <button className="sd-btn sd-btn--ink" disabled={!pay.label.trim() || !pay.dueDate || !(Number(pay.amount) > 0) || Number(pay.amount) > Number(c.summary.unscheduled) || add.isPending} onClick={() => add.mutate()}>{add.isPending ? "Saving…" : "Add"}</button>
            </>
          }
        >
          <div className="erp-form">
            <Field label="Label"><input className="sd-field" value={pay.label} onChange={(e) => setPay((p) => ({ ...p, label: e.target.value }))} maxLength={80} /></Field>
            <Field label="Due date"><input className="sd-field" type="date" value={pay.dueDate} onChange={(e) => setPay((p) => ({ ...p, dueDate: e.target.value }))} /></Field>
            <Field label="Amount (before GST)"><input className="sd-field" type="number" min={0} step="0.01" value={pay.amount} onChange={(e) => setPay((p) => ({ ...p, amount: e.target.value }))} inputMode="decimal" /></Field>
          </div>
        </Modal>
      ) : null}

      {revising ? (
        <Modal
          open
          onClose={() => setRevising(false)}
          title="Change students"
          subtitle="Added students are billed as a new instalment at the contract rate. Removed students come off unbilled instalments."
          footer={
            <>
              <button className="sd-btn sd-btn--line" onClick={() => setRevising(false)}>Cancel</button>
              <button className="sd-btn sd-btn--ink" disabled={!d || !Number.isInteger(d) || revise.isPending} onClick={() => revise.mutate()}>{revise.isPending ? "Saving…" : "Apply"}</button>
            </>
          }
        >
          <div className="erp-form">
            <Field label="Change in students (+/−)" hint={d ? `${d > 0 ? "Adds" : "Removes"} ${money(Math.abs(d) * Number(c.ratePerStudent))} before GST.` : undefined}>
              <input className="sd-field" type="number" value={rev.delta} onChange={(e) => setRev((p) => ({ ...p, delta: e.target.value }))} inputMode="numeric" />
            </Field>
            {d > 0 ? (
              <Field label="Due date of extra instalment"><input className="sd-field" type="date" value={rev.dueDate} onChange={(e) => setRev((p) => ({ ...p, dueDate: e.target.value }))} /></Field>
            ) : null}
            <div className="erp-wide"><Field label="Note"><input className="sd-field" value={rev.note} onChange={(e) => setRev((p) => ({ ...p, note: e.target.value }))} maxLength={500} /></Field></div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
