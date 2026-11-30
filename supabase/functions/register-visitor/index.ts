import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { username, password, display_name } = await req.json();
    if (!username || !password) throw new Error("Missing username or password");
    const rawUsername = String(username).trim();
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(rawUsername)) throw new Error("Invalid username format (3-32 chars, alphanumeric/._-)");
    if (String(password).length < 8) throw new Error("Password must be at least 8 characters");
    const normalized = rawUsername.toLowerCase();
    const { data: existing, error: lookupError } = await admin.from("profiles").select("user_id").ilike("username", normalized).limit(1);
    if (lookupError) throw lookupError;
    if (existing?.length) throw new Error("Username already taken");
    const { data, error } = await admin.auth.admin.createUser({
      email: `${normalized}@lab.internal`,
      password,
      email_confirm: true,
      app_metadata: { registration_source: "visitor" },
      user_metadata: { username: normalized, display_name: display_name || rawUsername },
    });
    if (error) throw error;
    if (!data.user) throw new Error("Failed to create user");
    const { error: profileError } = await admin.from("profiles").upsert({
      user_id: data.user.id,
      username: normalized,
      display_name: display_name || rawUsername,
    }, { onConflict: "user_id" });
    if (profileError) {
      await admin.auth.admin.deleteUser(data.user.id);
      throw profileError;
    }
    return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Registration failed" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
