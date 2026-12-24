import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": [
    "authorization", "x-client-info", "apikey", "content-type",
    "x-supabase-client-platform", "x-supabase-client-platform-version",
    "x-supabase-client-runtime", "x-supabase-client-runtime-version", "x-supabase-api-version",
  ].join(", "),
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Content-Type": "application/json",
};
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });
async function digest(value: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  let createdUserId: string | null = null;
  try {
    const body = await req.json();
    const username = String(body?.username ?? "").trim().toLowerCase();
    const password = typeof body?.password === "string" ? body.password : "";
    const displayName = String(body?.display_name ?? username).trim();
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!/^[a-z0-9._-]{3,32}$/.test(username)) return json({ error: "帳號需為 3–32 位英數字、句點、底線或連字號。" }, 400);
    if (username === "edward") return json({ error: "此帳號名稱已保留。" }, 409);
    if (password.length < 8 || password.length > 128) return json({ error: "密碼長度需介於 8 至 128 個字元。" }, 400);
    if (!displayName || displayName.length > 60) return json({ error: "顯示名稱需為 1–60 個字元。" }, 400);
    if (email && (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || email.length > 254)) return json({ error: "電子郵件格式不正確。" }, 400);

    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) throw new Error("Server configuration is incomplete.");
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const salt = serviceKey.slice(0, 32);
    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const ipHash = await digest(`${salt}:${ip}`);
    const usernameHash = await digest(`${salt}:${username}`);
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const [ipResult, usernameResult] = await Promise.all([
      admin.from("registration_attempts").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since),
      admin.from("registration_attempts").select("id", { count: "exact", head: true }).eq("username_hash", usernameHash).gte("created_at", since),
    ]);
    if (ipResult.error || usernameResult.error) throw ipResult.error || usernameResult.error;
    if ((ipResult.count || 0) >= 5 || (usernameResult.count || 0) >= 3) return json({ error: "註冊嘗試過於頻繁，請稍後再試。" }, 429);
    const { error: attemptError } = await admin.from("registration_attempts").insert({ ip_hash: ipHash, username_hash: usernameHash });
    if (attemptError) throw attemptError;
    const { data: existing, error: lookupError } = await admin.from("profiles").select("user_id").eq("username", username).maybeSingle();
    if (lookupError) throw lookupError;
    if (existing) return json({ error: "此帳號已存在。" }, 409);
    const authEmail = email || `${username}@accounts.lab.invalid`;
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: authEmail, password, email_confirm: true,
      user_metadata: { username, display_name: displayName, contact_email: email || null, preferred_language: "en" },
      app_metadata: { account_status: "unassigned", signup_source: "public_registration" },
    });
    if (createError) return json({ error: /already|registered|exists/i.test(createError.message) ? "此電子郵件已被使用。" : createError.message }, 400);
    if (!created.user) throw new Error("Account creation did not return a user.");
    createdUserId = created.user.id;
    const { error: profileError } = await admin.from("profiles").insert({ user_id: createdUserId, username, display_name: displayName });
    if (profileError) throw profileError;
    return json({ success: true, status: "unassigned" }, 201);
  } catch (error) {
    if (createdUserId) {
      try {
        const url = Deno.env.get("SUPABASE_URL");
        const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
        if (url && key) await createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).auth.admin.deleteUser(createdUserId);
      } catch { /* preserve the original error */ }
    }
    console.error("register-visitor failed", error);
    return json({ error: error instanceof Error ? error.message : "註冊失敗，請稍後再試。" }, 400);
  }
});
