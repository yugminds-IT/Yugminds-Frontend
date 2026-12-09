"use client";

import { useQuery } from "@tanstack/react-query";
import { erpApi, type DocKind, type DocStatus, type ErpPerm, type MovementType } from "@/lib/api/erp.api";

export const ERP_ME_KEY = ["erp", "me"];

/** The viewer's ERP role + permissions (403 → not a member). */
export function useErpMe() {
  return useQuery({ queryKey: ERP_ME_KEY, queryFn: erpApi.me, retry: false, staleTime: 60_000 });
}

export function useCan() {
  const { data } = useErpMe();
  return (p: ErpPerm) => !!data?.perms.includes(p);
}

export const errorText = (e: unknown, fallback = "Something went wrong.") => {
  const m = (e as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return (Array.isArray(m) ? m.join(". ") : m) || (e instanceof Error ? e.message : "") || fallback;
};

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
export const money = (v: string | number | null | undefined) => inr.format(Number(v ?? 0));
export const num = (v: number) => v.toLocaleString("en-IN");
export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const MOVEMENT_LABEL: Record<MovementType, string> = {
  RECEIVE: "Received",
  ISSUE_SOLD: "Issued (sold)",
  ISSUE_LOAN: "Issued (loan)",
  RETURN: "Returned",
  TRANSFER: "Transfer",
  ADJUST_IN: "Adjustment in",
  ADJUST_OUT: "Adjustment out",
  DAMAGE: "Damaged",
  CONSUME: "Consumed",
  ASSEMBLE_OUT: "Used in assembly",
  ASSEMBLE_IN: "Assembled",
  REVERSAL: "Reversal",
};

/** Page header in the portal's navy band. */
export function ErpHero({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className="sd-hero mc-band erp-hero">
      <div className="sd-hero-copy">
        <h1>{title}</h1>
        {sub ? <p className="sd-status">{sub}</p> : null}
        {children ? <div className="sd-hero-actions">{children}</div> : null}
      </div>
    </section>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="sd-field-wrap">
      <label className="erp-lbl">
        {label}
        {children}
      </label>
      {hint ? <small className="erp-hint">{hint}</small> : null}
    </div>
  );
}

export function Loading() {
  return (
    <div aria-busy="true">
      <div className="sd-skel" />
      <div className="sd-skel" />
      <div className="sd-skel" />
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="sd-empty">
      <b>{title}</b>
      {children}
    </div>
  );
}

export const DOC_LABEL: Record<DocKind, string> = { QUOTATION: "Quotation", INVOICE: "Invoice", CREDIT_NOTE: "Credit note" };
export const date = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "-";
/** Today in India as YYYY-MM-DD. */
export const todayIso = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

/** Status of a sales document as a pill; issued invoices show their payment state. */
export function DocStatusPill({ doc }: { doc: { kind: DocKind; status: DocStatus; balance?: string | null; total: string; dueDate: string | null } }) {
  if (doc.kind === "INVOICE" && doc.status === "ISSUED" && doc.balance != null) {
    const bal = Number(doc.balance);
    if (bal <= 0) return <span className="erp-pill" data-tone="in">Paid</span>;
    const overdue = doc.dueDate && doc.dueDate.slice(0, 10) < todayIso();
    if (overdue) return <span className="erp-pill" data-tone="bad">Overdue</span>;
    return <span className="erp-pill" data-tone="out">{bal < Number(doc.total) ? "Part paid" : "Unpaid"}</span>;
  }
  const label: Record<DocStatus, string> = {
    DRAFT: "Draft",
    ISSUED: doc.kind === "QUOTATION" ? "Sent" : "Issued",
    ACCEPTED: "Accepted",
    DECLINED: "Declined",
    CONVERTED: "Invoiced",
    CANCELLED: "Cancelled",
  };
  const tone = doc.status === "CANCELLED" || doc.status === "DECLINED" ? "bad" : doc.status === "ACCEPTED" || doc.status === "CONVERTED" ? "in" : undefined;
  return <span className="erp-pill" data-tone={tone}>{label[doc.status]}</span>;
}

/** Download rows as CSV (Excel-friendly). */
export function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const esc = (v: unknown) => {
    let s = v == null ? "" : String(v);
    if (/^[=+@\t\r]/.test(s)) s = "'" + s; // no spreadsheet formulas from data
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Open an authenticated file (PDF, receipt) in a new tab. */
export function openBlob(blob: Blob) {
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const titleCase = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");

/** In-page tab strip (same look as the ERP section tabs). */
export function SubTabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { id: T; label: string }[] }) {
  return (
    <div className="erp-tabs" role="tablist" style={{ flex: "0 1 auto", alignSelf: "start" }}>
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id} aria-current={value === t.id ? "page" : undefined} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Download one or more sheets as a real .xlsx (exceljs is loaded only when used). */
export async function downloadXlsx(name: string, sheets: { name: string; rows: Record<string, string | number | null>[] }[]) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name.slice(0, 31));
    const cols = s.rows.length ? Object.keys(s.rows[0]) : [];
    ws.columns = cols.map((c) => ({ header: c, key: c, width: Math.max(12, c.length + 2) }));
    ws.getRow(1).font = { bold: true };
    // Numeric strings become numbers so Excel can sum them; text that looks like a formula stays text.
    for (const r of s.rows)
      ws.addRow(Object.fromEntries(cols.map((c) => [c, typeof r[c] === "string" && /^-?\d+(\.\d+)?$/.test(r[c] as string) ? Number(r[c]) : r[c]])));
  }
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Current Indian financial year as YYYY-MM-DD bounds (Apr 1 → today). */
export function fyToDate() {
  const t = todayIso();
  const y = Number(t.slice(0, 4)) - (Number(t.slice(5, 7)) < 4 ? 1 : 0);
  return { from: `${y}-04-01`, to: t };
}
