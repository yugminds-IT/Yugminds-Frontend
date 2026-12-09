"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { erpApi } from "@/lib/api/erp.api";
import { Empty, ErpHero, Field, Loading, date, downloadCsv, errorText, money, todayIso } from "@/components/erp/ui";

/** First and last day of a YYYY-MM month. */
const monthRange = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return { from: `${m}-01`, to: `${m}-${String(last).padStart(2, "0")}` };
};

function Table({ title, hint, rows, cols, file, tag }: { title: string; hint: string; rows: Record<string, unknown>[]; cols: [string, string, boolean?][]; file: string; tag: string }) {
  return (
    <section className="sd-panel">
      <div className="sd-panel-head">
        <div>
          <h2>{title}</h2>
          <p>{hint}</p>
        </div>
        {rows.length ? (
          <button
            className="sd-btn sd-btn--line"
            onClick={() => downloadCsv(`${file}-${tag}.csv`, rows.map((x) => Object.fromEntries(cols.map(([k, label]) => [label, x[k]]))))}
          >
            CSV
          </button>
        ) : null}
      </div>
      {!rows.length ? (
        <Empty title="Nothing in this month" />
      ) : (
        <div className="erp-table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                {cols.map(([k, label, num]) => (
                  <th key={k} className={num ? "r" : undefined}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((x, i) => (
                <tr key={i}>
                  {cols.map(([k, , num]) => (
                    <td key={k} className={num ? "r" : undefined}>
                      {num && k !== "qty" && k !== "rate" ? money(x[k] as string) : k === "date" ? date(x[k] as string) : String(x[k] ?? "-")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function ErpGstPage() {
  const [month, setMonth] = useState(todayIso().slice(0, 7));
  const { from, to } = monthRange(month);
  const q = useQuery({ queryKey: ["erp", "gst", from, to], queryFn: () => erpApi.finance.gst(from, to), enabled: !!month });
  const r = q.data;
  const tag = month.replace("-", "");

  const tax: [string, string, boolean][] = [
    ["taxable", "Taxable", true],
    ["cgst", "CGST", true],
    ["sgst", "SGST", true],
    ["igst", "IGST", true],
  ];

  return (
    <>
      <ErpHero title="GST" sub="Outward supplies for a month, ready for GSTR-1: issued invoices minus credit notes. Cancelled invoices are left out.">
        <div style={{ minWidth: "12rem" }}>
          <Field label="Month">
            <input className="sd-field" type="month" value={month} max={todayIso().slice(0, 7)} onChange={(e) => setMonth(e.target.value)} />
          </Field>
        </div>
      </ErpHero>
      {q.isLoading ? (
        <Loading />
      ) : !r ? (
        <Empty title="Did not load">{errorText(q.error)}</Empty>
      ) : (
        <>
          <div className="sd-ledger">
            <div>
              <span className="sd-l">Taxable value</span>
              <span className="sd-n">{money(r.totals.taxable)}</span>
              <small>{r.documents} documents</small>
            </div>
            <div>
              <span className="sd-l">CGST</span>
              <span className="sd-n">{money(r.totals.cgst)}</span>
            </div>
            <div>
              <span className="sd-l">SGST</span>
              <span className="sd-n">{money(r.totals.sgst)}</span>
            </div>
            <div>
              <span className="sd-l">IGST</span>
              <span className="sd-n">{money(r.totals.igst)}</span>
            </div>
          </div>
          <Table title="By rate" hint="Net of credit notes." rows={r.byRate} cols={[["rate", "GST %", true], ...tax]} file="gst-by-rate" tag={tag} />
          <Table
            title="B2B"
            hint="Documents for schools with a GSTIN (GSTR-1 table 4 / 9B)."
            rows={r.b2b}
            cols={[["type", "Type"], ["number", "Number"], ["against", "Against"], ["date", "Date"], ["gstin", "GSTIN"], ["name", "Name"], ["placeOfSupply", "POS"], ...tax, ["total", "Total", true]]}
            file="gst-b2b"
            tag={tag}
          />
          <Table
            title="B2C"
            hint="Unregistered schools, by place of supply and rate (GSTR-1 table 7)."
            rows={r.b2c}
            cols={[["placeOfSupply", "POS"], ["rate", "GST %", true], ...tax]}
            file="gst-b2c"
            tag={tag}
          />
          <Table
            title="HSN summary"
            hint="GSTR-1 table 12."
            rows={r.hsn}
            cols={[["hsnSac", "HSN/SAC"], ["unit", "Unit"], ["qty", "Qty", true], ["rate", "GST %", true], ...tax]}
            file="gst-hsn"
            tag={tag}
          />
        </>
      )}
    </>
  );
}
