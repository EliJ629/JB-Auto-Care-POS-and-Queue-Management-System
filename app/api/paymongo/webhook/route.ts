import { NextResponse } from "next/server";
import { verifyWebhookSignature } from "@/lib/paymongo";
import { createAdminClient } from "@/lib/supabase/admin";

// PayMongo calls this when a QR Ph payment is paid or expires. The signature
// check proves the request came from PayMongo; anything else is refused.
export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > 100_000) return NextResponse.json({ error: "Too large" }, { status: 413 });

  let event: {
    data?: { attributes?: { type?: string; livemode?: boolean; data?: { id?: string; attributes?: { payment_intent_id?: string } } } };
  };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const attrs = event.data?.attributes;
  if (!verifyWebhookSignature(raw, request.headers.get("paymongo-signature"), Boolean(attrs?.livemode))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const type = attrs?.type;
  const intentId = attrs?.data?.attributes?.payment_intent_id;
  const supabase = createAdminClient();

  if (type === "payment.paid" && intentId) {
    const { data: payment } = await supabase
      .from("payments")
      .select("job_id, status")
      .eq("paymongo_intent_id", intentId)
      .maybeSingle();

    // Unknown or already handled: answer 200 so PayMongo stops retrying.
    if (!payment || payment.status === "paid") return NextResponse.json({ received: true });

    const { error } = await supabase.rpc("complete_job_payment", {
      p_job_id: payment.job_id,
      p_method: "gcash",
      p_intent_id: intentId,
    });
    if (error) {
      console.error("GCash payment could not be recorded", error.message);
      return NextResponse.json({ error: "Not recorded" }, { status: 500 });
    }
  }

  if (type === "qrph.expired" && attrs?.data?.id) {
    // The expired event carries the QR code, not the intent; mark any pending
    // payment for that intent as expired when PayMongo includes it.
    if (intentId) {
      await supabase.from("payments").update({ status: "expired" }).eq("paymongo_intent_id", intentId).eq("status", "pending");
    }
  }

  return NextResponse.json({ received: true });
}
