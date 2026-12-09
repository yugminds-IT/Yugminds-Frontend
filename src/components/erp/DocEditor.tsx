"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { GST_RATES, erpApi, type DocInput, type SalesDocDetail } from "@/lib/api/erp.api";
import { DOC_LABEL, Field, errorText, money, todayIso } from "./ui";

type Row = { productId: string; description: string; hsnSac: string; unit: string; qty: string; unitPrice: string; discountPct: string; gstRate: string };
const blank: Row = { productId: "", description: "", hsnSac: "", unit: "pcs", qty: "1", unitPrice: "0", discountPct: "0", gstRate: "18" };

/** Create or edit a draft quotation/invoice. GST split is settled by the server; totals here are a preview. */
export default function DocEditor({
  kind,
  doc,
  schoolId,
  eventId,
}: {
  kind: "QUOTATION" | "INVOICE";
  doc?: SalesDocDetail;
  schoolId?: string;
  eventId?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const [school, setSchool] = useState(doc?.erpSchoolId ?? schoolId ?? "");
  const [issueDate, setIssueDate] = useState(doc?.issueDate.slice(0, 10) ?? todayIso());
  const [dueDate, setDueDate] = useState(doc?.dueDate?.slice(0, 10) ?? "");
  const [warehouse, setWarehouse] = useState(doc?.stockLocationId ?? "");
  const [eventRef, setEventRef] = useState(doc?.eventRef ?? eventId ?? "");
  const [notes, setNotes] = useState(doc?.notes ?? "");
  const [terms, setTerms] = useState(doc?.terms ?? "");
  const [rows, setRows] = useState<Row[]>(
    doc?.lines.length
      ? doc.lines.map((l) => ({
          productId: l.productId ?? "",
          description: l.description,
          hsnSac: l.hsnSac ?? "",
          unit: l.unit,
          qty: String(Number(l.qty)),
          unitPrice: String(Number(l.unitPrice)),
          discountPct: String(Number(l.discountPct)),
          gstRate: String(Number(l.gstRate)),
        }))
      : [{ ...blank }],
  );

  const schools = useQuery({ queryKey: ["erp", "schools", ""], queryFn: () => erpApi.schools.list() });
  const products = useQuery({ queryKey: ["erp", "products", "sellable"], queryFn: () => erpApi.products.list() });
  const warehouses = useQuery({ queryKey: ["erp", "locations", "WAREHOUSE"], queryFn: () => erpApi.locations.list("WAREHOUSE"), enabled: kind === "INVOICE" });
  const settings = useQuery({ queryKey: ["erp", "settings"], queryFn: erpApi.settings.get });
  const events = useQuery({ queryKey: ["erp", "events", "all"], queryFn: () => erpApi.events.list() });
  const sch = schools.data?.find((s) => s.id === school);
  const intra = !settings.data?.stateCode || !sch?.stateCode || settings.data.stateCode === sch.stateCode;

  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const pick = (i: number, id: string) => {
    const p = products.data?.find((x) => x.id === id);
    set(i, p
      ? { productId: p.id, description: p.name, hsnSac: p.hsnSac ?? "", unit: p.unit, unitPrice: String(Number(p.salePrice)), gstRate: String(Number(p.gstRate)) }
      : { productId: "" });
  };

  const preview = useMemo(() => {
    let taxable = 0;
    let tax = 0;
    for (const r of rows) {
      const t = Math.round(Number(r.qty) * Number(r.unitPrice) * (1 - Number(r.discountPct) / 100) * 100) / 100;
      taxable += t;
      tax += Math.round(t * Number(r.gstRate)) / 100;
    }
    return { taxable, tax, total: Math.round(taxable + tax) };
  }, [rows]);

  const body = (): DocInput => ({
    kind,
    erpSchoolId: school,
    issueDate,
    ...(dueDate ? { dueDate } : {}),
    ...(kind === "INVOICE" ? { stockLocationId: warehouse || null } : {}),
    eventRef: eventRef || null,
    notes: notes.trim() || undefined,
    terms: terms.trim() || undefined,
    lines: rows.map((r) => ({
      ...(r.productId ? { productId: r.productId } : {}),
      description: r.description.trim() || undefined,
      hsnSac: r.hsnSac.trim() || undefined,
      unit: r.unit.trim() || undefined,
      qty: Number(r.qty),
      unitPrice: Number(r.unitPrice),
      discountPct: Number(r.discountPct) || 0,
      gstRate: Number(r.gstRate),
    })),
  });
  const save = useMutation({
    mutationFn: () => (doc ? erpApi.sales.update(doc.id, body()) : erpApi.sales.create(body())),
    onSuccess: (d) => {
      toast.success(doc ? "Saved." : `${DOC_LABEL[kind]} draft created.`);
      void qc.invalidateQueries({ queryKey: ["erp"] });
      router.push(`/lms/admin/erp/sales/${d.id}`);
    },
    onError: (e) => toast.error(errorText(e, "Not saved.")),
  });
  const invalid = !school || rows.some((r) => !(Number(r.qty) > 0) || (!r.productId && !r.description.trim()));

  return (
    <>
      <section className="sd-panel">
        <div className="erp-form">
          <div className="erp-wide">
            <Field label="School">
              <select className="sd-field" value={school} onChange={(e) => setSchool(e.target.value)}>
                <option value="">Choose…</option>
                {(schools.data ?? []).filter((s) => !s.lmsDeleted).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Date">
            <input className="sd-field" type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
          </Field>
          <Field label={kind === "INVOICE" ? "Due date" : "Valid until"} hint={kind === "INVOICE" ? "Blank uses the school's payment terms." : undefined}>
            <input className="sd-field" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
          {kind === "INVOICE" ? (
            <div className="erp-wide">
              <Field label="Deliver stock from" hint="When the invoice is issued, kits and products leave this warehouse for the school. Leave blank if already delivered.">
                <select className="sd-field" value={warehouse} onChange={(e) => setWarehouse(e.target.value)}>
                  <option value="">Don&apos;t move stock</option>
                  {(warehouses.data ?? []).map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          ) : null}
        </div>
        <div className="erp-form" style={{ marginTop: "0.9rem" }}>
          <div className="erp-wide">
            <Field label="For an event (optional)" hint="Revenue then counts towards that event's profit.">
              <select className="sd-field" value={eventRef} onChange={(e) => setEventRef(e.target.value)}>
                <option value="">Not for an event</option>
                {(events.data ?? []).filter((ev) => ev.status !== "CANCELLED" || ev.id === eventRef).map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.code} {ev.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
        {sch ? (
          <p className="erp-muted" style={{ marginTop: "0.75rem" }}>
            {sch.stateCode ? (intra ? "Same state: CGST + SGST." : "Other state: IGST.") : "School has no GST state code yet; set it before issuing."}{" "}
            {sch.gstin ? `GSTIN ${sch.gstin}.` : "Unregistered (B2C)."}
          </p>
        ) : null}
      </section>

      <section className="sd-panel">
        <div className="sd-panel-head">
          <h2>Items</h2>
        </div>
        <div style={{ display: "grid", gap: "1rem" }}>
          {rows.map((r, i) => (
            <div key={i} className="erp-line">
              <div className="erp-form">
                <div className="erp-wide">
                  <Field label={`Item ${i + 1}`}>
                    <select className="sd-field" value={r.productId} onChange={(e) => pick(i, e.target.value)}>
                      <option value="">Custom item (type below)</option>
                      {(products.data ?? []).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.sku})
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <div className="erp-wide">
                  <Field label="Description">
                    <input className="sd-field" value={r.description} maxLength={500} onChange={(e) => set(i, { description: e.target.value })} />
                  </Field>
                </div>
              </div>
              <div className="erp-line-nums">
                <Field label="Qty">
                  <input className="sd-field" type="number" min={0.01} step="0.01" inputMode="decimal" value={r.qty} onChange={(e) => set(i, { qty: e.target.value })} />
                </Field>
                <Field label="Unit">
                  <input className="sd-field" value={r.unit} maxLength={20} onChange={(e) => set(i, { unit: e.target.value })} />
                </Field>
                <Field label="Rate (₹)">
                  <input className="sd-field" type="number" min={0} step="0.01" inputMode="decimal" value={r.unitPrice} onChange={(e) => set(i, { unitPrice: e.target.value })} />
                </Field>
                <Field label="Disc %">
                  <input className="sd-field" type="number" min={0} max={100} step="0.01" inputMode="decimal" value={r.discountPct} onChange={(e) => set(i, { discountPct: e.target.value })} />
                </Field>
                <Field label="GST %">
                  <select className="sd-field" value={r.gstRate} onChange={(e) => set(i, { gstRate: e.target.value })}>
                    {GST_RATES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="HSN/SAC">
                  <input className="sd-field" value={r.hsnSac} maxLength={8} inputMode="numeric" onChange={(e) => set(i, { hsnSac: e.target.value })} />
                </Field>
              </div>
              {rows.length > 1 ? (
                <button className="sd-btn sd-btn--line" style={{ justifySelf: "start" }} onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>
                  <Trash2 aria-hidden /> Remove item
                </button>
              ) : null}
            </div>
          ))}
          <button className="sd-btn sd-btn--line" style={{ justifySelf: "start" }} onClick={() => setRows((rs) => [...rs, { ...blank }])}>
            <Plus aria-hidden /> Add item
          </button>
        </div>
      </section>

      <section className="sd-panel">
        <div className="erp-form">
          <div className="erp-wide">
            <Field label="Notes (printed)">
              <textarea className="sd-field" rows={2} value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </div>
          <div className="erp-wide">
            <Field label="Terms" hint={kind === "INVOICE" ? "Blank uses the invoice terms from ERP settings." : undefined}>
              <textarea className="sd-field" rows={2} value={terms} maxLength={4000} onChange={(e) => setTerms(e.target.value)} />
            </Field>
          </div>
        </div>
        <dl className="erp-dl" style={{ marginTop: "1rem" }}>
          <dt>Taxable value</dt>
          <dd>{money(preview.taxable)}</dd>
          <dt>GST</dt>
          <dd>{money(preview.tax)}</dd>
          <dt>Total (approx.)</dt>
          <dd>
            <strong>{money(preview.total)}</strong>
          </dd>
        </dl>
        <div className="erp-bar" style={{ marginTop: "1rem" }}>
          <button className="sd-btn sd-btn--ink" disabled={invalid || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? "Saving…" : doc ? "Save changes" : "Save draft"}
          </button>
          <button className="sd-btn sd-btn--line" onClick={() => router.back()}>
            Cancel
          </button>
        </div>
      </section>
    </>
  );
}
