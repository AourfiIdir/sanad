-- Reservations table: proper schema with client_id
CREATE TABLE IF NOT EXISTS reservations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'completed', 'cancelled')),
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS
ALTER TABLE reservations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reservations_select_participant" ON reservations;
CREATE POLICY "reservations_select_participant" ON reservations
  FOR SELECT USING (
    auth.uid() = client_id
    OR auth.uid() = (SELECT owner_id FROM conversations WHERE id = conversation_id)
  );

DROP POLICY IF EXISTS "reservations_insert_owner" ON reservations;
CREATE POLICY "reservations_insert_owner" ON reservations
  FOR INSERT WITH CHECK (
    auth.uid() = (SELECT owner_id FROM conversations WHERE id = conversation_id)
  );

DROP POLICY IF EXISTS "reservations_update_participant" ON reservations;
CREATE POLICY "reservations_update_participant" ON reservations
  FOR UPDATE USING (
    auth.uid() = client_id
    OR auth.uid() = (SELECT owner_id FROM conversations WHERE id = conversation_id)
  );

DROP POLICY IF EXISTS "reservations_delete_owner" ON reservations;
CREATE POLICY "reservations_delete_owner" ON reservations
  FOR DELETE USING (
    auth.uid() = (SELECT owner_id FROM conversations WHERE id = conversation_id)
  );
