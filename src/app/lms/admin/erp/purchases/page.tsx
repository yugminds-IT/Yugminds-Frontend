"use client";

import Link from "next/link";
import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import Modal from "@/components/portal/Modal";
import { Pager } from "@/components/portal/notifications";
import { useToast } from "@/components/ui/toast";
import { erpApi, type PoStatus, type Vendor, type VendorBill } from "@/lib/api/erp.api";
import { BillModal, VendorModal, VendorPayModal } from "@/components/erp/purchase";
import { Empty, ErpHero, Field, Loading, SubTabs, date, errorText, money, titleCase, todayIso, useCan } from "@/components/erp/ui";

type Tab = "orders" | "bills" | "vendors";
const PO_TONE: Partial<Record<PoStatus, string>> = { ORDERED: "out", PARTIAL: "out", RECEIVED: "in", CANCELLED: "bad" };

export default function PurchasesPage() {
  const can = useCan();
  const [tab, setTab] = useState<Tab>("orders");
  const [dialog, setDialog] = useState<null | "vendor" | "bill">(null);
  return (
    <>
      <ErpHero title="Purchases" sub="Order from vendors, receive goods into stock at cost, and record their bills.">
        {can("purchase.manage") ? (
          <>
            <Link className="sd-btn sd-btn--amber" href="/lms/admin/erp/purchases/new">
              <Plus aria-hidden /> New purchase order
            </Link>
            <button className="sd-btn sd-btn--ghost-dark" onClick={() => setDialog("bill")}>
              Record bill
            </button>
            <button className="sd-btn sd-btn--ghost-dark" onClick={() => setDialog("vendor")}>
              New vendor
            </button>
          </>
        ) : null}
      </ErpHero>
      <SubTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "orders", label: "Purchase orders" },
          ...(can("finance.view") ? [{ id: "bills" as const, label: "Bills" }] : []),
          { id: "vendors", label: "Vendors" },
        ]}
      />
      {tab === "orders" ? <Orders /> : tab === "bills" ? <Bills /> : <Vendors />}
      {dialog === "vendor" ? <VendorModal onClose={() => setDialog(null)} /> : null}
      {dialog === "bill" ? <BillModal onClose={() => setDialog(null)} /> : null}
    </>
  );
}

