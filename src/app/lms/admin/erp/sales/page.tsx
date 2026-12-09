"use client";

import Link from "next/link";
import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { erpApi, type DocKind } from "@/lib/api/erp.api";
import { Pager } from "@/components/portal/notifications";
import { DocStatusPill, Empty, ErpHero, Loading, date, errorText, money, useCan } from "@/components/erp/ui";

const KINDS: { kind: DocKind; label: string }[] = [
  { kind: "INVOICE", label: "Invoices" },
  { kind: "QUOTATION", label: "Quotations" },
  { kind: "CREDIT_NOTE", label: "Credit notes" },
];

export default function ErpSalesPage() {
  const can = useCan();
  const [kind, setKind] = useState<DocKind>("INVOICE");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const list = useQuery({
    queryKey: ["erp", "sales", kind, status, search, page],
    queryFn: () => erpApi.sales.list({ kind, status: status || undefined, search: search || undefined, page }),
    placeholderData: keepPreviousData,
  });
  const reset = () => setPage(1);

  return (
    <>
      <ErpHero title="Sales" sub="Quotations, GST tax invoices and credit notes. Issued invoices are frozen; corrections go through credit notes.">
        {can("sales.invoice") ? (
          <Link className="sd-btn sd-btn--amber" href="/lms/admin/erp/sales/new?kind=INVOICE">
            <Plus aria-hidden /> New invoice
          </Link>
        ) : null}
        {can("sales.quote") ? (
          <Link className="sd-btn sd-btn--ghost-dark" href="/lms/admin/erp/sales/new?kind=QUOTATION">
            New quotation
          </Link>
        ) : null}
      </ErpHero>

      <section className="sd-panel">
        <div className="erp-bar" style={{ marginBottom: "1rem" }}>
          <div className="erp-tabs" role="tablist" style={{ flex: "0 1 auto" }}>
            {KINDS.map((k) => (
              <a
                key={k.kind}
                href="#"
                role="tab"
                aria-current={kind === k.kind ? "page" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  setKind(k.kind);
                  setStatus("");
                  reset();
                }}
              >
                {k.label}
              </a>
            ))}
          </div>
          <label className="sd-search">
            <Search aria-hidden />
            <input value={search} onChange={(e) => { setSearch(e.target.value); reset(); }} placeholder="Number or school" aria-label="Search" />
          </label>
          {kind !== "CREDIT_NOTE" ? (
            <select className="sd-field" value={status} onChange={(e) => { setStatus(e.target.value); reset(); }} aria-label="Status">
              <option value="">Any status</option>
              <option value="DRAFT">Draft</option>
              <option value="ISSUED">{kind === "QUOTATION" ? "Sent" : "Issued"}</option>
              {kind === "QUOTATION" ? (
                <>
                  <option value="ACCEPTED">Accepted</option>
                  <option value="DECLINED">Declined</option>
                  <option value="CONVERTED">Invoiced</option>
                </>
              ) : (
                <option value="CANCELLED">Cancelled</option>
              )}
            </select>
          ) : null}
        </div>
        {list.isLoading ? (
          <Loading />
        ) : list.isError ? (
          <Empty title="Did not load">{errorText(list.error)}</Empty>
        ) : !list.data?.items.length ? (
          <Empty title="Nothing here yet" />
        ) : (
          <>
            <div className="erp-table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Number</th>
                    <th>School</th>
                    <th>Date</th>
                    {kind === "INVOICE" ? <th>Due</th> : null}
                    <th className="r">Total</th>
                    {kind === "INVOICE" ? <th className="r">Balance</th> : null}
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((d) => (
                    <tr key={d.id} data-off={d.status === "CANCELLED"}>
                      <td>
                        <Link href={`/lms/admin/erp/sales/${d.id}`}>{d.number ?? "Draft"}</Link>
                      </td>
                      <td>{d.erpSchool.name}</td>
                      <td>{date(d.issueDate)}</td>
                      {kind === "INVOICE" ? <td>{date(d.dueDate)}</td> : null}
                      <td className="r">{money(d.total)}</td>
                      {kind === "INVOICE" ? <td className="r">{d.balance != null ? money(d.balance) : "-"}</td> : null}
                      <td>
                        <DocStatusPill doc={d} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager
              offset={(list.data.page - 1) * list.data.pageSize}
              count={list.data.items.length}
              total={list.data.total}
              pageSize={list.data.pageSize}
              busy={list.isFetching}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => p + 1)}
              noun="documents"
            />
          </>
        )}
      </section>
    </>
  );
}
