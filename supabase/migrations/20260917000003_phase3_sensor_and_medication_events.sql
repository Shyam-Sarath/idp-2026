-- Phase 3: Align medication_events.final_status with the agreed contract
-- ('pending', 'opened', 'weight_detected', 'visually_detected', 'verified', 'uncertain', 'missed', 'unexpected')
-- and allow authenticated users to clear only simulator sensor_events on their own boxes.

update public.medication_events
set final_status = 'opened'
where final_status = 'opened_only';

update public.medication_events
set final_status = 'verified'
where final_status = 'multi_signal_detected';

alter table public.medication_events
  drop constraint if exists medication_events_final_status_check;

alter table public.medication_events
  add constraint medication_events_final_status_check
  check (
    final_status in (
      'pending',
      'opened',
      'weight_detected',
      'visually_detected',
      'verified',
      'uncertain',
      'missed',
      'unexpected'
    )
  );

-- Harden sensor_events insert policy to verify compartment_id belongs to box_id
drop policy if exists "Users can insert their own sensor events." on public.sensor_events;

create policy "Users can insert their own sensor events."
  on public.sensor_events for insert
  with check (
    box_id in (
      select id from public.medicine_boxes where owner_id = auth.uid()
    )
    and (
      compartment_id is null
      or compartment_id in (
        select c.id
        from public.compartments c
        where c.box_id = sensor_events.box_id
      )
    )
  );

-- Allow users to delete only simulator test events on their own boxes
drop policy if exists "Users can delete their own simulator sensor events." on public.sensor_events;

create policy "Users can delete their own simulator sensor events."
  on public.sensor_events for delete
  using (
    source = 'simulator'
    and box_id in (
      select id from public.medicine_boxes where owner_id = auth.uid()
    )
  );
