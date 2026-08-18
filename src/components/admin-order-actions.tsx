"use client";

import { useState } from "react";
import { transitionOrder } from "@/app/admin/orders/actions";

export function AdminOrderActions({ orderId, status }: { orderId: string; status: string }) {
  const [reason, setReason] = useState(""); const [submitting, setSubmitting] = useState(false);
  const submit = async (formData: FormData) => { setSubmitting(true); try { await transitionOrder(formData); } finally { setSubmitting(false); } };
  if (status === "PENDING") return <div className="mt-4 flex flex-wrap gap-2"><form action={submit}><input type="hidden" name="orderId" value={orderId} /><input type="hidden" name="action" value="ACCEPT" /><button disabled={submitting} className="rounded-xl bg-green-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Accept</button></form><form action={submit} className="flex flex-wrap gap-2"><input type="hidden" name="orderId" value={orderId} /><input type="hidden" name="action" value="REJECT" /><input required name="reason" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Rejection reason" className="min-w-44 rounded-xl border border-stone-300 px-3 py-2 text-sm" /><button disabled={submitting || !reason.trim()} className="rounded-xl bg-red-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Reject</button></form></div>;
  if (status === "ACCEPTED") return <form action={submit} className="mt-4"><input type="hidden" name="orderId" value={orderId} /><input type="hidden" name="action" value="READY" /><button disabled={submitting} className="rounded-xl bg-[#b9533d] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Mark ready</button></form>;
  if (status === "READY") return <form action={submit} className="mt-4"><input type="hidden" name="orderId" value={orderId} /><input type="hidden" name="action" value="COMPLETE" /><button disabled={submitting} className="rounded-xl bg-[#2f2925] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Mark completed</button></form>;
  return null;
}
