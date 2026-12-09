"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import Modal from "@/components/portal/Modal";
import ProductModal from "./ProductModal";
import { useToast } from "@/components/ui/toast";
import {
  GST_RATES,
  PAYMENT_MODES,
  erpApi,
  type PaymentMode,
  type PoInput,
  type PurchaseOrderDetail,
  type Vendor,
  type VendorInput,
} from "@/lib/api/erp.api";
import { Field, errorText, money, todayIso } from "./ui";
import { NumberField } from '@/components/ui/number-field'

const invalidate = (qc: ReturnType<typeof useQueryClient>) => void qc.invalidateQueries({ queryKey: ["erp"] });

export function VendorModal({ vendor, onClose }: { vendor?: Vendor; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [f, setF] = useState<VendorInput>({
    name: vendor?.name ?? "",
    gstin: vendor?.gstin ?? "",
    stateCode: vendor?.stateCode ?? "",
    contactName: vendor?.contactName ?? "",
    contactEmail: vendor?.contactEmail ?? "",
    contactPhone: vendor?.contactPhone ?? "",
    address: vendor?.address ?? "",
    paymentTermsDays: vendor?.paymentTermsDays ?? 30,
    notes: vendor?.notes ?? "",
    isActive: vendor?.isActive ?? true,
  });
  const set = (k: keyof VendorInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: () => {
      const clean = (v?: string | null) => v?.trim() || undefined;
      const b: VendorInput = {
        name: f.name.trim(),
        gstin: clean(f.gstin)?.toUpperCase() ?? null,
        stateCode: clean(f.stateCode) ?? null,
        contactName: clean(f.contactName),
        contactEmail: clean(f.contactEmail),
        contactPhone: clean(f.contactPhone),
        address: clean(f.address),
        paymentTermsDays: f.paymentTermsDays,
        notes: clean(f.notes),
        isActive: f.isActive,
      };
      return vendor ? erpApi.vendors.update(vendor.id, b) : erpApi.vendors.create(b);
    },
    onSuccess: () => {
      toast.success(vendor ? "Vendor saved." : "Vendor added.");
      invalidate(qc);
      onClose();
    },
    onError: (e) => toast.error(errorText(e, "Not saved.")),
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={vendor ? `Edit ${vendor.name}` : "New vendor"}
      wide
      footer={
        <>
          <button className="sd-btn sd-btn--line" onClick={onClose}>
            Cancel
          </button>
          <button className="sd-btn sd-btn--ink" disabled={!f.name.trim() || save.isPending} onClick={() => save.mutate()}>
            Save
          </button>
        </>
      }
    >
      <div className="erp-form">
        <div className="erp-wide">
          <Field label="Name">
            <input className="sd-field" value={f.name} maxLength={200} onChange={set("name")} />
          </Field>
        </div>
        <Field label="GSTIN" hint="Blank if unregistered.">
          <input className="sd-field" value={f.gstin ?? ""} maxLength={15} onChange={set("gstin")} />
        </Field>
        <Field label="GST state code" hint="Taken from the GSTIN if blank.">
          <input className="sd-field" value={f.stateCode ?? ""} maxLength={2} inputMode="numeric" onChange={set("stateCode")} />
        </Field>
        <Field label="Contact person">
          <input className="sd-field" value={f.contactName ?? ""} onChange={set("contactName")} />
        </Field>
        <Field label="Phone">
          <input className="sd-field" value={f.contactPhone ?? ""} inputMode="tel" onChange={set("contactPhone")} />
        </Field>
        <Field label="Email">
          <input className="sd-field" type="email" value={f.contactEmail ?? ""} onChange={set("contactEmail")} />
        </Field>
        <Field label="Payment terms (days)">
          <NumberField className="sd-field" min={0} max={365} value={f.paymentTermsDays ?? 30} onChange={(n) => setF((p) => ({ ...p, paymentTermsDays: n }))} />
        </Field>
        <div className="erp-wide">
          <Field label="Address">
            <textarea className="sd-field" rows={2} value={f.address ?? ""} onChange={set("address")} />
          </Field>
        </div>
        {vendor ? (
          <label className="erp-check erp-wide">
            <input type="checkbox" checked={!!f.isActive} onChange={(e) => setF((p) => ({ ...p, isActive: e.target.checked }))} /> Active (uncheck to archive)
          </label>
        ) : null}
      </div>
    </Modal>
  );
}

/** Record a supplier's invoice. GST is split CGST/SGST or IGST from the vendor's state. */
export function BillModal({ onClose, vendorId, po }: { onClose: () => void; vendorId?: string; po?: PurchaseOrderDetail }) {
  const toast = useToast();
  const qc = useQueryClient();
  const vendors = useQuery({ queryKey: ["erp", "vendors", "active"], queryFn: () => erpApi.vendors.list(), enabled: !po });
  const [vendor, setVendor] = useState(po?.vendorId ?? vendorId ?? "");
  const [billNumber, setBillNumber] = useState("");
  const [billDate, setBillDate] = useState(todayIso());
  const [dueDate, setDueDate] = useState("");
  const [taxable, setTaxable] = useState(po ? String(Number(po.taxable)) : "");
  const [tax, setTax] = useState(po ? String(Number(po.tax)) : "");
  const [notes, setNotes] = useState("");
  const save = useMutation({
    mutationFn: () =>
      erpApi.bills.create({
        vendorId: vendor,
        poId: po?.id,
        billNumber: billNumber.trim(),
        billDate,
        ...(dueDate ? { dueDate } : {}),
        taxable: Number(taxable),
        taxAmount: Number(tax) || 0,
        notes: notes.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success("Bill recorded.");
      invalidate(qc);
      onClose();
    },
    onError: (e) => toast.error(errorText(e, "Not recorded.")),
  });
  const total = (Number(taxable) || 0) + (Number(tax) || 0);
  return (
    <Modal
      open
      onClose={onClose}
      title={po ? `Bill for ${po.number}` : "Record vendor bill"}
      subtitle="Bills can't be edited once recorded. A mistake is cancelled and entered again."
      footer={
        <>
          <button className="sd-btn sd-btn--line" onClick={onClose}>
            Cancel
          </button>
          <button className="sd-btn sd-btn--ink" disabled={!vendor || !billNumber.trim() || !(total > 0) || save.isPending} onClick={() => save.mutate()}>
            Record bill
          </button>
        </>
      }
    >
      <div className="erp-form">
        {!po ? (
          <div className="erp-wide">
            <Field label="Vendor">
              <select className="sd-field" value={vendor} onChange={(e) => setVendor(e.target.value)}>
                <option value="">Choose…</option>
                {(vendors.data ?? []).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : null}
        <Field label="Vendor's bill number">
          <input className="sd-field" value={billNumber} maxLength={60} onChange={(e) => setBillNumber(e.target.value)} />
        </Field>
        <Field label="Bill date">
          <input className="sd-field" type="date" value={billDate} onChange={(e) => setBillDate(e.target.value)} />
        </Field>
        <Field label="Taxable value (₹)">
          <input className="sd-field" type="number" min={0} step="0.01" value={taxable} onChange={(e) => setTaxable(e.target.value)} />
        </Field>
        <Field label="GST on the bill (₹)">
          <input className="sd-field" type="number" min={0} step="0.01" value={tax} onChange={(e) => setTax(e.target.value)} />
        </Field>
        <Field label="Due date" hint="Blank uses the vendor's payment terms.">
          <input className="sd-field" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </Field>
        <Field label="Total">
          <input className="sd-field" value={money(total)} readOnly />
        </Field>
        <div className="erp-wide">
          <Field label="Note">
            <input className="sd-field" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

/** Pay a vendor, against one of their open bills or on account (advance). */
export function VendorPayModal({ onClose, vendorId, billId }: { onClose: () => void; vendorId?: string; billId?: string }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [vendor, setVendor] = useState(vendorId ?? "");
  const [bill, setBill] = useState(billId ?? "");
  const [paidOn, setPaidOn] = useState(todayIso());
  const [amount, setAmount] = useState("");
  const [tds, setTds] = useState("");
  const [mode, setMode] = useState<PaymentMode>("NEFT");
  const [reference, setReference] = useState("");
  const vendors = useQuery({ queryKey: ["erp", "vendors", "active"], queryFn: () => erpApi.vendors.list(), enabled: !vendorId });
  const bills = useQuery({
    queryKey: ["erp", "bills", "open", vendor],
    queryFn: () => erpApi.bills.list({ vendorId: vendor, status: "OPEN" }),
    enabled: !!vendor,
  });
  const open = (bills.data?.items ?? []).filter((b) => Number(b.balance) > 0);
  const chosen = open.find((b) => b.id === bill);
  const [filled, setFilled] = useState(false);
  if (chosen && !filled) {
    setFilled(true);
    setAmount(chosen.balance);
  }
  const save = useMutation({
    mutationFn: () =>
      erpApi.vendorPayments.create({
        vendorId: vendor,
        ...(bill ? { billId: bill } : {}),
        paidOn,
        amount: Number(amount),
        tds: Number(tds) || 0,
        mode,
        reference: reference.trim() || undefined,
      }),
    onSuccess: (p) => {
      toast.success(`Payment ${p.number} recorded.`);
      invalidate(qc);
      onClose();
    },
    onError: (e) => toast.error(errorText(e, "Not recorded.")),
  });
  return (
    <Modal
      open
      onClose={onClose}
      title="Pay vendor"
      subtitle="Permanent once saved; a mistake is undone with a reversal."
      footer={
        <>
          <button className="sd-btn sd-btn--line" onClick={onClose}>
            Cancel
          </button>
          <button className="sd-btn sd-btn--ink" disabled={!vendor || !(Number(amount) > 0) || save.isPending} onClick={() => save.mutate()}>
            Record payment
          </button>
        </>
      }
    >
      <div className="erp-form">
        {!vendorId ? (
          <div className="erp-wide">
            <Field label="Vendor">
              <select className="sd-field" value={vendor} onChange={(e) => { setVendor(e.target.value); setBill(""); }}>
                <option value="">Choose…</option>
                {(vendors.data ?? []).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : null}
        <div className="erp-wide">
          <Field label="Against bill">
            <select className="sd-field" value={bill} onChange={(e) => { setBill(e.target.value); setFilled(false); }}>
              <option value="">No bill (advance)</option>
              {open.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.billNumber}: {money(b.balance)} due
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Paid on">
          <input className="sd-field" type="date" value={paidOn} max={todayIso()} onChange={(e) => setPaidOn(e.target.value)} />
        </Field>
        <Field label="Mode">
          <select className="sd-field" value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)}>
            {PAYMENT_MODES.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </Field>
        <Field label="Amount paid (₹)">
          <input className="sd-field" type="number" min={0.01} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="TDS withheld (₹)" hint="Settles the bill along with the amount.">
          <input className="sd-field" type="number" min={0} step="0.01" value={tds} onChange={(e) => setTds(e.target.value)} />
        </Field>
        <div className="erp-wide">
          <Field label="Reference" hint="UTR or cheque number.">
            <input className="sd-field" value={reference} maxLength={200} onChange={(e) => setReference(e.target.value)} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

type Row = { productId: string; description: string; qty: string; unitCost: string; gstRate: string };

/** Create or edit a draft purchase order. */
export function PoEditor({ po }: { po?: PurchaseOrderDetail }) {
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const vendors = useQuery({ queryKey: ["erp", "vendors", "active"], queryFn: () => erpApi.vendors.list() });
  const products = useQuery({ queryKey: ["erp", "products", "sellable"], queryFn: () => erpApi.products.list() });
  const warehouses = useQuery({ queryKey: ["erp", "locations", "WAREHOUSE"], queryFn: () => erpApi.locations.list("WAREHOUSE") });
  const [vendor, setVendor] = useState(po?.vendorId ?? "");
  const [orderDate, setOrderDate] = useState(po?.orderDate.slice(0, 10) ?? todayIso());
  const [expected, setExpected] = useState(po?.expectedDate?.slice(0, 10) ?? "");
  const [deliverTo, setDeliverTo] = useState(po?.deliverToLocationId ?? "");
  const [notes, setNotes] = useState(po?.notes ?? "");
  const [rows, setRows] = useState<Row[]>(
    po?.lines.map((l) => ({
      productId: l.productId ?? "",
      description: l.description,
      qty: String(Number(l.qty)),
      unitCost: String(Number(l.unitCost)),
      gstRate: String(Number(l.gstRate)),
    })) ?? [{ productId: "", description: "", qty: "1", unitCost: "0", gstRate: "18" }],
  );
  const [newFor, setNewFor] = useState<number | null>(null);
  const set = (i: number, p: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const body = (): PoInput => ({
    vendorId: vendor,
    orderDate,
    ...(expected ? { expectedDate: expected } : {}),
    deliverToLocationId: deliverTo || null,
    notes: notes.trim() || undefined,
    lines: rows.map((r) => ({
      ...(r.productId ? { productId: r.productId } : {}),
      description: r.description.trim() || undefined,
      qty: Number(r.qty),
      unitCost: Number(r.unitCost),
      gstRate: Number(r.gstRate),
    })),
  });
  const save = useMutation({
    mutationFn: () => (po ? erpApi.pos.update(po.id, body()) : erpApi.pos.create(body())),
    onSuccess: (p) => {
      toast.success("Purchase order saved.");
      invalidate(qc);
      router.push(`/lms/admin/erp/purchases/${p.id}`);
    },
    onError: (e) => toast.error(errorText(e, "Not saved.")),
  });
  const total = rows.reduce((s, r) => s + Number(r.qty) * Number(r.unitCost) * (1 + Number(r.gstRate) / 100), 0);
  const invalid = !vendor || rows.some((r) => !(Number(r.qty) > 0) || (!r.productId && !r.description.trim()));

  return (
    <>
      {newFor !== null ? (
        <ProductModal
          onClose={(p) => {
            if (p) set(newFor, { productId: p.id, description: p.name, unitCost: String(Number(p.costPrice)), gstRate: String(Number(p.gstRate)) });
            setNewFor(null);
          }}
        />
      ) : null}
      <section className="sd-panel">
        <div className="erp-form">
          <div className="erp-wide">
            <Field label="Vendor">
              <select className="sd-field" value={vendor} onChange={(e) => setVendor(e.target.value)}>
                <option value="">Choose…</option>
                {(vendors.data ?? []).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Order date">
            <input className="sd-field" type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} />
          </Field>
          <Field label="Expected by">
            <input className="sd-field" type="date" value={expected} onChange={(e) => setExpected(e.target.value)} />
          </Field>
          <div className="erp-wide">
            <Field label="Deliver to">
              <select className="sd-field" value={deliverTo} onChange={(e) => setDeliverTo(e.target.value)}>
                <option value="">Decide when receiving</option>
                {(warehouses.data ?? []).map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
      </section>
      <section className="sd-panel">
        <div className="sd-panel-head">
          <h2>Items</h2>
        </div>
        <div style={{ display: "grid", gap: "1rem" }}>
          {rows.map((r, i) => (
            <div key={i} className="erp-line">
              <div className="erp-form">
                <Field label={`Item ${i + 1}`}>
                  <select
                    className="sd-field"
                    value={r.productId}
                    onChange={(e) => {
                      const p = products.data?.find((x) => x.id === e.target.value);
                      set(i, p ? { productId: p.id, description: p.name, unitCost: String(Number(p.costPrice)), gstRate: String(Number(p.gstRate)) } : { productId: "" });
                    }}
                  >
                    <option value="">Other (type below)</option>
                    {(products.data ?? []).filter((p) => p.type !== "KIT").map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sku})
                      </option>
                    ))}
                  </select>
                  <button type="button" className="sd-btn sd-btn--line" style={{ marginTop: "0.4rem" }} onClick={() => setNewFor(i)}>
                    <Plus aria-hidden /> New product
                  </button>
                </Field>
                <Field label="Description">
                  <input className="sd-field" value={r.description} maxLength={500} onChange={(e) => set(i, { description: e.target.value })} />
                </Field>
              </div>
              <div className="erp-line-nums" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
                <Field label="Qty">
                  <input className="sd-field" type="number" min={0.01} step="0.01" value={r.qty} onChange={(e) => set(i, { qty: e.target.value })} />
                </Field>
                <Field label="Unit cost (₹)">
                  <input className="sd-field" type="number" min={0} step="0.01" value={r.unitCost} onChange={(e) => set(i, { unitCost: e.target.value })} />
                </Field>
                <Field label="GST %">
                  <select className="sd-field" value={r.gstRate} onChange={(e) => set(i, { gstRate: e.target.value })}>
                    {GST_RATES.map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </select>
                </Field>
              </div>
              {rows.length > 1 ? (
                <button className="sd-btn sd-btn--line" style={{ justifySelf: "start" }} onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>
                  <Trash2 aria-hidden /> Remove
                </button>
              ) : null}
            </div>
          ))}
          <button
            className="sd-btn sd-btn--line"
            style={{ justifySelf: "start" }}
            onClick={() => setRows((rs) => [...rs, { productId: "", description: "", qty: "1", unitCost: "0", gstRate: "18" }])}
          >
            <Plus aria-hidden /> Add item
          </button>
        </div>
      </section>
      <section className="sd-panel">
        <Field label="Notes">
          <textarea className="sd-field" rows={2} value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <p style={{ margin: "1rem 0" }}>
          Approximate total with GST: <strong>{money(total)}</strong>
        </p>
        <div className="erp-bar">
          <button className="sd-btn sd-btn--ink" disabled={invalid || save.isPending} onClick={() => save.mutate()}>
            {po ? "Save changes" : "Save draft"}
          </button>
          <button className="sd-btn sd-btn--line" onClick={() => router.back()}>
            Cancel
          </button>
        </div>
      </section>
    </>
  );
}
