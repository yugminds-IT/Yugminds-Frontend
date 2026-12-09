"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ERP_ROLES, erpApi, type ErpRole, type ErpSettings } from "@/lib/api/erp.api";
import { useToast } from "@/components/ui/toast";
import { Pager } from "@/components/portal/notifications";
import { Empty, ErpHero, Field, Loading, errorText, useCan, useErpMe, when } from "@/components/erp/ui";

const ROLE_NOTE: Record<ErpRole, string> = {
  OWNER: "Everything, including members and settings",
  ACCOUNTS: "Billing details and the audit trail",
  SALES: "School billing details",
  INVENTORY: "Products, kits and all stock movements",
  EVENTS: "Issue, return and transfer stock",
  HR: "View only for now",
  VIEWER: "View only",
};

export default function ErpSettingsPage() {
  const can = useCan();
  return (
    <>
      <ErpHero title="ERP settings" sub="Your company's billing identity, who can use the ERP, and the full audit trail." />
      <CompanyPanel editable={can("settings.manage")} />
      {can("members.manage") ? <MembersPanel /> : null}
      {can("audit.view") ? <AuditPanel /> : null}
    </>
  );
}

function CompanyPanel({ editable }: { editable: boolean }) {
  const settings = useQuery({ queryKey: ["erp", "settings"], queryFn: erpApi.settings.get });
  if (settings.isLoading) return <Loading />;
  if (!settings.data) return <Empty title="Settings did not load">{errorText(settings.error)}</Empty>;
  return <CompanyForm initial={settings.data} editable={editable} />;
}

function CompanyForm({ initial, editable }: { initial: ErpSettings; editable: boolean }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [f, setF] = useState(initial);
  const set = (k: keyof ErpSettings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: () => {
      const clean = (v: string | null) => v?.trim() || null;
      return erpApi.settings.update({
        legalName: f.legalName.trim(),
        gstin: clean(f.gstin)?.toUpperCase() ?? null,
        stateCode: clean(f.stateCode),
        address: clean(f.address),
        phone: clean(f.phone),
        email: clean(f.email),
        bankDetails: clean(f.bankDetails),
        invoiceTerms: clean(f.invoiceTerms),
        logo: f.logo || null,
      });
    },
    onSuccess: () => {
      toast.success("Company details saved.");
      void qc.invalidateQueries({ queryKey: ["erp", "settings"] });
    },
    onError: (e) => toast.error(errorText(e, "Not saved.")),
  });
  return (
    <section className="sd-panel">
      <div className="sd-panel-head">
        <div>
          <h2>Company</h2>
          <p>Printed on every quotation and tax invoice. CGST/SGST vs IGST is decided by comparing state codes.</p>
        </div>
      </div>
      <fieldset disabled={!editable} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="erp-form">
          <div className="erp-wide">
            <Field label="Legal name">
              <input className="sd-field" value={f.legalName} onChange={set("legalName")} maxLength={200} />
            </Field>
          </div>
          <Field label="GSTIN">
            <input className="sd-field" value={f.gstin ?? ""} onChange={set("gstin")} maxLength={15} />
          </Field>
          <Field label="GST state code" hint="First 2 digits of your GSTIN.">
            <input className="sd-field" value={f.stateCode ?? ""} onChange={set("stateCode")} maxLength={2} inputMode="numeric" />
          </Field>
          <div className="erp-wide">
            <Field label="Registered address">
              <textarea className="sd-field" rows={2} value={f.address ?? ""} onChange={set("address")} />
            </Field>
          </div>
          <Field label="Phone">
            <input className="sd-field" value={f.phone ?? ""} onChange={set("phone")} inputMode="tel" />
          </Field>
          <Field label="Email">
            <input className="sd-field" type="email" value={f.email ?? ""} onChange={set("email")} />
          </Field>
          <div className="erp-wide">
            <Field label="Logo" hint="PNG or JPEG, up to 200 KB. Shown top-left on invoices.">
              {f.logo ? <img src={f.logo} alt="Company logo" style={{ maxHeight: 60, maxWidth: 180, display: "block", marginBottom: 8 }} /> : null}
              <input
                className="sd-field"
                type="file"
                accept="image/png,image/jpeg"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 200 * 1024) return toast.error("Logo must be 200 KB or smaller.");
                  const r = new FileReader();
                  r.onload = () => setF((p) => ({ ...p, logo: String(r.result) }));
                  r.readAsDataURL(file);
                }}
              />
              {f.logo ? <button type="button" className="sd-btn sd-btn--line" style={{ marginTop: 8 }} onClick={() => setF((p) => ({ ...p, logo: null }))}>Remove logo</button> : null}
            </Field>
          </div>
          <div className="erp-wide">
            <Field label="Bank details" hint="Account name, number, IFSC, UPI.">
              <textarea className="sd-field" rows={3} value={f.bankDetails ?? ""} onChange={set("bankDetails")} />
            </Field>
          </div>
          <div className="erp-wide">
            <Field label="Invoice terms">
              <textarea className="sd-field" rows={3} value={f.invoiceTerms ?? ""} onChange={set("invoiceTerms")} />
            </Field>
          </div>
        </div>
      </fieldset>
      {editable ? (
        <div style={{ marginTop: "1rem" }}>
          <button className="sd-btn sd-btn--ink" onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save company details"}
          </button>
        </div>
      ) : null}
    </section>
  );
}

