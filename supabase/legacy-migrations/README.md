# Legacy migrations (reference only — not applied)

These were written against tables that had been created by hand in the Supabase
dashboard, so they never worked on a fresh database. Everything they did is now
part of `supabase/migrations/20261230000000_baseline_schema.sql`, with these fixes:

- `005_reservation_stock_sync.sql` had the stock signs inverted for status
  changes (cancelling a reservation removed stock instead of returning it).
- `004` required `reservations.client_id` but the app never sent it; a trigger
  now fills it from the conversation.
- `001` let anyone read every user's phone number and email.
- `002`'s `reserve_stock` RPC and `reserved_quantity` column were superseded by
  `remaining_quantity` + triggers and are gone.