function Orders() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ["erp", "pos", status, page],
    queryFn: () => erpApi.pos.list({ status: status || undefined, page }),
    placeholderData: keepPreviousData,
  });
  return (
    <section className="sd-panel">
      <div className="erp-bar" style={{ marginBottom: "1rem" }}>
        <select className="sd-field" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status">
          <option value="">Any status</option>
          {(["DRAFT", "ORDERED", "PARTIAL", "RECEIVED", "CANCELLED"] as PoStatus[]).map((s) => (
            <option key={s} value={s}>
              {s === "PARTIAL" ? "Partly received" : titleCase(s)}
            </option>
          ))}
        </select>
      </div>
      {q.isLoading ? (
        <Loading />
      ) : !q.data?.items.length ? (
        <Empty title="No purchase orders" />
      ) : (
        <>
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Number</th>
                  <th>Vendor</th>
                  <th>Ordered</th>
                  <th>Expected</th>
                  <th className="r">Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {q.data.items.map((p) => (
                  <tr key={p.id} data-off={p.status === "CANCELLED"}>
                    <td>
                      <Link href={`/lms/admin/erp/purchases/${p.id}`}>{p.number}</Link>
                    </td>
                    <td>{p.vendor.name}</td>
                    <td>{date(p.orderDate)}</td>
                    <td>{date(p.expectedDate)}</td>
                    <td className="r">{money(p.total)}</td>
                    <td>
                      <span className="erp-pill" data-tone={PO_TONE[p.status]}>
                        {p.status === "PARTIAL" ? "Partly received" : titleCase(p.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager offset={(q.data.page - 1) * q.data.pageSize} count={q.data.items.length} total={q.data.total} pageSize={q.data.pageSize} busy={q.isFetching} onPrev={() => setPage((x) => Math.max(1, x - 1))} onNext={() => setPage((x) => x + 1)} noun="orders" />
        </>
      )}
    </section>
  );
}

function Bills() {
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [pay, setPay] = useState<VendorBill | null>(null);
  const [cancel, setCancel] = useState<VendorBill | null>(null);
  const [reason, setReason] = useState("");
  const q = useQuery({ queryKey: ["erp", "bills", page], queryFn: () => erpApi.bills.list({ page }), placeholderData: keepPreviousData });
  const doCancel = useMutation({
    mutationFn: () => erpApi.bills.cancel(cancel!.id, reason.trim()),
    onSuccess: () => {
      toast.success("Bill cancelled.");
      setCancel(null);
      setReason("");
      void qc.invalidateQueries({ queryKey: ["erp"] });
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const today = todayIso();
  return (
    <section className="sd-panel">
      {q.isLoading ? (
        <Loading />
      ) : !q.data?.items.length ? (
        <Empty title="No bills recorded" />
      ) : (
        <>
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Bill</th>
                  <th>Vendor</th>
                  <th>Date</th>
                  <th>Due</th>
                  <th className="r">Total</th>
                  <th className="r">Balance</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {q.data.items.map((b) => (
                  <tr key={b.id} data-off={b.status === "CANCELLED"}>
                    <td>
                      {b.billNumber}
                      {b.po ? (
                        <>
                          <br />
                          <small>
                            <Link href={`/lms/admin/erp/purchases/${b.po.id}`}>{b.po.number}</Link>
                          </small>
                        </>
                      ) : null}
                    </td>
                    <td>{b.vendor.name}</td>
                    <td>{date(b.billDate)}</td>
                    <td>
                      {date(b.dueDate)}{" "}
                      {b.status === "OPEN" && Number(b.balance) > 0 && b.dueDate.slice(0, 10) < today ? (
                        <span className="erp-pill" data-tone="bad">Overdue</span>
                      ) : null}
                    </td>
                    <td className="r">{money(b.total)}</td>
                    <td className="r">{b.status === "CANCELLED" ? <small>Cancelled</small> : money(b.balance)}</td>
                    <td className="r">
                      <div className="erp-row-acts">
                        {b.status === "OPEN" && Number(b.balance) > 0 && can("payables.pay") ? (
                          <button className="sd-btn sd-btn--line" onClick={() => setPay(b)}>
                            Pay
                          </button>
                        ) : null}
                        {b.status === "OPEN" && Number(b.paid) === 0 && can("purchase.manage") ? (
                          <button className="sd-btn sd-btn--line" onClick={() => setCancel(b)}>
                            Cancel
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager offset={(q.data.page - 1) * q.data.pageSize} count={q.data.items.length} total={q.data.total} pageSize={q.data.pageSize} busy={q.isFetching} onPrev={() => setPage((x) => Math.max(1, x - 1))} onNext={() => setPage((x) => x + 1)} noun="bills" />
        </>
      )}
      {pay ? <VendorPayModal onClose={() => setPay(null)} vendorId={pay.vendorId} billId={pay.id} /> : null}
      <Modal
        open={!!cancel}
        onClose={() => setCancel(null)}
        title={`Cancel bill ${cancel?.billNumber ?? ""}?`}
        subtitle="The bill stays on record, marked cancelled."
        footer={
          <>
            <button className="sd-btn sd-btn--line" onClick={() => setCancel(null)}>
              Keep it
            </button>
            <button className="sd-btn sd-btn--danger" disabled={reason.trim().length < 3 || doCancel.isPending} onClick={() => doCancel.mutate()}>
              Cancel bill
            </button>
          </>
        }
      >
        <Field label="Reason">
          <textarea className="sd-field" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Modal>
    </section>
  );
}

function Vendors() {
  const can = useCan();
  const [active, setActive] = useState("true");
  const [edit, setEdit] = useState<Vendor | null>(null);
  const q = useQuery({ queryKey: ["erp", "vendors", active], queryFn: () => erpApi.vendors.list({ active }) });
  return (
    <section className="sd-panel">
      <div className="erp-bar" style={{ marginBottom: "1rem" }}>
        <select className="sd-field" value={active} onChange={(e) => setActive(e.target.value)} aria-label="Status">
          <option value="true">Active</option>
          <option value="false">Archived</option>
          <option value="all">All</option>
        </select>
      </div>
      {q.isLoading ? (
        <Loading />
      ) : !q.data?.length ? (
        <Empty title="No vendors" />
      ) : (
        <div className="erp-table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Vendor</th>
                <th>GSTIN</th>
                <th>Contact</th>
                <th className="r">Terms</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {q.data.map((v) => (
                <tr key={v.id} data-off={!v.isActive}>
                  <td>{v.name}</td>
                  <td>{v.gstin ?? <small>Unregistered</small>}</td>
                  <td>
                    {v.contactName ?? "-"}
                    <br />
                    <small>{[v.contactPhone, v.contactEmail].filter(Boolean).join(", ")}</small>
                  </td>
                  <td className="r">{v.paymentTermsDays} days</td>
                  <td className="r">
                    {can("purchase.manage") ? (
                      <button className="sd-btn sd-btn--line" style={{ minHeight: "2rem", padding: "0.3rem 0.8rem" }} onClick={() => setEdit(v)}>
                        Edit
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit ? <VendorModal vendor={edit} onClose={() => setEdit(null)} /> : null}
    </section>
  );
}