function MembersPanel() {
  const toast = useToast();
  const qc = useQueryClient();
  const me = useErpMe();
  const members = useQuery({ queryKey: ["erp", "members"], queryFn: erpApi.members.list });
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ErpRole>("VIEWER");
  const done = (msg: string) => () => {
    toast.success(msg);
    void qc.invalidateQueries({ queryKey: ["erp", "members"] });
  };
  const add = useMutation({
    mutationFn: () => erpApi.members.add({ email: email.trim(), role }),
    onSuccess: () => {
      setEmail("");
      done("Member added.")();
    },
    onError: (e) => toast.error(errorText(e, "Not added.")),
  });
  const update = useMutation({
    mutationFn: (v: { id: string; role?: ErpRole; isActive?: boolean }) => erpApi.members.update(v.id, { role: v.role, isActive: v.isActive }),
    onSuccess: done("Member updated."),
    onError: (e) => toast.error(errorText(e, "Not updated.")),
  });

  return (
    <section className="sd-panel">
      <div className="sd-panel-head">
        <div>
          <h2>Members</h2>
          <p>LMS admins sign in with their LMS account; a role here decides what they can do. Super admins are always owners.</p>
        </div>
      </div>
      <form
        className="erp-bar"
        style={{ marginBottom: "1rem" }}
        onSubmit={(e) => {
          e.preventDefault();
          if (email.trim()) add.mutate();
        }}
      >
        <input className="sd-field" style={{ flex: "1 1 16rem" }} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="LMS admin email" aria-label="LMS admin email" />
        <select className="sd-field" value={role} onChange={(e) => setRole(e.target.value as ErpRole)} aria-label="Role">
          {ERP_ROLES.map((r) => (
            <option key={r} value={r}>
              {r.toLowerCase()}
            </option>
          ))}
        </select>
        <button className="sd-btn sd-btn--ink" disabled={!email.trim() || add.isPending}>
          Add member
        </button>
      </form>
      {members.isLoading ? (
        <Loading />
      ) : !members.data?.length ? (
        <Empty title="No members yet">Only super admins can use the ERP until you add someone.</Empty>
      ) : (
        <div className="erp-table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Role</th>
                <th>Can</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {members.data.map((m) => {
                const self = m.lmsUserId === me.data?.lmsUserId;
                return (
                  <tr key={m.id} data-off={!m.isActive}>
                    <td>{m.email}</td>
                    <td>
                      <select
                        className="sd-field"
                        style={{ padding: "0.35rem 0.7rem" }}
                        value={m.role}
                        disabled={self || !m.isActive}
                        aria-label={`Role for ${m.email}`}
                        onChange={(e) => update.mutate({ id: m.id, role: e.target.value as ErpRole })}
                      >
                        {ERP_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r.toLowerCase()}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <small>{ROLE_NOTE[m.role]}</small>
                    </td>
                    <td className="r">
                      {self ? (
                        <small>You</small>
                      ) : (
                        <button className="sd-btn sd-btn--line" style={{ minHeight: "2rem", padding: "0.3rem 0.8rem" }} onClick={() => update.mutate({ id: m.id, isActive: !m.isActive })}>
                          {m.isActive ? "Remove access" : "Restore access"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function AuditPanel() {
  const [page, setPage] = useState(1);
  const [entity, setEntity] = useState("");
  const audit = useQuery({
    queryKey: ["erp", "audit", entity, page],
    queryFn: () => erpApi.audit({ entity: entity || undefined, page }),
    placeholderData: keepPreviousData,
  });
  const [open, setOpen] = useState<string | null>(null);

  return (
    <section className="sd-panel">
      <div className="sd-panel-head">
        <div>
          <h2>Audit trail</h2>
          <p>Every ERP change with who made it and the before and after. It cannot be edited or deleted.</p>
        </div>
        <select className="sd-field" style={{ width: "auto" }} value={entity} onChange={(e) => { setEntity(e.target.value); setPage(1); }} aria-label="Record type">
          <option value="">All records</option>
          {["product", "school", "location", "member", "settings"].map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </select>
      </div>
      {audit.isLoading ? (
        <Loading />
      ) : !audit.data?.items.length ? (
        <Empty title="Nothing recorded yet" />
      ) : (
        <>
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Who</th>
                  <th>What</th>
                  <th aria-label="Details" />
                </tr>
              </thead>
              <tbody>
                {audit.data.items.map((a) => (
                  <tr key={a.id}>
                    <td>{when(a.createdAt)}</td>
                    <td>{a.actorEmail ?? <small>System</small>}</td>
                    <td>
                      {a.entity} {a.action}
                      {a.reason ? <small> {a.reason}</small> : null}
                      {open === a.id ? (
                        <pre style={{ marginTop: "0.5rem", whiteSpace: "pre-wrap", fontSize: "0.78rem", maxWidth: "40rem" }}>
                          {JSON.stringify(a.payload, null, 2)}
                        </pre>
                      ) : null}
                    </td>
                    <td className="r">
                      <button className="sd-btn sd-btn--line" style={{ minHeight: "2rem", padding: "0.3rem 0.8rem" }} onClick={() => setOpen(open === a.id ? null : a.id)}>
                        {open === a.id ? "Hide" : "Changes"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            offset={(audit.data.page - 1) * audit.data.pageSize}
            count={audit.data.items.length}
            total={audit.data.total}
            pageSize={audit.data.pageSize}
            busy={audit.isFetching}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
            noun="entries"
          />
        </>
      )}
    </section>
  );
}
