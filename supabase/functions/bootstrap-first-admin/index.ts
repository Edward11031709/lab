import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Content-Type": "application/json",
};

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authorization = req.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer ")) throw new Error("Unauthorized");

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: { user }, error: authError } = await admin.auth.getUser(authorization.slice(7));
    if (authError || !user) throw new Error("Unauthorized");

    const { data: profile, error: profileError } = await admin
      .from("profiles").select("username").eq("user_id", user.id).maybeSingle();
    if (profileError) throw profileError;
    if ((profile?.username || "").toLowerCase() !== "edward") {
      return new Response(JSON.stringify({ error: "This first-admin setup link is not for this account." }), {
        status: 403, headers: corsHeaders,
      });
    }

    const { token } = await req.json();
    if (typeof token !== "string" || token.length < 40) {
      return new Response(JSON.stringify({ error: "Invalid setup link." }), { status: 400, headers: corsHeaders });
    }

    const { data, error } = await admin.rpc("claim_first_admin", {
      _user_id: user.id,
      _token_hash: await sha256(token),
    });
    if (error) throw error;
    if (data !== true) {
      return new Response(JSON.stringify({ error: "The first-admin setup link is invalid or has already been used." }), {
        status: 409, headers: corsHeaders,
      });
    }

    return new Response(JSON.stringify({ success: true, role: "system_admin" }), { status: 200, headers: corsHeaders });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Setup failed" }), {
      status: 400, headers: corsHeaders,
    });
  }
});
