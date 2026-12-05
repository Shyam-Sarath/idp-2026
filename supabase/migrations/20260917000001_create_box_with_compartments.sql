-- Atomic RPC to create a medicine_box and its 3 default compartments
-- ('breakfast', 'lunch', 'dinner') in a single transaction.
create or replace function public.create_medicine_box_with_compartments(
  p_name text,
  p_device_code text,
  p_timezone text default 'Asia/Kolkata'
)
returns public.medicine_boxes
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_device_code text := nullif(trim(p_device_code), '');
  v_box public.medicine_boxes;
begin
  if v_uid is null then
    raise exception 'Authentication required to create a medicine box.';
  end if;

  if v_device_code is null then
    raise exception 'Device code is required.';
  end if;

  insert into public.medicine_boxes (owner_id, name, device_code, timezone, is_online)
  values (
    v_uid,
    coalesce(nullif(trim(p_name), ''), 'My Medicine Box'),
    v_device_code,
    coalesce(nullif(trim(p_timezone), ''), 'Asia/Kolkata'),
    false
  )
  returning * into v_box;

  insert into public.compartments (box_id, slot_key, display_name, sort_order)
  values
    (v_box.id, 'breakfast', 'Breakfast', 1),
    (v_box.id, 'lunch', 'Lunch', 2),
    (v_box.id, 'dinner', 'Dinner', 3)
  on conflict (box_id, slot_key) do nothing;

  return v_box;
end;
$$;

revoke all on function public.create_medicine_box_with_compartments(text, text, text) from public;
grant execute on function public.create_medicine_box_with_compartments(text, text, text) to authenticated;
