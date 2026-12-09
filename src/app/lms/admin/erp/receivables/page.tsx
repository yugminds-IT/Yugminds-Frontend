"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { erpApi } from "@/lib/api/erp.api";
import { Empty, ErpHero, Loading, downloadCsv, errorText, money } from "@/components/erp/ui";

const BUCKETS = [
  { key: "notDue", label: "Not due" },
  { key: "d0_30", label: "1–30 days" },
  { key: "d31_60", label: "31–60" },
  { key: "d61_90", label: "61–90" },
  { key: "d90plus", label: "90+" },
] as const;

export default function ErpReceivablesPage() {
  const q = useQuery({ queryKey: ["erp", "outstanding"], queryFn: erpApi.finance.outstanding });
  const t = q.data?.totals;

  return (
    <>
      <ErpHero title="Receivables" sub="What each school owes, aged by how far past due it is. Advances are payments not yet applied to an invoice.">
        {q.data?.schools.length ? (
          <button
            className="sd-btn sd-btn--ghost-dark"
            onClick={() =>
              downloadCsv(
                "receivables.csv",
                q.data.schools.map((s) => ({
                  School: s.name,
                  Outstanding: s.outstanding,
                  Overdue: s.overdue,
                  ...Object.fromEntries(BUCKETS.map((b) => [b.label, s[b.key]])),
                  Advance: s.unallocated,
                  "Open invoices": s.openInvoices,
                })),
              )
            }
          >
            Download CSV
          </button>
        ) : null}
      </ErpHero>
      <div className="sd-ledger">
        <div>
          <span className="sd-l">Outstanding</span>
          <span className="sd-n">{t ? money(t.outstanding) : "…"}</span>
        </div>
        <div>
          <span className="sd-l">Overdue</span>
          <span className="sd-n" style={{ color: t && Number(t.overdue) > 0 ? "var(--sd-late)" : undefined }}>
            {t ? money(t.overdue) : "…"}
          </span>
        </div>
        <div>
          <span className="sd-l">Over 90 days</span>
          <span className="sd-n">{t ? money(t.d90plus) : "…"}</span>
        </div>
        <div>
          <span className="sd-l">Advances held</span>
          <span className="sd-n">{t ? money(t.unallocated) : "…"}</span>
        </div>
      </div>
      <section className="sd-panel">
        {q.isLoading ? (
          <Loading />
        ) : q.isError ? (
          <Empty title="Did not load">{errorText(q.error)}</Empty>
        ) : !q.data?.schools.length ? (
          <Empty title="Nothing outstanding">Every issued invoice is settled.</Empty>
        ) : (
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>School</th>
                  <th className="r">Outstanding</th>
                  {BUCKETS.map((b) => (
                    <th key={b.key} className="r">
                      {b.label}
                    </th>
                  ))}
                  <th className="r">Advance</th>
                </tr>
              </thead>
              <tbody>
                {q.data.schools.map((s) => (
                  <tr key={s.erpSchoolId}>
                    <td>
                      <Link href={`/lms/admin/erp/receivables/${s.erpSchoolId}`}>{s.name}</Link>
                      <br />
                      <small>{s.openInvoices} open invoices</small>
                    </td>
                    <td className="r">
                      <strong>{money(s.outstanding)}</strong>
                    </td>
                    {BUCKETS.map((b) => (
                      <td key={b.key} className="r" style={b.key === "d90plus" && Number(s[b.key]) > 0 ? { color: "var(--sd-late)" } : undefined}>
                        {Number(s[b.key]) ? money(s[b.key]) : "-"}
                      </td>
                    ))}
                    <td className="r">{Number(s.unallocated) ? money(s.unallocated) : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
