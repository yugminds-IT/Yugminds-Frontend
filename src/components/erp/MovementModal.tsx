"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Modal from "@/components/portal/Modal";
import { useToast } from "@/components/ui/toast";
import { erpApi, type MovementType } from "@/lib/api/erp.api";
import { Field, MOVEMENT_LABEL, errorText, useCan } from "./ui";

/** [needs source, needs destination] — mirrors backend SHAPE. */
const SHAPE: Partial<Record<MovementType, [boolean, boolean]>> = {
  RECEIVE: [false, true],
  ISSUE_SOLD: [true, true],
  ISSUE_LOAN: [true, true],
  RETURN: [true, true],
  TRANSFER: [true, true],
  ADJUST_IN: [false, true],
  ADJUST_OUT: [true, false],
  DAMAGE: [true, false],
  CONSUME: [true, false],
};
const SCHOOL_TYPES: MovementType[] = ["ISSUE_SOLD", "ISSUE_LOAN", "RETURN"];
const ADJUST: MovementType[] = ["ADJUST_IN", "ADJUST_OUT", "DAMAGE", "CONSUME"];

/**
 * Record one stock movement. With `schoolId` it only offers issue/return for
 * that school; otherwise every type, with a school picker for issue/return.
 */
export default function MovementModal({
  open,
  onClose,
  schoolId,
  productId: fixedProduct,
  initialType,
}: {
  open: boolean;
  onClose: () => void;
  schoolId?: string;
  productId?: string;
  initialType?: MovementType;
}) {
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const types = (schoolId ? SCHOOL_TYPES : (Object.keys(SHAPE) as MovementType[])).filter(
    (t) => can(ADJUST.includes(t) ? "stock.adjust" : "stock.move"),
  );
  const [type, setType] = useState<MovementType>(initialType ?? types[0] ?? "RECEIVE");
  const [productId, setProductId] = useState(fixedProduct ?? "");
  const [school, setSchool] = useState(schoolId ?? "");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [qty, setQty] = useState("1");
  const [unitCost, setUnitCost] = useState("");
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");

  const products = useQuery({ queryKey: ["erp", "products", "stocked"], queryFn: () => erpApi.products.list(), enabled: open });
  const locations = useQuery({ queryKey: ["erp", "locations"], queryFn: () => erpApi.locations.list(), enabled: open });
  const schools = useQuery({ queryKey: ["erp", "schools", ""], queryFn: () => erpApi.schools.list(), enabled: open && !schoolId });

  const isSchool = SCHOOL_TYPES.includes(type);
  const [needFrom, needTo] = SHAPE[type] ?? [false, false];
  const warehouses = (locations.data ?? []).filter((l) => l.kind === "WAREHOUSE");
  const allLocs = (locations.data ?? []).filter((l) => l.kind !== "SCHOOL" || !isSchool);

  const save = useMutation({
    mutationFn: () =>
      erpApi.movements.create({
        type,
        productId,
        qty: Number(qty),
        ...(isSchool
          ? { erpSchoolId: school, ...(type === "RETURN" ? { toLocationId: to } : { fromLocationId: from }) }
          : { ...(needFrom ? { fromLocationId: from } : {}), ...(needTo ? { toLocationId: to } : {}) }),
        ...(unitCost && (type === "RECEIVE" || type === "ADJUST_IN") ? { unitCost: Number(unitCost) } : {}),
        ...(reference.trim() ? { reference: reference.trim() } : {}),
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      }),
    onSuccess: () => {
      toast.success("Movement recorded.");
      void qc.invalidateQueries({ queryKey: ["erp"] });
      onClose();
    },
    onError: (e) => toast.error(errorText(e, "The movement was not recorded.")),
  });

  const missing =
    !productId ||
    !(Number(qty) > 0) ||
    (isSchool ? !school || (type === "RETURN" ? !to : !from) : (needFrom && !from) || (needTo && !to)) ||
    (ADJUST.includes(type) && !reason.trim());

  const locSelect = (value: string, set: (v: string) => void, list: typeof allLocs, label: string) => (
    <Field label={label}>
      <select className="sd-field" value={value} onChange={(e) => set(e.target.value)}>
        <option value="">Choose…</option>
        {list.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name} {l.kind === "WAREHOUSE" ? "" : `(${l.kind.toLowerCase()})`}
          </option>
        ))}
      </select>
    </Field>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record stock movement"
      subtitle="Every movement is permanent; mistakes are fixed with a reversal."
      footer={
        <>
          <button className="sd-btn sd-btn--line" onClick={onClose}>
            Cancel
          </button>
          <button className="sd-btn sd-btn--ink" disabled={missing || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? "Saving…" : "Record"}
          </button>
        </>
      }
    >
      <div className="erp-form">
        <Field label="Type">
          <select className="sd-field" value={type} onChange={(e) => setType(e.target.value as MovementType)}>
            {types.map((t) => (
              <option key={t} value={t}>
                {MOVEMENT_LABEL[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Quantity">
          <input className="sd-field" type="number" min={1} step={1} inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} />
        </Field>
        {!fixedProduct ? (
          <div className="erp-wide">
            <Field label="Product or kit">
              <select className="sd-field" value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Choose…</option>
                {(products.data ?? [])
                  .filter((p) => p.type !== "SERVICE")
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
              </select>
            </Field>
          </div>
        ) : null}
        {isSchool && !schoolId ? (
          <div className="erp-wide">
            <Field label="School">
              <select className="sd-field" value={school} onChange={(e) => setSchool(e.target.value)}>
                <option value="">Choose…</option>
                {(schools.data ?? [])
                  .filter((s) => !s.lmsDeleted)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </Field>
          </div>
        ) : null}
        {isSchool
          ? type === "RETURN"
            ? locSelect(to, setTo, warehouses, "Back into warehouse")
            : locSelect(from, setFrom, warehouses, "From warehouse")
          : (
            <>
              {needFrom ? locSelect(from, setFrom, allLocs, "From") : null}
              {needTo ? locSelect(to, setTo, allLocs, "To") : null}
            </>
          )}
        {type === "RECEIVE" || type === "ADJUST_IN" ? (
          <Field label="Unit cost (₹)" hint="Blank uses the product's cost price.">
            <input className="sd-field" type="number" min={0} step="0.01" inputMode="decimal" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} />
          </Field>
        ) : null}
        <Field label="Reference" hint="Challan, PO or invoice number (optional).">
          <input className="sd-field" value={reference} maxLength={200} onChange={(e) => setReference(e.target.value)} />
        </Field>
        <div className="erp-wide">
          <Field label={ADJUST.includes(type) ? "Reason (required)" : "Note"}>
            <textarea className="sd-field" rows={2} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
