"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import Modal from "@/components/portal/Modal";
import { useToast } from "@/components/ui/toast";
import { erpApi, type ErpEventDetail } from "@/lib/api/erp.api";
import { EventModal, ExpenseModal } from "@/components/erp/ops";
import { Empty, ErpHero, Field, Loading, date, errorText, money, titleCase, useCan } from "@/components/erp/ui";

export default function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const can = useCan();
  const q = useQuery({ queryKey: ["erp", "event", id], queryFn: () => erpApi.events.get(id) });
  const [dialog, setDialog] = useState<null | "edit" | "kits" | "expense">(null);
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty title="Not found">{errorText(q.error)}</Empty>;
  const e = q.data;
  const m = e.money;

  return (
    <>
      <ErpHero
        title={e.name}
        sub={
          <>
            {e.code}, {titleCase(e.type).toLowerCase()}, {date(e.startDate)}
            {e.endDate !== e.startDate ? ` to ${date(e.endDate)}` : ""}. {titleCase(e.status)}.
            {e.erpSchool ? (
              <>
                {" "}
                At{" "}
                <Link href={`/lms/admin/erp/schools/${e.erpSchool.id}`} style={{ color: "inherit" }}>
                  {e.erpSchool.name}
                </Link>
                .
              </>
            ) : e.venue ? ` At ${e.venue}.` : ""}
          </>
        }
      >
        {can("events.manage") ? (
          <button className="sd-btn sd-btn--ghost-dark" onClick={() => setDialog("edit")}>
            Edit
          </button>
        ) : null}
        {can("stock.move") ? (
          <button className="sd-btn sd-btn--amber" onClick={() => setDialog("kits")}>
            Kits and material
          </button>
        ) : null}
        {can("expenses.submit") ? (
          <button className="sd-btn sd-btn--ghost-dark" onClick={() => setDialog("expense")}>
            Add expense
          </button>
        ) : null}
        {can("sales.invoice") ? (
          <Link className="sd-btn sd-btn--ghost-dark" href={`/lms/admin/erp/sales/new?kind=INVOICE&event=${id}${e.erpSchoolId ? `&school=${e.erpSchoolId}` : ""}`}>
            Invoice for event
          </Link>
        ) : null}
      </ErpHero>

      <div className="sd-ledger">
        <div>
          <span className="sd-l">Revenue</span>
          <span className="sd-n">{money(m.revenue)}</span>
          <small>invoiced, before GST</small>
        </div>
        <div>
          <span className="sd-l">Cost</span>
          <span className="sd-n" style={{ color: m.overBudget ? "var(--sd-late)" : undefined }}>
            {money(m.cost)}
          </span>
          <small>{Number(m.budget) ? `budget ${money(m.budget)}` : "no budget set"}</small>
        </div>
        <div>
          <span className="sd-l">Profit</span>
          <span className="sd-n" style={{ color: Number(m.profit) < 0 ? "var(--sd-late)" : undefined }}>
            {money(m.profit)}
          </span>
        </div>
        <div>
          <span className="sd-l">Participants</span>
          <span className="sd-n">{e.participants}</span>
          <small>{e.participants && Number(m.cost) ? `${money(Number(m.cost) / e.participants)} cost each` : ""}</small>
        </div>
      </div>

      <div className="erp-grid">
        <StaffPanel event={e} editable={can("events.manage")} />
        <section className="sd-panel">
          <div className="sd-panel-head">
            <div>
              <h2>Kits at the event</h2>
              <p>Material used up so far costs {money(m.material)}.</p>
            </div>
          </div>
          {!e.stock.length ? (
            <Empty title="Nothing out right now" />
          ) : (
            <table className="erp-table">
              <tbody>
                {e.stock.map((s) => (
                  <tr key={s.product.id}>
                    <td>{s.product.name}</td>
                    <td className="r">
                      {s.qty} <small>{s.product.unit}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <div className="erp-grid">
        <section className="sd-panel">
          <div className="sd-panel-head">
            <div>
              <h2>Expenses</h2>
              <p>Approved spend counts ({money(m.expenses)}, excluding GST).</p>
            </div>
          </div>
          {!e.expenses.length ? (
            <Empty title="No expenses yet" />
          ) : (
            <table className="erp-table">
              <tbody>
                {e.expenses.map((x) => (
                  <tr key={x.id} data-off={x.status === "REJECTED"}>
                    <td>
                      {x.description}
                      <br />
                      <small>
                        {x.number}, {titleCase(x.category)}, {titleCase(x.status)}
                      </small>
                    </td>
                    <td className="r">{money(x.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="sd-panel">
          <div className="sd-panel-head">
            <h2>Invoices</h2>
          </div>
          {!e.invoices.length ? (
            <Empty title="Nothing invoiced yet" />
          ) : (
            <table className="erp-table">
              <tbody>
                {e.invoices.map((i) => (
                  <tr key={i.id}>
                    <td>
                      <Link href={`/lms/admin/erp/sales/${i.id}`}>{i.number}</Link> <small>{i.erpSchool.name}</small>
                    </td>
                    <td className="r">{money(i.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      {dialog === "edit" ? <EventModal event={e} onClose={() => setDialog(null)} /> : null}
      {dialog === "expense" ? <ExpenseModal eventId={id} onClose={() => setDialog(null)} /> : null}
      {dialog === "kits" ? <KitsModal event={e} onClose={() => setDialog(null)} /> : null}
    </>
  );
}

function StaffPanel({ event, editable }: { event: ErpEventDetail; editable: boolean }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState(event.staff.map((s) => ({ staffId: s.staffId, duty: s.duty ?? "" })));
  const staff = useQuery({ queryKey: ["erp", "staff", "active"], queryFn: () => erpApi.staff.list(), enabled: editing });
  const save = useMutation({
    mutationFn: () => erpApi.events.setStaff(event.id, rows.filter((r) => r.staffId).map((r) => ({ staffId: r.staffId, duty: r.duty.trim() || undefined }))),
    onSuccess: () => {
      toast.success("Team saved.");
      setEditing(false);
      void qc.invalidateQueries({ queryKey: ["erp", "event", event.id] });
    },
    onError: (e) => toast.error(errorText(e)),
  });
  return (
    <section className="sd-panel">
      <div className="sd-panel-head">
        <h2>Team</h2>
        {editable && !editing ? (
          <button className="sd-btn sd-btn--line" onClick={() => setEditing(true)}>
            Change
          </button>
        ) : null}
      </div>
      {!editing ? (
        !event.staff.length ? (
          <Empty title="Nobody assigned" />
        ) : (
          <table className="erp-table">
            <tbody>
              {event.staff.map((s) => (
                <tr key={s.staffId}>
                  <td>
                    <Link href={`/lms/admin/erp/staff/${s.staffId}`}>{s.staff.name}</Link> <small>{s.staff.designation}</small>
                  </td>
                  <td>{s.duty ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      ) : (
        <div style={{ display: "grid", gap: "0.6rem" }}>
          {rows.map((r, i) => (
            <div key={i} className="erp-bar">
              <select className="sd-field" style={{ flex: "1 1 12rem" }} value={r.staffId} aria-label="Staff member" onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, staffId: e.target.value } : y)))}>
                <option value="">Choose…</option>
                {(staff.data ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input className="sd-field" style={{ flex: "1 1 10rem" }} placeholder="Duty" value={r.duty} aria-label="Duty" onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, duty: e.target.value } : y)))} />
              <button className="sd-btn sd-btn--line" aria-label="Remove" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}>
                <Trash2 aria-hidden />
              </button>
            </div>
          ))}
          <div className="erp-bar">
            <button className="sd-btn sd-btn--line" onClick={() => setRows((x) => [...x, { staffId: "", duty: "" }])}>
              <Plus aria-hidden /> Add person
            </button>
            <button className="sd-btn sd-btn--ink" disabled={save.isPending} onClick={() => save.mutate()}>
              Save team
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function KitsModal({ event, onClose }: { event: ErpEventDetail; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [action, setAction] = useState<"OUT" | "BACK" | "CONSUME">("OUT");
  const [productId, setProductId] = useState("");
  const [qty, setQty] = useState("1");
  const [warehouseId, setWarehouseId] = useState("");
  const [reason, setReason] = useState("");
  const products = useQuery({ queryKey: ["erp", "products", "stocked"], queryFn: () => erpApi.products.list() });
  const warehouses = useQuery({ queryKey: ["erp", "locations", "WAREHOUSE"], queryFn: () => erpApi.locations.list("WAREHOUSE") });
  const save = useMutation({
    mutationFn: () => erpApi.events.kits(event.id, { action, productId, qty: Number(qty), ...(action !== "CONSUME" ? { warehouseId } : {}), reason: reason.trim() || undefined }),
    onSuccess: () => {
      toast.success("Recorded in the stock ledger.");
      void qc.invalidateQueries({ queryKey: ["erp"] });
      onClose();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const choices = action === "OUT" ? (products.data ?? []).filter((p) => p.type !== "SERVICE") : event.stock.map((s) => ({ id: s.product.id, name: s.product.name, sku: s.product.sku }));
  return (
    <Modal
      open
      onClose={onClose}
      title="Kits and material"
      footer={
        <>
          <button className="sd-btn sd-btn--line" onClick={onClose}>
            Cancel
          </button>
          <button
            className="sd-btn sd-btn--ink"
            disabled={!productId || !(Number(qty) > 0) || (action !== "CONSUME" && !warehouseId) || (action === "CONSUME" && !reason.trim()) || save.isPending}
            onClick={() => save.mutate()}
          >
            Record
          </button>
        </>
      }
    >
      <div className="erp-form">
        <div className="erp-wide">
          <Field label="What happened">
            <select className="sd-field" value={action} onChange={(e) => { setAction(e.target.value as typeof action); setProductId(""); }}>
              <option value="OUT">Sent to the event</option>
              <option value="BACK">Came back to a warehouse</option>
              <option value="CONSUME">Used up at the event</option>
            </select>
          </Field>
        </div>
        <div className="erp-wide">
          <Field label="Item">
            <select className="sd-field" value={productId} onChange={(e) => setProductId(e.target.value)}>
              <option value="">Choose…</option>
              {choices.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Quantity">
          <input className="sd-field" type="number" min={1} step={1} value={qty} onChange={(e) => setQty(e.target.value)} />
        </Field>
        {action !== "CONSUME" ? (
          <Field label={action === "OUT" ? "From warehouse" : "Into warehouse"}>
            <select className="sd-field" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
              <option value="">Choose…</option>
              {(warehouses.data ?? []).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <div className="erp-wide">
          <Field label={action === "CONSUME" ? "Used for (required)" : "Note"}>
            <input className="sd-field" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
