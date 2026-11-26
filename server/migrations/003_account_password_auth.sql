-- 账号密码认证：业务资料使用唯一账号名，不再要求手机号。
-- 内部 Auth 身份由后端映射，手机号列仅作为旧数据保留，不再参与新注册。

begin;

alter table public.users add column if not exists account text;

-- 为可能存在的旧资料生成稳定、符合新规则的占位账号，避免丢失孩子关联数据。
update public.users
set account = 'legacy_' || substr(replace(id::text, '-', ''), 1, 25)
where account is null;

alter table public.users alter column account set not null;
alter table public.users drop constraint if exists users_phone_check;
alter table public.users alter column phone drop not null;

alter table public.users
  add constraint users_account_check
  check (account ~ '^[a-z0-9][a-z0-9_]{2,31}$');
alter table public.users add constraint users_account_key unique (account);

commit;
