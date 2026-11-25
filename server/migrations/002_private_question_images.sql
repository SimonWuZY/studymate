-- 私有错题照片桶。新项目和已执行 001 的项目都可独立执行本迁移。
-- 不添加 anon / authenticated Storage 策略；只能由后端签名后上传或读取。

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'question-images',
  'question-images',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
