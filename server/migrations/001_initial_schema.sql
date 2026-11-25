-- StudyMate 初始数据模型（Supabase Postgres）
-- 仅准备结构，不实现登录。密码由 Supabase Auth 托管，本表不保存密码。
-- 默认 RLS 无任何 anon / authenticated 策略，前端不能直接访问学习数据。

begin;

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 与 Supabase Auth 用户一一对应的业务资料。
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text not null unique check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.children (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  grade text,
  birth_date date,
  avatar_path text,
  created_by uuid not null references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 孩子 UUID 只是标识符，不是访问凭证；每次数据访问都必须检查此绑定表。
create table public.user_children (
  user_id uuid not null references public.users(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  role text not null check (role in ('parent', 'teacher')),
  created_at timestamptz not null default now(),
  primary key (user_id, child_id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 300),
  subject text not null check (subject in ('语文', '数学', '英语', '其他')),
  detail text not null default '',
  task_date date not null,
  estimated_minutes integer not null check (estimated_minutes between 1 and 1440),
  completed boolean not null default false,
  completed_at timestamptz,
  source text not null default 'manual' check (source in ('manual', 'agent', 'review')),
  created_by uuid not null references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (completed = (completed_at is not null)),
  unique (id, child_id)
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 2000),
  subject text not null check (subject in ('语文', '数学', '英语', '其他')),
  tag text not null check (length(trim(tag)) between 1 and 100),
  note text,
  -- 保存私有 Storage 对象路径，不保存长期公开 URL。
  image_path text,
  mastered boolean not null default false,
  source_task_id uuid references public.tasks(id) on delete set null,
  next_review_date date,
  review_count integer not null default 0 check (review_count >= 0),
  created_by uuid not null references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, child_id)
);

-- 对应前端的 relatedQuestionIds，同时约束任务与错题必须属于同一个孩子。
create table public.task_question_links (
  task_id uuid not null,
  question_id uuid not null,
  child_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (task_id, question_id),
  foreign key (task_id, child_id) references public.tasks(id, child_id) on delete cascade,
  foreign key (question_id, child_id) references public.questions(id, child_id) on delete cascade
);

create index user_children_child_idx on public.user_children(child_id);
create index tasks_child_date_idx on public.tasks(child_id, task_date);
create index questions_child_review_idx on public.questions(child_id, next_review_date)
  where mastered = false;
create index questions_source_task_idx on public.questions(source_task_id)
  where source_task_id is not null;

create trigger users_set_updated_at before update on public.users
  for each row execute function public.set_updated_at();
create trigger children_set_updated_at before update on public.children
  for each row execute function public.set_updated_at();
create trigger tasks_set_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();
create trigger questions_set_updated_at before update on public.questions
  for each row execute function public.set_updated_at();

alter table public.users enable row level security;
alter table public.children enable row level security;
alter table public.user_children enable row level security;
alter table public.tasks enable row level security;
alter table public.questions enable row level security;
alter table public.task_question_links enable row level security;

-- 后续由 Hono 后端使用服务端凭据访问，并在应用层校验 user_children。
-- 在鉴权与授权接口完成前，不向 anon / authenticated 添加任何读写策略。
revoke all on public.users from anon, authenticated;
revoke all on public.children from anon, authenticated;
revoke all on public.user_children from anon, authenticated;
revoke all on public.tasks from anon, authenticated;
revoke all on public.questions from anon, authenticated;
revoke all on public.task_question_links from anon, authenticated;

commit;
