"use client";

import Link from "next/link";
import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { erpApi, type ProfitFigures, type RevenueBy } from "@/lib/api/erp.api";
import RevenueChart from "@/components/erp/RevenueChart";
import { Empty, ErpHero, Field, Loading, SubTabs, downloadXlsx, errorText, fyToDate, money, todayIso, useCan } from "@/components/erp/ui";

type Tab = "profit" | "received" | RevenueBy;

/** Quick ranges: this FY, last FY, this month, last 3 months. */
function presets() {
  const fy = fyToDate();
  const y = Number(fy.from.slice(0, 4));
  const t = todayIso();
  const m0 = `${t.slice(0, 7)}-01`;
  const back = (n: number) => {
    const d = new Date(`${m0}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - n);
    return d.toISOString().slice(0, 10);
  };
  return [
    { label: "This FY", from: fy.from, to: fy.to },
    { label: "Last FY", from: `${y - 1}-04-01`, to: `${y}-03-31` },
    { label: "This month", from: m0, to: t },
    { label: "Last 3 months", from: back(2), to: t },
  ];
}

export default function ReportsPage() {
  const can = useCan();
  const init = fyToDate();
  const [from, setFrom] = useState(init.from);
  const [to, setTo] = useState(init.to);
  const [tab, setTab] = useState<Tab>("profit");
  if (!can("finance.view")) return <Empty title="Reports need finance access" />;
  return (
    <>
      <ErpHero title="Reports" sub="Profit by school, money received by month, and revenue by month, school, category or product. Amounts are before GST.">
        <div className="erp-seg">
          {presets().map((p) => (
            <button
              key={p.label}
              className="sd-btn sd-btn--ghost-dark"
              aria-pressed={from === p.from && to === p.to}
              style={from === p.from && to === p.to ? { background: "var(--sd-paper)", color: "var(--sd-navy)" } : undefined}
              onClick={() => {
                setFrom(p.from);
                setTo(p.to);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </ErpHero>
      <section className="sd-panel">
        <div className="erp-form" style={{ maxWidth: "30rem" }}>
          <Field label="From">
            <input className="sd-field" type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} />
          </Field>
          <Field label="To">
            <input className="sd-field" type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} />
          </Field>
        </div>
      </section>
      <SubTabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "profit", label: "School profitability" },
          { id: "received", label: "Received by month" },
          { id: "month", label: "By month" },
          { id: "school", label: "By school" },
          { id: "category", label: "By category" },
          { id: "product", label: "By product" },
        ]}
      />
      {tab === "profit" ? <ProfitReport from={from} to={to} /> : tab === "received" ? <ReceivedReport from={from} to={to} /> : <RevenueReport by={tab} from={from} to={to} />}
    </>
  );
}

const COLS: [keyof ProfitFigures, string][] = [
  ["revenue", "Revenue"],
  ["cogs", "Goods sold (cost)"],
  ["staff", "Staff"],
  ["expenses", "Expenses"],
  ["material", "Material used"],
  ["profit", "Profit"],
];

function ProfitReport({ from, to }: { from: string; to: string }) {
  const q = useQuery({ queryKey: ["erp", "profit", from, to], queryFn: () => erpApi.reports.profitability(from, to), placeholderData: keepPreviousData });
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty title="Did not load">{errorText(q.error)}</Empty>;
  const r = q.data;
  const row = (f: ProfitFigures) => Object.fromEntries([...COLS.map(([k, l]) => [l, f[k] as string]), ["Margin %", f.margin]]);
  return (
    <>
      <div className="sd-ledger">
        <div>
          <span className="sd-l">Revenue</span>
          <span className="sd-n">{money(r.total.revenue)}</span>
        </div>
        <div>
          <span className="sd-l">Costs</span>
          <span className="sd-n">{money(r.total.cost)}</span>
          <small>incl. {money(r.overhead.cost)} company overhead</small>
        </div>
        <div>
          <span className="sd-l">Profit</span>
          <span className="sd-n" style={{ color: Number(r.total.profit) < 0 ? "var(--sd-late)" : undefined }}>
            {money(r.total.profit)}
          </span>
          <small>{r.total.margin != null ? `${r.total.margin}% margin` : ""}</small>
        </div>
        <div>
          <span className="sd-l">Schools in profit</span>
          <span className="sd-n">
            {r.schools.filter((s) => Number(s.profit) > 0).length} / {r.schools.length}
          </span>
        </div>
      </div>
      <section className="sd-panel">
        <div className="sd-panel-head">
          <div>
            <h2>Profit by school</h2>
            <p>
              Staff: LMS teachers split by their working days at each school, others by the share set on their staff page. Expenses and material
              for an event count towards its school.
            </p>
          </div>
          <button
            className="sd-btn sd-btn--line"
            onClick={() =>
              void downloadXlsx(`school-profitability-${from}-to-${to}.xlsx`, [
                {
                  name: "Profit by school",
                  rows: [
                    ...r.schools.map((s) => ({ School: s.name, ...row(s) })),
                    { School: "Company overhead (not tied to a school)", ...row(r.overhead) },
                    { School: "Total", ...row(r.total) },
                  ],
                },
              ])
            }
          >
            Excel
          </button>
        </div>
        {!r.schools.length && Number(r.overhead.cost) === 0 ? (
          <Empty title="Nothing in this period" />
        ) : (
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>School</th>
                  {COLS.map(([k, l]) => (
                    <th key={k} className="r">
                      {l}
                    </th>
                  ))}
                  <th className="r">Margin</th>
                </tr>
              </thead>
              <tbody>
                {r.schools.map((s) => (
                  <tr key={s.erpSchoolId}>
                    <td>
                      <Link href={`/lms/admin/erp/schools/${s.erpSchoolId}`}>{s.name}</Link>
                    </td>
                    {COLS.map(([k]) => (
                      <td key={k} className="r" style={k === "profit" && Number(s.profit) < 0 ? { color: "var(--sd-late)" } : undefined}>
                        {k === "profit" ? <strong>{money(s[k] as string)}</strong> : money(s[k] as string)}
                      </td>
                    ))}
                    <td className="r">{s.margin != null ? `${s.margin}%` : "-"}</td>
                  </tr>
                ))}
                <tr>
                  <td>
                    <small>Company overhead (not tied to a school)</small>
                  </td>
                  {COLS.map(([k]) => (
                    <td key={k} className="r">
                      {Number(r.overhead[k]) ? money(r.overhead[k] as string) : "-"}
                    </td>
                  ))}
                  <td />
                </tr>
                <tr>
                  <td>
                    <strong>Total</strong>
                  </td>
                  {COLS.map(([k]) => (
                    <td key={k} className="r">
                      <strong>{money(r.total[k] as string)}</strong>
                    </td>
                  ))}
                  <td className="r">{r.total.margin != null ? `${r.total.margin}%` : "-"}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

const BY_LABEL: Record<RevenueBy, string> = { month: "Month", school: "School", category: "Category", product: "Product" };

function RevenueReport({ by, from, to }: { by: RevenueBy; from: string; to: string }) {
  const q = useQuery({ queryKey: ["erp", "revenue", by, from, to], queryFn: () => erpApi.reports.revenue(by, from, to), placeholderData: keepPreviousData });
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty title="Did not load">{errorText(q.error)}</Empty>;
  const r = q.data;
  const total = Number(r.total) || 1;
  return (
    <section className="sd-panel">
      <div className="sd-panel-head">
        <div>
          <h2>Revenue by {BY_LABEL[by].toLowerCase()}</h2>
          <p>Total {money(r.total)}, invoices minus credit notes.</p>
        </div>
        <button
          className="sd-btn sd-btn--line"
          onClick={() =>
            void downloadXlsx(`revenue-by-${by}-${from}-to-${to}.xlsx`, [
              { name: `By ${by}`, rows: r.rows.map((x) => ({ [BY_LABEL[by]]: x.label, Revenue: x.revenue, ...(by === "product" ? { Quantity: x.qty } : {}), Documents: x.documents })) },
            ])
          }
        >
          Excel
        </button>
      </div>
      {by === "month" && r.rows.length > 1 && r.rows.length <= 36 ? (
        <div style={{ marginBottom: "1rem" }}>
          <RevenueChart months={r.rows.map((x) => ({ month: x.key, revenue: x.revenue }))} />
        </div>
      ) : null}
      {!r.rows.length ? (
        <Empty title="Nothing in this period" />
      ) : (
        <div className="erp-table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                <th>{BY_LABEL[by]}</th>
                {by === "product" ? <th className="r">Qty</th> : null}
                <th className="r">Revenue</th>
                <th className="r">Share</th>
              </tr>
            </thead>
            <tbody>
              {r.rows.map((x) => (
                <tr key={x.key}>
                  <td>
                    {by === "school" ? <Link href={`/lms/admin/erp/schools/${x.key}`}>{x.label}</Link> : by === "month" ? new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${x.key}-01T00:00:00Z`)) : x.label === "UNLISTED" ? "Custom items" : x.label}
                  </td>
                  {by === "product" ? <td className="r">{Number(x.qty)}</td> : null}
                  <td className="r">{money(x.revenue)}</td>
                  <td className="r">
                    <small>{Math.round((Number(x.revenue) / total) * 1000) / 10}%</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const monthName = (key: string) => new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));

