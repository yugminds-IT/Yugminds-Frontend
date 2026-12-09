"use client";

import Link from "next/link";
import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import Modal from "@/components/portal/Modal";
import { Pager } from "@/components/portal/notifications";
import { useToast } from "@/components/ui/toast";
import { erpApi, type Expense, type ExpenseStatus } from "@/lib/api/erp.api";
import { ExpenseModal } from "@/components/erp/ops";
import { Empty, ErpHero, Field, Loading, SubTabs, date, errorText, money, openBlob, titleCase, todayIso, useCan, useErpMe } from "@/components/erp/ui";

const TONE: Record<ExpenseStatus, string | undefined> = { SUBMITTED: "out", APPROVED: "in", REJECTED: "bad", REIMBURSED: undefined };
type Tab = "" | ExpenseStatus;

export default function ExpensesPage() {
  const can = useCan();
  const me = useErpMe();
  const toast = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("SUBMITTED");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<null | { kind: "new" } | { kind: "edit" | "reject" | "reimburse"; e: Expense }>(null);
  const [reason, setReason] = useState("");
  const [paidOn, setPaidOn] = useState(todayIso());
  const q = useQuery({
    queryKey: ["erp", "expenses", tab, page],
    queryFn: () => erpApi.expenses.list({ status: tab || undefined, page }),
    placeholderData: keepPreviousData,
  });
  const done = (msg: string) => () => {
    toast.success(msg);
    setDialog(null);
    setReason("");
    void qc.invalidateQueries({ queryKey: ["erp"] });
  };
  const approve = useMutation({ mutationFn: (id: string) => erpApi.expenses.decide(id, "APPROVE"), onSuccess: done("Approved."), onError: (e) => toast.error(errorText(e)) });
  const reject = useMutation({
    mutationFn: (id: string) => erpApi.expenses.decide(id, "REJECT", reason.trim()),
    onSuccess: done("Rejected."),
    onError: (e) => toast.error(errorText(e)),
  });
  const reimburse = useMutation({
    mutationFn: (id: string) => erpApi.expenses.reimburse(id, { reimbursedOn: paidOn, reference: reason.trim() || undefined }),
    onSuccess: done("Marked reimbursed."),
    onError: (e) => toast.error(errorText(e)),
  });
  const receipt = useMutation({ mutationFn: erpApi.expenses.receipt, onSuccess: openBlob, onError: (e) => toast.error(errorText(e, "Receipt not available.")) });
  const by = q.data?.byStatus ?? {};
  const mine = (e: Expense) => e.submitterLmsUserId === me.data?.lmsUserId;

  return (
    <>
      <ErpHero title="Expenses" sub="Claims go to an approver; staff who paid out of pocket are reimbursed after approval. Decided claims can't be changed.">
        {can("expenses.submit") ? (
          <button className="sd-btn sd-btn--amber" onClick={() => setDialog({ kind: "new" })}>
            <Plus aria-hidden /> Submit expense
          </button>
        ) : null}
      </ErpHero>
      <SubTabs<Tab>
        value={tab}
        onChange={(v) => {
          setTab(v);
          setPage(1);
        }}
        tabs={[
          { id: "SUBMITTED", label: "Awaiting decision" },
          { id: "APPROVED", label: "Approved" },
          { id: "REIMBURSED", label: "Reimbursed" },
          { id: "REJECTED", label: "Rejected" },
          { id: "", label: "All" },
        ]}
      />
      <section className="sd-panel">
        {tab && by[tab] ? (
          <p className="erp-muted" style={{ marginBottom: "0.75rem" }}>
            {by[tab]!.count} claims, {money(by[tab]!.amount)}.
          </p>
        ) : null}
        {q.isLoading ? (
          <Loading />
        ) : q.isError ? (
          <Empty title="Did not load">{errorText(q.error)}</Empty>
        ) : !q.data?.items.length ? (
          <Empty title="Nothing here" />
        ) : (
          <>
            <div className="erp-table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Expense</th>
                    <th>Spent</th>
                    <th>For</th>
                    <th className="r">Amount</th>
                    <th>Status</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {q.data.items.map((e) => (
                    <tr key={e.id} data-off={e.status === "REJECTED"}>
                      <td>
                        {e.description}
                        <br />
                        <small>
                          {e.number}, {titleCase(e.category)}, by {e.submitterEmail}
                          {e.paidByStaff && e.staff ? `, paid by ${e.staff.name}` : ""}
                        </small>
                      </td>
                      <td>{date(e.spentOn)}</td>
                      <td>
                        {e.event ? <Link href={`/lms/admin/erp/events/${e.event.id}`}>{e.event.code}</Link> : null}
                        {e.erpSchool ? <div>{e.erpSchool.name}</div> : null}
                        {e.vendor ? <small>{e.vendor.name}</small> : null}
                        {!e.event && !e.erpSchool && !e.vendor ? <small>General</small> : null}
                      </td>
                      <td className="r">
                        {money(e.amount)}
                        {Number(e.gstAmount) ? (
                          <>
                            <br />
                            <small>GST {money(e.gstAmount)}</small>
                          </>
                        ) : null}
                      </td>
                      <td>
                        <span className="erp-pill" data-tone={TONE[e.status]}>
                          {titleCase(e.status)}
                        </span>
                        {e.rejectReason ? <small> {e.rejectReason}</small> : null}
                        {e.reimbursementRef ? <small> {e.reimbursementRef}</small> : null}
                      </td>
                      <td className="r">
                        <div className="erp-row-acts">
                          {e.receiptKey ? (
                            <button className="sd-btn sd-btn--line" onClick={() => receipt.mutate(e.id)}>
                              Receipt
                            </button>
                          ) : null}
                          {e.status === "SUBMITTED" && (mine(e) || can("expenses.approve")) ? (
                            <button className="sd-btn sd-btn--line" onClick={() => setDialog({ kind: "edit", e })}>
                              Edit
                            </button>
                          ) : null}
                          {e.status === "SUBMITTED" && can("expenses.approve") && (!mine(e) || me.data?.role === "OWNER") ? (
                            <>
                              <button className="sd-btn sd-btn--ink" onClick={() => approve.mutate(e.id)} disabled={approve.isPending}>
                                Approve
                              </button>
                              <button className="sd-btn sd-btn--line" onClick={() => setDialog({ kind: "reject", e })}>
                                Reject
                              </button>
                            </>
                          ) : null}
                          {e.status === "APPROVED" && e.paidByStaff && can("payables.pay") ? (
                            <button className="sd-btn sd-btn--ink" onClick={() => setDialog({ kind: "reimburse", e })}>
                              Reimburse
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager offset={(q.data.page - 1) * q.data.pageSize} count={q.data.items.length} total={q.data.total} pageSize={q.data.pageSize} busy={q.isFetching} onPrev={() => setPage((x) => Math.max(1, x - 1))} onNext={() => setPage((x) => x + 1)} noun="expenses" />
          </>
        )}
      </section>

      {dialog?.kind === "new" ? <ExpenseModal onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === "edit" ? <ExpenseModal expense={dialog.e} onClose={() => setDialog(null)} /> : null}
      <Modal
        open={dialog?.kind === "reject"}
        onClose={() => setDialog(null)}
        title="Reject this expense?"
        footer={
          <>
            <button className="sd-btn sd-btn--line" onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button className="sd-btn sd-btn--danger" disabled={!reason.trim() || reject.isPending} onClick={() => dialog && "e" in dialog && reject.mutate(dialog.e.id)}>
              Reject
            </button>
          </>
        }
      >
        <Field label="Reason (shown to the person who submitted it)">
          <textarea className="sd-field" rows={2} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Modal>
      <Modal
        open={dialog?.kind === "reimburse"}
        onClose={() => setDialog(null)}
        title="Mark as reimbursed"
        subtitle={dialog && "e" in dialog ? `${money(dialog.e.amount)} to ${dialog.e.staff?.name ?? "the staff member"}` : undefined}
        footer={
          <>
            <button className="sd-btn sd-btn--line" onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button className="sd-btn sd-btn--ink" disabled={reimburse.isPending} onClick={() => dialog && "e" in dialog && reimburse.mutate(dialog.e.id)}>
              Mark reimbursed
            </button>
          </>
        }
      >
        <div className="erp-form">
          <Field label="Paid on">
            <input className="sd-field" type="date" value={paidOn} max={todayIso()} onChange={(e) => setPaidOn(e.target.value)} />
          </Field>
          <Field label="Reference" hint="UPI or bank reference.">
            <input className="sd-field" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </>
  );
}
