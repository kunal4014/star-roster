// Resolve username to the user's email without exposing it to the browser.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("SITE_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const fail = () => json({ error: "Invalid username or password" }, 401);

function keyFromEnv(modernName: string, legacyName: string): string {
  const modern = Deno.env.get(modernName);
  if (modern) {
    try {
      const keys = JSON.parse(modern);
      if (typeof keys.default === "string") return keys.default;
    } catch {
      console.error("login_key_configuration_invalid", modernName);
    }
  }
  const legacy = Deno.env.get(legacyName);
  if (legacy) return legacy;
  throw new Error("Supabase function key is not configured");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const { username, password } = await req.json();
    if (typeof username !== "string" || typeof password !== "string") return fail();

    const url = Deno.env.get("SUPABASE_URL");
    if (!url) throw new Error("SUPABASE_URL is not configured");

    const secretKey = keyFromEnv("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
    const publishableKey = keyFromEnv("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
    const clientOptions = { auth: { autoRefreshToken: false, persistSession: false } };

    const admin = createClient(url, secretKey, clientOptions);
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id")
      .eq("username", username.toLowerCase().trim())
      .maybeSingle();

    if (profileError) {
      console.error("login_profile_lookup_failed", profileError.code || profileError.name);
      return fail();
    }
    if (!profile) return fail();

    const { data: userResult, error: userError } = await admin.auth.admin.getUserById(profile.id);
    if (userError || !userResult?.user?.email) {
      console.error("login_auth_user_lookup_failed", userError?.code || userError?.name || "email_missing");
      return fail();
    }

    const authClient = createClient(url, publishableKey, clientOptions);
    const { data, error } = await authClient.auth.signInWithPassword({
      email: userResult.user.email,
      password,
    });

    if (error || !data.session) {
      console.warn("login_password_auth_failed", error?.code || error?.name || "session_missing");
      return fail();
    }

    return json({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
  } catch (error) {
    console.error("login_function_failed", error instanceof Error ? error.name : "unknown");
    return fail();
  }
});
