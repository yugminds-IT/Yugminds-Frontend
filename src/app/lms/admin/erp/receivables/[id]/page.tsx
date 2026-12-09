"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { erpApi } from "@/lib/api/erp.api";
import PaymentModal from "@/components/erp/PaymentModal";
import { Empty, ErpHero, Field, Loading, date, downloadCsv, errorText, money, useCan } from "@/components/erp/ui";

const KIND: Record<string, string> = {
  invoice: "Invoice",
  "credit-note": "Credit note",
  payment: "Payment",
  "payment-reversal": "Payment reversed",
  tds: "TDS",
};

export default function StatementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const can = useCan();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [paying, setPaying] = useState(false);
  const q = useQuery({
    queryKey: ["erp", "statement", id, from, to],
    queryFn: () => erpApi.finance.statement(id, { from: from || undefined, to: to || undefined }),
  });
  const s = q.data;

  return (
    <>
      <ErpHero
        title={s ? `Statement: ${s.school.name}` : "Statement"}
        sub={s ? <>Balance due <strong>{money(s.closing)}</strong>{Number(s.closing) < 0 ? " (in the school's favour)" : ""}.</> : null}
      >
        {can("payments.record") ? (
          <button className="sd-btn sd-btn--amber" onClick={() => setPaying(true)}>
            Record payment
          </button>
        ) : null}
        {can("sales.invoice") ? (
          <Link className="sd-btn sd-btn--ghost-dark" href={`/lms/admin/erp/sales/new?kind=INVOICE&school=${id}`}>
            New invoice
          </Link>
        ) : null}
        {s?.entries.length ? (
          <button
            className="sd-btn sd-btn--ghost-dark"
            onClick={() =>
              downloadCsv(
                `statement-${s.school.name.replace(/[^A-Za-z0-9]+/g, "-")}.csv`,
                [
                  { Date: from || "", Type: "Opening balance", Number: "", Detail: "", Debit: "", Credit: "", Balance: s.opening },
                  ...s.entries.map((e) => ({ Date: e.date, Type: KIND[e.kind] ?? e.kind, Number: e.number, Detail: e.detail, Debit: e.debit, Credit: e.credit, Balance: e.balance })),
                ],
              )
            }
          >
            Download CSV
          </button>
        ) : null}
      </ErpHero>
      <section className="sd-panel">
        <div className="erp-form" style={{ marginBottom: "1rem", maxWidth: "30rem" }}>
          <Field label="From">
            <input className="sd-field" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To">
            <input className="sd-field" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
        </div>
        {q.isLoading ? (
          <Loading />
        ) : !s ? (
          <Empty title="Did not load">{errorText(q.error)}</Empty>
        ) : !s.entries.length ? (
          <Empty title="No entries in this period" />
        ) : (
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Entry</th>
                  <th className="r">Debit</th>
                  <th className="r">Credit</th>
                  <th className="r">Balance</th>
                </tr>
              </thead>
              <tbody>
                {from ? (
                  <tr>
                    <td>{date(from)}</td>
                    <td>Opening balance</td>
                    <td />
                    <td />
                    <td className="r">{money(s.opening)}</td>
                  </tr>
                ) : null}
                {s.entries.map((e, i) => (
                  <tr key={`${e.id}-${e.kind}-${i}`}>
                    <td>{date(e.date)}</td>
                    <td>
                      {e.kind === "invoice" || e.kind === "credit-note" ? (
                        <Link href={`/lms/admin/erp/sales/${e.id}`}>
                          {KIND[e.kind]} {e.number}
                        </Link>
                      ) : (
                        <>
                          {KIND[e.kind]} {e.number}
                        </>
                      )}
                      {e.detail ? <small> {e.detail}</small> : null}
                    </td>
                    <td className="r">{Number(e.debit) ? money(e.debit) : ""}</td>
                    <td className="r">{Number(e.credit) ? money(e.credit) : ""}</td>
                    <td className="r">{money(e.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {paying ? <PaymentModal onClose={() => setPaying(false)} schoolId={id} /> : null}
    </>
  );
}
