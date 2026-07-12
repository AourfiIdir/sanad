-- Conversations table: recreate with owner_id/client_id schema
-- This replaces any existing conversations table that used patient_id/volunteer_id

-- Drop existing triggers that depend on conversations columns
DROP TRIGGER IF EXISTS on_message_insert ON messages;

-- Drop existing columns if they exist (handles both old and new schemas)
ALTER TABLE conversations DROP COLUMN IF EXISTS patient_id;
ALTER TABLE conversations DROP COLUMN IF EXISTS volunteer_id;
ALTER TABLE conversations DROP COLUMN IF EXISTS role;

-- Add columns if they don't already exist
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS last_message_at TIMESTAMPTZ;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS last_message_preview TEXT;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS owner_last_read_at TIMESTAMPTZ;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS client_last_read_at TIMESTAMPTZ;

-- Unique constraint: one conversation per announcement per client
CREATE UNIQUE INDEX IF NOT EXISTS idx_conversations_announcement_client
  ON conversations (announcement_id, client_id);

-- RLS
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "conversations_select_participant" ON conversations;
CREATE POLICY "conversations_select_participant" ON conversations
  FOR SELECT USING (auth.uid() = owner_id OR auth.uid() = client_id);

DROP POLICY IF EXISTS "conversations_insert_auth" ON conversations;
CREATE POLICY "conversations_insert_auth" ON conversations
  FOR INSERT WITH CHECK (auth.uid() = client_id);

DROP POLICY IF EXISTS "conversations_update_participant" ON conversations;
CREATE POLICY "conversations_update_participant" ON conversations
  FOR UPDATE USING (auth.uid() = owner_id OR auth.uid() = client_id);

-- RPC: mark_conversation_read
CREATE OR REPLACE FUNCTION mark_conversation_read(p_conversation_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
  v_owner_id UUID;
BEGIN
  v_user_id := auth.uid();

  SELECT owner_id INTO v_owner_id FROM conversations WHERE id = p_conversation_id;

  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Conversation not found';
  END IF;

  IF v_owner_id = v_user_id THEN
    UPDATE conversations SET owner_last_read_at = NOW() WHERE id = p_conversation_id;
  ELSE
    UPDATE conversations SET client_last_read_at = NOW() WHERE id = p_conversation_id;
  END IF;
END;
$$;

-- Trigger function: auto-update last_message_at and last_message_preview on new message
CREATE OR REPLACE FUNCTION update_conversation_last_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  UPDATE conversations
  SET
    last_message_at = NEW.created_at,
    last_message_preview = CASE
      WHEN NEW.message_type = 'phone_share' THEN '📞 Numéro de téléphone partagé'
      ELSE LEFT(NEW.content, 200)
    END
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

-- Attach trigger to messages table
DROP TRIGGER IF EXISTS on_message_insert ON messages;
CREATE TRIGGER on_message_insert
  AFTER INSERT ON messages
  FOR EACH ROW
  EXECUTE FUNCTION update_conversation_last_message();
