"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { toLmsPath } from "@/lib/brand-host";
import { ErpHero, Loading, errorText, useErpMe } from "@/components/erp/ui";
import "@/components/erp/erp.css";

const GROUPS = [
  { title: "Overview", tabs: [{ href: "/lms/admin/erp", label: "Dashboard", exact: true }, { href: "/lms/admin/erp/reports", label: "Reports" }] },
  {
    title: "Sell",
    tabs: [
      { href: "/lms/admin/erp/schools", label: "Schools" },
      { href: "/lms/admin/erp/contracts", label: "Contracts" },
      { href: "/lms/admin/erp/sales", label: "Sales" },
      { href: "/lms/admin/erp/payments", label: "Payments" },
      { href: "/lms/admin/erp/receivables", label: "Receivables" },
      { href: "/lms/admin/erp/gst", label: "GST" },
    ],
  },
  {
    title: "Buy",
    tabs: [
      { href: "/lms/admin/erp/purchases", label: "Purchases" },
      { href: "/lms/admin/erp/payables", label: "Payables" },
      { href: "/lms/admin/erp/expenses", label: "Expenses" },
    ],
  },
  { title: "Operate", tabs: [{ href: "/lms/admin/erp/events", label: "Events" }, { href: "/lms/admin/erp/staff", label: "Staff" }] },
  { title: "Stock", tabs: [{ href: "/lms/admin/erp/products", label: "Products & kits" }, { href: "/lms/admin/erp/stock", label: "Stock ledger" }] },
  { title: "Admin", tabs: [{ href: "/lms/admin/erp/settings", label: "Settings" }] },
];

/** Business ERP section inside the admin portal: LMS admin session + ERP membership. */
export default function ErpLayout({ children }: { children: React.ReactNode }) {
  const path = toLmsPath(usePathname() ?? "");
  const me = useErpMe();
  const nav = useRef<HTMLElement>(null);
  // Keep the current page's link visible when the nav scrolls sideways (phones).
  useEffect(() => {
    nav.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [path, me.isSuccess]);

  const denied = me.isError && (me.error as { response?: { status?: number } })?.response?.status === 403;
  return (
    <div className="erp-app">
      <aside className="erp-side">
        <div className="erp-brand">
          <Link href="/lms/admin/erp">Business ERP</Link>
          <span>{me.data ? me.data.role.toLowerCase() : "RoboCoders"}</span>
        </div>
        {me.isSuccess ? (
          <nav ref={nav} aria-label="ERP sections">
            {GROUPS.map((g) => (
              <div key={g.title} className="erp-group">
                <b>{g.title}</b>
                {g.tabs.map((t) => {
                  const on = t.exact ? path === t.href : path.startsWith(t.href);
                  return (
                    <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined}>
                      {t.label}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        ) : null}
        <Link className="erp-exit" href="/lms/admin">
          Back to admin
        </Link>
      </aside>
      <main className="erp-main" data-dashboard-content>
        {me.isLoading ? (
          <div className="sd-page">
            <Loading />
          </div>
        ) : me.isError ? (
          <div className="sd-page">
            <ErpHero
              title="Business ERP"
              sub={denied ? "You are not an ERP member yet. Ask the owner to add you under ERP Settings." : errorText(me.error)}
            />
          </div>
        ) : (
          <div className="sd-page erp">{children}</div>
        )}
      </main>
    </div>
  );
}
