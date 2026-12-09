"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { erpApi } from "@/lib/api/erp.api";
import { Empty, ErpHero, Loading, errorText, money, titleCase, useCan } from "@/components/erp/ui";

export default function ErpContractsPage() {
  const can = useCan();
  const q = useQuery({ queryKey: ["erp", "contracts"], queryFn: () => erpApi.contracts.list() });
  const live = (q.data ?? []).filter((c) => c.status === "ACTIVE");
  const sum = (k: "contracted" | "toBill" | "billed" | "collected" | "outstanding" | "overdue") => live.reduce((s, c) => s + Number(c.summary[k]), 0);

  return (
    <>
      <ErpHero title="STEM contracts" sub="Year-long program per school: rate × students, billed in instalments. Totals below are for active contracts.">
        {can("contracts.manage") ? (
          <Link className="sd-btn sd-btn--ghost-dark" href="/lms/admin/erp/contracts/new">New contract</Link>
        ) : null}
      </ErpHero>
      <div className="sd-ledger">
        <div><span className="sd-l">Contracted (excl. GST)</span><span className="sd-n">{money(sum("contracted"))}</span></div>
        <div><span className="sd-l">Still to bill (excl. GST)</span><span className="sd-n">{money(sum("toBill"))}</span></div>
        <div><span className="sd-l">Collected</span><span className="sd-n">{money(sum("collected"))}</span></div>
        <div><span className="sd-l">Outstanding</span><span className="sd-n" style={{ color: sum("overdue") > 0 ? "var(--sd-late)" : undefined }}>{money(sum("outstanding"))}</span></div>
      </div>
      <section className="sd-panel">
        {q.isLoading ? <Loading /> : q.isError ? <Empty title="Did not load">{errorText(q.error)}</Empty> : !q.data?.length ? (
          <Empty title="No contracts yet">Create one for each school’s STEM program.</Empty>
        ) : (
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr><th>School</th><th>Year</th><th className="r">Students</th><th className="r">Contract</th><th className="r">Billed</th><th className="r">Collected</th><th className="r">Outstanding</th><th>Status</th></tr>
              </thead>
              <tbody>
                {q.data.map((c) => (
                  <tr key={c.id}>
                    <td><Link href={`/lms/admin/erp/contracts/${c.id}`}>{c.erpSchool.name}</Link><br /><small>{c.name}</small></td>
                    <td>{c.academicYear}</td>
                    <td className="r">{c.students}<br /><small>{c.summary.lmsStudents} in LMS</small></td>
                    <td className="r">{money(c.summary.contracted)}</td>
                    <td className="r">{money(c.summary.billed)}</td>
                    <td className="r">{money(c.summary.collected)}</td>
                    <td className="r" style={Number(c.summary.overdue) > 0 ? { color: "var(--sd-late)" } : undefined}>{money(c.summary.outstanding)}</td>
                    <td>{titleCase(c.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
