import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

class RegistrationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return respond({ error: "Method not allowed." }, 405);
  }

  let createdUserId: string | null = null;
  try {
    const body = await req.json();
    const rawUsername = typeof body?.username === "string" ? body.username.trim() : "";
    const username = rawUsername.toLowerCase();
    const password = typeof body?.password === "string" ? body.password : "";
    const displayNameInput = typeof body?.display_name === "string" ? body.display_name.trim() : "";
    const displayName = (displayNameInput || rawUsername).slice(0, 60);

    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(rawUsername)) {
      throw new RegistrationError("Username must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.");
    }
    if (password.length < 14 || password.length > 128) {
      throw new RegistrationError("Password must be between 14 and 128 characters.");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      throw new RegistrationError("Registration service is not configured.", 500);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: existingProfile, error: lookupError } = await admin
      .from("profiles")
      .select("user_id")
      .ilike("username", username)
      .limit(1)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (existingProfile) {
      throw new RegistrationError("This username is already taken.", 409);
    }

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: `${username}@lab.internal`,
      password,
      email_confirm: true,
      user_metadata: {
        username,
        display_name: displayName,
        language_preference: "en",
      },
    });

    if (createError) {
      const message = createError.message.toLowerCase();
      if (message.includes("already") || message.includes("duplicate")) {
        throw new RegistrationError("This username is already taken.", 409);
      }
      throw createError;
    }
    if (!created.user) {
      throw new RegistrationError("Could not create the account. Please try again.", 500);
    }
    createdUserId = created.user.id;

    const { error: profileError } = await admin.from("profiles").upsert({
      user_id: createdUserId,
      username,
      display_name: displayName,
    }, { onConflict: "user_id" });

    if (profileError) {
      await admin.auth.admin.deleteUser(createdUserId);
      createdUserId = null;
      throw profileError;
    }

    return respond({ ok: true }, 201);
  } catch (err) {
    const status = err instanceof RegistrationError ? err.status : 500;
    const message = err instanceof RegistrationError
      ? err.message
      : "Registration failed. Please check the details and try again.";
    return respond({ error: message }, status);
  }
});
