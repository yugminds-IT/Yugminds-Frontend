"use client";

import Link from "next/link";
import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import Modal from "@/components/portal/Modal";
import { Pager } from "@/components/portal/notifications";
import { useToast } from "@/components/ui/toast";
import { erpApi, type Payment } from "@/lib/api/erp.api";
import PaymentModal from "@/components/erp/PaymentModal";
import { Empty, ErpHero, Field, Loading, date, errorText, money, useCan } from "@/components/erp/ui";

export default function ErpPaymentsPage() {
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [recording, setRecording] = useState(false);
  const [target, setTarget] = useState<Payment | null>(null);
  const [reason, setReason] = useState("");
  const list = useQuery({
    queryKey: ["erp", "payments", page],
    queryFn: () => erpApi.payments.list({ page }),
    placeholderData: keepPreviousData,
  });
  const done = () => {
    void qc.invalidateQueries({ queryKey: ["erp"] });
  };
  const reverse = useMutation({
    mutationFn: () => erpApi.payments.reverse(target!.id, reason.trim()),
    onSuccess: () => {
      toast.success("Payment reversed.");
      setTarget(null);
      setReason("");
      done();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const apply = useMutation({
    mutationFn: (id: string) => erpApi.payments.allocate(id, { autoAllocate: true }),
    onSuccess: () => {
      toast.success("Applied to the oldest unpaid invoices.");
      done();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  return (
    <>
      <ErpHero title="Payments" sub="Money received from schools, and which invoices it settled. TDS deducted by the school counts towards the invoice.">
        {can("payments.record") ? (
          <button className="sd-btn sd-btn--amber" onClick={() => setRecording(true)}>
            <Plus aria-hidden /> Record payment
          </button>
        ) : null}
      </ErpHero>
      <section className="sd-panel">
        {list.isLoading ? (
          <Loading />
        ) : list.isError ? (
          <Empty title="Did not load">{errorText(list.error)}</Empty>
        ) : !list.data?.items.length ? (
          <Empty title="No payments yet" />
        ) : (
          <>
            <div className="erp-table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Receipt</th>
                    <th>School</th>
                    <th>Received</th>
                    <th className="r">Amount</th>
                    <th className="r">TDS</th>
                    <th>Settled</th>
                    <th className="r">Advance left</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((p) => {
                    const reversed = !!p.reversedBy;
                    const isReversal = !!p.reversesId;
                    return (
                      <tr key={p.id} data-reversed={reversed} data-off={isReversal}>
                        <td>
                          {p.number}
                          <br />
                          <small>
                            {p.mode} {p.reference ?? ""}
                          </small>
                        </td>
                        <td>
                          <Link href={`/lms/admin/erp/receivables/${p.erpSchool.id}`}>{p.erpSchool.name}</Link>
                        </td>
                        <td>{date(p.receivedOn)}</td>
                        <td className="r">{money(p.amount)}</td>
                        <td className="r">{Number(p.tds) ? money(p.tds) : "-"}</td>
                        <td>
                          {p.allocations.length
                            ? p.allocations.map((a) => (
                                <div key={a.id}>
                                  <Link href={`/lms/admin/erp/sales/${a.invoice.id}`}>{a.invoice.number}</Link> <small>{money(a.amount)}</small>
                                </div>
                              ))
                            : <small>{isReversal ? p.notes : "Not applied"}</small>}
                        </td>
                        <td className="r">{Number(p.unallocated) && !isReversal && !reversed ? money(p.unallocated) : "-"}</td>
                        <td className="r">
                          <div className="erp-row-acts">
                            {!isReversal && !reversed && Number(p.unallocated) > 0 && can("payments.record") ? (
                              <button className="sd-btn sd-btn--line" onClick={() => apply.mutate(p.id)} disabled={apply.isPending}>
                                Apply
                              </button>
                            ) : null}
                            {!isReversal && !reversed && can("payments.reverse") ? (
                              <button className="sd-btn sd-btn--line" onClick={() => setTarget(p)}>
                                Reverse
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager
              offset={(list.data.page - 1) * list.data.pageSize}
              count={list.data.items.length}
              total={list.data.total}
              pageSize={list.data.pageSize}
              busy={list.isFetching}
              onPrev={() => setPage((x) => Math.max(1, x - 1))}
              onNext={() => setPage((x) => x + 1)}
              noun="payments"
            />
          </>
        )}
      </section>

      {recording ? <PaymentModal onClose={() => setRecording(false)} /> : null}
      <Modal
        open={!!target}
        onClose={() => setTarget(null)}
        title={`Reverse ${target?.number ?? ""}?`}
        subtitle="For a bounced cheque or a payment recorded against the wrong school. The invoices it settled become unpaid again."
        footer={
          <>
            <button className="sd-btn sd-btn--line" onClick={() => setTarget(null)}>
              Keep it
            </button>
            <button className="sd-btn sd-btn--danger" disabled={reason.trim().length < 3 || reverse.isPending} onClick={() => reverse.mutate()}>
              Reverse payment
            </button>
          </>
        }
      >
        <Field label="Reason">
          <textarea className="sd-field" rows={2} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Modal>
    </>
  );
}
