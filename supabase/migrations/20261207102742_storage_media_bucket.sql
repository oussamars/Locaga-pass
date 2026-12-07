-- Public bucket for property and service photos uploaded from the admin (M5).
--
-- * public = true: guests' browsers can display the photos (they are marketing images).
-- * No storage RLS policies are added: browsers can READ public objects but cannot
--   upload, update or delete. Uploads happen only on the server with the secret key,
--   after the admin's role is checked (src/server/media.ts).
-- * The bucket itself limits size (5 MB) and types (images only), on top of server checks.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
