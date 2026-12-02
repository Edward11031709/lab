import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { eligibleGuest } from "./eligibility.ts";

const reply = (body: object, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "POST required" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return reply({ error: "Service unavailable" }, 503);
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

    const jobToken = req.headers.get("x-job-token");
    const { data: scheduled } = jobToken
      ? await admin.rpc("verify_scheduled_job", { _job: "daily-guest-cleanup", _token: jobToken })
      : { data: false };
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: { user: caller } } = token ? await admin.auth.getUser(token) : { data: { user: null } };
    if (!caller && !scheduled) return reply({ error: "Sign in required" }, 401);

    const { data: isAdmin } = caller
      ? await admin.rpc("is_system_admin", { _user_id: caller.id })
      : { data: false };
    if (!isAdmin && !scheduled) return reply({ error: "System administrator required for global cleanup" }, 403);

    const assigned = new Set<string>();
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await admin.from("user_roles").select("user_id").range(offset, offset + 999);
      if (error) throw error;
      for (const row of data || []) assigned.add(row.user_id);
      if (!data || data.length < 1000) break;
    }

    const candidates: string[] = [];
    for (let page = 1; page <= 50; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      for (const authUser of data.users) {
        const metadata = authUser.app_metadata || {};
        const trustedMarker = metadata.signup_source === "public_registration" || metadata.registration_source === "visitor";
        if (eligibleGuest(authUser.created_at, trustedMarker, assigned.has(authUser.id), Date.now())) candidates.push(authUser.id);
      }
      if (data.users.length < 1000) break;
    }

    let deleted = 0;
    const failed: string[] = [];
    for (const id of candidates) {
      const { data: roles, error } = await admin.from("user_roles").select("id").eq("user_id", id);
      if (error || !roles) { failed.push(id); continue; }
      if (roles.length) continue;
      const { error: deleteError } = await admin.auth.admin.deleteUser(id);
      if (deleteError) failed.push(id); else deleted++;
    }

    await admin.from("registration_attempts").delete().lt("created_at", new Date(Date.now() - 7 * 86400000).toISOString());
    await admin.from("maintenance_runs").insert({
      job_name: "daily-guest-cleanup",
      result: { deleted, failed: failed.length, candidates: candidates.length },
    });
    return reply({ deleted, failed: failed.length });
  } catch (error) {
    console.error("cleanup-guests failed", error);
    return reply({ error: error instanceof Error ? error.message : "Cleanup failed" }, 500);
  }
});