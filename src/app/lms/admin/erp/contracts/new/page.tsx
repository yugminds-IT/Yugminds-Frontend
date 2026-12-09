"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import ContractForm from "@/components/erp/ContractForm";
import { ErpHero, Loading } from "@/components/erp/ui";

function New() {
  const q = useSearchParams();
  return (
    <>
      <ErpHero title="New STEM contract" sub="Rate per student × agreed students, billed in the instalments you set. Saved as a draft until you activate it." />
      <ContractForm schoolId={q.get("school") ?? undefined} />
    </>
  );
}

export default function NewContractPage() {
  return (
    <Suspense fallback={<Loading />}>
      <New />
    </Suspense>
  );
}
