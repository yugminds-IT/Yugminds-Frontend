"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Modal from "@/components/portal/Modal";
import { Pager } from "@/components/portal/notifications";
import { useToast } from "@/components/ui/toast";
import { erpApi, type VendorPayment } from "@/lib/api/erp.api";
import { VendorPayModal } from "@/components/erp/purchase";
import { Empty, ErpHero, Field, Loading, date, downloadCsv, errorText, money, useCan } from "@/components/erp/ui";

const BUCKETS = [
  { key: "notDue", label: "Not due" },
  { key: "d0_30", label: "1–30 days" },
  { key: "d31_60", label: "31–60" },
  { key: "d61_90", label: "61–90" },
  { key: "d90plus", label: "90+" },
] as const;

export default function PayablesPage() {
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const [paying, setPaying] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<VendorPayment | null>(null);
  const [reason, setReason] = useState("");
  const ageing = useQuery({ queryKey: ["erp", "payables"], queryFn: erpApi.payables });
  const pays = useQuery({ queryKey: ["erp", "vendor-payments", page], queryFn: () => erpApi.vendorPayments.list({ page }), placeholderData: keepPreviousData });
  const reverse = useMutation({
    mutationFn: () => erpApi.vendorPayments.reverse(target!.id, reason.trim()),
    onSuccess: () => {
      toast.success("Payment reversed.");
      setTarget(null);
      setReason("");
      void qc.invalidateQueries({ queryKey: ["erp"] });
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const t = ageing.data?.totals;

  return (
    <>
      <ErpHero title="Payables" sub="What you owe vendors, aged by due date, and every payment made to them.">
        {can("payables.pay") ? (
          <button className="sd-btn sd-btn--amber" onClick={() => setPaying("")}>
            Pay vendor
          </button>
        ) : null}
        {ageing.data?.vendors.length ? (
          <button
            className="sd-btn sd-btn--ghost-dark"
            onClick={() =>
              downloadCsv(
                "payables.csv",
                ageing.data.vendors.map((v) => ({ Vendor: v.name, Outstanding: v.outstanding, Overdue: v.overdue, ...Object.fromEntries(BUCKETS.map((b) => [b.label, v[b.key]])), Advance: v.advance })),
              )
            }
          >
            Download CSV
          </button>
        ) : null}
      </ErpHero>
      <div className="sd-ledger">
        <div>
          <span className="sd-l">You owe</span>
          <span className="sd-n">{t ? money(t.outstanding) : "…"}</span>
        </div>
        <div>
          <span className="sd-l">Overdue</span>
          <span className="sd-n" style={{ color: t && Number(t.overdue) > 0 ? "var(--sd-late)" : undefined }}>
            {t ? money(t.overdue) : "…"}
          </span>
        </div>
        <div>
          <span className="sd-l">Due later</span>
          <span className="sd-n">{t ? money(t.notDue) : "…"}</span>
        </div>
        <div>
          <span className="sd-l">Advances paid</span>
          <span className="sd-n">{t ? money(t.advance) : "…"}</span>
        </div>
      </div>
      <section className="sd-panel">
        <div className="sd-panel-head">
          <h2>By vendor</h2>
        </div>
        {ageing.isLoading ? (
          <Loading />
        ) : !ageing.data?.vendors.length ? (
          <Empty title="Nothing owed" />
        ) : (
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Vendor</th>
                  <th className="r">Outstanding</th>
                  {BUCKETS.map((b) => (
                    <th key={b.key} className="r">
                      {b.label}
                    </th>
                  ))}
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {ageing.data.vendors.map((v) => (
                  <tr key={v.vendorId}>
                    <td>
                      {v.name}
                      <br />
                      <small>{v.openBills} open bills</small>
                    </td>
                    <td className="r">
                      <strong>{money(v.outstanding)}</strong>
                    </td>
                    {BUCKETS.map((b) => (
                      <td key={b.key} className="r">
                        {Number(v[b.key]) ? money(v[b.key]) : "-"}
                      </td>
                    ))}
                    <td className="r">
                      {can("payables.pay") && Number(v.outstanding) > 0 ? (
                        <button className="sd-btn sd-btn--line" style={{ minHeight: "2rem", padding: "0.3rem 0.8rem" }} onClick={() => setPaying(v.vendorId)}>
                          Pay
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="sd-panel">
        <div className="sd-panel-head">
          <h2>Payments made</h2>
        </div>
        {pays.isLoading ? (
          <Loading />
        ) : !pays.data?.items.length ? (
          <Empty title="No payments yet" />
        ) : (
          <>
            <div className="erp-table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Payment</th>
                    <th>Vendor</th>
                    <th>Paid</th>
                    <th>Bill</th>
                    <th className="r">Amount</th>
                    <th className="r">TDS</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {pays.data.items.map((p) => (
                    <tr key={p.id} data-reversed={!!p.reversedBy} data-off={!!p.reversesId}>
                      <td>
                        {p.number}
                        <br />
                        <small>
                          {p.mode} {p.reference ?? ""}
                        </small>
                      </td>
                      <td>{p.vendor.name}</td>
                      <td>{date(p.paidOn)}</td>
                      <td>{p.bill?.billNumber ?? <small>{p.reversesId ? p.notes : "Advance"}</small>}</td>
                      <td className="r">{money(p.amount)}</td>
                      <td className="r">{Number(p.tds) ? money(p.tds) : "-"}</td>
                      <td className="r">
                        {!p.reversesId && !p.reversedBy && can("payables.pay") ? (
                          <button className="sd-btn sd-btn--line" style={{ minHeight: "2rem", padding: "0.3rem 0.8rem" }} onClick={() => setTarget(p)}>
                            Reverse
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager offset={(pays.data.page - 1) * pays.data.pageSize} count={pays.data.items.length} total={pays.data.total} pageSize={pays.data.pageSize} busy={pays.isFetching} onPrev={() => setPage((x) => Math.max(1, x - 1))} onNext={() => setPage((x) => x + 1)} noun="payments" />
          </>
        )}
      </section>
      {paying !== null ? <VendorPayModal onClose={() => setPaying(null)} vendorId={paying || undefined} /> : null}
      <Modal
        open={!!target}
        onClose={() => setTarget(null)}
        title={`Reverse ${target?.number ?? ""}?`}
        subtitle="For a payment that bounced or was recorded wrongly. The bill becomes unpaid again."
        footer={
          <>
            <button className="sd-btn sd-btn--line" onClick={() => setTarget(null)}>
              Keep it
            </button>
            <button className="sd-btn sd-btn--danger" disabled={reason.trim().length < 3 || reverse.isPending} onClick={() => reverse.mutate()}>
              Reverse
            </button>
          </>
        }
      >
        <Field label="Reason">
          <textarea className="sd-field" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Modal>
    </>
  );
}
