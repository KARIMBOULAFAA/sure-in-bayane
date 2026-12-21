// Copy of the deployed edge function `paddle-webhook` (version 1) taken 2026-12-21 for documentation/restore.
// It contains NO secrets: PADDLE_WEBHOOK_SECRET, SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are read from the function's environment.
// Deployed with verify_jwt = false (Paddle calls it without a Supabase JWT; the request is authenticated by the Paddle signature below).
// Scope: accreditation subscriptions (public.sib_subscriptions). It does not touch the fm_* (Formation) tables.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SECRET = Deno.env.get("PADDLE_WEBHOOK_SECRET") ?? "";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GRACE_DAYS = 3;

async function validSignature(raw: string, header: string): Promise<boolean> {
  if (!SECRET || !header) return false;
  const parts = Object.fromEntries(header.split(";").map((p) => p.split("=") as [string, string]));
  const ts = parts["ts"], h1 = parts["h1"];
  if (!ts || !h1) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${ts}:${raw}`));
  const hex = Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex.length !== h1.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ h1.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method not allowed", { status: 405 });
  const raw = await req.text();
  if (!(await validSignature(raw, req.headers.get("Paddle-Signature") ?? ""))) {
    return new Response("invalid signature", { status: 400 });
  }
  let evt: any;
  try { evt = JSON.parse(raw); } catch { return new Response("bad json", { status: 400 }); }

  const type: string = evt.event_type ?? "";
  if (!type.startsWith("subscription.")) return new Response("ignored", { status: 200 });
  const d = evt.data ?? {};

  // find the member: custom_data.user_id first, then a subscription we already know
  let userId: string | null = typeof d.custom_data?.user_id === "string" ? d.custom_data.user_id : null;
  if (!userId || !UUID.test(userId)) {
    const known = await db.from("sib_subscriptions").select("user_id").eq("paddle_subscription_id", d.id).maybeSingle();
    userId = known.data?.user_id ?? null;
  }
  if (!userId || !UUID.test(userId)) return new Response("no user", { status: 200 });

  // only members the admin already accepted have a row; anything else is ignored
  const cur = await db.from("sib_subscriptions").select("status, paddle_subscription_id, grace_until").eq("user_id", userId).maybeSingle();
  if (cur.error) return new Response("db error", { status: 500 });
  if (!cur.data) return new Response("not accepted", { status: 200 });
  // one subscription per member: ignore events of a different, older subscription
  if (cur.data.paddle_subscription_id && cur.data.paddle_subscription_id !== d.id && ["active", "past_due"].includes(cur.data.status)) {
    return new Response("other subscription", { status: 200 });
  }

  const patch: Record<string, unknown> = {
    paddle_subscription_id: d.id,
    paddle_customer_id: d.customer_id ?? null,
    updated_at: new Date().toISOString(),
  };
  const end = d.current_billing_period?.ends_at ?? null;
  switch (d.status) {
    case "active":
    case "trialing":
      patch.status = "active"; patch.grace_until = null; patch.canceled_at = null;
      if (end) patch.current_period_end = end;
      break;
    case "past_due":
      patch.status = "past_due";
      patch.grace_until = cur.data.status === "past_due" && cur.data.grace_until
        ? cur.data.grace_until
        : new Date(Date.now() + GRACE_DAYS * 86400000).toISOString();
      break;
    case "canceled":
      patch.status = "canceled"; patch.canceled_at = d.canceled_at ?? new Date().toISOString();
      break;
    case "paused":
      patch.status = "expired";
      break;
    default:
      return new Response("ignored", { status: 200 });
  }
  const up = await db.from("sib_subscriptions").update(patch).eq("user_id", userId);
  if (up.error) return new Response("db error", { status: 500 });
  return new Response("ok", { status: 200 });
});
