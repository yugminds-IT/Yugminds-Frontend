"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { erpApi, type StaffDetail } from "@/lib/api/erp.api";
import { StaffModal } from "@/components/erp/ops";
import { Empty, ErpHero, Loading, date, errorText, money, titleCase } from "@/components/erp/ui";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function StaffMemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const q = useQuery({ queryKey: ["erp", "staff-member", id], queryFn: () => erpApi.staff.get(id) });
  const [editing, setEditing] = useState(false);
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty title="Not found">{errorText(q.error)}</Empty>;
  const s = q.data;
  const totalDays = s.lmsSchools.reduce((t, a) => t + a.workingDays.length, 0);

  return (
    <>
      <ErpHero
        title={s.name}
        sub={
          <>
            {[s.designation, s.department].filter(Boolean).join(", ") || "Staff member"}. Costs <strong>{money(s.monthlyCost)}</strong> a month.
            {s.isActive ? "" : " No longer active."}
          </>
        }
      >
        <button className="sd-btn sd-btn--amber" onClick={() => setEditing(true)}>
          Edit
        </button>
      </ErpHero>
      <div className="erp-grid">
        <section className="sd-panel">
          <div className="sd-panel-head">
            <div>
              <h2>Cost split across schools</h2>
              <p>
                {s.lmsTeacherUserId
                  ? "Linked LMS teacher: split by their working days at each school (from the LMS)."
                  : "Set what share of their time goes to each school. The rest counts as overhead."}
              </p>
            </div>
          </div>
          {s.lmsTeacherUserId ? (
            !s.lmsSchools.length ? (
              <Empty title="No schools assigned in the LMS" />
            ) : (
              <table className="erp-table">
                <tbody>
                  {s.lmsSchools.map((a) => (
                    <tr key={a.schoolId}>
                      <td>
                        {a.erpSchool ? <Link href={`/lms/admin/erp/schools/${a.erpSchool.id}`}>{a.erpSchool.name}</Link> : <small>School not synced yet</small>}
                        <br />
                        <small>{a.workingDays.map((d) => DAYS[d]).join(", ")}</small>
                      </td>
                      <td className="r">{totalDays ? Math.round((a.workingDays.length / totalDays) * 100) : 0}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : (
            <Allocations staff={s} />
          )}
        </section>
        <section className="sd-panel">
          <div className="sd-panel-head">
            <h2>Events</h2>
          </div>
          {!s.events.length ? (
            <Empty title="Not on any event" />
          ) : (
            <table className="erp-table">
              <tbody>
                {s.events.map((e) => (
                  <tr key={e.event.id}>
                    <td>
                      <Link href={`/lms/admin/erp/events/${e.event.id}`}>{e.event.name}</Link>
                      <br />
                      <small>
                        {e.event.code}
                        {e.duty ? `, ${e.duty}` : ""}
                      </small>
                    </td>
                    <td className="r">
                      {date(e.event.startDate)}
                      <br />
                      <small>{titleCase(e.event.status)}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
      {editing ? <StaffModal staff={s} onClose={() => setEditing(false)} /> : null}
    </>
  );
}

function Allocations({ staff }: { staff: StaffDetail }) {
  const toast = useToast();
  const qc = useQueryClient();
  const schools = useQuery({ queryKey: ["erp", "schools", ""], queryFn: () => erpApi.schools.list() });
  const [rows, setRows] = useState(staff.allocations.map((a) => ({ erpSchoolId: a.erpSchoolId, percent: String(Number(a.percent)) })));
  const total = rows.reduce((t, r) => t + (Number(r.percent) || 0), 0);
  const save = useMutation({
    mutationFn: () => erpApi.staff.setAllocations(staff.id, rows.filter((r) => r.erpSchoolId && Number(r.percent) > 0).map((r) => ({ erpSchoolId: r.erpSchoolId, percent: Number(r.percent) }))),
    onSuccess: () => {
      toast.success("Split saved.");
      void qc.invalidateQueries({ queryKey: ["erp", "staff-member", staff.id] });
    },
    onError: (e) => toast.error(errorText(e)),
  });
  return (
    <div style={{ display: "grid", gap: "0.6rem" }}>
      {rows.map((r, i) => (
        <div key={i} className="erp-bar">
          <select className="sd-field" style={{ flex: "1 1 14rem" }} value={r.erpSchoolId} aria-label="School" onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, erpSchoolId: e.target.value } : y)))}>
            <option value="">Choose a school…</option>
            {(schools.data ?? []).map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.name}
              </option>
            ))}
          </select>
          <input className="sd-field" style={{ flex: "0 0 6rem" }} type="number" min={0.01} max={100} step="0.01" aria-label="Percent" value={r.percent} onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, percent: e.target.value } : y)))} />
          <span className="erp-muted">%</span>
          <button className="sd-btn sd-btn--line" aria-label="Remove" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}>
            <Trash2 aria-hidden />
          </button>
        </div>
      ))}
      <p className="erp-muted" style={{ color: total > 100 ? "var(--sd-late)" : undefined }}>
        {total}% allocated{total > 100 ? ", more than 100%" : `, ${100 - total}% overhead`}.
      </p>
      <div className="erp-bar">
        <button className="sd-btn sd-btn--line" onClick={() => setRows((x) => [...x, { erpSchoolId: "", percent: "" }])}>
          <Plus aria-hidden /> Add school
        </button>
        <button className="sd-btn sd-btn--ink" disabled={total > 100 || save.isPending} onClick={() => save.mutate()}>
          Save split
        </button>
      </div>
    </div>
  );
}
