"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Modal from "@/components/portal/Modal";
import { useToast } from "@/components/ui/toast";
import { CATEGORIES, GST_RATES, erpApi, type ErpProduct, type ProductInput, type ProductType } from "@/lib/api/erp.api";
import { Field, errorText } from "./ui";

/** Create a product/kit/service, or edit one (SKU and type are fixed once created). */
export default function ProductModal({ product, onClose }: { product?: ErpProduct; onClose: (saved?: ErpProduct) => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [f, setF] = useState({
    sku: product?.sku ?? "",
    name: product?.name ?? "",
    description: product?.description ?? "",
    type: (product?.type ?? "PRODUCT") as ProductType,
    category: product?.category ?? "ROBOTICS",
    hsnSac: product?.hsnSac ?? "",
    gstRate: product ? Number(product.gstRate) : 18,
    unit: product?.unit ?? "pcs",
    costPrice: product?.costPrice ?? "0",
    salePrice: product?.salePrice ?? "0",
    reorderLevel: product?.reorderLevel ?? 0,
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  const save = useMutation({
    mutationFn: () => {
      const body: ProductInput = {
        name: f.name.trim(),
        description: f.description.trim() || undefined,
        category: f.category,
        hsnSac: f.hsnSac.trim() || undefined,
        gstRate: Number(f.gstRate),
        unit: f.unit.trim() || "pcs",
        costPrice: Number(f.costPrice),
        salePrice: Number(f.salePrice),
        reorderLevel: Number(f.reorderLevel),
      };
      return product ? erpApi.products.update(product.id, body) : erpApi.products.create({ ...body, sku: f.sku.trim(), type: f.type });
    },
    onSuccess: (p) => {
      toast.success(product ? "Product updated." : "Product created.");
      void qc.invalidateQueries({ queryKey: ["erp"] });
      onClose(p);
    },
    onError: (e) => toast.error(errorText(e, "Not saved.")),
  });

  return (
    <Modal
      open
      onClose={() => onClose()}
      title={product ? `Edit ${product.name}` : "New product"}
      wide
      footer={
        <>
          <button className="sd-btn sd-btn--line" onClick={() => onClose()}>
            Cancel
          </button>
          <button className="sd-btn sd-btn--ink" disabled={!f.name.trim() || /^[\d.\s]*$/.test(f.unit) || (!product && !f.sku.trim()) || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? "Saving…" : "Save"}
          </button>
        </>
      }
    >
      <div className="erp-form">
        <Field label="SKU" hint={product ? "SKUs never change." : "Required. Letters, digits, dot, dash, underscore, e.g. BOOK-L1."}>
          <input className="sd-field" value={f.sku} onChange={set("sku")} disabled={!!product} maxLength={40} />
        </Field>
        <Field label="Type" hint="Kits are assembled from products; services are not stocked.">
          <select className="sd-field" value={f.type} onChange={set("type")} disabled={!!product}>
            <option value="PRODUCT">Product</option>
            <option value="KIT">Kit</option>
            <option value="SERVICE">Service (training, workshop)</option>
          </select>
        </Field>
        <div className="erp-wide">
          <Field label="Name">
            <input className="sd-field" value={f.name} onChange={set("name")} maxLength={200} />
          </Field>
        </div>
        <Field label="Category">
          <select className="sd-field" value={f.category} onChange={set("category")}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === "AI" || c === "STEM" ? c : c[0] + c.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Unit" hint="What one item is, e.g. pcs, copy, set. Not the quantity.">
          <input className="sd-field" value={f.unit} onChange={set("unit")} maxLength={20} />
        </Field>
        <Field label="HSN / SAC code">
          <input className="sd-field" value={f.hsnSac} onChange={set("hsnSac")} inputMode="numeric" maxLength={8} />
        </Field>
        <Field label="GST rate">
          <select className="sd-field" value={f.gstRate} onChange={set("gstRate")}>
            {GST_RATES.map((r) => (
              <option key={r} value={r}>
                {r}%
              </option>
            ))}
          </select>
        </Field>
        <Field label="Cost price (₹)">
          <input className="sd-field" type="number" min={0} step="0.01" inputMode="decimal" value={f.costPrice} onChange={set("costPrice")} />
        </Field>
        <Field label="Sale price (₹, before GST)">
          <input className="sd-field" type="number" min={0} step="0.01" inputMode="decimal" value={f.salePrice} onChange={set("salePrice")} />
        </Field>
        {f.type !== "SERVICE" ? (
          <Field label="Reorder level" hint="Flag when warehouse stock is at or below this.">
            <input className="sd-field" type="number" min={0} step={1} inputMode="numeric" value={f.reorderLevel} onChange={set("reorderLevel")} />
          </Field>
        ) : null}
        <div className="erp-wide">
          <Field label="Description">
            <textarea className="sd-field" rows={2} value={f.description} onChange={set("description")} maxLength={2000} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
