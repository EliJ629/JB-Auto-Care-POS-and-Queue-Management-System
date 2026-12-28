import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const API = "https://api.paymongo.com/v1";

function secretKey(): string {
  const key = process.env.PAYMONGO_SECRET_KEY;
  if (!key) throw new Error("GCash is not set up yet. Add PAYMONGO_SECRET_KEY to the server settings.");
  return key;
}

export function isPaymongoConfigured(): boolean {
  return Boolean(process.env.PAYMONGO_SECRET_KEY);
}

// Test mode lets the "simulate payment" button work. Live keys never allow it.
export function isTestMode(): boolean {
  const key = process.env.PAYMONGO_SECRET_KEY ?? "";
  return key === "" || key.startsWith("sk_test_");
}

async function call<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${Buffer.from(`${secretKey()}:`).toString("base64")}`,
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok) {
    const detail = json?.errors?.[0]?.detail ?? "PayMongo request failed";
    throw new Error(detail);
  }
  return json as T;
}

interface Resource<A> {
  data: { id: string; attributes: A };
}

// Creates a single-use QR Ph code for an exact amount. Any GCash, Maya or bank
// app can pay it. Returns the payment intent id and the QR image (data URI).
export async function createQrPayment(amountPesos: number, description: string) {
  const amount = Math.round(amountPesos * 100);

  const intent = await call<Resource<{ status: string }>>("/payment_intents", {
    data: {
      attributes: {
        amount,
        currency: "PHP",
        payment_method_allowed: ["qrph"],
        capture_type: "automatic",
        description,
      },
    },
  });

  const method = await call<Resource<{ type: string }>>("/payment_methods", {
    data: {
      attributes: {
        type: "qrph",
        billing: {
          name: "JB Auto Care customer",
          email: process.env.PAYMONGO_BILLING_EMAIL || "payments@example.com",
        },
      },
    },
  });

  const attached = await call<
    Resource<{ next_action?: { type: string; code?: { image_url: string } } }>
  >(`/payment_intents/${intent.data.id}/attach`, {
    data: { attributes: { payment_method: method.data.id } },
  });

  const imageUrl = attached.data.attributes.next_action?.code?.image_url;
  if (!imageUrl || !imageUrl.startsWith("data:image/")) {
    throw new Error("PayMongo did not return a QR code");
  }
  return { intentId: intent.data.id, imageUrl };
}

// Checks the Paymongo-Signature header: t=<time>,te=<test sig>,li=<live sig>.
// The signature is HMAC-SHA256 of "<time>.<raw body>" with the webhook secret.
export function verifyWebhookSignature(rawBody: string, header: string | null, livemode: boolean): boolean {
  const secret = process.env.PAYMONGO_WEBHOOK_SECRET;
  if (!secret || !header) return false;

  const parts = Object.fromEntries(
    header.split(",").map((part) => {
      const [k, ...rest] = part.split("=");
      return [k.trim(), rest.join("=").trim()];
    }),
  );
  const timestamp = parts.t;
  const given = livemode ? parts.li : parts.te;
  if (!timestamp || !given) return false;

  // Reject old deliveries (more than 10 minutes) to block replays.
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 600) return false;

  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(given, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
