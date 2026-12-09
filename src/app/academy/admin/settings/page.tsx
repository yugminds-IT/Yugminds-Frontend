"use client";

import { useCallback, useEffect, useState } from "react";
import { academy, type OneTimeLogin, type TeamMember } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { AccountSettings } from "@/components/academy/AccountSettings";
import { useAccount } from "@/components/academy/AcademyShell";
import { OneTimeLoginNotice, StatusBadge } from "@/components/academy/ui";
import { confirmDialog } from "@/components/ui/confirm-dialog";

/** Academy admins: everyone here has full admin access. */
function Team() {
  const { account: me } = useAccount();
  const [team, setTeam] = useState<TeamMember[] | null>(null);
  const [msg, setMsg] = useState("");
  const [login, setLogin] = useState<OneTimeLogin | null>(null);

  const load = useCallback(() => {
    academy.admin.team().then(setTeam).catch((e) => setMsg(errorText(e)));
  }, []);
  useEffect(load, [load]);

  const add = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setMsg("");
    try {
      setLogin(await academy.admin.addAdmin({ fullName: String(f.get("adminName")).trim(), email: String(f.get("adminEmail")).trim() }));
      form.reset();
      load();
    } catch (err) {
      setMsg(errorText(err));
    }
  };

  const toggle = async (m: TeamMember) => {
    if (m.isActive && !(await confirmDialog({ title: `Remove ${m.fullName}'s admin access?`, description: "They are signed out and can't sign in until you turn the account back on.", confirmText: "Disable", variant: "danger" }))) return;
    setMsg("");
    try {
      await academy.admin.setActive(m.id, !m.isActive);
      load();
    } catch (err) {
      setMsg(errorText(err));
    }
  };

  return (
    <div className="ac-d-form">
      <h2>Admin team</h2>
      <p className="ac-d-hint">Every admin can run the whole Academy: courses, prices, refunds, learners, tutors and classes.</p>
      <OneTimeLoginNotice login={login} who="the new admin" />
      <ul style={{ display: "grid", gap: "0.6rem" }}>
        {team?.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span><b>{m.fullName}</b> {m.email}</span>
            <span className="flex items-center gap-2">
              <StatusBadge status={m.isActive ? "ACTIVE" : "DISABLED"} />
              {m.id !== me.id && (
                <button type="button" onClick={() => toggle(m)} className="text-xs font-semibold underline">{m.isActive ? "Disable" : "Enable"}</button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <form onSubmit={add} style={{ display: "grid", gap: "0.75rem", marginTop: "0.5rem" }}>
        <div className="ac-d-field"><label htmlFor="adminName">New admin&apos;s name</label><input id="adminName" name="adminName" required minLength={2} /></div>
        <div className="ac-d-field"><label htmlFor="adminEmail">Email</label><input id="adminEmail" name="adminEmail" type="email" required /></div>
        <div className="ac-d-form-foot">
          <button className="rh-btn rh-btn--primary">Add admin</button>
          {msg && <span role="status" className="ac-d-hint" style={{ color: "#b91c1c", fontWeight: 700 }}>{msg}</span>}
        </div>
      </form>
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <AccountSettings>
      <Team />
    </AccountSettings>
  );
}
