"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Modal from "@/components/portal/Modal";
import { useToast } from "@/components/ui/toast";
import { PAYMENT_MODES, erpApi, type PaymentMode } from "@/lib/api/erp.api";
import { Field, date, errorText, money, todayIso } from "./ui";

type Mode = "auto" | "pick" | "advance";

/** Record money received from a school and say which invoices it settles. */
export default function PaymentModal({
  onClose,
  schoolId,
  invoiceId,
}: {
  onClose: () => void;
  schoolId?: string;
  invoiceId?: string;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const [school, setSchool] = useState(schoolId ?? "");
  const [receivedOn, setReceivedOn] = useState(todayIso());
  const [amount, setAmount] = useState("");
  const [tds, setTds] = useState("");
  const [payMode, setPayMode] = useState<PaymentMode>("NEFT");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [mode, setMode] = useState<Mode>(invoiceId ? "pick" : "auto");
  const [picked, setPicked] = useState<Record<string, string>>({});

  const schools = useQuery({ queryKey: ["erp", "schools", ""], queryFn: () => erpApi.schools.list(), enabled: !schoolId });
  const open = useQuery({
    queryKey: ["erp", "sales", "open", school],
    queryFn: () => erpApi.sales.list({ kind: "INVOICE", status: "ISSUED", erpSchoolId: school }),
    enabled: !!school,
  });
  const invoices = (open.data?.items ?? []).filter((d) => Number(d.balance) > 0).sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
  const settle = (Number(amount) || 0) + (Number(tds) || 0);
  const pickedSum = Object.values(picked).reduce((s, v) => s + (Number(v) || 0), 0);

  // Pre-fill the invoice we came from once its balance is known.
  const target = invoiceId ? invoices.find((i) => i.id === invoiceId) : undefined;
  const [prefilled, setPrefilled] = useState(false);
  if (target && !prefilled) {
    setPrefilled(true);
    setPicked({ [target.id]: target.balance ?? "" });
    setAmount(target.balance ?? "");
  }

  const save = useMutation({
    mutationFn: () =>
      erpApi.payments.record({
        erpSchoolId: school,
        receivedOn,
        amount: Number(amount),
        tds: Number(tds) || 0,
        mode: payMode,
        reference: reference.trim() || undefined,
        notes: notes.trim() || undefined,
        ...(mode === "auto" ? { autoAllocate: true } : {}),
        ...(mode === "pick"
          ? { allocations: Object.entries(picked).filter(([, v]) => Number(v) > 0).map(([invoiceId, v]) => ({ invoiceId, amount: Number(v) })) }
          : {}),
      }),
    onSuccess: (p) => {
      toast.success(`Payment ${p.number} recorded.`);
      void qc.invalidateQueries({ queryKey: ["erp"] });
      onClose();
    },
    onError: (e) => toast.error(errorText(e, "Payment not recorded.")),
  });
  const invalid = !school || !(Number(amount) > 0) || (mode === "pick" && (pickedSum <= 0 || pickedSum > settle + 0.001));

  return (
    <Modal
      open
      onClose={onClose}
      title="Record payment"
      subtitle="Payments are permanent. A mistake (bounced cheque, wrong school) is undone with a reversal."
      wide
      footer={
        <>
          <button className="sd-btn sd-btn--line" onClick={onClose}>
            Cancel
          </button>
          <button className="sd-btn sd-btn--ink" disabled={invalid || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? "Saving…" : "Record payment"}
          </button>
        </>
      }
    >
      <div className="erp-form">
        {!schoolId ? (
          <div className="erp-wide">
            <Field label="School">
              <select className="sd-field" value={school} onChange={(e) => { setSchool(e.target.value); setPicked({}); }}>
                <option value="">Choose…</option>
                {(schools.data ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : null}
        <Field label="Received on">
          <input className="sd-field" type="date" value={receivedOn} max={todayIso()} onChange={(e) => setReceivedOn(e.target.value)} />
        </Field>
        <Field label="Mode">
          <select className="sd-field" value={payMode} onChange={(e) => setPayMode(e.target.value as PaymentMode)}>
            {PAYMENT_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Amount received (₹)">
          <input className="sd-field" type="number" min={0.01} step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="TDS deducted (₹)" hint="Counts towards settling the invoice.">
          <input className="sd-field" type="number" min={0} step="0.01" inputMode="decimal" value={tds} onChange={(e) => setTds(e.target.value)} />
        </Field>
        <Field label="Reference" hint="UTR, cheque or transaction number.">
          <input className="sd-field" value={reference} maxLength={200} onChange={(e) => setReference(e.target.value)} />
        </Field>
        <Field label="Note">
          <input className="sd-field" value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <div className="erp-wide">
          <Field label="Apply it to">
            <select className="sd-field" value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
              <option value="auto">Oldest unpaid invoices first</option>
              <option value="pick">Invoices I choose</option>
              <option value="advance">Nothing yet (keep as advance)</option>
            </select>
          </Field>
        </div>
      </div>
      {mode === "pick" ? (
        !school ? null : !invoices.length ? (
          <p className="erp-muted" style={{ marginTop: "1rem" }}>
            This school has no unpaid invoices. The payment will be kept as an advance.
          </p>
        ) : (
          <table className="erp-table" style={{ marginTop: "1rem" }}>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Due</th>
                <th className="r">Balance</th>
                <th className="r">Apply (₹)</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.id}>
                  <td>{i.number}</td>
                  <td>{date(i.dueDate)}</td>
                  <td className="r">{money(i.balance)}</td>
                  <td className="r">
                    <input
                      className="sd-field"
                      style={{ width: "8rem", padding: "0.35rem 0.6rem", textAlign: "right" }}
                      type="number"
                      min={0}
                      max={Number(i.balance)}
                      step="0.01"
                      aria-label={`Apply to ${i.number}`}
                      value={picked[i.id] ?? ""}
                      onChange={(e) => setPicked((p) => ({ ...p, [i.id]: e.target.value }))}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      ) : null}
      {mode === "pick" && pickedSum > 0 ? (
        <p className="erp-muted" style={{ marginTop: "0.75rem" }}>
          Applying {money(pickedSum)} of {money(settle)}.{" "}
          {pickedSum > settle + 0.001 ? <strong>That is more than was received plus TDS.</strong> : settle > pickedSum ? `${money(settle - pickedSum)} stays as an advance.` : null}
        </p>
      ) : null}
    </Modal>
  );
}
