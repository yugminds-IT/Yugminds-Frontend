"use client";

import { useEffect, useState } from "react";
import { academy, type LearnerRow, type Product } from "@/lib/academy/api";
import { errorText } from "@/lib/academy/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumberField } from "@/components/ui/number-field";

const METHODS = [
  { value: "UPI", label: "UPI" },
  { value: "BANK", label: "Bank transfer" },
  { value: "CASH", label: "Cash" },
] as const;

const select = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

/**
 * Record money taken outside Razorpay (UPI, bank, cash). Creates a paid order and
 * grants the course or class pack, exactly like an online purchase.
 */
export function OfflinePaymentDialog({
  open,
  onOpenChange,
  learner,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Fixed learner; without it the dialog asks for one. */
  learner?: { id: string; fullName: string };
  onDone: () => void;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [learners, setLearners] = useState<LearnerRow[]>([]);
  const [learnerId, setLearnerId] = useState("");
  const [productId, setProductId] = useState("");
  const [rupees, setRupees] = useState(0);
  const [method, setMethod] = useState<(typeof METHODS)[number]["value"]>("UPI");
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setProductId("");
    setReference("");
    academy.admin.products().then((p) => setProducts(p.filter((x) => x.isActive !== false && x.priceInPaise > 0))).catch((e) => setError(errorText(e)));
    if (!learner) academy.admin.learners().then(setLearners).catch((e) => setError(errorText(e)));
  }, [open, learner]);

  const pick = (id: string) => {
    setProductId(id);
    setRupees((products.find((p) => p.id === id)?.priceInPaise ?? 0) / 100);
  };

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await academy.admin.recordOfflinePayment({
        learnerId: learner?.id ?? learnerId,
        productId,
        amountInPaise: Math.round(rupees * 100),
        method,
        reference: reference.trim() || undefined,
      });
      onOpenChange(false);
      onDone();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Record an offline payment</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">
          {learner ? `${learner.fullName} paid` : "A learner paid"} outside the website. This creates a paid order and gives them the course or class pack.
        </p>
        {!learner && (
          <div className="space-y-1.5">
            <Label htmlFor="op-learner">Learner</Label>
            <select id="op-learner" value={learnerId} onChange={(e) => setLearnerId(e.target.value)} className={select}>
              <option value="">Pick a learner</option>
              {learners.map((l) => <option key={l.id} value={l.id}>{l.fullName} ({l.email})</option>)}
            </select>
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="op-product">Product</Label>
          <select id="op-product" value={productId} onChange={(e) => pick(e.target.value)} className={select}>
            <option value="">Pick what they bought</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="op-amount">Amount received (₹)</Label>
            <NumberField as={Input} id="op-amount" min={1} max={100000} value={rupees} onChange={setRupees} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="op-method">Paid by</Label>
            <select id="op-method" value={method} onChange={(e) => setMethod(e.target.value as typeof method)} className={select}>
              {METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="op-ref">Reference (UPI or bank transaction id)</Label>
          <Input id="op-ref" value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} />
        </div>
        {error && <p className="ac-d-note" data-tone="error">{error}</p>}
        <Button className="bg-ac-brand" disabled={busy || !productId || !(learner?.id ?? learnerId)} onClick={save}>Record payment</Button>
      </DialogContent>
    </Dialog>
  );
}
