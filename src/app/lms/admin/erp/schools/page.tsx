"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Search } from "lucide-react";
import { erpApi } from "@/lib/api/erp.api";
import { useToast } from "@/components/ui/toast";
import { Empty, ErpHero, Loading, errorText, num, useCan, when } from "@/components/erp/ui";

export default function ErpSchoolsPage() {
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const list = useQuery({ queryKey: ["erp", "schools", search], queryFn: () => erpApi.schools.list(search || undefined) });
  const sync = useMutation({
    mutationFn: erpApi.schools.sync,
    onSuccess: (r) => {
      toast.success(`Synced ${r.synced} schools from the LMS.`);
      void qc.invalidateQueries({ queryKey: ["erp", "schools"] });
    },
    onError: (e) => toast.error(errorText(e, "Sync failed.")),
  });
  const last = list.data?.reduce<string | null>((m, s) => (!m || s.syncedAt > m ? s.syncedAt : m), null);

  return (
    <>
      <ErpHero
        title="Schools"
        sub={<>The LMS owns school details; the ERP adds billing (GSTIN, address, terms). {last ? `Last sync ${when(last)}.` : ""}</>}
      >
        {can("schools.sync") ? (
          <button className="sd-btn sd-btn--amber" onClick={() => sync.mutate()} disabled={sync.isPending}>
            <RefreshCw aria-hidden /> {sync.isPending ? "Syncing…" : "Sync from LMS"}
          </button>
        ) : null}
      </ErpHero>

      <section className="sd-panel">
        <div className="erp-bar" style={{ marginBottom: "1rem" }}>
          <label className="sd-search">
            <Search aria-hidden />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, code or city" aria-label="Search schools" />
          </label>
        </div>
        {list.isLoading ? (
          <Loading />
        ) : list.isError ? (
          <Empty title="Schools did not load">{errorText(list.error)}</Empty>
        ) : !list.data?.length ? (
          <Empty title="No schools">Add schools in the LMS, then sync.</Empty>
        ) : (
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>School</th>
                  <th>City</th>
                  <th className="r">Students</th>
                  <th className="r">Teachers</th>
                  <th>GSTIN</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((s) => (
                  <tr key={s.id} data-off={s.lmsDeleted || !s.lmsActive}>
                    <td>
                      <Link href={`/lms/admin/erp/schools/${s.id}`}>{s.name}</Link>
                      {s.schoolCode ? <small> {s.schoolCode}</small> : null}
                    </td>
                    <td>{[s.city, s.state].filter(Boolean).join(", ") || "-"}</td>
                    <td className="r">{num(s.studentCount)}</td>
                    <td className="r">{num(s.teacherCount)}</td>
                    <td>{s.gstin ?? <small>Not set</small>}</td>
                    <td>
                      {s.lmsDeleted ? (
                        <span className="erp-pill" data-tone="bad">Removed from LMS</span>
                      ) : s.lmsActive ? (
                        <span className="erp-pill" data-tone="in">Active</span>
                      ) : (
                        <span className="erp-pill">Inactive</span>
                      )}
                    </td>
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
