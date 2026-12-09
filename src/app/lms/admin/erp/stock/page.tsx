"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { erpApi, type MovementType } from "@/lib/api/erp.api";
import { useToast } from "@/components/ui/toast";
import { Pager } from "@/components/portal/notifications";
import MovementModal from "@/components/erp/MovementModal";
import MovementTable from "@/components/erp/MovementTable";
import { Empty, ErpHero, Loading, MOVEMENT_LABEL, errorText, num, useCan } from "@/components/erp/ui";

export default function ErpStockPage() {
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const [type, setType] = useState("");
  const [locationId, setLocationId] = useState("");
  const [page, setPage] = useState(1);
  const [moving, setMoving] = useState(false);
  const [newWh, setNewWh] = useState("");

  const locations = useQuery({ queryKey: ["erp", "locations"], queryFn: () => erpApi.locations.list() });
  const list = useQuery({
    queryKey: ["erp", "movements", type, locationId, page],
    queryFn: () => erpApi.movements.list({ type: type || undefined, locationId: locationId || undefined, page }),
    placeholderData: keepPreviousData,
  });
  const levels = useQuery({ queryKey: ["erp", "stock"], queryFn: () => erpApi.stock.levels() });
  const addWh = useMutation({
    mutationFn: () => erpApi.locations.create(newWh.trim()),
    onSuccess: () => {
      toast.success("Warehouse added.");
      setNewWh("");
      void qc.invalidateQueries({ queryKey: ["erp", "locations"] });
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const warehouses = (locations.data ?? []).filter((l) => l.kind === "WAREHOUSE");
  const filter = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    set(e.target.value);
    setPage(1);
  };

  return (
    <>
      <ErpHero title="Stock ledger" sub="Every unit in, out and between locations. Entries are permanent; mistakes are reversed, never edited.">
        {can("stock.move") ? (
          <button className="sd-btn sd-btn--amber" onClick={() => setMoving(true)}>
            <Plus aria-hidden /> Record movement
          </button>
        ) : null}
      </ErpHero>

      <section className="sd-panel">
        <div className="erp-bar" style={{ marginBottom: "1rem" }}>
          <select className="sd-field" value={type} onChange={filter(setType)} aria-label="Type">
            <option value="">All types</option>
            {(Object.keys(MOVEMENT_LABEL) as MovementType[]).map((t) => (
              <option key={t} value={t}>
                {MOVEMENT_LABEL[t]}
              </option>
            ))}
          </select>
          <select className="sd-field" value={locationId} onChange={filter(setLocationId)} aria-label="Location">
            <option value="">All locations</option>
            {(locations.data ?? []).map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.kind.toLowerCase()})
              </option>
            ))}
          </select>
        </div>
        {list.isLoading ? (
          <Loading />
        ) : list.isError ? (
          <Empty title="The ledger did not load">{errorText(list.error)}</Empty>
        ) : !list.data?.items.length ? (
          <Empty title="No movements">{warehouses.length ? "Record a receipt to start." : "Add a warehouse below first."}</Empty>
        ) : (
          <>
            <MovementTable items={list.data.items} />
            <Pager
              offset={(list.data.page - 1) * list.data.pageSize}
              count={list.data.items.length}
              total={list.data.total}
              pageSize={list.data.pageSize}
              busy={list.isFetching}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => p + 1)}
              noun="movements"
            />
          </>
        )}
      </section>

      <div className="erp-grid">
        <section className="sd-panel">
          <div className="sd-panel-head">
            <div>
              <h2>Warehouses</h2>
              <p>Where you keep stock before it goes to schools or events.</p>
            </div>
          </div>
          {warehouses.length ? (
            <table className="erp-table" style={{ marginBottom: "1rem" }}>
              <tbody>
                {warehouses.map((w) => {
                  const units = (levels.data ?? []).filter((l) => l.location.id === w.id).reduce((s, l) => s + l.qty, 0);
                  return (
                    <tr key={w.id}>
                      <td>{w.name}</td>
                      <td className="r">{num(units)} units</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <Empty title="No warehouses yet" />
          )}
          {can("products.manage") ? (
            <form
              className="erp-bar"
              onSubmit={(e) => {
                e.preventDefault();
                if (newWh.trim()) addWh.mutate();
              }}
            >
              <input className="sd-field" style={{ flex: "1 1 12rem" }} value={newWh} onChange={(e) => setNewWh(e.target.value)} placeholder="New warehouse name" maxLength={120} aria-label="New warehouse name" />
              <button className="sd-btn sd-btn--ink" disabled={!newWh.trim() || addWh.isPending}>
                Add
              </button>
            </form>
          ) : null}
        </section>
      </div>

      {moving ? <MovementModal open onClose={() => setMoving(false)} /> : null}
    </>
  );
}
