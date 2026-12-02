// Emails every approved member when a shift is offered. Only the person offering it, or an admin, can trigger it.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
const cors = { "Access-Control-Allow-Origin": Deno.env.get("SITE_ORIGIN") ?? "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = Deno.env.get("SUPABASE_URL")!;
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: { user } } = await asUser.auth.getUser();
  if (!user) return json({ error: "Not signed in" }, 401);
  const { shift_id } = await req.json().catch(() => ({}));
  const { data: s } = await asUser.from("shifts").select("*").eq("id", shift_id).maybeSingle();
  if (!s || !s.open) return json({ error: "Shift is not open" }, 400);
  const { data: me } = await asUser.from("profiles").select("role,status").eq("id", user.id).single();
  if (me?.status !== "approved" || (s.offered_by !== user.id && me.role !== "admin")) return json({ error: "Not allowed" }, 403);
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: ps } = await admin.from("profiles").select("id").eq("status", "approved");
  const emails: string[] = [];
  for (const p of ps ?? []) { const { data } = await admin.auth.admin.getUserById(p.id); if (data?.user?.email) emails.push(data.user.email); }
  const from = Deno.env.get("FROM_EMAIL")!;
  const when = `${s.date} ${s.start_time.slice(0, 5)}-${s.end_time.slice(0, 5)}`;
  const text = `A ${s.team} shift is up for grabs: ${when}.\n\nOpen the roster and tap "I can take it": ${Deno.env.get("SITE_URL")}`;
  for (let i = 0; i < emails.length; i += 45) {
    const r = await fetch("https://api.resend.com/emails", { method: "POST",
      headers: {
        Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`,
        "Content-Type": "application/json",
        // Resend retains idempotency keys for 24 hours; retries in that window do not send duplicates.
        "Idempotency-Key": `star-roster-shift/${shift_id}/batch/${Math.floor(i / 45)}`,
      },
      body: JSON.stringify({ from, to: [from], bcc: emails.slice(i, i + 45), subject: `Shift available: ${s.team} ${when}`, text }) });
    if (!r.ok) return json({ error: "Email provider rejected the send" }, 502);
  }
  return json({ sent: emails.length });
});
