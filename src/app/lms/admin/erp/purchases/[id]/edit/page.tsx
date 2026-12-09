"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { erpApi } from "@/lib/api/erp.api";
import { PoEditor } from "@/components/erp/purchase";
import { Empty, ErpHero, Loading, errorText } from "@/components/erp/ui";

export default function EditPoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const q = useQuery({ queryKey: ["erp", "po", id], queryFn: () => erpApi.pos.get(id) });
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty title="Not found">{errorText(q.error)}</Empty>;
  if (q.data.status !== "DRAFT") return <Empty title="Only draft purchase orders can be edited" />;
  return (
    <>
      <ErpHero title={`Edit ${q.data.number}`} />
      <PoEditor po={q.data} />
    </>
  );
}