function ReceivedReport({ from, to }: { from: string; to: string }) {
  const q = useQuery({ queryKey: ["erp", "collections", from, to], queryFn: () => erpApi.reports.collections(from, to), placeholderData: keepPreviousData });
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty title="Did not load">{errorText(q.error)}</Empty>;
  const r = q.data;
  return (
    <section className="sd-panel">
      <div className="sd-panel-head">
        <div>
          <h2>Received by month</h2>
          <p>Total {money(r.total)}: {money(r.received)} received plus {money(r.tds)} TDS deducted by schools. Reversals are subtracted.</p>
        </div>
        <button
          className="sd-btn sd-btn--line"
          onClick={() =>
            void downloadXlsx(`received-by-month-${from}-to-${to}.xlsx`, [
              { name: "Received", rows: r.rows.map((x) => ({ Month: monthName(x.key), Received: x.received, TDS: x.tds, Total: x.total, Payments: x.payments })) },
            ])
          }
        >
          Excel
        </button>
      </div>
      {r.rows.length > 1 && r.rows.length <= 36 ? (
        <div style={{ marginBottom: "1rem" }}>
          <RevenueChart name="Received" months={r.rows.map((x) => ({ month: x.key, revenue: x.total }))} />
        </div>
      ) : null}
      {!r.rows.length ? (
        <Empty title="No payments in this period" />
      ) : (
        <div className="erp-table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Month</th>
                <th className="r">Payments</th>
                <th className="r">Received</th>
                <th className="r">TDS</th>
                <th className="r">Total</th>
              </tr>
            </thead>
            <tbody>
              {r.rows.map((x) => (
                <tr key={x.key}>
                  <td>{monthName(x.key)}</td>
                  <td className="r">{x.payments}</td>
                  <td className="r">{money(x.received)}</td>
                  <td className="r">{money(x.tds)}</td>
                  <td className="r">{money(x.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
