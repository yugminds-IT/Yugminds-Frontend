"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { erpApi, type ProductType } from "@/lib/api/erp.api";
import ProductModal from "@/components/erp/ProductModal";
import { Empty, ErpHero, Loading, errorText, money, num, useCan } from "@/components/erp/ui";

const TYPE_LABEL: Record<ProductType, string> = { PRODUCT: "Product", KIT: "Kit", SERVICE: "Service" };

export default function ErpProductsPage() {
  const can = useCan();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [active, setActive] = useState("true");
  const [creating, setCreating] = useState(false);
  const list = useQuery({
    queryKey: ["erp", "products", search, type, active],
    queryFn: () => erpApi.products.list({ search: search || undefined, type: type || undefined, active }),
  });

  return (
    <>
      <ErpHero title="Products & kits" sub="Everything you stock or sell: components, assembled kits and services.">
        {can("products.manage") ? (
          <button className="sd-btn sd-btn--amber" onClick={() => setCreating(true)}>
            <Plus aria-hidden /> New product
          </button>
        ) : null}
      </ErpHero>

      <section className="sd-panel">
        <div className="erp-bar" style={{ marginBottom: "1rem" }}>
          <label className="sd-search">
            <Search aria-hidden />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or SKU" aria-label="Search products" />
          </label>
          <select className="sd-field" value={type} onChange={(e) => setType(e.target.value)} aria-label="Type">
            <option value="">All types</option>
            <option value="PRODUCT">Products</option>
            <option value="KIT">Kits</option>
            <option value="SERVICE">Services</option>
          </select>
          <select className="sd-field" value={active} onChange={(e) => setActive(e.target.value)} aria-label="Status">
            <option value="true">Active</option>
            <option value="false">Archived</option>
            <option value="all">All</option>
          </select>
        </div>
        {list.isLoading ? (
          <Loading />
        ) : list.isError ? (
          <Empty title="Products did not load">{errorText(list.error)}</Empty>
        ) : !list.data?.length ? (
          <Empty title="No products">Create your first product or kit.</Empty>
        ) : (
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Type</th>
                  <th>HSN/SAC</th>
                  <th className="r">GST</th>
                  <th className="r">Sale price</th>
                  <th className="r">In warehouses</th>
                  <th className="r">At schools</th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((p) => {
                  const at = (k: string) => p.levels.filter((l) => l.location.kind === k).reduce((s, l) => s + l.qty, 0);
                  const wh = at("WAREHOUSE");
                  return (
                    <tr key={p.id} data-off={!p.isActive}>
                      <td>
                        <Link href={`/lms/admin/erp/products/${p.id}`}>{p.name}</Link>
                        <br />
                        <small>{p.sku}</small>
                      </td>
                      <td>
                        {TYPE_LABEL[p.type]}
                        {p.type === "KIT" ? <small> {p._count.components} parts</small> : null}
                      </td>
                      <td>{p.hsnSac ?? <small>Not set</small>}</td>
                      <td className="r">{Number(p.gstRate)}%</td>
                      <td className="r">{money(p.salePrice)}</td>
                      <td className="r">
                        {p.type === "SERVICE" ? "-" : num(wh)}{" "}
                        {p.type !== "SERVICE" && p.reorderLevel > 0 && wh <= p.reorderLevel ? (
                          <span className="erp-pill" data-tone="bad">Low</span>
                        ) : null}
                      </td>
                      <td className="r">{p.type === "SERVICE" ? "-" : num(at("SCHOOL"))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {creating ? (
        <ProductModal
          onClose={(p) => {
            setCreating(false);
            if (p) router.push(`/lms/admin/erp/products/${p.id}`);
          }}
        />
      ) : null}
    </>
  );
}
