"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { EVENT_STATUSES, erpApi, type EventStatus } from "@/lib/api/erp.api";
import { EventModal } from "@/components/erp/ops";
import { Empty, ErpHero, Loading, date, errorText, money, titleCase, useCan } from "@/components/erp/ui";

const EVENT_TONE: Partial<Record<EventStatus, string>> = { CONFIRMED: "out", COMPLETED: "in", CANCELLED: "bad" };

export default function EventsPage() {
  const can = useCan();
  const router = useRouter();
  const [status, setStatus] = useState("");
  const [creating, setCreating] = useState(false);
  const q = useQuery({ queryKey: ["erp", "events", status], queryFn: () => erpApi.events.list({ status: status || undefined }) });
  return (
    <>
      <ErpHero title="Events & workshops" sub="Workshops, camps and competitions: who runs them, which kits go out, what they cost and earn.">
        {can("events.manage") ? (
          <button className="sd-btn sd-btn--amber" onClick={() => setCreating(true)}>
            <Plus aria-hidden /> New event
          </button>
        ) : null}
      </ErpHero>
      <section className="sd-panel">
        <div className="erp-bar" style={{ marginBottom: "1rem" }}>
          <select className="sd-field" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="">Any status</option>
            {EVENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {titleCase(s)}
              </option>
            ))}
          </select>
        </div>
        {q.isLoading ? (
          <Loading />
        ) : q.isError ? (
          <Empty title="Did not load">{errorText(q.error)}</Empty>
        ) : !q.data?.length ? (
          <Empty title="No events yet" />
        ) : (
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>When</th>
                  <th>School / venue</th>
                  <th className="r">Participants</th>
                  <th className="r">Budget</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {q.data.map((e) => (
                  <tr key={e.id} data-off={e.status === "CANCELLED"}>
                    <td>
                      <Link href={`/lms/admin/erp/events/${e.id}`}>{e.name}</Link>
                      <br />
                      <small>
                        {e.code}, {titleCase(e.type)}
                      </small>
                    </td>
                    <td>
                      {date(e.startDate)}
                      {e.endDate !== e.startDate ? <small> to {date(e.endDate)}</small> : null}
                    </td>
                    <td>{e.erpSchool?.name ?? e.venue ?? "-"}</td>
                    <td className="r">{e.participants}</td>
                    <td className="r">{Number(e.budget) ? money(e.budget) : "-"}</td>
                    <td>
                      <span className="erp-pill" data-tone={EVENT_TONE[e.status]}>
                        {titleCase(e.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {creating ? (
        <EventModal
          onClose={(id) => {
            setCreating(false);
            if (id) router.push(`/lms/admin/erp/events/${id}`);
          }}
        />
      ) : null}
    </>
  );
}
