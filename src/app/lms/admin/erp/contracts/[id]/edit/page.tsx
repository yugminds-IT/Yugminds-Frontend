"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import ContractForm from "@/components/erp/ContractForm";
import { Empty, ErpHero, Loading, errorText } from "@/components/erp/ui";
import { erpApi } from "@/lib/api/erp.api";

export default function EditContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const q = useQuery({ queryKey: ["erp", "contracts", id], queryFn: () => erpApi.contracts.get(id) });
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty title="Did not load">{errorText(q.error)}</Empty>;
  if (q.data.status !== "DRAFT") return <Empty title="Only drafts can be edited">Use “Change students” on the contract instead.</Empty>;
  return (
    <>
      <ErpHero title={`Edit ${q.data.erpSchool.name}`} />
      <ContractForm contract={q.data} />
    </>
  );
}
