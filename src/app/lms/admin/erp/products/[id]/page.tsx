"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Modal from "@/components/portal/Modal";
import ConfirmModal from "@/components/portal/ConfirmModal";
import { useToast } from "@/components/ui/toast";
import { erpApi, type ErpProductDetail } from "@/lib/api/erp.api";
import ProductModal from "@/components/erp/ProductModal";
import MovementModal from "@/components/erp/MovementModal";
import MovementTable from "@/components/erp/MovementTable";
import { Empty, ErpHero, Field, Loading, errorText, money, num, useCan } from "@/components/erp/ui";

export default function ErpProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const product = useQuery({ queryKey: ["erp", "product", id], queryFn: () => erpApi.products.get(id) });
  const moves = useQuery({ queryKey: ["erp", "movements", "product", id], queryFn: () => erpApi.movements.list({ productId: id }) });
  const [editing, setEditing] = useState(false);
  const [moving, setMoving] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const toggle = useMutation({
    mutationFn: (isActive: boolean) => erpApi.products.update(id, { isActive }),
    onSuccess: (_, isActive) => {
      toast.success(isActive ? "Product restored." : "Product archived.");
      setArchiving(false);
      void qc.invalidateQueries({ queryKey: ["erp"] });
    },
    onError: (e) => toast.error(errorText(e)),
  });

  if (product.isLoading) return <Loading />;
  if (product.isError || !product.data) return <Empty title="Product not found">{errorText(product.error)}</Empty>;
  const p = product.data;
  const stocked = p.type !== "SERVICE";

  return (
    <>
      <ErpHero
        title={p.name}
        sub={
          <>
            {p.sku}. {p.type === "KIT" ? "Kit" : p.type === "SERVICE" ? "Service" : "Product"}
            {p.isActive ? "" : ", archived"}.
          </>
        }
      >
        {can("products.manage") ? (
          <>
            <button className="sd-btn sd-btn--amber" onClick={() => setEditing(true)}>
              Edit
            </button>
            {p.isActive ? (
              <button className="sd-btn sd-btn--ghost-dark" onClick={() => setArchiving(true)}>
                Archive
              </button>
            ) : (
              <button className="sd-btn sd-btn--ghost-dark" onClick={() => toggle.mutate(true)}>
                Restore
              </button>
            )}
          </>
        ) : null}
        {stocked && p.isActive && can("stock.move") ? (
          <button className="sd-btn sd-btn--ghost-dark" onClick={() => setMoving(true)}>
            Record movement
          </button>
        ) : null}
      </ErpHero>

      <div className="erp-grid">
        <section className="sd-panel">
          <div className="sd-panel-head">
            <h2>Details</h2>
          </div>
          <dl className="erp-dl">
            <dt>Category</dt>
            <dd>{p.category}</dd>
            <dt>HSN / SAC</dt>
            <dd>{p.hsnSac ?? "Not set"}</dd>
            <dt>GST rate</dt>
            <dd>{Number(p.gstRate)}%</dd>
            <dt>Unit</dt>
            <dd>{p.unit}</dd>
            <dt>Cost price</dt>
            <dd>{money(p.costPrice)}</dd>
            <dt>Sale price</dt>
            <dd>{money(p.salePrice)} before GST</dd>
            {stocked ? (
              <>
                <dt>Reorder level</dt>
                <dd>{num(p.reorderLevel)}</dd>
              </>
            ) : null}
            {p.usedInKits.length ? (
              <>
                <dt>Used in kits</dt>
                <dd>
                  {p.usedInKits.map((k) => (
                    <div key={k.kit.id}>
                      <Link className="sd-link" href={`/lms/admin/erp/products/${k.kit.id}`}>
                        {k.kit.name}
                      </Link>
                    </div>
                  ))}
                </dd>
              </>
            ) : null}
            {p.description ? (
              <>
                <dt>Description</dt>
                <dd>{p.description}</dd>
              </>
            ) : null}
          </dl>
        </section>

        {stocked ? (
          <section className="sd-panel">
            <div className="sd-panel-head">
              <div>
                <h2>Where it is</h2>
                <p>{num(p.levels.reduce((s, l) => s + l.qty, 0))} {p.unit} in total.</p>
              </div>
            </div>
            {!p.levels.length ? (
              <Empty title="No stock anywhere">Receive it into a warehouse.</Empty>
            ) : (
              <table className="erp-table">
                <tbody>
                  {p.levels.map((l) => (
                    <tr key={l.location.id}>
                      <td>
                        {l.location.erpSchoolId ? (
                          <Link href={`/lms/admin/erp/schools/${l.location.erpSchoolId}`}>{l.location.name}</Link>
                        ) : (
                          l.location.name
                        )}{" "}
                        <small>{l.location.kind.toLowerCase()}</small>
                      </td>
                      <td className="r">{num(l.qty)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        ) : null}
      </div>

      {p.type === "KIT" ? <KitPanel kit={p} editable={can("products.manage")} canAssemble={can("stock.move") && p.isActive} /> : null}

      {stocked ? (
        <section className="sd-panel">
          <div className="sd-panel-head">
            <div>
              <h2>Movements</h2>
              <p>{moves.data ? `${num(moves.data.total)} entries` : ""}</p>
            </div>
          </div>
          {moves.isLoading ? <Loading /> : !moves.data?.items.length ? <Empty title="No movements yet" /> : <MovementTable items={moves.data.items} showProduct={false} />}
        </section>
      ) : null}

      {editing ? <ProductModal product={p} onClose={() => setEditing(false)} /> : null}
      {moving ? <MovementModal open onClose={() => setMoving(false)} productId={p.id} /> : null}
      <ConfirmModal
        open={archiving}
        onClose={() => setArchiving(false)}
        title={`Archive ${p.name}?`}
        confirmLabel="Archive"
        onConfirm={() => toggle.mutate(false)}
        busy={toggle.isPending}
      >
        It disappears from pickers but its history, stock and invoices stay. You can restore it any time.
      </ConfirmModal>
    </>
  );
}

function KitPanel({ kit, editable, canAssemble }: { kit: ErpProductDetail; editable: boolean; canAssemble: boolean }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [rows, setRows] = useState(kit.components.map((c) => ({ componentId: c.componentId, qty: String(c.qty) })));
  const [assembling, setAssembling] = useState(false);
  const [loc, setLoc] = useState("");
  const [qty, setQty] = useState("1");
  const parts = useQuery({
    queryKey: ["erp", "products", "parts"],
    queryFn: () => erpApi.products.list({ type: "PRODUCT" }),
    enabled: editable,
  });
  const warehouses = useQuery({ queryKey: ["erp", "locations", "WAREHOUSE"], queryFn: () => erpApi.locations.list("WAREHOUSE"), enabled: assembling });
  const cost = kit.components.reduce((s, c) => s + Number(c.component.costPrice) * c.qty, 0);

  const save = useMutation({
    mutationFn: () =>
      erpApi.products.setComponents(
        kit.id,
        rows.filter((r) => r.componentId && Number(r.qty) > 0).map((r) => ({ componentId: r.componentId, qty: Number(r.qty) })),
      ),
    onSuccess: () => {
      toast.success("Kit contents saved.");
      void qc.invalidateQueries({ queryKey: ["erp", "product", kit.id] });
    },
    onError: (e) => toast.error(errorText(e, "Not saved.")),
  });
  const assemble = useMutation({
    mutationFn: () => erpApi.products.assemble(kit.id, { locationId: loc, qty: Number(qty) }),
    onSuccess: () => {
      toast.success(`Assembled ${qty} kits.`);
      setAssembling(false);
      void qc.invalidateQueries({ queryKey: ["erp"] });
    },
    onError: (e) => toast.error(errorText(e, "Not assembled.")),
  });

  return (
    <section className="sd-panel">
      <div className="sd-panel-head">
        <div>
          <h2>What is in the kit</h2>
          <p>Component cost {money(cost)} per kit. Assembling uses these from the warehouse.</p>
        </div>
        {canAssemble && kit.components.length ? (
          <button className="sd-btn sd-btn--ink" onClick={() => setAssembling(true)}>
            Assemble kits
          </button>
        ) : null}
      </div>
      {editable ? (
        <div style={{ display: "grid", gap: "0.6rem" }}>
          {rows.map((r, i) => (
            <div key={i} className="erp-bar">
              <select
                className="sd-field"
                style={{ flex: "1 1 16rem" }}
                value={r.componentId}
                aria-label="Component"
                onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, componentId: e.target.value } : x)))}
              >
                <option value="">Choose a product…</option>
                {(parts.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </option>
                ))}
              </select>
              <input
                className="sd-field"
                style={{ flex: "0 0 6rem" }}
                type="number"
                min={1}
                aria-label="Quantity per kit"
                value={r.qty}
                onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))}
              />
              <button className="sd-btn sd-btn--line" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>
                Remove
              </button>
            </div>
          ))}
          <div className="erp-bar">
            <button className="sd-btn sd-btn--line" onClick={() => setRows((rs) => [...rs, { componentId: "", qty: "1" }])}>
              Add component
            </button>
            <button className="sd-btn sd-btn--ink" onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save contents"}
            </button>
          </div>
        </div>
      ) : !kit.components.length ? (
        <Empty title="No components yet" />
      ) : (
        <table className="erp-table">
          <tbody>
            {kit.components.map((c) => (
              <tr key={c.componentId}>
                <td>{c.component.name}</td>
                <td className="r">
                  {c.qty} {c.component.unit}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Modal
        open={assembling}
        onClose={() => setAssembling(false)}
        title={`Assemble ${kit.name}`}
        footer={
          <>
            <button className="sd-btn sd-btn--line" onClick={() => setAssembling(false)}>
              Cancel
            </button>
            <button className="sd-btn sd-btn--ink" disabled={!loc || !(Number(qty) > 0) || assemble.isPending} onClick={() => assemble.mutate()}>
              {assemble.isPending ? "Assembling…" : "Assemble"}
            </button>
          </>
        }
      >
        <div className="erp-form">
          <Field label="Warehouse">
            <select className="sd-field" value={loc} onChange={(e) => setLoc(e.target.value)}>
              <option value="">Choose…</option>
              {(warehouses.data ?? []).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Number of kits">
            <input className="sd-field" type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </section>
  );
}
