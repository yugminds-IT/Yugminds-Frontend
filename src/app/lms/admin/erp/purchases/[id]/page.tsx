"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Modal from "@/components/portal/Modal";
import ConfirmModal from "@/components/portal/ConfirmModal";
import { useToast } from "@/components/ui/toast";
import { erpApi, type PurchaseOrderDetail } from "@/lib/api/erp.api";
import { BillModal } from "@/components/erp/purchase";
import { Empty, ErpHero, Field, Loading, date, errorText, money, titleCase, useCan, when } from "@/components/erp/ui";

export default function PoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["erp", "po", id], queryFn: () => erpApi.pos.get(id) });
  const [dialog, setDialog] = useState<null | "place" | "cancel" | "receive" | "bill">(null);
  const [reason, setReason] = useState("");
  const done = (msg: string) => () => {
    toast.success(msg);
    setDialog(null);
    void qc.invalidateQueries({ queryKey: ["erp"] });
  };
  const place = useMutation({ mutationFn: () => erpApi.pos.place(id), onSuccess: done("Order placed."), onError: (e) => toast.error(errorText(e)) });
  const cancel = useMutation({ mutationFn: () => erpApi.pos.cancel(id, reason.trim()), onSuccess: done("Order cancelled."), onError: (e) => toast.error(errorText(e)) });

  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty title="Not found">{errorText(q.error)}</Empty>;
  const po = q.data;
  const open = po.status === "ORDERED" || po.status === "PARTIAL";

  return (
    <>
      <ErpHero
        title={`Purchase order ${po.number}`}
        sub={
          <>
            {po.vendor.name}. {titleCase(po.status === "PARTIAL" ? "PARTLY_RECEIVED" : po.status)}. Total <strong>{money(po.total)}</strong> ({po.intraState ? "CGST + SGST" : "IGST"}).
          </>
        }
      >
        {po.status === "DRAFT" && can("purchase.manage") ? (
          <>
            <button className="sd-btn sd-btn--amber" onClick={() => setDialog("place")}>
              Place order
            </button>
            <Link className="sd-btn sd-btn--ghost-dark" href={`/lms/admin/erp/purchases/${id}/edit`}>
              Edit
            </Link>
          </>
        ) : null}
        {open && can("purchase.receive") ? (
          <button className="sd-btn sd-btn--amber" onClick={() => setDialog("receive")}>
            Receive goods
          </button>
        ) : null}
        {po.status !== "DRAFT" && po.status !== "CANCELLED" && can("purchase.manage") ? (
          <button className="sd-btn sd-btn--ghost-dark" onClick={() => setDialog("bill")}>
            Record bill
          </button>
        ) : null}
        {(po.status === "DRAFT" || (open && po.lines.every((l) => Number(l.receivedQty) === 0))) && can("purchase.manage") ? (
          <button className="sd-btn sd-btn--ghost-dark" onClick={() => setDialog("cancel")}>
            Cancel order
          </button>
        ) : null}
      </ErpHero>

      <section className="sd-panel">
        <div className="sd-panel-head">
          <div>
            <h2>Items</h2>
            <p>
              Ordered {date(po.orderDate)}
              {po.expectedDate ? `, expected ${date(po.expectedDate)}` : ""}.{po.cancelReason ? ` Cancelled: ${po.cancelReason}` : ""}
            </p>
          </div>
        </div>
        <div className="erp-table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Item</th>
                <th className="r">Ordered</th>
                <th className="r">Received</th>
                <th className="r">Unit cost</th>
                <th className="r">GST</th>
                <th className="r">Total</th>
              </tr>
            </thead>
            <tbody>
              {po.lines.map((l) => (
                <tr key={l.id}>
                  <td>
                    {l.description}
                    {l.product ? <small> {l.product.sku}</small> : null}
                  </td>
                  <td className="r">{Number(l.qty)}</td>
                  <td className="r">
                    {Number(l.receivedQty)} {Number(l.receivedQty) >= Number(l.qty) ? <span className="erp-pill" data-tone="in">Done</span> : null}
                  </td>
                  <td className="r">{money(l.unitCost)}</td>
                  <td className="r">
                    {money(l.tax)} <small>{Number(l.gstRate)}%</small>
                  </td>
                  <td className="r">{money(l.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {po.receipts.length || po.bills.length ? (
        <section className="sd-panel">
          <div className="sd-panel-head">
            <h2>Deliveries and bills</h2>
          </div>
          <table className="erp-table">
            <tbody>
              {po.receipts.map((r) => (
                <tr key={r.id} data-reversed={!!r.reversedBy}>
                  <td>
                    Received {r.qty} {r.product.unit} of {r.product.name} into {r.toLocation?.name}
                    {r.reference ? <small> {r.reference}</small> : null}
                  </td>
                  <td className="r">{when(r.createdAt)}</td>
                </tr>
              ))}
              {po.bills.map((b) => (
                <tr key={b.id} data-off={b.status === "CANCELLED"}>
                  <td>
                    Bill {b.billNumber} for {money(b.total)}
                  </td>
                  <td className="r">{date(b.billDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <ConfirmModal open={dialog === "place"} onClose={() => setDialog(null)} title={`Place ${po.number}?`} confirmLabel="Place order" busy={place.isPending} onConfirm={() => place.mutate()}>
        Its items and prices are fixed from now on. You can still cancel it until something is received.
      </ConfirmModal>
      <Modal
        open={dialog === "cancel"}
        onClose={() => setDialog(null)}
        title={`Cancel ${po.number}?`}
        footer={
          <>
            <button className="sd-btn sd-btn--line" onClick={() => setDialog(null)}>
              Keep it
            </button>
            <button className="sd-btn sd-btn--danger" disabled={reason.trim().length < 3 || cancel.isPending} onClick={() => cancel.mutate()}>
              Cancel order
            </button>
          </>
        }
      >
        <Field label="Reason">
          <textarea className="sd-field" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Modal>
      {dialog === "receive" ? <ReceiveModal po={po} onClose={() => setDialog(null)} /> : null}
      {dialog === "bill" ? <BillModal po={po} onClose={() => setDialog(null)} /> : null}
    </>
  );
}

function ReceiveModal({ po, onClose }: { po: PurchaseOrderDetail; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const left = (l: PurchaseOrderDetail["lines"][number]) => Number(l.qty) - Number(l.receivedQty);
  const [qty, setQty] = useState<Record<string, string>>(Object.fromEntries(po.lines.filter((l) => left(l) > 0).map((l) => [l.id, String(left(l))])));
  const [loc, setLoc] = useState(po.deliverToLocationId ?? "");
  const [reference, setReference] = useState("");
  const warehouses = useQuery({ queryKey: ["erp", "locations", "WAREHOUSE"], queryFn: () => erpApi.locations.list("WAREHOUSE") });
  const lines = Object.entries(qty).filter(([, v]) => Number(v) > 0).map(([lineId, v]) => ({ lineId, qty: Number(v) }));
  const save = useMutation({
    mutationFn: () => erpApi.pos.receive(po.id, { lines, ...(loc ? { locationId: loc } : {}), reference: reference.trim() || undefined }),
    onSuccess: () => {
      toast.success("Goods received into stock.");
      void qc.invalidateQueries({ queryKey: ["erp"] });
      onClose();
    },
    onError: (e) => toast.error(errorText(e, "Not received.")),
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={`Receive against ${po.number}`}
      subtitle="Stocked items go into the warehouse at the order's unit cost; their average cost is updated."
      wide
      footer={
        <>
          <button className="sd-btn sd-btn--line" onClick={onClose}>
            Cancel
          </button>
          <button className="sd-btn sd-btn--ink" disabled={!lines.length || save.isPending} onClick={() => save.mutate()}>
            Receive
          </button>
        </>
      }
    >
      <div className="erp-form" style={{ marginBottom: "1rem" }}>
        <Field label="Into warehouse">
          <select className="sd-field" value={loc} onChange={(e) => setLoc(e.target.value)}>
            <option value="">Choose…</option>
            {(warehouses.data ?? []).map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Delivery challan / reference">
          <input className="sd-field" value={reference} maxLength={200} onChange={(e) => setReference(e.target.value)} />
        </Field>
      </div>
      <table className="erp-table">
        <thead>
          <tr>
            <th>Item</th>
            <th className="r">Still due</th>
            <th className="r">Receiving now</th>
          </tr>
        </thead>
        <tbody>
          {po.lines.filter((l) => left(l) > 0).map((l) => (
            <tr key={l.id}>
              <td>{l.description}</td>
              <td className="r">{left(l)}</td>
              <td className="r">
                <input
                  className="sd-field"
                  style={{ width: "6.5rem", padding: "0.35rem 0.6rem", textAlign: "right" }}
                  type="number"
                  min={0}
                  max={left(l)}
                  step={l.product && l.product.type !== "SERVICE" ? 1 : 0.01}
                  aria-label={`Receive ${l.description}`}
                  value={qty[l.id] ?? ""}
                  onChange={(e) => setQty((x) => ({ ...x, [l.id]: e.target.value }))}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Modal>
  );
}
