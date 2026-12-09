"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { erpApi, type ErpSchool } from "@/lib/api/erp.api";
import { useToast } from "@/components/ui/toast";
import MovementModal from "@/components/erp/MovementModal";
import MovementTable from "@/components/erp/MovementTable";
import { Empty, ErpHero, Field, Loading, errorText, num, useCan, when } from "@/components/erp/ui";
import { NumberField } from '@/components/ui/number-field'

type Billing = Pick<ErpSchool, "gstin" | "billingName" | "billingAddress" | "billingEmail" | "billingPhone" | "pan" | "stateCode" | "paymentTermsDays" | "notes">;

export default function ErpSchoolPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const can = useCan();
  const school = useQuery({ queryKey: ["erp", "school", id], queryFn: () => erpApi.schools.get(id) });
  const moves = useQuery({ queryKey: ["erp", "movements", "school", id], queryFn: () => erpApi.movements.list({ erpSchoolId: id }) });
  const [moving, setMoving] = useState(false);

  if (school.isLoading) return <Loading />;
  if (school.isError || !school.data) return <Empty title="School not found">{errorText(school.error)}</Empty>;
  const s = school.data;

  return (
    <>
      <ErpHero
        title={s.name}
        sub={
          <>
            {[s.city, s.state].filter(Boolean).join(", ")}
            {s.lmsDeleted ? ". This school was removed from the LMS; its history stays here." : ""}
          </>
        }
      >
        {can("stock.move") ? (
          <button className="sd-btn sd-btn--amber" onClick={() => setMoving(true)}>
            Issue or return kits
          </button>
        ) : null}
        {can("finance.view") ? (
          <Link className="sd-btn sd-btn--ghost-dark" href={`/lms/admin/erp/receivables/${id}`}>
            Statement
          </Link>
        ) : null}
        {can("contracts.manage") ? (
          <Link className="sd-btn sd-btn--ghost-dark" href={`/lms/admin/erp/contracts/new?school=${id}`}>
            New STEM contract
          </Link>
        ) : null}
        {can("sales.invoice") ? (
          <Link className="sd-btn sd-btn--ghost-dark" href={`/lms/admin/erp/sales/new?kind=INVOICE&school=${id}`}>
            New invoice
          </Link>
        ) : null}
      </ErpHero>

      <div className="erp-grid">
        <section className="sd-panel">
          <div className="sd-panel-head">
            <div>
              <h2>From the LMS</h2>
              <p>Read-only here; edit it in the LMS. Synced {when(s.syncedAt)}.</p>
            </div>
          </div>
          <dl className="erp-dl">
            <dt>School code</dt>
            <dd>{s.schoolCode ?? "-"}</dd>
            <dt>Principal</dt>
            <dd>{s.principalName ?? "-"}</dd>
            <dt>Email</dt>
            <dd>{s.contactEmail ?? "-"}</dd>
            <dt>Phone</dt>
            <dd>{s.contactPhone ?? "-"}</dd>
            <dt>Students</dt>
            <dd>{num(s.studentCount)}</dd>
            <dt>Teachers</dt>
            <dd>{num(s.teacherCount)}</dd>
            <dt>School admins</dt>
            <dd>
              {s.adminContacts?.length
                ? s.adminContacts.map((a) => (
                    <div key={a.email}>
                      {a.name ?? a.email} <small className="erp-muted">{a.name ? a.email : ""} {a.contactPhone ?? ""}</small>
                    </div>
                  ))
                : "-"}
            </dd>
          </dl>
        </section>
        <BillingPanel school={s} editable={can("schools.edit")} />
      </div>

      <section className="sd-panel">
        <div className="sd-panel-head">
          <div>
            <h2>Kits and products at this school</h2>
            <p>On hand now, and how much went as a sale or a loan.</p>
          </div>
        </div>
        {!s.stock.items.length ? (
          <Empty title="Nothing issued yet">Issue kits from a warehouse to track them here.</Empty>
        ) : (
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="r">On hand</th>
                  <th className="r">Sold</th>
                  <th className="r">Loaned</th>
                  <th className="r">Returned</th>
                  <th className="r">Still on loan</th>
                </tr>
              </thead>
              <tbody>
                {s.stock.items.map((i) => (
                  <tr key={i.product.id}>
                    <td>
                      <Link href={`/lms/admin/erp/products/${i.product.id}`}>{i.product.name}</Link> <small>{i.product.sku}</small>
                    </td>
                    <td className="r">{num(i.onHand)}</td>
                    <td className="r">{num(i.sold)}</td>
                    <td className="r">{num(i.loaned)}</td>
                    <td className="r">{num(i.returned)}</td>
                    <td className="r">{num(Math.max(0, i.loaned - i.returned))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="sd-panel">
        <div className="sd-panel-head">
          <div>
            <h2>Movement history</h2>
            <p>Everything that went to or came back from this school.</p>
          </div>
        </div>
        {moves.isLoading ? (
          <Loading />
        ) : !moves.data?.items.length ? (
          <Empty title="No movements yet" />
        ) : (
          <MovementTable items={moves.data.items} />
        )}
      </section>

      {moving ? <MovementModal open onClose={() => setMoving(false)} schoolId={id} /> : null}
    </>
  );
}

function BillingPanel({ school, editable }: { school: ErpSchool; editable: boolean }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [f, setF] = useState<Billing>({
    gstin: school.gstin,
    billingName: school.billingName,
    billingAddress: school.billingAddress,
    billingEmail: school.billingEmail,
    billingPhone: school.billingPhone,
    pan: school.pan,
    stateCode: school.stateCode,
    paymentTermsDays: school.paymentTermsDays,
    notes: school.notes,
  });
  const set = (k: keyof Billing) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: () =>
      erpApi.schools.update(school.id, {
        ...f,
        gstin: f.gstin?.trim().toUpperCase() || null,
        stateCode: f.stateCode?.trim() || null,
        billingEmail: f.billingEmail?.trim() || null,
        billingPhone: f.billingPhone?.trim() || null,
        pan: f.pan?.trim().toUpperCase() || null,
      }),
    onSuccess: () => {
      toast.success("Billing details saved.");
      void qc.invalidateQueries({ queryKey: ["erp", "school", school.id] });
    },
    onError: (e) => toast.error(errorText(e, "Not saved.")),
  });

  return (
    <section className="sd-panel">
      <div className="sd-panel-head">
        <div>
          <h2>Billing</h2>
          <p>Used on quotations and tax invoices.</p>
        </div>
      </div>
      <fieldset disabled={!editable} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="erp-form">
          <div className="erp-wide">
            <Field label="Billing name">
              <input className="sd-field" value={f.billingName ?? ""} onChange={set("billingName")} />
            </Field>
          </div>
          <Field label="GSTIN" hint="Blank if the school is unregistered.">
            <input className="sd-field" value={f.gstin ?? ""} maxLength={15} onChange={set("gstin")} />
          </Field>
          <Field label="GST state code" hint="2 digits, e.g. 36 for Telangana.">
            <input className="sd-field" value={f.stateCode ?? ""} maxLength={2} inputMode="numeric" onChange={set("stateCode")} />
          </Field>
          <div className="erp-wide">
            <Field label="Billing address">
              <textarea className="sd-field" rows={2} value={f.billingAddress ?? ""} onChange={set("billingAddress")} />
            </Field>
          </div>
          <Field label="Email" hint="Printed on invoices. Defaults to the school's LMS email.">
            <input className="sd-field" type="email" value={f.billingEmail ?? ""} onChange={set("billingEmail")} />
          </Field>
          <Field label="Phone" hint="Defaults to the school's LMS phone.">
            <input className="sd-field" value={f.billingPhone ?? ""} inputMode="tel" onChange={set("billingPhone")} />
          </Field>
          <Field label="PAN" hint="Optional, e.g. ABCDE1234F.">
            <input className="sd-field" value={f.pan ?? ""} maxLength={10} onChange={set("pan")} />
          </Field>
          <Field label="Payment terms (days)">
            <NumberField className="sd-field" min={0} max={365} value={f.paymentTermsDays} onChange={(n) => setF((p) => ({ ...p, paymentTermsDays: n }))} />
          </Field>
          <div className="erp-wide">
            <Field label="Notes">
              <textarea className="sd-field" rows={2} value={f.notes ?? ""} onChange={set("notes")} />
            </Field>
          </div>
        </div>
      </fieldset>
      {editable ? (
        <div style={{ marginTop: "1rem" }}>
          <button className="sd-btn sd-btn--ink" onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save billing"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
