-- Phase 4: Backend Hardening & Automation
-- 1. Database-enforced idempotency & concurrency indexes
-- 2. Atomic server-side sensor event fusion RPC (process_sensor_event_atomic)
-- 3. Timezone-aware missed-dose sweep RPC (sweep_missed_medication_events)
-- 4. Caregiver read-only RLS policies (accepted links only)
-- 5. Private Storage bucket (medai-videos) & user-scoped storage policies

-- ============================================================================
-- 1. IDEMPOTENCY LINK TABLE & INDEXES
-- ============================================================================
create table if not exists public.medication_event_sensor_links (
  id uuid primary key default gen_random_uuid(),
  medication_event_id uuid not null references public.medication_events(id) on delete cascade,
  sensor_event_id uuid not null references public.sensor_events(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (sensor_event_id)
);

alter table public.medication_event_sensor_links enable row level security;

drop policy if exists "Users can view their own sensor links." on public.medication_event_sensor_links;
create policy "Users can view their own sensor links."
  on public.medication_event_sensor_links for select
  using (
    medication_event_id in (
      select id from public.medication_events where owner_id = auth.uid()
    )
  );

create unique index if not exists idx_medication_events_unique_scheduled
  on public.medication_events (owner_id, medication_id, scheduled_for)
  where medication_id is not null and scheduled_for is not null;

create index if not exists idx_sensor_events_box_occurred
  on public.sensor_events (box_id, occurred_at desc);

create index if not exists idx_medication_events_owner_recorded
  on public.medication_events (owner_id, recorded_at desc);

create index if not exists idx_medications_owner_compartment_active
  on public.medications (owner_id, compartment_id)
  where active = true;

-- ============================================================================
-- 2. CAREGIVER RLS POLICIES (ACCEPTED LINKS ONLY, READ-ONLY ON PATIENT DATA)
-- ============================================================================
drop policy if exists "Patients can create caregiver links." on public.caregiver_links;
create policy "Patients can create caregiver links."
  on public.caregiver_links for insert
  with check (auth.uid() = patient_id and patient_id <> caregiver_id);

drop policy if exists "Patients can manage their caregiver links." on public.caregiver_links;
create policy "Patients can manage their caregiver links."
  on public.caregiver_links for update
  using (auth.uid() = patient_id)
  with check (auth.uid() = patient_id);

drop policy if exists "Caregivers can respond to pending caregiver links." on public.caregiver_links;
create policy "Caregivers can respond to pending caregiver links."
  on public.caregiver_links for update
  using (auth.uid() = caregiver_id and status = 'pending')
  with check (
    auth.uid() = caregiver_id
    and status in ('accepted', 'rejected')
  );

create or replace function public.prevent_caregiver_link_reassignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.patient_id <> old.patient_id or new.caregiver_id <> old.caregiver_id then
    raise exception 'patient_id and caregiver_id are immutable on caregiver_links.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_caregiver_links_immutable_parties on public.caregiver_links;
create trigger trg_caregiver_links_immutable_parties
  before update on public.caregiver_links
  for each row execute procedure public.prevent_caregiver_link_reassignment();

drop policy if exists "Patients can delete their caregiver links." on public.caregiver_links;
create policy "Patients can delete their caregiver links."
  on public.caregiver_links for delete
  using (auth.uid() = patient_id or auth.uid() = caregiver_id);

drop policy if exists "Accepted caregivers can view linked patient profiles." on public.profiles;
create policy "Accepted caregivers can view linked patient profiles."
  on public.profiles for select
  using (
    exists (
      select 1 from public.caregiver_links cl
      where cl.patient_id = profiles.id
        and cl.caregiver_id = auth.uid()
        and cl.status = 'accepted'
    )
  );

drop policy if exists "Accepted caregivers can view linked patient boxes." on public.medicine_boxes;
create policy "Accepted caregivers can view linked patient boxes."
  on public.medicine_boxes for select
  using (
    exists (
      select 1 from public.caregiver_links cl
      where cl.patient_id = medicine_boxes.owner_id
        and cl.caregiver_id = auth.uid()
        and cl.status = 'accepted'
    )
  );

drop policy if exists "Accepted caregivers can view linked patient compartments." on public.compartments;
create policy "Accepted caregivers can view linked patient compartments."
  on public.compartments for select
  using (
    exists (
      select 1
      from public.medicine_boxes b
      join public.caregiver_links cl on cl.patient_id = b.owner_id
      where b.id = compartments.box_id
        and cl.caregiver_id = auth.uid()
        and cl.status = 'accepted'
    )
  );

drop policy if exists "Accepted caregivers can view linked patient medications." on public.medications;
create policy "Accepted caregivers can view linked patient medications."
  on public.medications for select
  using (
    exists (
      select 1 from public.caregiver_links cl
      where cl.patient_id = medications.owner_id
        and cl.caregiver_id = auth.uid()
        and cl.status = 'accepted'
    )
  );

drop policy if exists "Accepted caregivers can view linked patient sensor events." on public.sensor_events;
create policy "Accepted caregivers can view linked patient sensor events."
  on public.sensor_events for select
  using (
    exists (
      select 1
      from public.medicine_boxes b
      join public.caregiver_links cl on cl.patient_id = b.owner_id
      where b.id = sensor_events.box_id
        and cl.caregiver_id = auth.uid()
        and cl.status = 'accepted'
    )
  );

drop policy if exists "Accepted caregivers can view linked patient medication events." on public.medication_events;
create policy "Accepted caregivers can view linked patient medication events."
  on public.medication_events for select
  using (
    exists (
      select 1 from public.caregiver_links cl
      where cl.patient_id = medication_events.owner_id
        and cl.caregiver_id = auth.uid()
        and cl.status = 'accepted'
    )
  );

drop policy if exists "Accepted caregivers can view linked patient sensor links." on public.medication_event_sensor_links;
create policy "Accepted caregivers can view linked patient sensor links."
  on public.medication_event_sensor_links for select
  using (
    exists (
      select 1
      from public.medication_events me
      join public.caregiver_links cl on cl.patient_id = me.owner_id
      where me.id = medication_event_sensor_links.medication_event_id
        and cl.caregiver_id = auth.uid()
        and cl.status = 'accepted'
    )
  );

drop policy if exists "Accepted caregivers can view linked patient AI jobs." on public.ai_analysis_jobs;
create policy "Accepted caregivers can view linked patient AI jobs."
  on public.ai_analysis_jobs for select
  using (
    exists (
      select 1 from public.caregiver_links cl
      where cl.patient_id = ai_analysis_jobs.owner_id
        and cl.caregiver_id = auth.uid()
        and cl.status = 'accepted'
    )
  );

drop policy if exists "Accepted caregivers can view linked patient AI results." on public.ai_analysis_results;
create policy "Accepted caregivers can view linked patient AI results."
  on public.ai_analysis_results for select
  using (
    exists (
      select 1
      from public.ai_analysis_jobs j
      join public.caregiver_links cl on cl.patient_id = j.owner_id
      where j.id = ai_analysis_results.job_id
        and cl.caregiver_id = auth.uid()
        and cl.status = 'accepted'
    )
  );

-- ============================================================================
-- 3. PRIVATE STORAGE BUCKET (medai-videos) & USER-SCOPED STORAGE POLICIES
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('medai-videos', 'medai-videos', false)
on conflict (id) do nothing;

drop policy if exists "Users can view own medai-videos objects." on storage.objects;
create policy "Users can view own medai-videos objects."
  on storage.objects for select
  using (
    bucket_id = 'medai-videos'
    and auth.uid() is not null
    and name not like '%..%'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can upload own medai-videos objects." on storage.objects;
create policy "Users can upload own medai-videos objects."
  on storage.objects for insert
  with check (
    bucket_id = 'medai-videos'
    and auth.uid() is not null
    and name not like '%..%'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can update own medai-videos objects." on storage.objects;
create policy "Users can update own medai-videos objects."
  on storage.objects for update
  using (
    bucket_id = 'medai-videos'
    and auth.uid() is not null
    and name not like '%..%'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'medai-videos'
    and auth.uid() is not null
    and name not like '%..%'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete own medai-videos objects." on storage.objects;
create policy "Users can delete own medai-videos objects."
  on storage.objects for delete
  using (
    bucket_id = 'medai-videos'
    and auth.uid() is not null
    and name not like '%..%'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================================
-- 4. ATOMIC SERVER-SIDE SENSOR EVENT FUSION RPC
-- ============================================================================
create or replace function public.process_sensor_event_atomic(
  p_sensor_event_id uuid,
  p_minimum_weight_change_grams numeric default 0.2,
  p_schedule_window_minutes integer default 120
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_uid uuid := auth.uid();
  v_min_weight numeric := coalesce(p_minimum_weight_change_grams, 0.2);
  v_window_mins integer := coalesce(p_schedule_window_minutes, 120);
  v_sensor public.sensor_events;
  v_box public.medicine_boxes;
  v_tz text;
  v_existing_link_me_id uuid;
  v_existing_me public.medication_events;
  v_local_date date;
  v_matched_med_id uuid;
  v_scheduled_for timestamptz;
  v_me public.medication_events;
  v_opened boolean;
  v_closed boolean;
  v_weight_changed boolean;
  v_conflicting_weight boolean := false;
  v_insufficient_weight boolean := false;
  v_latest_weight_diff numeric;
  v_final_status text;
  v_reason text;
  v_existing_ids jsonb;
  v_existing_types jsonb;
  v_evidence jsonb;
  v_lock_key text;
  v_saved_me public.medication_events;
begin
  if v_min_weight <= 0 then
    v_min_weight := 0.2;
  end if;
  if v_window_mins <= 0 then
    v_window_mins := 120;
  end if;

  if p_sensor_event_id is null then
    return jsonb_build_object(
      'status', 'invalid_event',
      'skipped_duplicate', false,
      'error', 'sensor_event_id is required.'
    );
  end if;

  -- Lock the sensor_events row to serialize concurrent calls for the same event
  select *
  into v_sensor
  from public.sensor_events
  where id = p_sensor_event_id
  for update;

  if not found then
    return jsonb_build_object(
      'status', 'invalid_event',
      'skipped_duplicate', false,
      'error', 'Sensor event not found.'
    );
  end if;

  select *
  into v_box
  from public.medicine_boxes
  where id = v_sensor.box_id;

  if not found then
    return jsonb_build_object(
      'status', 'invalid_event',
      'skipped_duplicate', false,
      'error', 'Associated medicine box not found.'
    );
  end if;

  -- Enforce caller ownership for authenticated user calls (service_role has auth.uid() is null)
  if v_caller_uid is not null and v_box.owner_id <> v_caller_uid then
    raise exception 'Not authorized to process events for this medicine box.'
      using errcode = '42501';
  end if;

  -- Check database-enforced idempotency link
  select medication_event_id
  into v_existing_link_me_id
  from public.medication_event_sensor_links
  where sensor_event_id = p_sensor_event_id;

  if found then
    select * into v_existing_me
    from public.medication_events
    where id = v_existing_link_me_id;

    return jsonb_build_object(
      'status', 'duplicate',
      'skipped_duplicate', true,
      'medication_event', to_jsonb(v_existing_me)
    );
  end if;

  if v_sensor.event_type in ('device_online', 'device_offline') then
    return jsonb_build_object(
      'status', 'ignored_telemetry',
      'skipped_duplicate', false,
      'medication_event', null
    );
  end if;

  if v_sensor.event_type = 'weight_changed' and (
    v_sensor.weight_before is null
    or v_sensor.weight_after is null
    or v_sensor.weight_before < 0
    or v_sensor.weight_after < 0
  ) then
    return jsonb_build_object(
      'status', 'invalid_event',
      'skipped_duplicate', false,
      'error', 'Invalid weight measurement on weight_changed sensor event.'
    );
  end if;

  select coalesce(
    (select name from pg_timezone_names where name = trim(v_box.timezone) limit 1),
    'Asia/Kolkata'
  ) into v_tz;
  v_local_date := (v_sensor.occurred_at at time zone v_tz)::date;

  -- Match active medication in the same compartment within +/- v_window_mins
  -- Check previous, current, and next local date to safely handle midnight/DST boundaries
  if v_sensor.compartment_id is not null then
    with candidate_dates as (
      select (v_local_date - 1) as d
      union all
      select v_local_date as d
      union all
      select (v_local_date + 1) as d
    ),
    candidates as (
      select
        m.id as med_id,
        ((cd.d::timestamp + m.schedule_time) at time zone v_tz) as sched_ts,
        abs(extract(epoch from (v_sensor.occurred_at - ((cd.d::timestamp + m.schedule_time) at time zone v_tz)))) / 60.0 as diff_mins
      from public.medications m
      cross join candidate_dates cd
      where m.owner_id = v_box.owner_id
        and m.active = true
        and m.compartment_id = v_sensor.compartment_id
    )
    select med_id, sched_ts
    into v_matched_med_id, v_scheduled_for
    from candidates
    where diff_mins <= v_window_mins
    order by diff_mins asc
    limit 1;
  end if;

  -- Serialize concurrent distinct sensor events targeting the same scheduled dose or compartment/day
  v_lock_key := v_box.owner_id::text || ':' ||
    coalesce(v_matched_med_id::text, coalesce(v_sensor.compartment_id::text, 'none')) || ':' ||
    coalesce(v_scheduled_for::text, v_local_date::text);
  perform pg_advisory_xact_lock(hashtextextended(v_lock_key, 0));

  if v_matched_med_id is not null then
    select *
    into v_me
    from public.medication_events
    where owner_id = v_box.owner_id
      and medication_id = v_matched_med_id
      and scheduled_for = v_scheduled_for
    for update;
  elsif v_sensor.compartment_id is not null then
    select *
    into v_me
    from public.medication_events
    where owner_id = v_box.owner_id
      and medication_id is null
      and compartment_id = v_sensor.compartment_id
      and (recorded_at at time zone v_tz)::date = v_local_date
    order by recorded_at desc
    limit 1
    for update;
  end if;

  v_opened := coalesce(v_me.compartment_opened, false) or (v_sensor.event_type = 'compartment_opened');
  v_closed := coalesce((v_me.evidence->>'compartment_closed')::boolean, false) or (v_sensor.event_type = 'compartment_closed');
  v_weight_changed := coalesce(v_me.weight_changed, false);
  v_conflicting_weight := coalesce((v_me.evidence->>'conflicting_weight')::boolean, false);

  if v_me.evidence is not null and (v_me.evidence->>'weight_difference_grams') is not null then
    v_latest_weight_diff := (v_me.evidence->>'weight_difference_grams')::numeric;
    if v_latest_weight_diff < 0 then
      v_conflicting_weight := true;
    end if;
  end if;

  if v_sensor.event_type = 'weight_changed' then
    v_latest_weight_diff := coalesce(
      v_sensor.weight_difference,
      round((v_sensor.weight_before - v_sensor.weight_after)::numeric, 3)
    );
    if v_latest_weight_diff < 0 then
      v_conflicting_weight := true;
    elsif v_latest_weight_diff >= v_min_weight then
      v_weight_changed := true;
    else
      v_insufficient_weight := true;
    end if;
  end if;

  -- Preserve strict medical-safety rule: sensor evidence alone NEVER yields 'verified'
  if v_matched_med_id is null then
    v_final_status := 'unexpected';
    v_reason := 'Compartment activity detected without a matching active scheduled medication.';
  elsif v_conflicting_weight or (v_weight_changed and not v_opened) then
    v_final_status := 'uncertain';
    if v_conflicting_weight then
      v_reason := 'Conflicting weight measurement (weight increased rather than decreased).';
    else
      v_reason := 'Weight change recorded without compartment opening evidence.';
    end if;
  elsif v_me.camera_action_status = 'detected' and v_opened and v_weight_changed then
    v_final_status := 'verified';
    v_reason := 'Compartment opening, weight decrease, and visual medication-taking action recorded.';
  elsif v_me.camera_action_status = 'detected' then
    v_final_status := 'visually_detected';
    v_reason := 'Visual medication-taking action detected.';
  elsif v_weight_changed and v_opened then
    v_final_status := 'weight_detected';
    v_reason := format('Compartment opened and weight decreased by %sg (threshold %sg).', v_latest_weight_diff, v_min_weight);
  elsif v_opened then
    v_final_status := 'opened';
    if v_insufficient_weight then
      v_reason := format('Compartment opened; weight change (%sg) below %sg threshold.', coalesce(v_latest_weight_diff, 0), v_min_weight);
    else
      v_reason := 'Compartment opened without sufficient weight-change evidence.';
    end if;
  else
    v_final_status := coalesce(v_me.final_status, 'pending');
    v_reason := 'Awaiting sensor or visual evidence.';
  end if;

  v_existing_ids := coalesce(v_me.evidence->'processed_sensor_event_ids', '[]'::jsonb);
  if not (v_existing_ids ? p_sensor_event_id::text) then
    v_existing_ids := v_existing_ids || jsonb_build_array(p_sensor_event_id::text);
  end if;

  v_existing_types := coalesce(v_me.evidence->'sensor_event_types', '[]'::jsonb);
  if not (v_existing_types ? v_sensor.event_type) then
    v_existing_types := v_existing_types || jsonb_build_array(v_sensor.event_type);
  end if;

  v_evidence := coalesce(v_me.evidence, '{}'::jsonb) || jsonb_build_object(
    'processed_sensor_event_ids', v_existing_ids,
    'sensor_event_types', v_existing_types,
    'weight_difference_grams', v_latest_weight_diff,
    'minimum_weight_change_grams', v_min_weight,
    'compartment_closed', v_closed,
    'conflicting_weight', v_conflicting_weight,
    'reason', v_reason
  );

  if v_me.id is not null then
    update public.medication_events
    set
      compartment_opened = v_opened,
      weight_changed = v_weight_changed,
      final_status = v_final_status,
      source = v_sensor.source,
      evidence = v_evidence,
      updated_at = now()
    where id = v_me.id
    returning * into v_saved_me;
  else
    insert into public.medication_events (
      owner_id,
      box_id,
      medication_id,
      compartment_id,
      scheduled_for,
      compartment_opened,
      weight_changed,
      camera_action_status,
      camera_confidence,
      final_status,
      source,
      evidence,
      recorded_at
    )
    values (
      v_box.owner_id,
      v_sensor.box_id,
      v_matched_med_id,
      v_sensor.compartment_id,
      v_scheduled_for,
      v_opened,
      v_weight_changed,
      null,
      null,
      v_final_status,
      v_sensor.source,
      v_evidence,
      v_sensor.occurred_at
    )
    on conflict (owner_id, medication_id, scheduled_for)
      where medication_id is not null and scheduled_for is not null
    do update set
      compartment_opened = public.medication_events.compartment_opened or excluded.compartment_opened,
      weight_changed = public.medication_events.weight_changed or excluded.weight_changed,
      final_status = case
        when public.medication_events.final_status = 'verified' then 'verified'
        else excluded.final_status
      end,
      source = excluded.source,
      evidence = excluded.evidence,
      updated_at = now()
    returning * into v_saved_me;
  end if;

  insert into public.medication_event_sensor_links (medication_event_id, sensor_event_id)
  values (v_saved_me.id, p_sensor_event_id)
  on conflict (sensor_event_id) do nothing;

  return jsonb_build_object(
    'status', 'processed',
    'skipped_duplicate', false,
    'medication_event', to_jsonb(v_saved_me)
  );
end;
$$;

revoke all on function public.process_sensor_event_atomic(uuid, numeric, integer) from public;
grant execute on function public.process_sensor_event_atomic(uuid, numeric, integer) to authenticated, service_role;

-- ============================================================================
-- 5. SCHEDULED TIMEZONE-SAFE MISSED-DOSE SWEEP RPC
-- ============================================================================
create or replace function public.sweep_missed_medication_events(
  p_now timestamptz default now(),
  p_missed_window_minutes integer default 120,
  p_owner_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_uid uuid := auth.uid();
  v_target_owner uuid;
  v_effective_now timestamptz;
  v_window_mins integer := coalesce(p_missed_window_minutes, 120);
  v_created_count integer := 0;
  v_updated_count integer := 0;
  rec record;
  v_inserted_id uuid;
  v_updated_id uuid;
begin
  if v_window_mins <= 0 then
    v_window_mins := 120;
  end if;

  if v_caller_uid is not null then
    if p_owner_id is not null and p_owner_id <> v_caller_uid then
      raise exception 'Not authorized to sweep missed doses for another user.'
        using errcode = '42501';
    end if;
    v_target_owner := v_caller_uid;
    -- Prevent authenticated clients from spoofing future/past timestamps
    v_effective_now := now();
  else
    v_target_owner := p_owner_id;
    v_effective_now := coalesce(p_now, now());
  end if;

  for rec in
    with active_meds as (
      select
        m.id as medication_id,
        m.owner_id,
        m.compartment_id,
        m.schedule_time,
        c.box_id,
        coalesce(
          (select name from pg_timezone_names where name = trim(b.timezone) limit 1),
          'Asia/Kolkata'
        ) as tz
      from public.medications m
      left join public.compartments c on c.id = m.compartment_id
      left join public.medicine_boxes b on b.id = c.box_id
      where m.active = true
        and (v_target_owner is null or m.owner_id = v_target_owner)
    ),
    local_dates as (
      select
        am.*,
        ((v_effective_now at time zone am.tz)::date - d_offset) as local_date
      from active_meds am
      cross join (values (0), (1)) as offsets(d_offset)
    ),
    overdue_doses as (
      select
        ld.medication_id,
        ld.owner_id,
        ld.compartment_id,
        ld.box_id,
        ld.tz,
        ((ld.local_date::timestamp + ld.schedule_time) at time zone ld.tz) as scheduled_for
      from local_dates ld
    )
    select *
    from overdue_doses od
    where od.scheduled_for <= (v_effective_now - make_interval(mins => v_window_mins))
      and od.scheduled_for >= (v_effective_now - interval '24 hours')
  loop
    -- Only update an existing 'pending' row if no sensor or camera evidence exists
    update public.medication_events
    set
      final_status = 'missed',
      evidence = coalesce(evidence, '{}'::jsonb) || jsonb_build_object(
        'reason', 'Scheduled dose window passed without detected sensor or visual evidence.',
        'missed_swept_at', v_effective_now,
        'timezone', rec.tz
      ),
      updated_at = now()
    where owner_id = rec.owner_id
      and medication_id = rec.medication_id
      and scheduled_for = rec.scheduled_for
      and final_status = 'pending'
      and compartment_opened = false
      and weight_changed = false
      and camera_action_status is null
    returning id into v_updated_id;

    if found then
      v_updated_count := v_updated_count + 1;
      continue;
    end if;

    insert into public.medication_events (
      owner_id,
      box_id,
      medication_id,
      compartment_id,
      scheduled_for,
      compartment_opened,
      weight_changed,
      camera_action_status,
      camera_confidence,
      final_status,
      source,
      evidence,
      recorded_at
    )
    values (
      rec.owner_id,
      rec.box_id,
      rec.medication_id,
      rec.compartment_id,
      rec.scheduled_for,
      false,
      false,
      null,
      null,
      'missed',
      'manual',
      jsonb_build_object(
        'reason', 'Scheduled dose window passed without detected sensor or visual evidence.',
        'missed_swept_at', p_now,
        'timezone', rec.tz
      ),
      p_now
    )
    on conflict (owner_id, medication_id, scheduled_for)
      where medication_id is not null and scheduled_for is not null
    do nothing
    returning id into v_inserted_id;

    if found then
      v_created_count := v_created_count + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'status', 'completed',
    'created_count', v_created_count,
    'updated_count', v_updated_count,
    'evaluated_at', p_now
  );
end;
$$;

revoke all on function public.sweep_missed_medication_events(timestamptz, integer, uuid) from public;
grant execute on function public.sweep_missed_medication_events(timestamptz, integer, uuid) to authenticated, service_role;
