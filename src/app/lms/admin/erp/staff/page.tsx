"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { erpApi } from "@/lib/api/erp.api";
import { StaffModal } from "@/components/erp/ops";
import { Empty, ErpHero, Loading, errorText, money, useCan } from "@/components/erp/ui";

export default function StaffPage() {
  const can = useCan();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [active, setActive] = useState("true");
  const [adding, setAdding] = useState(false);
  const q = useQuery({ queryKey: ["erp", "staff", search, active], queryFn: () => erpApi.staff.list({ search: search || undefined, active }) });
  const payroll = (q.data ?? []).filter((s) => s.isActive).reduce((t, s) => t + Number(s.monthlyCost), 0);
  return (
    <>
      <ErpHero title="Staff" sub={<>Trainers, sales and operations. Monthly payroll cost <strong>{money(payroll)}</strong>. Teachers can be linked to their LMS account.</>}>
        {can("staff.manage") ? (
          <button className="sd-btn sd-btn--amber" onClick={() => setAdding(true)}>
            <Plus aria-hidden /> Add staff member
          </button>
        ) : null}
      </ErpHero>
      <section className="sd-panel">
        <div className="erp-bar" style={{ marginBottom: "1rem" }}>
          <label className="sd-search">
            <Search aria-hidden />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name" aria-label="Search staff" />
          </label>
          <select className="sd-field" value={active} onChange={(e) => setActive(e.target.value)} aria-label="Status">
            <option value="true">Active</option>
            <option value="false">Left</option>
            <option value="all">All</option>
          </select>
        </div>
        {q.isLoading ? (
          <Loading />
        ) : q.isError ? (
          <Empty title="Did not load">{errorText(q.error)}</Empty>
        ) : !q.data?.length ? (
          <Empty title="No staff yet" />
        ) : (
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>LMS</th>
                  <th className="r">Events</th>
                  {can("staff.manage") ? <th className="r">Monthly cost</th> : null}
                </tr>
              </thead>
              <tbody>
                {q.data.map((s) => (
                  <tr key={s.id} data-off={!s.isActive}>
                    <td>
                      {can("staff.manage") ? <Link href={`/lms/admin/erp/staff/${s.id}`}>{s.name}</Link> : s.name}
                      <br />
                      <small>{s.contactEmail ?? ""}</small>
                    </td>
                    <td>
                      {s.designation ?? "-"}
                      {s.department ? <small> {s.department}</small> : null}
                    </td>
                    <td>{s.lmsTeacherUserId ? <span className="erp-pill" data-tone="in">Linked teacher</span> : "-"}</td>
                    <td className="r">{s._count?.events ?? 0}</td>
                    {can("staff.manage") ? <td className="r">{money(s.monthlyCost)}</td> : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {adding ? (
        <StaffModal
          onClose={(id) => {
            setAdding(false);
            if (id) router.push(`/lms/admin/erp/staff/${id}`);
          }}
        />
      ) : null}
    </>
  );
}
