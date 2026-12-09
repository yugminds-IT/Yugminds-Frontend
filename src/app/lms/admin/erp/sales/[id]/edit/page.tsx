"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { erpApi } from "@/lib/api/erp.api";
import DocEditor from "@/components/erp/DocEditor";
import { DOC_LABEL, Empty, ErpHero, Loading, errorText } from "@/components/erp/ui";

export default function EditSalesDocPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const doc = useQuery({ queryKey: ["erp", "sale", id], queryFn: () => erpApi.sales.get(id) });
  if (doc.isLoading) return <Loading />;
  if (!doc.data) return <Empty title="Not found">{errorText(doc.error)}</Empty>;
  const d = doc.data;
  if (d.kind === "CREDIT_NOTE") return <Empty title="Credit notes can't be edited" />;
  return (
    <>
      <ErpHero title={`Edit ${DOC_LABEL[d.kind].toLowerCase()} ${d.number ?? "draft"}`} />
      <DocEditor kind={d.kind} doc={d} />
    </>
  );
}
