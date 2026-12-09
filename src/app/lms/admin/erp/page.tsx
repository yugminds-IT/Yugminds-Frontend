"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { erpApi } from "@/lib/api/erp.api";
import RevenueChart from "@/components/erp/RevenueChart";
import { Empty, ErpHero, Loading, MOVEMENT_LABEL, date, errorText, money, num, titleCase, useCan, useErpMe, when } from "@/components/erp/ui";

export default function ErpOverviewPage() {
  const can = useCan();
  const me = useErpMe();
  return (
    <>
      <ErpHero
        title="Business ERP"
        sub={
          <>
            Signed in as <strong>{me.data?.role.toLowerCase()}</strong>. Schools come from the LMS; stock, sales and money live here.
          </>
        }
      />
      {can("finance.view") ? <Dashboard /> : <StockOverview />}
    </>
  );
}

function Dashboard() {
  const q = useQuery({ queryKey: ["erp", "dashboard"], queryFn: erpApi.reports.dashboard });
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty title="The dashboard did not load">{errorText(q.error)}</Empty>;
  const d = q.data;
  const r = d.receivables;
  return (
    <>
      <div className="sd-ledger">
        <Link href="/lms/admin/erp/reports">
          <span className="sd-l">Revenue this month</span>
          <span className="sd-n">{money(d.revenue.mtd)}</span>
          <small>
            FY {d.financialYear}: {money(d.revenue.ytd)}
          </small>
        </Link>
        <Link href="/lms/admin/erp/payments">
          <span className="sd-l">Collected this month</span>
          <span className="sd-n">{money(d.collectionsMtd)}</span>
          <small>incl. TDS</small>
        </Link>
        <Link href="/lms/admin/erp/receivables" data-hot={Number(r.overdue) > 0}>
          <span className="sd-l">Schools owe</span>
          <span className="sd-n">{money(r.outstanding)}</span>
          <small>{money(r.overdue)} overdue</small>
        </Link>
        <Link href="/lms/admin/erp/reports" data-hot={Number(d.profitYtd.profit) < 0}>
          <span className="sd-l">Profit this FY</span>
          <span className="sd-n">{money(d.profitYtd.profit)}</span>
          <small>{d.profitYtd.margin != null ? `${d.profitYtd.margin}% margin` : "no revenue yet"}</small>
        </Link>
      </div>

      {d.contracts.active > 0 ? (
        <div className="sd-ledger">
          <Link href="/lms/admin/erp/contracts">
            <span className="sd-l">STEM contracts</span>
            <span className="sd-n">{money(d.contracts.contracted)}</span>
            <small>{d.contracts.active} active, excl. GST</small>
          </Link>
          <Link href="/lms/admin/erp/contracts">
            <span className="sd-l">Still to bill</span>
            <span className="sd-n">{money(d.contracts.toBill)}</span>
            <small>excl. GST</small>
          </Link>
          <Link href="/lms/admin/erp/contracts">
            <span className="sd-l">Collected on contracts</span>
            <span className="sd-n">{money(d.contracts.collected)}</span>
          </Link>
          <Link href="/lms/admin/erp/contracts">
            <span className="sd-l">Contract dues</span>
            <span className="sd-n">{money(d.contracts.outstanding)}</span>
            <small>billed, unpaid</small>
          </Link>
        </div>
      ) : null}

      <section className="sd-panel">
        <div className="sd-panel-head">
          <div>
            <h2>Invoiced vs received by month</h2>
            <p>Last 12 months. Invoiced is before GST, net of credit notes; received is cash plus TDS deducted.</p>
          </div>
          <Link className="sd-link" href="/lms/admin/erp/reports">
            Reports
          </Link>
        </div>
        <RevenueChart months={d.revenue.months} />
      </section>

      <div className="sd-ledger">
        <Link href="/lms/admin/erp/payables" data-hot={Number(d.payables.overdue) > 0}>
          <span className="sd-l">You owe vendors</span>
          <span className="sd-n">{money(d.payables.outstanding)}</span>
          <small>{money(d.payables.overdue)} overdue</small>
        </Link>
        <Link href="/lms/admin/erp/stock">
          <span className="sd-l">Stock in warehouses</span>
          <span className="sd-n">{money(d.stockValue)}</span>
          <small>at cost</small>
        </Link>
        <Link href="/lms/admin/erp/products" data-hot={d.lowStockCount > 0}>
          <span className="sd-l">Low stock</span>
          <span className="sd-n">{num(d.lowStockCount)}</span>
          <small>at or below reorder level</small>
        </Link>
        <Link href="/lms/admin/erp/expenses" data-hot={d.pendingExpenses.count > 0}>
          <span className="sd-l">Expenses to approve</span>
          <span className="sd-n">{num(d.pendingExpenses.count)}</span>
          <small>{money(d.pendingExpenses.amount)}</small>
        </Link>
      </div>

      <div className="erp-grid">
        <section className="sd-panel">
          <div className="sd-panel-head">
            <div>
              <h2>Top schools</h2>
              <p>By revenue this financial year.</p>
            </div>
          </div>
          {!d.topSchools.length ? (
            <Empty title="No invoices this year yet" />
          ) : (
            <table className="erp-table">
              <tbody>
                {d.topSchools.map((s) => (
                  <tr key={s.erpSchoolId}>
                    <td>
                      <Link href={`/lms/admin/erp/schools/${s.erpSchoolId}`}>{s.name}</Link>
                    </td>
                    <td className="r">{money(s.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="sd-panel">
          <div className="sd-panel-head">
            <div>
              <h2>Coming up</h2>
              <p>Events in the next 30 days.</p>
            </div>
          </div>
          {!d.upcomingEvents.length ? (
            <Empty title="Nothing scheduled" />
          ) : (
            <table className="erp-table">
              <tbody>
                {d.upcomingEvents.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <Link href={`/lms/admin/erp/events/${e.id}`}>{e.name}</Link>
                      <br />
                      <small>
                        {e.erpSchool?.name ?? e.code}, {titleCase(e.status)}
                      </small>
                    </td>
                    <td className="r">{date(e.startDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="sd-panel">
          <div className="sd-panel-head">
            <div>
              <h2>Reorder soon</h2>
              <p>Warehouse stock at or below its reorder level.</p>
            </div>
          </div>
          {!d.lowStock.length ? (
            <Empty title="Nothing to reorder" />
          ) : (
            <table className="erp-table">
              <tbody>
                {d.lowStock.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link href={`/lms/admin/erp/products/${p.id}`}>{p.name}</Link> <small>{p.sku}</small>
                    </td>
                    <td className="r">
                      {num(p.inWarehouse)} <small>/ {num(p.reorderLevel)}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </>
  );
}

/** For members without finance access: stock only. */
function StockOverview() {
  const levels = useQuery({ queryKey: ["erp", "stock"], queryFn: () => erpApi.stock.levels() });
  const low = useQuery({ queryKey: ["erp", "stock-low"], queryFn: erpApi.stock.low });
  const moves = useQuery({ queryKey: ["erp", "movements", "recent"], queryFn: () => erpApi.movements.list() });
  const rows = levels.data ?? [];
  const value = (kind: string) => rows.filter((l) => l.location.kind === kind).reduce((s, l) => s + l.qty * Number(l.product.costPrice), 0);
  return (
    <>
      <div className="sd-ledger">
        <Link href="/lms/admin/erp/stock">
          <span className="sd-l">Stock in warehouses</span>
          <span className="sd-n">{levels.isLoading ? "…" : money(value("WAREHOUSE"))}</span>
          <small>at cost</small>
        </Link>
        <Link href="/lms/admin/erp/schools">
          <span className="sd-l">Kits at schools</span>
          <span className="sd-n">{levels.isLoading ? "…" : money(value("SCHOOL"))}</span>
          <small>at cost</small>
        </Link>
        <Link href="/lms/admin/erp/products" data-hot={(low.data?.length ?? 0) > 0}>
          <span className="sd-l">Low stock</span>
          <span className="sd-n">{low.isLoading ? "…" : num(low.data?.length ?? 0)}</span>
          <small>at or below reorder level</small>
        </Link>
        <Link href="/lms/admin/erp/events">
          <span className="sd-l">At events</span>
          <span className="sd-n">{levels.isLoading ? "…" : money(value("EVENT"))}</span>
          <small>at cost</small>
        </Link>
      </div>
      <section className="sd-panel">
        <div className="sd-panel-head">
          <h2>Recent stock movements</h2>
          <Link className="sd-link" href="/lms/admin/erp/stock">
            See all
          </Link>
        </div>
        {moves.isLoading ? (
          <Loading />
        ) : !moves.data?.items.length ? (
          <Empty title="No movements yet" />
        ) : (
          <table className="erp-table">
            <tbody>
              {moves.data.items.slice(0, 8).map((m) => (
                <tr key={m.id}>
                  <td>
                    {m.product.name}
                    <br />
                    <small>
                      {MOVEMENT_LABEL[m.type]}, {m.fromLocation?.name ?? "outside"} to {m.toLocation?.name ?? "outside"}
                    </small>
                  </td>
                  <td className="r">
                    {num(m.qty)} {m.product.unit}
                    <br />
                    <small>{when(m.createdAt)}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
