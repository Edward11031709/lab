import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const invalid = () => new Response(JSON.stringify({ error: "Invalid username or password." }), {
  status: 401, headers: corsHeaders,
});

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  try {
    const { username, password } = await req.json();
    const normalized = String(username || "").trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,32}$/.test(normalized) || typeof password !== "string" || password.length < 1) return invalid();

    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const publicKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY");
    if (!url || !serviceKey || !publicKey) return new Response(JSON.stringify({ error: "Login service unavailable." }), { status: 503, headers: corsHeaders });

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: profile, error: profileError } = await admin
      .from("profiles").select("user_id").eq("username", normalized).maybeSingle();
    if (profileError || !profile?.user_id) return invalid();

    const { data: authUser, error: userError } = await admin.auth.admin.getUserById(profile.user_id);
    const email = authUser?.user?.email;
    if (userError || !email) return invalid();

    const publicClient = createClient(url, publicKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await publicClient.auth.signInWithPassword({ email, password });
    if (error || !data.session) return invalid();
    return new Response(JSON.stringify({ session: data.session }), { status: 200, headers: corsHeaders });
  } catch {
    return invalid();
  }
});