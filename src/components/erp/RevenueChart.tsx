"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { money } from "./ui";

const MONTH = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });
const label = (ym: string) => MONTH.format(new Date(`${ym}-01T00:00:00Z`));
const compact = (n: number) =>
  Math.abs(n) >= 1e7 ? `₹${(n / 1e7).toFixed(1)}Cr` : Math.abs(n) >= 1e5 ? `₹${(n / 1e5).toFixed(1)}L` : Math.abs(n) >= 1e3 ? `₹${Math.round(n / 1e3)}k` : `₹${n}`;

/** Monthly revenue (taxable value). If months carry `received`, a second bar shows money received and a legend appears. */
export default function RevenueChart({ months, name = "Revenue" }: { months: { month: string; revenue: string; received?: string }[]; name?: string }) {
  const data = months.map((m) => ({ month: m.month, revenue: Number(m.revenue), received: Number(m.received ?? 0) }));
  const both = months.some((m) => m.received !== undefined);
  return (
    <div style={{ width: "100%", height: 240 }} role="img" aria-label={`${name} by month: ${data.map((d) => `${label(d.month)} ${money(d.revenue)}`).join(", ")}`}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="var(--sd-line)" strokeDasharray="0" />
          <XAxis dataKey="month" tickFormatter={label} tickLine={false} axisLine={false} tick={{ fill: "var(--sd-ink-soft)", fontSize: 12 }} interval="preserveStartEnd" />
          <YAxis tickFormatter={compact} tickLine={false} axisLine={false} width={52} tick={{ fill: "var(--sd-ink-soft)", fontSize: 12 }} />
          <Tooltip
            cursor={{ fill: "var(--sd-wash)" }}
            formatter={(v, k) => [money(Number(v)), k === "received" ? "Received" : both ? "Invoiced" : name]}
            labelFormatter={(m) => new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`))}
            contentStyle={{ borderRadius: 12, border: "1.5px solid var(--sd-line)", fontFamily: "inherit" }}
          />
          {both ? <Legend iconType="circle" formatter={(v) => (v === "received" ? "Received" : "Invoiced")} /> : null}
          <Bar dataKey="revenue" fill="var(--sd-blue)" radius={[4, 4, 0, 0]} maxBarSize={36} />
          {both ? <Bar dataKey="received" fill="#1f8a4c" radius={[4, 4, 0, 0]} maxBarSize={36} /> : null}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
