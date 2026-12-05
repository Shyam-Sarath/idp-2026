# MediTrack — Phase 4 Backend Hardening & Automation

## 1. Live Database Audit Findings (Read-Only Check)
- Migrations `20260917000000`, `20260917000001`, `20260917000002`, and `20260917000003` were verified as already applied on the remote PostgreSQL instance (`medications` 4-policy split, `create_medicine_box_with_compartments`, `medication_events_final_status_check`, and `sensor_events` simulator delete policy are present).
- `supabase_migrations.schema_migrations` does not exist because migrations were applied manually via the Supabase Dashboard SQL Editor. Do **not** run `supabase db push` blindly against this project.
- `pg_cron` and `pg_net` extensions are available on the project (`installed_version: null` until enabled in Dashboard).

---

## 2. Migration `20260917000004_phase4_backend_hardening.sql`

### 2.1 Constraints, Tables & Indexes
- **`public.medication_event_sensor_links`**:
  - Columns: `id`, `medication_event_id` (FK -> `medication_events.id` cascade), `sensor_event_id` (FK -> `sensor_events.id` cascade, `UNIQUE`), `created_at`.
  - Guarantees at the database level that a single `sensor_event_id` can never be processed twice, even under concurrent calls.
- **Partial Unique Index `idx_medication_events_unique_scheduled`**:
  - On `public.medication_events (owner_id, medication_id, scheduled_for) where medication_id is not null and scheduled_for is not null`.
  - Prevents concurrent sensor fusion or missed-dose sweeps from creating duplicate `medication_events` rows for the same scheduled dose.
- **Query Indexes**:
  - `idx_sensor_events_box_occurred` on `sensor_events (box_id, occurred_at desc)`
  - `idx_medication_events_owner_recorded` on `medication_events (owner_id, recorded_at desc)`
  - `idx_medications_owner_compartment_active` on `medications (owner_id, compartment_id) where active = true`

### 2.2 Server-Side RPCs
1. **`public.process_sensor_event_atomic(p_sensor_event_id uuid, p_minimum_weight_change_grams numeric default 0.2, p_schedule_window_minutes integer default 120)`**
   - `SECURITY DEFINER`, `SET search_path = public`, `REVOKE ALL FROM PUBLIC`, `GRANT EXECUTE TO authenticated, service_role`.
   - Locks the `sensor_events` row (`FOR UPDATE`), checks caller ownership (`auth.uid() = medicine_boxes.owner_id` for authenticated callers; `service_role` allowed for server Edge Functions), checks `medication_event_sensor_links` for duplicates, acquires `pg_advisory_xact_lock` per `(owner, medication/compartment, scheduled_for)`, matches active medications within `±p_schedule_window_minutes` in `medicine_boxes.timezone` across previous/current/next local dates (midnight & DST safe), evaluates `final_status`, upserts `medication_events`, and links `sensor_event_id`.
   - **Medical safety:** Sensor evidence alone never produces `verified` (`weight_detected` at most); `verified` requires `camera_action_status = 'detected'` + `compartment_opened` + `weight_changed`.
2. **`public.sweep_missed_medication_events(p_now timestamptz default now(), p_missed_window_minutes integer default 120, p_owner_id uuid default null)`**
   - `SECURITY DEFINER`, `SET search_path = public`, `REVOKE ALL FROM PUBLIC`, `GRANT EXECUTE TO authenticated, service_role`.
   - Evaluates active medications using `medicine_boxes.timezone` (`AT TIME ZONE` across current & previous local dates for midnight/DST safety).
   - Marks overdue doses (`scheduled_for <= p_now - 120 minutes`) as `missed` only when no row exists or an existing `pending` row has no sensor/camera evidence. Never overwrites `opened`, `weight_detected`, `visually_detected`, `verified`, or `uncertain`.

### 2.3 Security & RLS
- **Caregiver RLS:** Read-only `SELECT` policies added for `accepted` `caregiver_links` on `profiles`, `medicine_boxes`, `compartments`, `medications`, `sensor_events`, `medication_events`, `medication_event_sensor_links`, `ai_analysis_jobs`, and `ai_analysis_results`. Caregivers cannot mutate patient records.
- **Storage Bucket `medai-videos`:** Private bucket (`public = false`) with `storage.objects` policies restricted to `(storage.foldername(name))[1] = auth.uid()::text`.
- **No client-side secrets:** `SUPABASE_SERVICE_ROLE_KEY` is used only inside Supabase Edge Functions (`Deno.env.get`).

---

## 3. Edge Functions
- **`supabase/functions/ingest-sensor-event/index.ts`**:
  - Accepts ESP32/simulator contract (`device_code`, `compartment`, `event_type`, `weight_before`, `weight_after`, `occurred_at`, `source`).
  - Authenticates via user JWT (`Bearer`) or server-configured `ESP32_INGEST_SECRET` (`x-device-secret` header).
  - Inserts into `sensor_events` and calls `process_sensor_event_atomic`.
- **`supabase/functions/sweep-missed-doses/index.ts`**:
  - Authenticates via `CRON_SWEEP_SECRET` (`x-cron-secret`), `service_role`, or user JWT (scoped to `user.id`), and invokes `sweep_missed_medication_events`.

---

## 4. Deployment & Verification Status (Completed)
1. **Migrations Applied:** `20260917000000`–`20260917000004` and `20260917000005_phase4_1_revoke_anon_rpc.sql` applied on remote project `fpsfyvtydrbazlrlsgsy`. `anon` and `PUBLIC` `EXECUTE` privileges are revoked on `process_sensor_event_atomic`, `sweep_missed_medication_events`, and `prevent_caregiver_link_reassignment` (live PostgREST `anon` RPC calls return HTTP `401` / SQLSTATE `42501`).
2. **Edge Functions Deployed (`--no-verify-jwt`):**
   - `ingest-sensor-event` (`ACTIVE`, version `1`): enforces application-level `x-device-secret` (`ESP32_INGEST_SECRET`) or user JWT (`auth.getUser`), blocks `source = 'esp32'` from user JWTs (`403`), restricts compartment-less ingestion to `TELEMETRY_EVENT_TYPES` (`device_online`, `device_offline`), and delegates fusion to `process_sensor_event_atomic`.
   - `sweep-missed-doses` (`ACTIVE`, version `1`): enforces `x-cron-secret` (`CRON_SWEEP_SECRET`), exact `SUPABASE_SERVICE_ROLE_KEY`, or user JWT (pinned to `data.user.id` and server `now()`), and delegates to `sweep_missed_medication_events`.
3. **Secrets Configured:** `ESP32_INGEST_SECRET` and `CRON_SWEEP_SECRET` are configured remotely in Supabase Edge Function secrets (never committed or logged).
4. **Automated Missed-Dose Scheduling (`pg_cron`):**
   - Enabled `pg_cron` (`1.6.4`) and scheduled `meditrack-missed-dose-sweep` (`*/15 * * * *`) running `select public.sweep_missed_medication_events(now(), 120, null);` as `username: postgres` (verified in `cron.job_run_details` with `status = 'succeeded'`). `anon` and `authenticated` have `USAGE = false` on the `cron` schema, and no secrets are stored in SQL or `cron.job`.
5. *(Security hygiene)* Rotate the database password if `MediTrack/run_migration.js` was ever shared, and never commit `.env` or secret values.
