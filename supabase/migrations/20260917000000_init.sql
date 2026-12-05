-- Create profiles table
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'patient' check (role in ('patient', 'caregiver', 'admin')),
  created_at timestamptz not null default now()
);

-- Create medicine_boxes table
create table medicine_boxes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  device_code text unique not null,
  name text not null default 'My Medicine Box',
  timezone text not null default 'Asia/Kolkata',
  is_online boolean not null default false,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

-- Create compartments table
create table compartments (
  id uuid primary key default gen_random_uuid(),
  box_id uuid not null references medicine_boxes(id) on delete cascade,
  slot_key text not null check (slot_key in ('breakfast', 'lunch', 'dinner')),
  display_name text not null,
  sort_order integer not null,
  created_at timestamptz not null default now(),
  unique(box_id, slot_key)
);

-- Create medications table
create table medications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  compartment_id uuid references compartments(id) on delete set null,
  medicine_name text not null,
  dosage_text text,
  quantity_per_dose numeric,
  schedule_time time not null,
  schedule_label text not null,
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Create sensor_events table
create table sensor_events (
  id uuid primary key default gen_random_uuid(),
  box_id uuid not null references medicine_boxes(id) on delete cascade,
  compartment_id uuid references compartments(id) on delete set null,
  event_type text not null check (event_type in ('compartment_opened', 'compartment_closed', 'weight_changed', 'device_online', 'device_offline', 'manual_test')),
  weight_before numeric,
  weight_after numeric,
  weight_difference numeric,
  source text not null check (source in ('simulator', 'esp32', 'manual', 'ai')),
  raw_payload jsonb,
  occurred_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- Create ai_analysis_jobs table
create table ai_analysis_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  box_id uuid references medicine_boxes(id) on delete set null,
  storage_path text,
  media_type text,
  status text not null default 'queued' check (status in ('queued', 'processing', 'completed', 'failed')),
  model_name text,
  error_message text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz
);

-- Create ai_analysis_results table
create table ai_analysis_results (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references ai_analysis_jobs(id) on delete cascade,
  person_detected boolean not null default false,
  hand_detected boolean not null default false,
  tablet_detected boolean not null default false,
  mouth_region_detected boolean not null default false,
  tablet_moved_toward_mouth boolean not null default false,
  tablet_disappeared_near_mouth boolean not null default false,
  action_status text not null check (action_status in ('detected', 'not_detected', 'uncertain', 'unsupported')),
  confidence numeric,
  frame_count integer,
  annotated_output_path text,
  details jsonb,
  created_at timestamptz not null default now()
);

-- Create medication_events table
create table medication_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  box_id uuid references medicine_boxes(id) on delete set null,
  medication_id uuid references medications(id) on delete set null,
  compartment_id uuid references compartments(id) on delete set null,
  scheduled_for timestamptz,
  compartment_opened boolean not null default false,
  weight_changed boolean not null default false,
  camera_action_status text,
  camera_confidence numeric,
  final_status text not null default 'pending' check (final_status in ('pending', 'opened_only', 'weight_detected', 'visually_detected', 'multi_signal_detected', 'uncertain', 'missed', 'unexpected')),
  source text not null check (source in ('simulator', 'esp32', 'manual', 'ai')),
  evidence jsonb,
  recorded_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Create caregiver_links table
create table caregiver_links (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references profiles(id) on delete cascade,
  caregiver_id uuid not null references profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  unique(patient_id, caregiver_id)
);

-- Function to handle new user profile creation
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, new.raw_user_meta_data->>'full_name', 'patient');
  return new;
end;
$$;

-- Trigger to automatically create a profile when a new user signs up
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Enable RLS
alter table profiles enable row level security;
alter table medicine_boxes enable row level security;
alter table compartments enable row level security;
alter table medications enable row level security;
alter table sensor_events enable row level security;
alter table ai_analysis_jobs enable row level security;
alter table ai_analysis_results enable row level security;
alter table medication_events enable row level security;
alter table caregiver_links enable row level security;

-- RLS Policies

-- Profiles: Patient can read/write their own profile
create policy "Users can view their own profile."
  on profiles for select
  using ( auth.uid() = id );
create policy "Users can update their own profile."
  on profiles for update
  using ( auth.uid() = id );

-- Medicine Boxes: Patient can CRUD their own medicine boxes
create policy "Users can CRUD their own boxes."
  on medicine_boxes for all
  using ( auth.uid() = owner_id );

-- Compartments: Patient can CRUD compartments belonging to their boxes
create policy "Users can CRUD compartments of their boxes."
  on compartments for all
  using ( box_id in (select id from medicine_boxes where owner_id = auth.uid()) );

-- Medications: Patient can CRUD their own medications
create policy "Users can CRUD their own medications."
  on medications for all
  using ( auth.uid() = owner_id );

-- Sensor Events: Patient can read/write events for their boxes
create policy "Users can read their own sensor events."
  on sensor_events for select
  using ( box_id in (select id from medicine_boxes where owner_id = auth.uid()) );
create policy "Users can insert their own sensor events."
  on sensor_events for insert
  with check ( box_id in (select id from medicine_boxes where owner_id = auth.uid()) );

-- AI Analysis Jobs: Patient can CRUD their own jobs
create policy "Users can CRUD their own AI jobs."
  on ai_analysis_jobs for all
  using ( auth.uid() = owner_id );

-- AI Analysis Results: Patient can read/write results for their jobs
create policy "Users can read results of their AI jobs."
  on ai_analysis_results for select
  using ( job_id in (select id from ai_analysis_jobs where owner_id = auth.uid()) );
create policy "Users can insert results for their AI jobs."
  on ai_analysis_results for insert
  with check ( job_id in (select id from ai_analysis_jobs where owner_id = auth.uid()) );

-- Medication Events: Patient can CRUD their own medication events
create policy "Users can CRUD their own medication events."
  on medication_events for all
  using ( auth.uid() = owner_id );

-- Caregiver Links: Users can view links they are part of
create policy "Users can view their caregiver links."
  on caregiver_links for select
  using ( auth.uid() = patient_id or auth.uid() = caregiver_id );

-- Set up storage bucket (requires storage schema privileges, usually done in dashboard)
-- insert into storage.buckets (id, name, public) values ('medai-videos', 'medai-videos', false);
