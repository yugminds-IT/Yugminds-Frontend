"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import DocEditor from "@/components/erp/DocEditor";
import { ErpHero, Loading } from "@/components/erp/ui";

function NewDoc() {
  const q = useSearchParams();
  const kind = q.get("kind") === "QUOTATION" ? "QUOTATION" : "INVOICE";
  return (
    <>
      <ErpHero
        title={kind === "QUOTATION" ? "New quotation" : "New invoice"}
        sub={kind === "QUOTATION" ? "Numbered now; send it, then convert it to an invoice when accepted." : "Saved as a draft. It gets its invoice number when you issue it."}
      />
      <DocEditor kind={kind} schoolId={q.get("school") ?? undefined} eventId={q.get("event") ?? undefined} />
    </>
  );
}

export default function NewSalesDocPage() {
  return (
    <Suspense fallback={<Loading />}>
      <NewDoc />
    </Suspense>
  );
}
