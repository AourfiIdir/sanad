-- Sync announcements.remaining_quantity with reservations
-- Automatically validates stock and updates remaining_quantity on
-- INSERT, UPDATE (status change), and DELETE of reservations.

CREATE OR REPLACE FUNCTION sync_reservation_stock()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_announcement_id UUID;
  v_quantity INTEGER;
  v_delta INTEGER;
  v_remaining INTEGER;
BEGIN
  -- Determine announcement_id and quantity based on operation
  IF TG_OP = 'DELETE' THEN
    v_announcement_id := (SELECT announcement_id FROM conversations WHERE id = OLD.conversation_id);
    v_quantity := OLD.quantity;

    -- Only restore stock if reservation was active (not already cancelled/completed)
    IF OLD.status = 'pending' OR OLD.status = 'accepted' THEN
      v_delta := v_quantity;
    ELSE
      RETURN OLD;
    END IF;

  ELSIF TG_OP = 'UPDATE' THEN
    v_announcement_id := (SELECT announcement_id FROM conversations WHERE id = NEW.conversation_id);
    v_quantity := NEW.quantity;

    -- If status changed TO cancelled or completed, restore stock
    IF (NEW.status = 'cancelled' OR NEW.status = 'completed')
       AND OLD.status != 'cancelled' AND OLD.status != 'completed' THEN
      v_delta := -v_quantity;
    -- If status changed FROM cancelled/completed back to active, re-deduct
    ELSIF (OLD.status = 'cancelled' OR OLD.status = 'completed')
          AND NEW.status != 'cancelled' AND NEW.status != 'completed' THEN
      v_delta := v_quantity;
    ELSE
      RETURN NEW;
    END IF;

  ELSE
    -- INSERT
    v_announcement_id := (SELECT announcement_id FROM conversations WHERE id = NEW.conversation_id);
    v_quantity := NEW.quantity;
    v_delta := -v_quantity;
  END IF;

  IF v_announcement_id IS NULL THEN
    RAISE EXCEPTION 'Conversation has no linked announcement';
  END IF;

  -- Validate and update remaining_quantity atomically
  UPDATE announcements
  SET remaining_quantity = remaining_quantity + v_delta
  WHERE id = v_announcement_id
    AND remaining_quantity + v_delta >= 0
    AND remaining_quantity + v_delta <= quantity
  RETURNING remaining_quantity INTO v_remaining;

  IF v_remaining IS NULL THEN
    IF v_delta < 0 THEN
      RAISE EXCEPTION 'Stock insuffisant';
    ELSE
      RAISE EXCEPTION 'Stock invalide';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  ELSE
    RETURN NEW;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS on_reservation_stock_change ON reservations;
CREATE TRIGGER on_reservation_stock_change
  AFTER INSERT OR UPDATE OR DELETE ON reservations
  FOR EACH ROW
  EXECUTE FUNCTION sync_reservation_stock();
