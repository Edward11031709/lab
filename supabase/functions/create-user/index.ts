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
    const authorization = req.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer ")) throw new Error("Unauthorized");
    const { data: { user: caller }, error: authError } = await admin.auth.getUser(authorization.slice(7));
    if (authError || !caller) throw new Error("Unauthorized");

    const { username, email, password, display_name, role, lab_id } = await req.json();
    if (!username || !role) throw new Error("Missing required fields");
    const rawUsername = String(username).trim();
    const normalized = rawUsername.toLowerCase();
    const providedEmail = typeof email === "string" && email.trim().length > 0;
    const normalizedEmail = providedEmail
      ? email.trim().toLowerCase()
      : `${normalized}@accounts.lab.invalid`;
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(rawUsername)) throw new Error("Invalid username format");
    if (providedEmail && (!normalizedEmail.includes("@") || normalizedEmail.startsWith("@") || !normalizedEmail.split("@")[1]?.includes("."))) throw new Error("Invalid email address");
    if (password && String(password).length < 8) throw new Error("Password must be at least 8 characters");
    if (!["system_admin", "lab_manager", "lab_member"].includes(role)) throw new Error("Invalid role");

    const { data: isAdmin, error: adminCheckError } = await admin.rpc("is_system_admin", { _user_id: caller.id });
    if (adminCheckError) throw adminCheckError;
    if (!isAdmin) {
      if (!lab_id || role !== "lab_member") throw new Error("Forbidden");
      const { data: isManager, error: managerCheckError } = await admin.rpc("has_lab_role", { _user_id: caller.id, _lab_id: lab_id, _roles: ["lab_manager", "pi"] });
      if (managerCheckError) throw managerCheckError;
      if (!isManager) throw new Error("Forbidden");
    } else if (role !== "system_admin" && !lab_id) {
      throw new Error("Lab role requires lab_id");
    }

    const normalized = rawUsername.toLowerCase();
    const { data: profiles, error: lookupError } = await admin.from("profiles").select("user_id").ilike("username", normalized).limit(1);
    if (lookupError) throw lookupError;
    let userId = profiles?.[0]?.user_id as string | undefined;

    if (userId) {
      const { data: existingAuth, error: existingAuthError } = await admin.auth.admin.getUserById(userId);
      if (existingAuthError) throw existingAuthError;
      if (providedEmail && (existingAuth.user?.email || "").toLowerCase() !== normalizedEmail) {
        throw new Error("This username already exists with a different email address.");
      }
      let query = admin.from("user_roles").select("id").eq("user_id", userId).eq("role", role);
      query = lab_id ? query.eq("lab_id", lab_id) : query.is("lab_id", null);
      const { data: existingRole, error } = await query.maybeSingle();
      if (error) throw error;
      if (existingRole) throw new Error("User already has this role in this lab");
    } else {
      if (!password || String(password).length < 8) throw new Error("A password of at least 8 characters is required for a new account");
      const { data, error } = await admin.auth.admin.createUser({
        email: normalizedEmail, password, email_confirm: true,
        user_metadata: { username: normalized, display_name: display_name || rawUsername },
      });
      if (error) throw error;
      if (!data.user) throw new Error("Failed to create user");
      userId = data.user.id;
      const { error: profileError } = await admin.from("profiles").upsert({
        user_id: userId, username: normalized, display_name: display_name || rawUsername,
      }, { onConflict: "user_id" });
      if (profileError) {
        await admin.auth.admin.deleteUser(userId);
        throw profileError;
      }
    }

    const rolePayload: Record<string, string> = { user_id: userId!, role };
    if (lab_id) rolePayload.lab_id = lab_id;
    const { error: roleError } = await admin.from("user_roles").insert(rolePayload);
    if (roleError) throw roleError;
    return new Response(JSON.stringify({ user_id: userId }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Request failed" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
