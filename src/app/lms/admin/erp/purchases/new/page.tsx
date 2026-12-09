"use client";

import { PoEditor } from "@/components/erp/purchase";
import { ErpHero } from "@/components/erp/ui";

export default function NewPoPage() {
  return (
    <>
      <ErpHero title="New purchase order" sub="Saved as a draft. Place it when you send it to the vendor; its items are then fixed." />
      <PoEditor />
    </>
  );
}
