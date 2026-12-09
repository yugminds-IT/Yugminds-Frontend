"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Modal from "@/components/portal/Modal";
import ConfirmModal from "@/components/portal/ConfirmModal";
import { useToast } from "@/components/ui/toast";
import { erpApi, type SalesDocDetail } from "@/lib/api/erp.api";
import PaymentModal from "@/components/erp/PaymentModal";
import { DOC_LABEL, DocStatusPill, Empty, ErpHero, Field, Loading, date, errorText, money, useCan } from "@/components/erp/ui";

export default function SalesDocPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const router = useRouter();
  const q = useQuery({ queryKey: ["erp", "sale", id], queryFn: () => erpApi.sales.get(id) });
  const [dialog, setDialog] = useState<null | "issue" | "cancel" | "discard" | "credit" | "pay">(null);
  const [reason, setReason] = useState("");

  const act = (fn: () => Promise<unknown>, ok: string, then?: (r: unknown) => void) => ({
    mutationFn: fn,
    onSuccess: (r: unknown) => {
      toast.success(ok);
      setDialog(null);
      setReason("");
      void qc.invalidateQueries({ queryKey: ["erp"] });
      then?.(r);
    },
    onError: (e: unknown) => toast.error(errorText(e)),
  });
  const issue = useMutation(act(() => erpApi.sales.issue(id), "Issued."));
  const cancel = useMutation(act(() => erpApi.sales.cancel(id, reason.trim()), "Invoice cancelled."));
  const discard = useMutation(act(() => erpApi.sales.discard(id), "Draft discarded.", () => router.push("/lms/admin/erp/sales")));
  const accept = useMutation(act(() => erpApi.sales.quoteStatus(id, "ACCEPTED"), "Marked accepted."));
  const decline = useMutation(act(() => erpApi.sales.quoteStatus(id, "DECLINED"), "Marked declined."));
  const convert = useMutation(
    act(() => erpApi.sales.convert(id), "Draft invoice created.", (r) => router.push(`/lms/admin/erp/sales/${(r as { id: string }).id}`)),
  );
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const fileName = () => {
    const d = q.data;
    return [d?.number ?? "draft", d?.erpSchool.name].filter(Boolean).join(" ").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".pdf";
  };
  const save = (url: string, name: string) => {
    // A blob URL opened in a tab is named by its uuid; a download link keeps our name.
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
  };
  const pdf = useMutation({
    mutationFn: (_mode: "preview" | "download") => erpApi.sales.pdf(id),
    onSuccess: (blob, mode) => {
      const url = URL.createObjectURL(blob);
      if (mode === "preview") return setPreview({ url, name: fileName() });
      save(url, fileName());
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
    onError: (e) => toast.error(errorText(e, "PDF failed.")),
  });
  const closePreview = () => {
    if (preview) URL.revokeObjectURL(preview.url);
    setPreview(null);
  };

  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty title="Not found">{errorText(q.error)}</Empty>;
  const d = q.data;
  const isInv = d.kind === "INVOICE";
  const isQuote = d.kind === "QUOTATION";
  const editPerm = isQuote ? can("sales.quote") : can("sales.invoice");
  const openQuote = isQuote && ["DRAFT", "ISSUED", "ACCEPTED"].includes(d.status);
  const owing = Number(d.balance ?? 0) > 0;

  return (
    <>
      <ErpHero
        title={`${DOC_LABEL[d.kind]} ${d.number ?? "(draft)"}`}
        sub={
          <>
            <Link href={`/lms/admin/erp/schools/${d.erpSchoolId}`} style={{ color: "inherit" }}>
              {d.erpSchool.name}
            </Link>
            . Total <strong>{money(d.total)}</strong>
            {d.balance != null ? (
              <>
                , balance <strong>{money(d.balance)}</strong>
              </>
            ) : null}
            .
          </>
        }
      >
        <button className="sd-btn sd-btn--ghost-dark" onClick={() => pdf.mutate("preview")} disabled={pdf.isPending}>
          {pdf.isPending ? "Preparing…" : "Preview"}
        </button>
        <button className="sd-btn sd-btn--ghost-dark" onClick={() => pdf.mutate("download")} disabled={pdf.isPending}>
          Download PDF
        </button>
        {editPerm && (d.status === "DRAFT" || openQuote) ? (
          <Link className="sd-btn sd-btn--ghost-dark" href={`/lms/admin/erp/sales/${id}/edit`}>
            Edit
          </Link>
        ) : null}
        {editPerm && d.status === "DRAFT" ? (
          <button className="sd-btn sd-btn--amber" onClick={() => setDialog("issue")}>
            {isQuote ? "Mark as sent" : "Issue invoice"}
          </button>
        ) : null}
        {isInv && d.status === "DRAFT" && editPerm ? (
          <button className="sd-btn sd-btn--ghost-dark" onClick={() => setDialog("discard")}>
            Discard
          </button>
        ) : null}
        {openQuote && can("sales.quote") && d.status !== "ACCEPTED" ? (
          <button className="sd-btn sd-btn--ghost-dark" onClick={() => accept.mutate()}>
            Accepted
          </button>
        ) : null}
        {openQuote && can("sales.quote") ? (
          <button className="sd-btn sd-btn--ghost-dark" onClick={() => decline.mutate()}>
            Declined
          </button>
        ) : null}
        {openQuote && can("sales.invoice") ? (
          <button className="sd-btn sd-btn--amber" onClick={() => convert.mutate()} disabled={convert.isPending}>
            Convert to invoice
          </button>
        ) : null}
        {isInv && d.status === "ISSUED" && owing && can("payments.record") ? (
          <button className="sd-btn sd-btn--amber" onClick={() => setDialog("pay")}>
            Record payment
          </button>
        ) : null}
        {isInv && d.status === "ISSUED" && can("sales.invoice") ? (
          <button className="sd-btn sd-btn--ghost-dark" onClick={() => setDialog("credit")}>
            Credit note
          </button>
        ) : null}
        {isInv && d.status === "ISSUED" && can("sales.cancel") ? (
          <button className="sd-btn sd-btn--ghost-dark" onClick={() => setDialog("cancel")}>
            Cancel invoice
          </button>
        ) : null}
      </ErpHero>

      <div className="erp-grid">
        <section className="sd-panel">
          <div className="sd-panel-head">
            <h2>Details</h2>
            <DocStatusPill doc={d} />
          </div>
          <dl className="erp-dl">
            <dt>Date</dt>
            <dd>{date(d.issueDate)}</dd>
            {d.dueDate ? (
              <>
                <dt>{isQuote ? "Valid until" : "Due"}</dt>
                <dd>{date(d.dueDate)}</dd>
              </>
            ) : null}
            <dt>Bill to</dt>
            <dd>
              {d.billingName ?? d.erpSchool.billingName ?? d.erpSchool.name}
              <br />
              <small className="erp-muted">{d.billingAddress ?? d.erpSchool.billingAddress}</small>
            </dd>
            <dt>GSTIN</dt>
            <dd>{(d.status === "DRAFT" ? d.erpSchool.gstin : d.buyerGstin) ?? "Unregistered"}</dd>
            {d.buyerPan || d.buyerPhone || d.buyerEmail ? (
              <>
                <dt>Contact</dt>
                <dd>{[d.buyerPan && `PAN ${d.buyerPan}`, d.buyerPhone, d.buyerEmail].filter(Boolean).join(" · ")}</dd>
              </>
            ) : null}
            <dt>Tax</dt>
            <dd>{d.intraState ? "CGST + SGST" : "IGST"}{d.status === "DRAFT" ? " (confirmed on issue)" : ""}</dd>
            {d.sourceDoc ? (
              <>
                <dt>From</dt>
                <dd>
                  <Link className="sd-link" href={`/lms/admin/erp/sales/${d.sourceDoc.id}`}>
                    {DOC_LABEL[d.sourceDoc.kind]} {d.sourceDoc.number ?? "(draft)"}
                  </Link>
                </dd>
              </>
            ) : null}
            {d.reason ? (
              <>
                <dt>Reason</dt>
                <dd>{d.reason}</dd>
              </>
            ) : null}
            {d.cancelReason ? (
              <>
                <dt>Cancelled</dt>
                <dd>{d.cancelReason}</dd>
              </>
            ) : null}
            {d.notes ? (
              <>
                <dt>Notes</dt>
                <dd>{d.notes}</dd>
              </>
            ) : null}
          </dl>
        </section>
        <section className="sd-panel">
          <div className="sd-panel-head">
            <h2>Totals</h2>
          </div>
          <dl className="erp-totals">
            <dt>Taxable value</dt>
            <dd>{money(d.taxable)}</dd>
            {d.intraState ? (
              <>
                <dt>CGST</dt>
                <dd>{money(d.cgst)}</dd>
                <dt>SGST</dt>
                <dd>{money(d.sgst)}</dd>
              </>
            ) : (
              <>
                <dt>IGST</dt>
                <dd>{money(d.igst)}</dd>
              </>
            )}
            {Number(d.roundOff) ? (
              <>
                <dt>Round off</dt>
                <dd>{money(d.roundOff)}</dd>
              </>
            ) : null}
            <dt>Total</dt>
            <dd className="erp-grand">{money(d.total)}</dd>
            {d.balance != null ? (
              <>
                <dt>Paid (incl. TDS)</dt>
                <dd>{money(d.paid)}</dd>
                <dt>Credited</dt>
                <dd>{money(d.credited)}</dd>
                <dt>Balance</dt>
                <dd className="erp-grand">{money(d.balance)}</dd>
              </>
            ) : null}
          </dl>
        </section>
      </div>

      <section className="sd-panel">
        <div className="sd-panel-head">
          <h2>Items</h2>
        </div>
        <div className="erp-table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>HSN/SAC</th>
                <th className="r">Qty</th>
                <th className="r">Rate</th>
                <th className="r">Disc</th>
                <th className="r">Taxable</th>
                <th className="r">GST</th>
                <th className="r">Total</th>
              </tr>
            </thead>
            <tbody>
              {d.lines.map((l) => (
                <tr key={l.id}>
                  <td>{l.description}</td>
                  <td>{l.hsnSac ?? "-"}</td>
                  <td className="r">
                    {Number(l.qty)} <small>{l.unit}</small>
                  </td>
                  <td className="r">{money(l.unitPrice)}</td>
                  <td className="r">{Number(l.discountPct) ? `${Number(l.discountPct)}%` : "-"}</td>
                  <td className="r">{money(l.taxable)}</td>
                  <td className="r">
                    {money(Number(l.cgst) + Number(l.sgst) + Number(l.igst))} <small>{Number(l.gstRate)}%</small>
                  </td>
                  <td className="r">{money(l.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {d.allocations.length || d.derivedDocs.length ? (
        <section className="sd-panel">
          <div className="sd-panel-head">
            <h2>Payments and related documents</h2>
          </div>
          <table className="erp-table">
            <tbody>
              {d.allocations.map((a) => (
                <tr key={a.id}>
                  <td>
                    Payment {a.payment.number} <small>{a.payment.mode}</small>
                  </td>
                  <td>{date(a.payment.receivedOn)}</td>
                  <td className="r">{money(a.amount)}</td>
                </tr>
              ))}
              {d.derivedDocs.map((x) => (
                <tr key={x.id}>
                  <td>
                    <Link href={`/lms/admin/erp/sales/${x.id}`}>
                      {DOC_LABEL[x.kind]} {x.number ?? "(draft)"}
                    </Link>
                  </td>
                  <td>{date(x.issueDate)}</td>
                  <td className="r">{money(x.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <ConfirmModal
        open={dialog === "issue"}
        onClose={() => setDialog(null)}
        title={isQuote ? "Mark this quotation as sent?" : "Issue this invoice?"}
        confirmLabel={isQuote ? "Mark as sent" : "Issue"}
        busy={issue.isPending}
        onConfirm={() => issue.mutate()}
      >
        {isQuote
          ? "You can still edit it until it is converted."
          : `It gets the next invoice number and its amounts are frozen for good.${d.stockLocationId ? " Stocked items leave the chosen warehouse for the school." : ""}`}
      </ConfirmModal>
      <ConfirmModal
        open={dialog === "discard"}
        onClose={() => setDialog(null)}
        title="Discard this draft?"
        confirmLabel="Discard"
        danger
        busy={discard.isPending}
        onConfirm={() => discard.mutate()}
      >
        It has no number yet, so nothing is lost from the invoice series.
      </ConfirmModal>
      <Modal
        open={!!preview}
        wide
        onClose={closePreview}
        title={`Preview ${d.number ?? "draft"}`}
        footer={
          <>
            <button className="sd-btn sd-btn--line" onClick={closePreview}>
              Close
            </button>
            <button className="sd-btn sd-btn--amber" onClick={() => preview && save(preview.url, preview.name)}>
              Download PDF
            </button>
          </>
        }
      >
        {preview ? <iframe className="erp-pdf" src={preview.url} title="Invoice preview" /> : null}
      </Modal>
      <Modal
        open={dialog === "cancel"}
        onClose={() => setDialog(null)}
        title={`Cancel ${d.number}?`}
        subtitle="Only possible before any payment or credit note. The number is kept, marked cancelled, and delivered stock goes back."
        footer={
          <>
            <button className="sd-btn sd-btn--line" onClick={() => setDialog(null)}>
              Keep it
            </button>
            <button className="sd-btn sd-btn--danger" disabled={reason.trim().length < 3 || cancel.isPending} onClick={() => cancel.mutate()}>
              Cancel invoice
            </button>
          </>
        }
      >
        <Field label="Reason">
          <textarea className="sd-field" rows={2} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Modal>
      {dialog === "credit" ? <CreditNoteModal doc={d} onClose={() => setDialog(null)} /> : null}
      {dialog === "pay" ? <PaymentModal onClose={() => setDialog(null)} schoolId={d.erpSchoolId} invoiceId={d.id} /> : null}
    </>
  );
}

function CreditNoteModal({ doc, onClose }: { doc: SalesDocDetail; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const router = useRouter();
  const [qty, setQty] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [restock, setRestock] = useState("");
  const warehouses = useQuery({ queryKey: ["erp", "locations", "WAREHOUSE"], queryFn: () => erpApi.locations.list("WAREHOUSE") });
  const left = (lineId: string, total: string) => Number(total) - Number(doc.creditedQty[lineId] ?? 0);
  const lines = Object.entries(qty)
    .filter(([, v]) => Number(v) > 0)
    .map(([sourceLineId, v]) => ({ sourceLineId, qty: Number(v) }));
  const save = useMutation({
    mutationFn: () => erpApi.sales.creditNote(doc.id, { reason: reason.trim(), lines, ...(restock ? { restockLocationId: restock } : {}) }),
    onSuccess: (cn) => {
      toast.success(`Credit note ${cn.number} issued.`);
      void qc.invalidateQueries({ queryKey: ["erp"] });
      router.push(`/lms/admin/erp/sales/${cn.id}`);
    },
    onError: (e) => toast.error(errorText(e, "Not issued.")),
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={`Credit note against ${doc.number}`}
      subtitle="For returns, price corrections or anything billed in error. It is issued immediately and numbered."
      wide
      footer={
        <>
          <button className="sd-btn sd-btn--line" onClick={onClose}>
            Cancel
          </button>
          <button className="sd-btn sd-btn--ink" disabled={!lines.length || reason.trim().length < 3 || save.isPending} onClick={() => save.mutate()}>
            Issue credit note
          </button>
        </>
      }
    >
      <table className="erp-table">
        <thead>
          <tr>
            <th>Item</th>
            <th className="r">Left to credit</th>
            <th className="r">Credit qty</th>
          </tr>
        </thead>
        <tbody>
          {doc.lines.map((l) => (
            <tr key={l.id}>
              <td>
                {l.description} <small>{money(l.unitPrice)} each</small>
              </td>
              <td className="r">
                {left(l.id, l.qty)} <small>{l.unit}</small>
              </td>
              <td className="r">
                <input
                  className="sd-field"
                  style={{ width: "6.5rem", padding: "0.35rem 0.6rem", textAlign: "right" }}
                  type="number"
                  min={0}
                  max={left(l.id, l.qty)}
                  step="0.01"
                  disabled={left(l.id, l.qty) <= 0}
                  aria-label={`Credit quantity for ${l.description}`}
                  value={qty[l.id] ?? ""}
                  onChange={(e) => setQty((q) => ({ ...q, [l.id]: e.target.value }))}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="erp-form" style={{ marginTop: "1rem" }}>
        <div className="erp-wide">
          <Field label="Reason">
            <textarea className="sd-field" rows={2} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
        <div className="erp-wide">
          <Field label="Goods coming back?" hint="Stocked items move from the school back into this warehouse.">
            <select className="sd-field" value={restock} onChange={(e) => setRestock(e.target.value)}>
              <option value="">No stock movement</option>
              {(warehouses.data ?? []).map((w) => (
                <option key={w.id} value={w.id}>
                  Back into {w.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>
    </Modal>
  );
}
