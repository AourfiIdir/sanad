<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Database (Supabase)

The schema lives in code, never in the dashboard. `supabase/migrations/` is the
source of truth; `supabase/legacy-migrations/` is history only and is not applied.

- Local stack (Postgres, Auth, Storage, Realtime) runs in Docker: `supabase start` / `supabase stop`.
  `npm run dev` reads `.env.development.local`, which points at it (http://127.0.0.1:54321).
- Schema change: `supabase migration new <name>`, write SQL there, then `supabase db reset`
  (re-applies every migration + `supabase/seed.sql`). Never edit an existing migration that
  has been pushed to a hosted project; add a new one.
- Run SQL: `docker exec -i supabase_db_sanad psql -U postgres -d postgres`, or the
  `supabase-local` MCP server in `.mcp.json` (`execute_sql`, `list_tables`, `get_advisors`).
- Studio UI: http://127.0.0.1:54323. Emails (magic links etc.): http://127.0.0.1:54324.
- Seeded logins (local only, password `password123`): amira@, yacine@, fatima@, karim@ `example.com`.
- After a schema change, check `get_advisors` (security + performance). The
  `security_definer_view` error on `user_public_profile` is intentional: it is how
  names/cities are public while phone/email in `users` stay owner-only.

Rules the app depends on (enforced in the database, keep them there):
- `announcements.remaining_quantity` is maintained by triggers: never write it from the app.
- `reservations.client_id` is filled from the conversation by a trigger: don't send it.
- Phone shares go through the `share_phone_number` RPC; clients can only insert `text` messages.
- Never put a `service_role` / `sb_secret_` key in client code or in a committed file.
- Reports ("Signaler") go through the `report_content` RPC; clients cannot insert into `reports`.
- `user_public_profile` bypasses RLS on purpose, so it must stay read-only (never grant insert/update/delete on it).
- The hosted project is linked (`supabase link`). Apply migrations with `supabase db push`, after a backup and with the owner's approval.
