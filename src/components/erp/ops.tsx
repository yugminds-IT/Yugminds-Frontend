"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Modal from "@/components/portal/Modal";
import { useToast } from "@/components/ui/toast";
import {
  EVENT_STATUSES,
  EVENT_TYPES,
  EXPENSE_CATEGORIES,
  erpApi,
  type ErpEvent,
  type EventInput,
  type Expense,
  type ExpenseCategory,
  type Staff,
} from "@/lib/api/erp.api";
import { Field, errorText, titleCase, todayIso } from "./ui";

const invalidate = (qc: ReturnType<typeof useQueryClient>) => void qc.invalidateQueries({ queryKey: ["erp"] });

export function EventModal({ event, onClose }: { event?: ErpEvent; onClose: (id?: string) => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const schools = useQuery({ queryKey: ["erp", "schools", ""], queryFn: () => erpApi.schools.list() });
  const [f, setF] = useState({
    name: event?.name ?? "",
    type: event?.type ?? "WORKSHOP",
    status: event?.status ?? "PLANNED",
    erpSchoolId: event?.erpSchoolId ?? "",
    venue: event?.venue ?? "",
    startDate: event?.startDate.slice(0, 10) ?? todayIso(),
    endDate: event?.endDate.slice(0, 10) ?? todayIso(),
    participants: String(event?.participants ?? 0),
    budget: String(Number(event?.budget ?? 0)),
    notes: event?.notes ?? "",
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: () => {
      const b: EventInput = {
        name: f.name.trim(),
        type: f.type as EventInput["type"],
        status: f.status as EventInput["status"],
        erpSchoolId: f.erpSchoolId || null,
        venue: f.venue.trim() || undefined,
        startDate: f.startDate,
        endDate: f.endDate,
        participants: Number(f.participants) || 0,
        budget: Number(f.budget) || 0,
        notes: f.notes.trim() || undefined,
      };
      return event ? erpApi.events.update(event.id, b) : erpApi.events.create(b);
    },
    onSuccess: (e) => {
      toast.success(event ? "Event saved." : `Event ${e.code} created.`);
      invalidate(qc);
      onClose(e.id);
    },
    onError: (e) => toast.error(errorText(e, "Not saved.")),
  });
  return (
    <Modal
      open
      onClose={() => onClose()}
      title={event ? `Edit ${event.code}` : "New event"}
      wide
      footer={
        <>
          <button className="sd-btn sd-btn--line" onClick={() => onClose()}>
            Cancel
          </button>
          <button className="sd-btn sd-btn--ink" disabled={!f.name.trim() || f.endDate < f.startDate || save.isPending} onClick={() => save.mutate()}>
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
        <Field label="Type">
          <select className="sd-field" value={f.type} onChange={set("type")}>
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {titleCase(t)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select className="sd-field" value={f.status} onChange={set("status")}>
            {EVENT_STATUSES.map((t) => (
              <option key={t} value={t}>
                {titleCase(t)}
              </option>
            ))}
          </select>
        </Field>
        <div className="erp-wide">
          <Field label="School" hint="Blank for open or public events.">
            <select className="sd-field" value={f.erpSchoolId} onChange={set("erpSchoolId")}>
              <option value="">Not tied to a school</option>
              {(schools.data ?? []).filter((s) => !s.lmsDeleted).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Starts">
          <input className="sd-field" type="date" value={f.startDate} onChange={set("startDate")} />
        </Field>
        <Field label="Ends">
          <input className="sd-field" type="date" value={f.endDate} min={f.startDate} onChange={set("endDate")} />
        </Field>
        <Field label="Participants">
          <input className="sd-field" type="number" min={0} value={f.participants} onChange={set("participants")} />
        </Field>
        <Field label="Budget (₹)">
          <input className="sd-field" type="number" min={0} step="0.01" value={f.budget} onChange={set("budget")} />
        </Field>
        <div className="erp-wide">
          <Field label="Venue">
            <input className="sd-field" value={f.venue} maxLength={300} onChange={set("venue")} />
          </Field>
        </div>
        <div className="erp-wide">
          <Field label="Notes">
            <textarea className="sd-field" rows={2} value={f.notes} onChange={set("notes")} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

export function StaffModal({ staff, onClose }: { staff?: Staff; onClose: (id?: string) => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const teachers = useQuery({ queryKey: ["erp", "lms-teachers"], queryFn: erpApi.staff.lmsTeachers });
  const [f, setF] = useState({
    name: staff?.name ?? "",
    designation: staff?.designation ?? "",
    department: staff?.department ?? "",
    contactEmail: staff?.contactEmail ?? "",
    contactPhone: staff?.contactPhone ?? "",
    monthlyCost: String(Number(staff?.monthlyCost ?? 0)),
    joinedOn: staff?.joinedOn?.slice(0, 10) ?? "",
    lmsTeacherUserId: staff?.lmsTeacherUserId ? String(staff.lmsTeacherUserId) : "",
    isActive: staff?.isActive ?? true,
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: () => {
      const b = {
        name: f.name.trim(),
        designation: f.designation.trim() || undefined,
        department: f.department.trim() || undefined,
        contactEmail: f.contactEmail.trim() || undefined,
        contactPhone: f.contactPhone.trim() || undefined,
        monthlyCost: Number(f.monthlyCost) || 0,
        joinedOn: f.joinedOn || undefined,
        lmsTeacherUserId: f.lmsTeacherUserId ? Number(f.lmsTeacherUserId) : null,
        isActive: f.isActive,
      };
      return staff ? erpApi.staff.update(staff.id, b) : erpApi.staff.create(b);
    },
    onSuccess: (s) => {
      toast.success("Saved.");
      invalidate(qc);
      onClose(s.id);
    },
    onError: (e) => toast.error(errorText(e, "Not saved.")),
  });
  return (
    <Modal
      open
      onClose={() => onClose()}
      title={staff ? `Edit ${staff.name}` : "Add staff member"}
      wide
      footer={
        <>
          <button className="sd-btn sd-btn--line" onClick={() => onClose()}>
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
          <Field label="LMS teacher account" hint="Link teachers so their school split comes from their LMS working days.">
            <select
              className="sd-field"
              value={f.lmsTeacherUserId}
              onChange={(e) => {
                const t = teachers.data?.find((x) => String(x.teacherUserId) === e.target.value);
                setF((p) => ({ ...p, lmsTeacherUserId: e.target.value, ...(t && !p.name ? { name: t.name ?? "", contactEmail: t.email } : {}) }));
              }}
            >
              <option value="">Not an LMS teacher</option>
              {(teachers.data ?? []).filter((t) => !t.staffId || t.staffId === staff?.id).map((t) => (
                <option key={t.teacherUserId} value={t.teacherUserId}>
                  {t.name ?? t.email} ({t.schools} schools)
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Name">
          <input className="sd-field" value={f.name} maxLength={200} onChange={set("name")} />
        </Field>
        <Field label="Designation">
          <input className="sd-field" value={f.designation} maxLength={120} onChange={set("designation")} />
        </Field>
        <Field label="Department">
          <input className="sd-field" value={f.department} maxLength={120} onChange={set("department")} />
        </Field>
        <Field label="Monthly cost (₹)" hint="Salary plus benefits; used for school profitability.">
          <input className="sd-field" type="number" min={0} step="0.01" value={f.monthlyCost} onChange={set("monthlyCost")} />
        </Field>
        <Field label="Email">
          <input className="sd-field" type="email" value={f.contactEmail} onChange={set("contactEmail")} />
        </Field>
        <Field label="Phone">
          <input className="sd-field" value={f.contactPhone} inputMode="tel" onChange={set("contactPhone")} />
        </Field>
        <Field label="Joined on">
          <input className="sd-field" type="date" value={f.joinedOn} onChange={set("joinedOn")} />
        </Field>
        {staff ? (
          <label className="erp-check">
            <input type="checkbox" checked={f.isActive} onChange={(e) => setF((p) => ({ ...p, isActive: e.target.checked }))} /> Active
          </label>
        ) : null}
      </div>
    </Modal>
  );
}

/** Submit (or edit while awaiting a decision) an expense claim, with an optional receipt. */
export function ExpenseModal({ expense, eventId, onClose }: { expense?: Expense; eventId?: string; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const lists = {
    staff: useQuery({ queryKey: ["erp", "staff", "active"], queryFn: () => erpApi.staff.list() }),
    schools: useQuery({ queryKey: ["erp", "schools", ""], queryFn: () => erpApi.schools.list() }),
    events: useQuery({ queryKey: ["erp", "events", "all"], queryFn: () => erpApi.events.list() }),
    vendors: useQuery({ queryKey: ["erp", "vendors", "active"], queryFn: () => erpApi.vendors.list() }),
  };
  const [f, setF] = useState({
    category: expense?.category ?? "TRAVEL",
    description: expense?.description ?? "",
    spentOn: expense?.spentOn.slice(0, 10) ?? todayIso(),
    amount: expense ? String(Number(expense.amount)) : "",
    gstAmount: expense ? String(Number(expense.gstAmount)) : "",
    paidByStaff: expense?.paidByStaff ?? true,
    staffId: expense?.staffId ?? "",
    erpSchoolId: expense?.erpSchoolId ?? "",
    eventId: expense?.eventId ?? eventId ?? "",
    vendorId: expense?.vendorId ?? "",
  });
  const [file, setFile] = useState<File | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: async () => {
      const b = {
        category: f.category as ExpenseCategory,
        description: f.description.trim(),
        spentOn: f.spentOn,
        amount: Number(f.amount),
        gstAmount: Number(f.gstAmount) || 0,
        paidByStaff: f.paidByStaff,
        staffId: f.staffId || null,
        erpSchoolId: f.erpSchoolId || null,
        eventId: f.eventId || null,
        vendorId: f.vendorId || null,
      };
      const e = expense ? await erpApi.expenses.update(expense.id, b) : await erpApi.expenses.create(b);
      if (file) await erpApi.expenses.uploadReceipt(e.id, file);
      return e;
    },
    onSuccess: (e) => {
      toast.success(expense ? "Expense updated." : `Expense ${e.number} submitted for approval.`);
      invalidate(qc);
      onClose();
    },
    onError: (e) => toast.error(errorText(e, "Not saved.")),
  });
  const pick = (k: "staffId" | "erpSchoolId" | "eventId" | "vendorId", label: string, opts: { id: string; name: string }[], none: string) => (
    <Field label={label}>
      <select className="sd-field" value={f[k]} onChange={set(k)}>
        <option value="">{none}</option>
        {opts.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </Field>
  );
  const invalid = f.description.trim().length < 3 || !(Number(f.amount) > 0) || Number(f.gstAmount || 0) > Number(f.amount) || (f.paidByStaff && !f.staffId);
  return (
    <Modal
      open
      onClose={onClose}
      title={expense ? `Edit ${expense.number}` : "Submit expense"}
      subtitle="It goes to an approver. Once decided it can't be changed."
      wide
      footer={
        <>
          <button className="sd-btn sd-btn--line" onClick={onClose}>
            Cancel
          </button>
          <button className="sd-btn sd-btn--ink" disabled={invalid || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? "Saving…" : expense ? "Save" : "Submit"}
          </button>
        </>
      }
    >
      <div className="erp-form">
        <Field label="Category">
          <select className="sd-field" value={f.category} onChange={set("category")}>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {titleCase(c)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Spent on">
          <input className="sd-field" type="date" value={f.spentOn} max={todayIso()} onChange={set("spentOn")} />
        </Field>
        <div className="erp-wide">
          <Field label="What for">
            <input className="sd-field" value={f.description} maxLength={500} onChange={set("description")} />
          </Field>
        </div>
        <Field label="Amount incl. GST (₹)">
          <input className="sd-field" type="number" min={0.01} step="0.01" value={f.amount} onChange={set("amount")} />
        </Field>
        <Field label="GST in it (₹)" hint="From the bill, if it shows GST.">
          <input className="sd-field" type="number" min={0} step="0.01" value={f.gstAmount} onChange={set("gstAmount")} />
        </Field>
        <label className="erp-check erp-wide">
          <input type="checkbox" checked={f.paidByStaff} onChange={(e) => setF((p) => ({ ...p, paidByStaff: e.target.checked }))} /> Paid from a staff member&apos;s pocket (needs reimbursing)
        </label>
        {pick("staffId", f.paidByStaff ? "Who paid" : "Staff member (optional)", (lists.staff.data ?? []).map((s) => ({ id: s.id, name: s.name })), "Nobody in particular")}
        {pick("eventId", "Event", (lists.events.data ?? []).map((e) => ({ id: e.id, name: `${e.code} ${e.name}` })), "No event")}
        {pick("erpSchoolId", "School", (lists.schools.data ?? []).map((s) => ({ id: s.id, name: s.name })), "No school")}
        {pick("vendorId", "Vendor", (lists.vendors.data ?? []).map((v) => ({ id: v.id, name: v.name })), "No vendor")}
        <div className="erp-wide">
          <Field label={expense?.receiptKey ? "Replace receipt" : "Receipt"} hint="Photo or PDF, up to 5 MB.">
            <input className="sd-field" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
