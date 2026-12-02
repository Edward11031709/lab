import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const response = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return response({ error: "Server configuration is incomplete" }, 500);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let createdUserId: string | null = null;
  try {
    const authorization = req.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer ")) return response({ error: "Unauthorized" }, 401);
    const { data: { user: caller }, error: authError } = await admin.auth.getUser(authorization.slice(7));
    if (authError || !caller) return response({ error: "Unauthorized" }, 401);

    const body = await req.json();
    const rawUsername = String(body?.username ?? "").trim();
    const username = rawUsername.toLowerCase();
    const password = typeof body?.password === "string" ? body.password : "";
    const displayName = String(body?.display_name ?? rawUsername).trim();
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const role = String(body?.role ?? "");
    const labId = typeof body?.lab_id === "string" && body.lab_id ? body.lab_id : null;

    if (!/^[a-z0-9._-]{3,32}$/.test(username)) return response({ error: "Invalid username format" }, 400);
    if (!displayName || displayName.length > 60) return response({ error: "Display name must be 1–60 characters" }, 400);
    if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)) return response({ error: "Invalid email address" }, 400);
    if (password && (password.length < 8 || password.length > 128)) return response({ error: "Password must be 8–128 characters" }, 400);
    if (!["system_admin", "lab_manager", "lab_member"].includes(role)) return response({ error: "Invalid role" }, 400);
    if (role === "system_admin" && labId) return response({ error: "System administrators are global accounts and do not belong to a lab" }, 400);
    if (role !== "system_admin" && !labId) return response({ error: "A lab must be selected for this role" }, 400);

    const { data: isAdmin, error: adminCheckError } = await admin.rpc("is_system_admin", { _user_id: caller.id });
    if (adminCheckError) throw adminCheckError;
    if (!isAdmin) {
      if (!labId || role !== "lab_member") return response({ error: "Only system administrators can assign lab managers or system administrators" }, 403);
      const { data: isManager, error: managerCheckError } = await admin.rpc("has_lab_role", {
        _user_id: caller.id, _lab_id: labId, _roles: ["lab_manager"],
      });
      if (managerCheckError) throw managerCheckError;
      if (!isManager) return response({ error: "Forbidden" }, 403);
    }

    const { data: existingProfile, error: lookupError } = await admin
      .from("profiles").select("user_id").eq("username", username).maybeSingle();
    if (lookupError) throw lookupError;
    let userId: string | null = existingProfile?.user_id || null;

    if (userId) {
      if (password) return response({ error: "This account already exists. Leave the password blank to assign its lab role." }, 409);
      let roleQuery = admin.from("user_roles").select("id").eq("user_id", userId);
      roleQuery = labId ? roleQuery.eq("lab_id", labId) : roleQuery.is("lab_id", null);
      const { data: existingRole, error: roleLookupError } = await roleQuery.limit(1).maybeSingle();
      if (roleLookupError) throw roleLookupError;
      if (existingRole) return response({ error: "This account already has access in the selected scope. Use the existing-account assignment interface to manage lab access." }, 409);
    } else {
      if (!password) return response({ error: "A password of at least 8 characters is required for a new account." }, 400);
      const authEmail = email || `${username}@accounts.lab.invalid`;
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email: authEmail, password, email_confirm: true,
        user_metadata: { username, display_name: displayName, contact_email: email || null, preferred_language: "en" },
      });
      if (createError) throw createError;
      if (!created.user) throw new Error("Failed to create user");
      userId = created.user.id;
      createdUserId = userId;
      const { error: profileError } = await admin.from("profiles").insert({
        user_id: userId, username, display_name: displayName,
      });
      if (profileError) throw profileError;
    }

    const { error: roleError } = await admin.from("user_roles").insert({ user_id: userId, role, lab_id: labId });
    if (roleError) throw roleError;
    return response({ success: true, user_id: userId });
  } catch (error) {
    if (createdUserId) {
      await admin.from("profiles").delete().eq("user_id", createdUserId);
      await admin.auth.admin.deleteUser(createdUserId);
    }
    console.error("create-user failed", error);
    return response({ error: error instanceof Error ? error.message : "Request failed" }, 400);
  }
});