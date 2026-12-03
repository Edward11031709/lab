import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import * as XLSX from "npm:xlsx@0.18.5";

const reply = (data: object, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "POST required" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return reply({ error: "Service unavailable" }, 503);
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    const { data: allowed, error: authError } = await db.rpc("verify_scheduled_job", {
      _job: "weekly-backup", _token: req.headers.get("x-job-token") || "",
    });
    if (authError || !allowed) return reply({ error: "Forbidden" }, 403);
    const { data: allLabs, error } = await db.from("labs").select("id");
    if (error) throw error;
    const { data: backupFlags, error: flagsError } = await db
      .from("lab_feature_flags")
      .select("lab_id,enabled")
      .eq("feature_key", "backups");
    if (flagsError) throw flagsError;
    // No flag row means the feature is enabled by default. Explicitly disabled
    // labs are skipped by the scheduled worker as well as by the UI.
    const disabledLabIds = new Set((backupFlags || []).filter((flag: { enabled: boolean }) => !flag.enabled).map((flag: { lab_id: string }) => flag.lab_id));
    const labs = (allLabs || []).filter((lab: { id: string }) => !disabledLabIds.has(lab.id));
    const failures: string[] = [];
    for (const lab of labs) {
      const { data: run, error: runError } = await db.from("lab_backup_runs").insert({ lab_id: lab.id }).select("id").single();
      if (runError || !run) throw runError || new Error("Backup run unavailable");
      try {
        const workbook = XLSX.utils.book_new();
        let rowCount = 0;
        const tables = [
          "storage_units", "rack_boxes", "storage_zones", "freezer_items",
          "instruments", "instrument_bookings", "lab_meetings", "lab_duties",
          "item_audit_log", "item_operation_history",
        ] as const;
        for (const table of tables) {
          const rows: Record<string, unknown>[] = [];
          for (let offset = 0; ; offset += 1000) {
            const { data, error: readError } = await db.from(table).select("*").eq("lab_id", lab.id).order("id").range(offset, offset + 999);
            if (readError) throw readError;
            rows.push(...(data || []).map(row => Object.fromEntries(
              Object.entries(row).map(([name, value]) => [name, value && typeof value === "object" ? JSON.stringify(value) : value]),
            )));
            if (!data || data.length < 1000) break;
          }
          rowCount += rows.length;
          XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), table.slice(0, 31));
        }
        const filePath = `${lab.id}/${run.id}.xlsx`;
        const bytes = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
        const { error: uploadError } = await db.storage.from("lab-backups").upload(filePath, bytes, {
          contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", upsert: false,
        });
        if (uploadError) throw uploadError;
        const { error: completeError } = await db.from("lab_backup_runs").update({
          status: "complete", file_path: filePath, row_count: rowCount,
        }).eq("id", run.id);
        if (completeError) throw completeError;

        const retentionDate = new Date(Date.now() - 84 * 86400000).toISOString();
        const { data: oldRuns, error: oldError } = await db.from("lab_backup_runs")
          .select("id,file_path").eq("lab_id", lab.id).lt("created_at", retentionDate);
        if (oldError) throw oldError;
        for (const old of oldRuns || []) {
          if (old.file_path) {
            const { error: removeError } = await db.storage.from("lab-backups").remove([old.file_path]);
            if (removeError) throw removeError;
          }
          const { error: deleteError } = await db.from("lab_backup_runs").delete().eq("id", old.id);
          if (deleteError) throw deleteError;
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "Backup failed";
        failures.push(lab.id);
        await db.from("lab_backup_runs").update({ status: "failed", error: message }).eq("id", run.id);
      }
    }
    await db.from("maintenance_runs").insert({ job_name: "weekly-backup", result: { labs: labs.length, skipped_disabled: disabledLabIds.size, failures: failures.length } });
    return reply({ labs: labs.length, skipped_disabled: disabledLabIds.size, failures: failures.length }, failures.length ? 500 : 200);
  } catch (error) {
    console.error("weekly-backup failed", error);
    return reply({ error: error instanceof Error ? error.message : "Backup failed" }, 500);
  }
});