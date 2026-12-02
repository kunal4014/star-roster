// Lets people sign in with a username without exposing anyone's email address.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
const cors = { "Access-Control-Allow-Origin": Deno.env.get("SITE_ORIGIN") ?? "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const fail = () => json({ error: "Invalid username or password" }, 401);
  try {
    const { username, password } = await req.json();
    if (typeof username !== "string" || typeof password !== "string") return fail();
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: p } = await admin.from("profiles").select("id").eq("username", username.toLowerCase().trim()).maybeSingle();
    if (!p) return fail();
    const { data: u } = await admin.auth.admin.getUserById(p.id);
    if (!u?.user?.email) return fail();
    const anon = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data, error } = await anon.auth.signInWithPassword({ email: u.user.email, password });
    if (error || !data.session) return fail();
    return json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
  } catch { return fail(); }
});
