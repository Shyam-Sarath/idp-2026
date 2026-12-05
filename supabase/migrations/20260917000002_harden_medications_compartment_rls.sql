-- Harden medications RLS so users cannot associate medications
-- with another user's compartments.
drop policy if exists "Users can CRUD their own medications." on public.medications;

create policy "Users can view their own medications."
  on public.medications for select
  using (auth.uid() = owner_id);

create policy "Users can insert their own medications."
  on public.medications for insert
  with check (
    auth.uid() = owner_id
    and (
      compartment_id is null
      or compartment_id in (
        select c.id
        from public.compartments c
        join public.medicine_boxes b on b.id = c.box_id
        where b.owner_id = auth.uid()
      )
    )
  );

create policy "Users can update their own medications."
  on public.medications for update
  using (auth.uid() = owner_id)
  with check (
    auth.uid() = owner_id
    and (
      compartment_id is null
      or compartment_id in (
        select c.id
        from public.compartments c
        join public.medicine_boxes b on b.id = c.box_id
        where b.owner_id = auth.uid()
      )
    )
  );

create policy "Users can delete their own medications."
  on public.medications for delete
  using (auth.uid() = owner_id);
