"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/toast";
import { GST_RATES, erpApi, type Contract } from "@/lib/api/erp.api";
import { Field, errorText, money, todayIso } from "./ui";

const FY = () => {
  const y = Number(todayIso().slice(0, 4)) + (Number(todayIso().slice(5, 7)) >= 4 ? 0 : -1);
  return `${y}-${String(y + 1).slice(2)}`;
};
const PRESETS: Record<string, number[]> = { "Single": [100], "50 / 50": [50, 50], "40 / 30 / 30": [40, 30, 30], "Quarterly": [25, 25, 25, 25] };

type Row = { label: string; dueDate: string; amount: string };

/** New contract or edit a draft: rate × students, then split into custom instalments. */
export default function ContractForm({ contract, schoolId }: { contract?: Contract; schoolId?: string }) {
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const schools = useQuery({ queryKey: ["erp", "schools", ""], queryFn: () => erpApi.schools.list() });
  const [f, setF] = useState({
    erpSchoolId: contract?.erpSchoolId ?? schoolId ?? "",
    academicYear: contract?.academicYear ?? FY(),
    name: contract?.name ?? "STEM Program",
    rate: contract?.ratePerStudent ?? "",
    students: String(contract?.agreedStudents ?? ""),
    gstRate: Number(contract?.gstRate ?? 18),
    hsnSac: contract?.hsnSac ?? "999293",
    notes: contract?.notes ?? "",
  });
  const [rows, setRows] = useState<Row[]>(
    contract?.instalments.map((i) => ({ label: i.label, dueDate: i.dueDate.slice(0, 10), amount: i.amount })) ?? [{ label: "Advance", dueDate: todayIso(), amount: "" }],
  );
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const total = Number(f.rate || 0) * Number(f.students || 0);
  const sum = rows.reduce((s, r) => s + Number(r.amount || 0), 0);
  const diff = Math.round((total - sum) * 100) / 100;
  const school = schools.data?.find((s) => s.id === f.erpSchoolId);

  const split = (pcts: number[]) => {
    let left = total;
    setRows(pcts.map((p, i) => {
      const a = i === pcts.length - 1 ? left : Math.round(total * p) / 100;
      left = Math.round((left - a) * 100) / 100;
      const old = rows[i];
      return { label: old?.label ?? (i === 0 ? "Advance" : `Instalment ${i + 1}`), dueDate: old?.dueDate ?? todayIso(), amount: String(a) };
    }));
  };
  const edit = (i: number, k: keyof Row, v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  const save = useMutation({
    mutationFn: () => {
      const body = {
        erpSchoolId: f.erpSchoolId, academicYear: f.academicYear, name: f.name.trim() || undefined,
        ratePerStudent: Number(f.rate), agreedStudents: Number(f.students), gstRate: f.gstRate, hsnSac: f.hsnSac.trim() || undefined,
        notes: f.notes.trim() || undefined,
        instalments: rows.map((r) => ({ label: r.label.trim(), dueDate: r.dueDate, amount: Number(r.amount) })),
      };
      return contract ? erpApi.contracts.update(contract.id, body) : erpApi.contracts.create(body);
    },
    onSuccess: (c) => {
      toast.success("Contract saved.");
      void qc.invalidateQueries({ queryKey: ["erp", "contracts"] });
      router.push(`/lms/admin/erp/contracts/${c.id}`);
    },
    onError: (e) => toast.error(errorText(e, "Not saved.")),
  });
  const ok = f.erpSchoolId && Number(f.rate) >= 0 && f.rate !== "" && Number(f.students) >= 1 && diff >= 0 && rows.every((r) => r.label.trim() && r.dueDate && Number(r.amount) > 0);

  return (
    <section className="sd-panel">
      <div className="erp-form">
        <div className="erp-wide">
          <Field label="School">
            <select className="sd-field" value={f.erpSchoolId} onChange={set("erpSchoolId")} disabled={!!contract}>
              <option value="">Choose a school…</option>
              {schools.data?.filter((s) => !s.lmsDeleted).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Academic year"><input className="sd-field" value={f.academicYear} onChange={set("academicYear")} placeholder="2026-27" maxLength={7} /></Field>
        <Field label="Contract name"><input className="sd-field" value={f.name} onChange={set("name")} maxLength={120} /></Field>
        <Field label="Rate per student (₹, before GST)"><input className="sd-field" type="number" min={0} step="0.01" value={f.rate} onChange={set("rate")} inputMode="decimal" /></Field>
        <Field label="Agreed students" hint={school ? `${school.studentCount} enrolled in the LMS right now.` : undefined}>
          <input className="sd-field" type="number" min={1} value={f.students} onChange={set("students")} inputMode="numeric" />
        </Field>
        <Field label="GST rate">
          <select className="sd-field" value={f.gstRate} onChange={(e) => setF((p) => ({ ...p, gstRate: Number(e.target.value) }))}>
            {GST_RATES.map((g) => <option key={g} value={g}>{g}%</option>)}
          </select>
        </Field>
        <Field label="SAC code"><input className="sd-field" value={f.hsnSac} onChange={set("hsnSac")} inputMode="numeric" maxLength={8} /></Field>
        <div className="erp-wide"><Field label="Notes"><textarea className="sd-field" rows={2} value={f.notes} onChange={set("notes")} /></Field></div>
      </div>

      <div className="sd-panel-head" style={{ marginTop: "1.5rem" }}>
        <h2>Payment schedule — contract value {money(total)} + GST</h2>
      </div>
      <div className="erp-bar" style={{ marginBottom: "0.75rem" }}>
        <button type="button" className="sd-btn sd-btn--line" onClick={() => setRows([])}>Custom</button>
        {Object.entries(PRESETS).map(([k, p]) => (
          <button key={k} type="button" className="sd-btn sd-btn--line" disabled={!total} onClick={() => split(p)}>{k}</button>
        ))}
      </div>
      {rows.map((r, i) => (
        <div key={i} className="erp-bar" style={{ marginBottom: "0.5rem" }}>
          <input className="sd-field" style={{ flex: "2 1 10rem" }} value={r.label} onChange={(e) => edit(i, "label", e.target.value)} aria-label="Label" maxLength={80} />
          <input className="sd-field" style={{ flex: "1 1 9rem" }} type="date" value={r.dueDate} onChange={(e) => edit(i, "dueDate", e.target.value)} aria-label="Due date" />
          <input className="sd-field" style={{ flex: "1 1 8rem" }} type="number" min={0} step="0.01" value={r.amount} onChange={(e) => edit(i, "amount", e.target.value)} aria-label="Amount" inputMode="decimal" />
          <button type="button" className="sd-btn sd-btn--line" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      <div className="erp-bar">
        <button type="button" className="sd-btn sd-btn--line" onClick={() => setRows((x) => [...x, { label: `Instalment ${x.length + 1}`, dueDate: todayIso(), amount: "" }])}>Add instalment</button>
        <span style={{ color: diff < 0 ? "var(--sd-late)" : undefined }}>
          {diff === 0 ? "Schedule matches the contract value." : diff > 0 ? `Unscheduled ${money(diff)} — add payments as the school pays.` : `Over by ${money(-diff)}`}
        </span>
      </div>
      <div className="erp-bar" style={{ marginTop: "1rem" }}>
        <button className="sd-btn sd-btn--ink" disabled={!ok || save.isPending} onClick={() => save.mutate()}>{save.isPending ? "Saving…" : "Save as draft"}</button>
        <span>You can activate it once the schedule matches.</span>
      </div>
    </section>
  );
}
