"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Modal from "@/components/portal/Modal";
import { useToast } from "@/components/ui/toast";
import { erpApi, type ErpMovement } from "@/lib/api/erp.api";
import { Field, MOVEMENT_LABEL, errorText, money, num, useCan, when } from "./ui";

const IN = new Set(["RECEIVE", "ADJUST_IN", "ASSEMBLE_IN", "RETURN"]);
const OUT = new Set(["ISSUE_SOLD", "ISSUE_LOAN", "DAMAGE", "CONSUME", "ADJUST_OUT", "ASSEMBLE_OUT"]);

/** Stock ledger rows. Reversed rows are struck through; reversing appends a mirror entry. */
export default function MovementTable({ items, showProduct = true }: { items: ErpMovement[]; showProduct?: boolean }) {
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const [target, setTarget] = useState<ErpMovement | null>(null);
  const [reason, setReason] = useState("");
  const reverse = useMutation({
    mutationFn: () => erpApi.movements.reverse(target!.id, reason.trim()),
    onSuccess: () => {
      toast.success("Movement reversed.");
      void qc.invalidateQueries({ queryKey: ["erp"] });
      setTarget(null);
      setReason("");
    },
    onError: (e) => toast.error(errorText(e, "Not reversed.")),
  });

  return (
    <>
      <div className="erp-table-wrap">
        <table className="erp-table">
          <thead>
            <tr>
              <th>When</th>
              <th>Type</th>
              {showProduct ? <th>Product</th> : null}
              <th>From</th>
              <th>To</th>
              <th className="r">Qty</th>
              <th className="r">Unit cost</th>
              <th>Reference / note</th>
              {can("stock.adjust") ? <th aria-label="Actions" /> : null}
            </tr>
          </thead>
          <tbody>
            {items.map((m) => (
              <tr key={m.id} data-reversed={!!m.reversedBy}>
                <td>{when(m.createdAt)}</td>
                <td>
                  <span className="erp-pill" data-tone={IN.has(m.type) ? "in" : OUT.has(m.type) ? "out" : m.type === "REVERSAL" ? "bad" : undefined}>
                    {MOVEMENT_LABEL[m.type]}
                  </span>
                </td>
                {showProduct ? (
                  <td>
                    {m.product.name}
                    <br />
                    <small>{m.product.sku}</small>
                  </td>
                ) : null}
                <td>{m.fromLocation?.name ?? <small>Outside</small>}</td>
                <td>{m.toLocation?.name ?? <small>Outside</small>}</td>
                <td className="r">
                  {num(m.qty)} <small>{m.product.unit}</small>
                </td>
                <td className="r">{money(m.unitCost)}</td>
                <td>
                  {[m.reference, m.reason].filter(Boolean).join(". ") || "-"}
                  {m.reversedBy ? <small> (reversed)</small> : null}
                </td>
                {can("stock.adjust") ? (
                  <td className="r">
                    {!m.reversedBy && m.type !== "REVERSAL" && !m.type.startsWith("ASSEMBLE") ? (
                      <button className="sd-btn sd-btn--line" style={{ minHeight: "2rem", padding: "0.3rem 0.8rem" }} onClick={() => setTarget(m)}>
                        Reverse
                      </button>
                    ) : null}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal
        open={!!target}
        onClose={() => setTarget(null)}
        title="Reverse this movement?"
        subtitle={target ? `${MOVEMENT_LABEL[target.type]}: ${target.qty} ${target.product.unit} of ${target.product.name}` : undefined}
        footer={
          <>
            <button className="sd-btn sd-btn--line" onClick={() => setTarget(null)}>
              Cancel
            </button>
            <button className="sd-btn sd-btn--danger" disabled={reason.trim().length < 3 || reverse.isPending} onClick={() => reverse.mutate()}>
              {reverse.isPending ? "Reversing…" : "Reverse"}
            </button>
          </>
        }
      >
        <p style={{ marginBottom: "0.8rem" }}>The original stays in the ledger. A mirror entry moves the stock back.</p>
        <Field label="Reason">
          <textarea className="sd-field" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        </Field>
      </Modal>
    </>
  );
}
