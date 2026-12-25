-- Threadform Studio schema
-- Apply in the Supabase SQL editor. Enable email auth in Authentication settings.

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Studio artist',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  description text not null default '',
  category text not null default 'illustration',
  canvas_width integer not null,
  canvas_height integer not null,
  cover_asset_id uuid,
  thumbnail text,
  active_variation_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.design_variations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.canvas_documents (
  id uuid primary key default gen_random_uuid(),
  variation_id uuid not null unique references public.design_variations (id) on delete cascade,
  width integer not null,
  height integer not null,
  background text not null default '#f4efe6',
  document jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.layers (
  id uuid primary key,
  document_id uuid not null references public.canvas_documents (id) on delete cascade,
  name text not null,
  kind text not null,
  visible boolean not null default true,
  locked boolean not null default false,
  clipped boolean not null default false,
  opacity numeric not null default 1,
  sort_order integer not null default 0,
  objects jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.palettes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid references public.projects (id) on delete cascade,
  name text not null,
  colors text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.moodboards (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.projects (id) on delete cascade,
  name text not null default 'Moodboard',
  background text not null default '#f4efe6',
  updated_at timestamptz not null default now()
);

create table if not exists public.moodboard_elements (
  id uuid primary key,
  moodboard_id uuid not null references public.moodboards (id) on delete cascade,
  type text not null,
  x numeric not null,
  y numeric not null,
  width numeric not null,
  height numeric not null,
  rotation numeric not null default 0,
  z_index integer not null default 0,
  text text,
  color text,
  asset_id uuid,
  material text
);

create table if not exists public.reference_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null,
  mime_type text not null,
  width integer not null,
  height integer not null,
  storage_path text not null,
  created_at timestamptz not null default now()
);

create index if not exists projects_owner_updated_idx on public.projects (owner_id, updated_at desc);
create index if not exists variations_project_idx on public.design_variations (project_id, created_at);
create index if not exists layers_document_idx on public.layers (document_id, sort_order);
create index if not exists palettes_owner_idx on public.palettes (owner_id, updated_at desc);
create index if not exists palettes_project_idx on public.palettes (project_id);
create index if not exists assets_project_idx on public.reference_assets (project_id, created_at desc);
create index if not exists moodboard_elements_board_idx on public.moodboard_elements (moodboard_id, z_index);

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.design_variations enable row level security;
alter table public.canvas_documents enable row level security;
alter table public.layers enable row level security;
alter table public.palettes enable row level security;
alter table public.moodboards enable row level security;
alter table public.moodboard_elements enable row level security;
alter table public.reference_assets enable row level security;

create policy "Users manage own profile"
  on public.profiles for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users manage own projects"
  on public.projects for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Users manage variations of own projects"
  on public.design_variations for all
  using (
    exists (
      select 1 from public.projects
      where projects.id = design_variations.project_id
        and projects.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects
      where projects.id = design_variations.project_id
        and projects.owner_id = auth.uid()
    )
  );

create policy "Users manage documents of own variations"
  on public.canvas_documents for all
  using (
    exists (
      select 1
      from public.design_variations
      join public.projects on projects.id = design_variations.project_id
      where design_variations.id = canvas_documents.variation_id
        and projects.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.design_variations
      join public.projects on projects.id = design_variations.project_id
      where design_variations.id = canvas_documents.variation_id
        and projects.owner_id = auth.uid()
    )
  );

create policy "Users manage layers of own documents"
  on public.layers for all
  using (
    exists (
      select 1
      from public.canvas_documents
      join public.design_variations on design_variations.id = canvas_documents.variation_id
      join public.projects on projects.id = design_variations.project_id
      where canvas_documents.id = layers.document_id
        and projects.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.canvas_documents
      join public.design_variations on design_variations.id = canvas_documents.variation_id
      join public.projects on projects.id = design_variations.project_id
      where canvas_documents.id = layers.document_id
        and projects.owner_id = auth.uid()
    )
  );

create policy "Users manage own palettes"
  on public.palettes for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Users manage moodboards of own projects"
  on public.moodboards for all
  using (
    exists (
      select 1 from public.projects
      where projects.id = moodboards.project_id
        and projects.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects
      where projects.id = moodboards.project_id
        and projects.owner_id = auth.uid()
    )
  );

create policy "Users manage moodboard elements of own boards"
  on public.moodboard_elements for all
  using (
    exists (
      select 1
      from public.moodboards
      join public.projects on projects.id = moodboards.project_id
      where moodboards.id = moodboard_elements.moodboard_id
        and projects.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.moodboards
      join public.projects on projects.id = moodboards.project_id
      where moodboards.id = moodboard_elements.moodboard_id
        and projects.owner_id = auth.uid()
    )
  );

create policy "Users manage own reference assets"
  on public.reference_assets for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

insert into storage.buckets (id, name, public)
values ('studio-assets', 'studio-assets', false)
on conflict (id) do nothing;

create policy "Users read own studio assets"
  on storage.objects for select
  using (
    bucket_id = 'studio-assets'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users upload own studio assets"
  on storage.objects for insert
  with check (
    bucket_id = 'studio-assets'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users update own studio assets"
  on storage.objects for update
  using (
    bucket_id = 'studio-assets'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users delete own studio assets"
  on storage.objects for delete
  using (
    bucket_id = 'studio-assets'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1), 'Studio artist')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
