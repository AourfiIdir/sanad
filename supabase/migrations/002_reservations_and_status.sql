-- Add reservation tracking and status to announcements
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS reserved_quantity INTEGER DEFAULT 0;
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS fulfilled_at TIMESTAMPTZ;

-- Check constraint
ALTER TABLE announcements DROP CONSTRAINT IF EXISTS reserved_quantity_check;
ALTER TABLE announcements ADD CONSTRAINT reserved_quantity_check CHECK (reserved_quantity >= 0);

-- RLS: poster can update their own announcement
DROP POLICY IF EXISTS "announcements_update_own" ON announcements;
CREATE POLICY "announcements_update_own" ON announcements
  FOR UPDATE USING (auth.uid() = user_id);

-- RPC for atomic stock reservation
CREATE OR REPLACE FUNCTION reserve_stock(
  p_announcement_id UUID,
  p_conversation_id UUID,
  p_quantity INTEGER
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_announcement announcements%ROWTYPE;
  v_user_id UUID;
  v_available INTEGER;
  v_remaining INTEGER;
BEGIN
  v_user_id := auth.uid();

  -- Get announcement with lock
  SELECT * INTO v_announcement FROM announcements WHERE id = p_announcement_id FOR UPDATE;

  IF v_announcement.id IS NULL THEN
    RETURN jsonb_build_object('error', 'Announcement not found');
  END IF;

  IF v_announcement.user_id != v_user_id THEN
    RETURN jsonb_build_object('error', 'Only the announcement author can reserve stock');
  END IF;

  IF v_announcement.type != 'offer' THEN
    RETURN jsonb_build_object('error', 'Reservations are only available for offers');
  END IF;

  IF v_announcement.status = 'fulfilled' OR v_announcement.status = 'closed' THEN
    RETURN jsonb_build_object('error', 'Cette annonce est déjà clôturée');
  END IF;

  v_available := v_announcement.quantity - COALESCE(v_announcement.reserved_quantity, 0);

  IF v_available < p_quantity THEN
    RETURN jsonb_build_object('error', 'Stock insuffisant. Disponible: ' || v_available);
  END IF;

  -- Update reserved quantity
  UPDATE announcements
    SET reserved_quantity = COALESCE(reserved_quantity, 0) + p_quantity
    WHERE id = p_announcement_id;

  -- Check if now fulfilled
  IF (SELECT COALESCE(reserved_quantity, 0) >= quantity FROM announcements WHERE id = p_announcement_id) THEN
    UPDATE announcements SET status = 'fulfilled', fulfilled_at = NOW() WHERE id = p_announcement_id;
  END IF;

  v_remaining := (SELECT quantity - COALESCE(reserved_quantity, 0) FROM announcements WHERE id = p_announcement_id);

  -- Insert system message in the conversation
  INSERT INTO messages (conversation_id, sender_id, content, message_type)
  VALUES (
    p_conversation_id,
    v_user_id,
    p_quantity::TEXT || '|' || v_remaining::TEXT,
    'reservation'
  );

  RETURN jsonb_build_object(
    'success', true,
    'quantity', p_quantity,
    'remaining', v_remaining
  );
END;
$$;
