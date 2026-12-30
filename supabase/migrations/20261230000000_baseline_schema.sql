-- =============================================================================
-- Baseline: the exact structure of the hosted Supabase project on 2026-12-30
-- (supabase db dump --linked). It is marked as already applied there, and it
-- creates the same database locally. Never edit it: add a new migration.
-- =============================================================================

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

COMMENT ON SCHEMA "public" IS 'standard public schema';

CREATE OR REPLACE FUNCTION "public"."check_reservation_within_stock"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_announcement_id uuid;
  v_total_quantity integer;
  v_already_reserved integer;
BEGIN
  IF NEW.status NOT IN ('pending','accepted','completed') THEN
    RETURN NEW;
  END IF;

  SELECT c.announcement_id INTO v_announcement_id
  FROM public.conversations c WHERE c.id = NEW.conversation_id;

  SELECT quantity INTO v_total_quantity FROM public.announcements WHERE id = v_announcement_id;

  SELECT COALESCE(SUM(r.quantity), 0) INTO v_already_reserved
  FROM public.reservations r
  JOIN public.conversations c ON c.id = r.conversation_id
  WHERE c.announcement_id = v_announcement_id
    AND r.status IN ('pending','accepted','completed')
    AND r.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);

  IF v_already_reserved + NEW.quantity > v_total_quantity THEN
    RAISE EXCEPTION 'Reservation of % exceeds remaining stock (% left of %)',
      NEW.quantity, v_total_quantity - v_already_reserved, v_total_quantity;
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."check_reservation_within_stock"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."expire_stale_announcements"() RETURNS "void"
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  UPDATE public.announcements
  SET status = 'expired'
  WHERE status = 'active' AND type = 'offer'
    AND travel_date IS NOT NULL AND travel_date < CURRENT_DATE;
$$;

ALTER FUNCTION "public"."expire_stale_announcements"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."handle_announcement_quantity_update"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_already_reserved integer;
BEGIN
  SELECT COALESCE(SUM(r.quantity), 0) INTO v_already_reserved
  FROM public.reservations r
  JOIN public.conversations c ON c.id = r.conversation_id
  WHERE c.announcement_id = NEW.id
  AND r.status IN ('pending','accepted','completed');

  IF NEW.quantity < v_already_reserved THEN
    RAISE EXCEPTION 'Cannot reduce quantity below % already reserved', v_already_reserved;
  END IF;

  NEW.remaining_quantity := NEW.quantity - v_already_reserved;
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."handle_announcement_quantity_update"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  INSERT INTO public.users (id, name, email, avatar_url, role, user_type, created_at)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1), 'Anonyme'),
    NEW.email,
    NEW.raw_user_meta_data ->> 'avatar_url',
    'user',
    NULL,
    NOW()
  );
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."is_admin"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

ALTER FUNCTION "public"."is_admin"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."lock_announcement_owner"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NOT public.is_admin() THEN
    NEW.user_id := OLD.user_id;
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."lock_announcement_owner"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."lock_conversation_parties"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NOT public.is_admin() THEN
    NEW.owner_id := OLD.owner_id;
    NEW.client_id := OLD.client_id;
    NEW.announcement_id := OLD.announcement_id;
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."lock_conversation_parties"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."lock_reservation_client"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NOT public.is_admin() THEN
    NEW.client_id := OLD.client_id;
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."lock_reservation_client"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."lock_reservation_conversation"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NOT public.is_admin() THEN
    NEW.conversation_id := OLD.conversation_id;
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."lock_reservation_conversation"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."log_admin_action"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF public.is_admin() THEN
    INSERT INTO public.admin_actions (admin_id, action, table_name, record_id, old_data, new_data)
    VALUES (
      auth.uid(), TG_OP, TG_TABLE_NAME,
      COALESCE((CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END), NULL),
      CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN to_jsonb(OLD) ELSE NULL END,
      CASE WHEN TG_OP IN ('UPDATE','INSERT') THEN to_jsonb(NEW) ELSE NULL END
    );
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

ALTER FUNCTION "public"."log_admin_action"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."mark_conversation_read"("p_conversation_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  UPDATE public.conversations
  SET
    owner_last_read_at = CASE WHEN owner_id = auth.uid() THEN now() ELSE owner_last_read_at END,
    client_last_read_at = CASE WHEN client_id = auth.uid() THEN now() ELSE client_last_read_at END
  WHERE id = p_conversation_id AND (owner_id = auth.uid() OR client_id = auth.uid());
END;
$$;

ALTER FUNCTION "public"."mark_conversation_read"("p_conversation_id" "uuid") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."notify_new_conversation"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  INSERT INTO public.notifications (user_id, type, payload)
  VALUES (NEW.owner_id, 'new_conversation', jsonb_build_object('conversation_id', NEW.id));
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."notify_new_conversation"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."notify_new_message"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  recipient uuid;
BEGIN
  SELECT CASE WHEN c.owner_id = NEW.sender_id THEN c.client_id ELSE c.owner_id END
  INTO recipient FROM public.conversations c WHERE c.id = NEW.conversation_id;

  IF recipient IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, payload)
    VALUES (recipient, 'new_message', jsonb_build_object(
      'conversation_id', NEW.conversation_id, 'message_id', NEW.id
    ));
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."notify_new_message"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."notify_reservation_status"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_owner uuid;
  v_client uuid;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    SELECT owner_id, client_id INTO v_owner, v_client
    FROM public.conversations WHERE id = NEW.conversation_id;

    INSERT INTO public.notifications (user_id, type, payload)
    VALUES
      (v_owner, 'reservation_status', jsonb_build_object('reservation_id', NEW.id, 'status', NEW.status)),
      (v_client, 'reservation_status', jsonb_build_object('reservation_id', NEW.id, 'status', NEW.status));
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."notify_reservation_status"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."prevent_role_escalation"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NOT public.is_admin() THEN
    NEW.role := OLD.role;
    NEW.user_type := OLD.user_type;
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."prevent_role_escalation"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."recalc_announcement_remaining"("p_announcement_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  UPDATE public.announcements a
  SET remaining_quantity = a.quantity - COALESCE((
    SELECT SUM(r.quantity) FROM public.reservations r
    JOIN public.conversations c ON c.id = r.conversation_id
    WHERE c.announcement_id = p_announcement_id
    AND r.status IN ('pending','accepted','completed')
  ), 0)
  WHERE a.id = p_announcement_id;
END;
$$;

ALTER FUNCTION "public"."recalc_announcement_remaining"("p_announcement_id" "uuid") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."reservations_after_change"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_announcement_id uuid;
BEGIN
  SELECT c.announcement_id INTO v_announcement_id
  FROM public.conversations c WHERE c.id = COALESCE(NEW.conversation_id, OLD.conversation_id);

  IF v_announcement_id IS NOT NULL THEN
    PERFORM public.recalc_announcement_remaining(v_announcement_id);
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

ALTER FUNCTION "public"."reservations_after_change"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."set_initial_remaining_quantity"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF NEW.remaining_quantity IS NULL THEN
    NEW.remaining_quantity := NEW.quantity;
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."set_initial_remaining_quantity"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."set_reservation_client_id"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  SELECT client_id INTO NEW.client_id FROM public.conversations WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."set_reservation_client_id"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."set_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."set_updated_at"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";

CREATE TABLE IF NOT EXISTS "public"."messages" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "conversation_id" "uuid",
    "sender_id" "uuid",
    "content" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "message_type" "text" DEFAULT 'text'::"text",
    "deleted_at" timestamp with time zone,
    CONSTRAINT "messages_message_type_check" CHECK (("message_type" = ANY (ARRAY['text'::"text", 'phone_share'::"text"])))
);

ALTER TABLE "public"."messages" OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."share_phone_number"("p_conversation_id" "uuid") RETURNS "public"."messages"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_phone text;
  v_is_participant boolean;
  v_message public.messages;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.conversations
    WHERE id = p_conversation_id AND (owner_id = auth.uid() OR client_id = auth.uid())
  ) INTO v_is_participant;

  IF NOT v_is_participant THEN
    RAISE EXCEPTION 'Not a participant in this conversation';
  END IF;

  SELECT phone INTO v_phone FROM public.users WHERE id = auth.uid();

  IF v_phone IS NULL OR v_phone = '' THEN
    RAISE EXCEPTION 'No phone number on file for this account';
  END IF;

  INSERT INTO public.messages (conversation_id, sender_id, content, message_type)
  VALUES (p_conversation_id, auth.uid(), v_phone, 'phone_share')
  RETURNING * INTO v_message;

  RETURN v_message;
END;
$$;

ALTER FUNCTION "public"."share_phone_number"("p_conversation_id" "uuid") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."update_conversation_last_message"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  UPDATE public.conversations
  SET last_message_at = NEW.created_at,
      last_message_preview = left(NEW.content, 140)
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."update_conversation_last_message"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."validate_wilaya"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.wilayas WHERE lower(name) = lower(NEW.wilaya)) THEN
    RAISE EXCEPTION 'Unknown wilaya: %', NEW.wilaya;
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."validate_wilaya"() OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."admin_actions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "admin_id" "uuid",
    "action" "text" NOT NULL,
    "table_name" "text" NOT NULL,
    "record_id" "uuid",
    "old_data" "jsonb",
    "new_data" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);

ALTER TABLE "public"."admin_actions" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."announcements" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "product_id" "uuid",
    "type" "text" NOT NULL,
    "quantity" integer NOT NULL,
    "wilaya" "text" NOT NULL,
    "daira" "text" NOT NULL,
    "travel_date" "date",
    "message" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "latitude" double precision,
    "longitude" double precision,
    "status" "text" DEFAULT 'active'::"text",
    "remaining_quantity" integer,
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "deleted_at" timestamp with time zone,
    CONSTRAINT "announcements_status_check" CHECK (("status" = ANY (ARRAY['active'::"text", 'fulfilled'::"text", 'expired'::"text", 'cancelled'::"text"]))),
    CONSTRAINT "announcements_type_check" CHECK (("type" = ANY (ARRAY['offer'::"text", 'need'::"text"])))
);

ALTER TABLE "public"."announcements" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."conversations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "announcement_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "last_message_at" timestamp with time zone,
    "last_message_preview" "text",
    "patient_last_read_at" timestamp with time zone,
    "volunteer_last_read_at" timestamp with time zone,
    "owner_id" "uuid" NOT NULL,
    "client_id" "uuid" NOT NULL,
    "owner_last_read_at" timestamp with time zone,
    "client_last_read_at" timestamp with time zone
);

ALTER TABLE "public"."conversations" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."notifications" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "type" "text" NOT NULL,
    "payload" "jsonb",
    "is_read" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"()
);

ALTER TABLE "public"."notifications" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."products" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "photo_path" "text",
    "category" "text",
    "created_at" timestamp without time zone DEFAULT "now"()
);

ALTER TABLE "public"."products" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."reports" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "reporter_id" "uuid" NOT NULL,
    "reported_user_id" "uuid",
    "reported_announcement_id" "uuid",
    "reported_message_id" "uuid",
    "reason" "text" NOT NULL,
    "status" "text" DEFAULT 'open'::"text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "reports_check" CHECK ((("reported_user_id" IS NOT NULL) OR ("reported_announcement_id" IS NOT NULL) OR ("reported_message_id" IS NOT NULL))),
    CONSTRAINT "reports_status_check" CHECK (("status" = ANY (ARRAY['open'::"text", 'reviewed'::"text", 'dismissed'::"text"])))
);

ALTER TABLE "public"."reports" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."reservations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "conversation_id" "uuid",
    "quantity" integer NOT NULL,
    "status" "text" DEFAULT 'pending'::"text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "confirmed_at" timestamp with time zone,
    "client_id" "uuid",
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "reservations_quantity_positive" CHECK (("quantity" > 0)),
    CONSTRAINT "reservations_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'accepted'::"text", 'completed'::"text", 'cancelled'::"text"])))
);

ALTER TABLE "public"."reservations" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."reviews" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "reviewer_id" "uuid",
    "rating" integer,
    "comment" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "reviews_no_self_review" CHECK (("user_id" <> "reviewer_id")),
    CONSTRAINT "reviews_rating_check" CHECK ((("rating" >= 1) AND ("rating" <= 5)))
);

ALTER TABLE "public"."reviews" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."users" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "phone" "text",
    "city" "text",
    "role" "text" DEFAULT 'user'::"text",
    "user_type" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "deleted_at" timestamp with time zone,
    "email" "text",
    "avatar_url" "text",
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "phone_verified" boolean DEFAULT false,
    CONSTRAINT "users_role_check" CHECK (("role" = ANY (ARRAY['visitor'::"text", 'user'::"text", 'admin'::"text"]))),
    CONSTRAINT "users_user_type_check" CHECK (("user_type" = ANY (ARRAY['voyageur'::"text", 'patient'::"text"])))
);

ALTER TABLE "public"."users" OWNER TO "postgres";

CREATE OR REPLACE VIEW "public"."user_public_profile" WITH ("security_invoker"='false') AS
 SELECT "id",
    "name",
    "city"
   FROM "public"."users"
  WHERE ("deleted_at" IS NULL);

ALTER VIEW "public"."user_public_profile" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."wilayas" (
    "code" integer NOT NULL,
    "name" "text" NOT NULL
);

ALTER TABLE "public"."wilayas" OWNER TO "postgres";

ALTER TABLE ONLY "public"."admin_actions"
    ADD CONSTRAINT "admin_actions_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."announcements"
    ADD CONSTRAINT "announcements_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."conversations"
    ADD CONSTRAINT "conversations_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."conversations"
    ADD CONSTRAINT "conversations_unique_thread" UNIQUE ("announcement_id", "owner_id", "client_id");

ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."products"
    ADD CONSTRAINT "products_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."reports"
    ADD CONSTRAINT "reports_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."reservations"
    ADD CONSTRAINT "reservations_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."reviews"
    ADD CONSTRAINT "reviews_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."reviews"
    ADD CONSTRAINT "reviews_unique_reviewer_per_user" UNIQUE ("user_id", "reviewer_id");

ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."wilayas"
    ADD CONSTRAINT "wilayas_name_key" UNIQUE ("name");

ALTER TABLE ONLY "public"."wilayas"
    ADD CONSTRAINT "wilayas_pkey" PRIMARY KEY ("code");

CREATE INDEX "idx_announcements_location_product" ON "public"."announcements" USING "btree" ("wilaya", "daira", "product_id");

CREATE INDEX "idx_conversations_client" ON "public"."conversations" USING "btree" ("client_id");

CREATE INDEX "idx_conversations_last_message_at" ON "public"."conversations" USING "btree" ("last_message_at" DESC NULLS LAST);

CREATE INDEX "idx_conversations_owner" ON "public"."conversations" USING "btree" ("owner_id");

CREATE INDEX "idx_messages_conversation_created" ON "public"."messages" USING "btree" ("conversation_id", "created_at");

CREATE INDEX "idx_reservations_client_id" ON "public"."reservations" USING "btree" ("client_id");

CREATE OR REPLACE TRIGGER "trg_announcements_updated_at" BEFORE UPDATE ON "public"."announcements" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

CREATE OR REPLACE TRIGGER "trg_audit_announcements" AFTER DELETE OR UPDATE ON "public"."announcements" FOR EACH ROW EXECUTE FUNCTION "public"."log_admin_action"();

CREATE OR REPLACE TRIGGER "trg_audit_reservations" AFTER DELETE OR UPDATE ON "public"."reservations" FOR EACH ROW EXECUTE FUNCTION "public"."log_admin_action"();

CREATE OR REPLACE TRIGGER "trg_audit_users" AFTER DELETE OR UPDATE ON "public"."users" FOR EACH ROW EXECUTE FUNCTION "public"."log_admin_action"();

CREATE OR REPLACE TRIGGER "trg_check_reservation_within_stock" BEFORE INSERT OR UPDATE OF "quantity", "status" ON "public"."reservations" FOR EACH ROW EXECUTE FUNCTION "public"."check_reservation_within_stock"();

CREATE OR REPLACE TRIGGER "trg_handle_announcement_quantity_update" BEFORE UPDATE OF "quantity" ON "public"."announcements" FOR EACH ROW EXECUTE FUNCTION "public"."handle_announcement_quantity_update"();

CREATE OR REPLACE TRIGGER "trg_lock_announcement_owner" BEFORE UPDATE ON "public"."announcements" FOR EACH ROW EXECUTE FUNCTION "public"."lock_announcement_owner"();

CREATE OR REPLACE TRIGGER "trg_lock_conversation_parties" BEFORE UPDATE ON "public"."conversations" FOR EACH ROW EXECUTE FUNCTION "public"."lock_conversation_parties"();

CREATE OR REPLACE TRIGGER "trg_lock_reservation_client" BEFORE UPDATE ON "public"."reservations" FOR EACH ROW EXECUTE FUNCTION "public"."lock_reservation_client"();

CREATE OR REPLACE TRIGGER "trg_lock_reservation_conversation" BEFORE UPDATE ON "public"."reservations" FOR EACH ROW EXECUTE FUNCTION "public"."lock_reservation_conversation"();

CREATE OR REPLACE TRIGGER "trg_notify_new_conversation" AFTER INSERT ON "public"."conversations" FOR EACH ROW EXECUTE FUNCTION "public"."notify_new_conversation"();

CREATE OR REPLACE TRIGGER "trg_notify_new_message" AFTER INSERT ON "public"."messages" FOR EACH ROW EXECUTE FUNCTION "public"."notify_new_message"();

CREATE OR REPLACE TRIGGER "trg_notify_reservation_status" AFTER UPDATE ON "public"."reservations" FOR EACH ROW EXECUTE FUNCTION "public"."notify_reservation_status"();

CREATE OR REPLACE TRIGGER "trg_prevent_role_escalation" BEFORE UPDATE ON "public"."users" FOR EACH ROW EXECUTE FUNCTION "public"."prevent_role_escalation"();

CREATE OR REPLACE TRIGGER "trg_reservations_after_change" AFTER INSERT OR DELETE OR UPDATE OF "quantity", "status" ON "public"."reservations" FOR EACH ROW EXECUTE FUNCTION "public"."reservations_after_change"();

CREATE OR REPLACE TRIGGER "trg_reservations_updated_at" BEFORE UPDATE ON "public"."reservations" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

CREATE OR REPLACE TRIGGER "trg_set_initial_remaining_quantity" BEFORE INSERT ON "public"."announcements" FOR EACH ROW EXECUTE FUNCTION "public"."set_initial_remaining_quantity"();

CREATE OR REPLACE TRIGGER "trg_set_reservation_client_id" BEFORE INSERT ON "public"."reservations" FOR EACH ROW EXECUTE FUNCTION "public"."set_reservation_client_id"();

CREATE OR REPLACE TRIGGER "trg_update_conversation_last_message" AFTER INSERT ON "public"."messages" FOR EACH ROW EXECUTE FUNCTION "public"."update_conversation_last_message"();

CREATE OR REPLACE TRIGGER "trg_users_updated_at" BEFORE UPDATE ON "public"."users" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();

CREATE OR REPLACE TRIGGER "trg_validate_wilaya" BEFORE INSERT OR UPDATE OF "wilaya" ON "public"."announcements" FOR EACH ROW EXECUTE FUNCTION "public"."validate_wilaya"();

ALTER TABLE ONLY "public"."admin_actions"
    ADD CONSTRAINT "admin_actions_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id");

ALTER TABLE ONLY "public"."announcements"
    ADD CONSTRAINT "announcements_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."announcements"
    ADD CONSTRAINT "announcements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."conversations"
    ADD CONSTRAINT "conversations_announcement_id_fkey" FOREIGN KEY ("announcement_id") REFERENCES "public"."announcements"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."conversations"
    ADD CONSTRAINT "conversations_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "public"."users"("id");

ALTER TABLE ONLY "public"."conversations"
    ADD CONSTRAINT "conversations_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id");

ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "public"."users"("id");

ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."reports"
    ADD CONSTRAINT "reports_reported_announcement_id_fkey" FOREIGN KEY ("reported_announcement_id") REFERENCES "public"."announcements"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."reports"
    ADD CONSTRAINT "reports_reported_message_id_fkey" FOREIGN KEY ("reported_message_id") REFERENCES "public"."messages"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."reports"
    ADD CONSTRAINT "reports_reported_user_id_fkey" FOREIGN KEY ("reported_user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."reports"
    ADD CONSTRAINT "reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."reservations"
    ADD CONSTRAINT "reservations_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "public"."users"("id");

ALTER TABLE ONLY "public"."reservations"
    ADD CONSTRAINT "reservations_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."reviews"
    ADD CONSTRAINT "reviews_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id");

ALTER TABLE ONLY "public"."reviews"
    ADD CONSTRAINT "reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id");

ALTER TABLE "public"."admin_actions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_actions_admin_only" ON "public"."admin_actions" FOR SELECT USING ("public"."is_admin"());

CREATE POLICY "admin_delete" ON "public"."users" FOR DELETE USING ("public"."is_admin"());

CREATE POLICY "admin_full_access_announcements" ON "public"."announcements" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());

CREATE POLICY "admin_full_access_products" ON "public"."products" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());

CREATE POLICY "admin_full_conversations" ON "public"."conversations" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());

CREATE POLICY "admin_full_messages" ON "public"."messages" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());

CREATE POLICY "admin_full_reservations" ON "public"."reservations" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());

CREATE POLICY "admin_full_reviews" ON "public"."reviews" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());

CREATE POLICY "admin_insert" ON "public"."users" FOR INSERT WITH CHECK ("public"."is_admin"());

CREATE POLICY "admin_update" ON "public"."users" FOR UPDATE USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());

ALTER TABLE "public"."announcements" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."conversations" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "conversations_insert" ON "public"."conversations" FOR INSERT WITH CHECK ((("client_id" = "auth"."uid"()) AND ("owner_id" <> "auth"."uid"()) AND ("owner_id" = ( SELECT "announcements"."user_id"
   FROM "public"."announcements"
  WHERE ("announcements"."id" = "conversations"."announcement_id"))) AND (NOT (EXISTS ( SELECT 1
   FROM "public"."users" "u"
  WHERE (("u"."id" = ANY (ARRAY["conversations"."owner_id", "conversations"."client_id"])) AND ("u"."deleted_at" IS NOT NULL)))))));

CREATE POLICY "conversations_select" ON "public"."conversations" FOR SELECT USING ((("owner_id" = "auth"."uid"()) OR ("client_id" = "auth"."uid"())));

CREATE POLICY "conversations_update" ON "public"."conversations" FOR UPDATE USING ((("owner_id" = "auth"."uid"()) OR ("client_id" = "auth"."uid"())));

CREATE POLICY "insert_self" ON "public"."users" FOR INSERT WITH CHECK (("auth"."uid"() = "id"));

ALTER TABLE "public"."messages" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "messages_insert" ON "public"."messages" FOR INSERT WITH CHECK ((("sender_id" = "auth"."uid"()) AND ("conversation_id" IN ( SELECT "conversations"."id"
   FROM "public"."conversations"
  WHERE (("conversations"."owner_id" = "auth"."uid"()) OR ("conversations"."client_id" = "auth"."uid"()))))));

CREATE POLICY "messages_select" ON "public"."messages" FOR SELECT USING (("conversation_id" IN ( SELECT "conversations"."id"
   FROM "public"."conversations"
  WHERE (("conversations"."owner_id" = "auth"."uid"()) OR ("conversations"."client_id" = "auth"."uid"())))));

ALTER TABLE "public"."notifications" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notifications_select_own" ON "public"."notifications" FOR SELECT USING (("user_id" = "auth"."uid"()));

CREATE POLICY "notifications_update_own" ON "public"."notifications" FOR UPDATE USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));

ALTER TABLE "public"."products" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."reports" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reports_admin_manage" ON "public"."reports" FOR UPDATE USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());

CREATE POLICY "reports_insert" ON "public"."reports" FOR INSERT WITH CHECK (("reporter_id" = "auth"."uid"()));

CREATE POLICY "reports_select_own_or_admin" ON "public"."reports" FOR SELECT USING ((("reporter_id" = "auth"."uid"()) OR "public"."is_admin"()));

ALTER TABLE "public"."reservations" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reservations_delete" ON "public"."reservations" FOR DELETE USING (("conversation_id" IN ( SELECT "conversations"."id"
   FROM "public"."conversations"
  WHERE ("conversations"."owner_id" = "auth"."uid"()))));

CREATE POLICY "reservations_insert" ON "public"."reservations" FOR INSERT WITH CHECK (("conversation_id" IN ( SELECT "conversations"."id"
   FROM "public"."conversations"
  WHERE ("conversations"."owner_id" = "auth"."uid"()))));

CREATE POLICY "reservations_select" ON "public"."reservations" FOR SELECT USING (("conversation_id" IN ( SELECT "conversations"."id"
   FROM "public"."conversations"
  WHERE (("conversations"."owner_id" = "auth"."uid"()) OR ("conversations"."client_id" = "auth"."uid"())))));

CREATE POLICY "reservations_update" ON "public"."reservations" FOR UPDATE USING (("conversation_id" IN ( SELECT "conversations"."id"
   FROM "public"."conversations"
  WHERE (("conversations"."owner_id" = "auth"."uid"()) OR ("conversations"."client_id" = "auth"."uid"())))));

ALTER TABLE "public"."reviews" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reviews_insert" ON "public"."reviews" FOR INSERT WITH CHECK (("auth"."uid"() = "reviewer_id"));

CREATE POLICY "reviews_select" ON "public"."reviews" FOR SELECT USING (true);

CREATE POLICY "select_all_products" ON "public"."products" FOR SELECT USING (true);

CREATE POLICY "select_self_or_admin" ON "public"."users" FOR SELECT USING (((("auth"."uid"() = "id") AND ("deleted_at" IS NULL)) OR "public"."is_admin"()));

CREATE POLICY "update_self" ON "public"."users" FOR UPDATE USING (("auth"."uid"() = "id"));

CREATE POLICY "user_delete" ON "public"."announcements" FOR DELETE USING (("auth"."uid"() = "user_id"));

CREATE POLICY "user_insert" ON "public"."announcements" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));

CREATE POLICY "user_update" ON "public"."announcements" FOR UPDATE USING (("auth"."uid"() = "user_id"));

ALTER TABLE "public"."users" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "visitor_select" ON "public"."announcements" FOR SELECT USING ((("status" = 'active'::"text") OR ("user_id" = "auth"."uid"()) OR "public"."is_admin"()));

ALTER TABLE "public"."wilayas" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wilayas_select_all" ON "public"."wilayas" FOR SELECT USING (true);

ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";

ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."messages";

ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."notifications";

GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";

GRANT ALL ON FUNCTION "public"."check_reservation_within_stock"() TO "anon";
GRANT ALL ON FUNCTION "public"."check_reservation_within_stock"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_reservation_within_stock"() TO "service_role";

GRANT ALL ON FUNCTION "public"."expire_stale_announcements"() TO "anon";
GRANT ALL ON FUNCTION "public"."expire_stale_announcements"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."expire_stale_announcements"() TO "service_role";

GRANT ALL ON FUNCTION "public"."handle_announcement_quantity_update"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_announcement_quantity_update"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_announcement_quantity_update"() TO "service_role";

GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";

GRANT ALL ON FUNCTION "public"."is_admin"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_admin"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_admin"() TO "service_role";

GRANT ALL ON FUNCTION "public"."lock_announcement_owner"() TO "anon";
GRANT ALL ON FUNCTION "public"."lock_announcement_owner"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."lock_announcement_owner"() TO "service_role";

GRANT ALL ON FUNCTION "public"."lock_conversation_parties"() TO "anon";
GRANT ALL ON FUNCTION "public"."lock_conversation_parties"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."lock_conversation_parties"() TO "service_role";

GRANT ALL ON FUNCTION "public"."lock_reservation_client"() TO "anon";
GRANT ALL ON FUNCTION "public"."lock_reservation_client"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."lock_reservation_client"() TO "service_role";

GRANT ALL ON FUNCTION "public"."lock_reservation_conversation"() TO "anon";
GRANT ALL ON FUNCTION "public"."lock_reservation_conversation"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."lock_reservation_conversation"() TO "service_role";

GRANT ALL ON FUNCTION "public"."log_admin_action"() TO "anon";
GRANT ALL ON FUNCTION "public"."log_admin_action"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_admin_action"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."mark_conversation_read"("p_conversation_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."mark_conversation_read"("p_conversation_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."mark_conversation_read"("p_conversation_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."mark_conversation_read"("p_conversation_id" "uuid") TO "service_role";

GRANT ALL ON FUNCTION "public"."notify_new_conversation"() TO "anon";
GRANT ALL ON FUNCTION "public"."notify_new_conversation"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_new_conversation"() TO "service_role";

GRANT ALL ON FUNCTION "public"."notify_new_message"() TO "anon";
GRANT ALL ON FUNCTION "public"."notify_new_message"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_new_message"() TO "service_role";

GRANT ALL ON FUNCTION "public"."notify_reservation_status"() TO "anon";
GRANT ALL ON FUNCTION "public"."notify_reservation_status"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_reservation_status"() TO "service_role";

GRANT ALL ON FUNCTION "public"."prevent_role_escalation"() TO "anon";
GRANT ALL ON FUNCTION "public"."prevent_role_escalation"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."prevent_role_escalation"() TO "service_role";

GRANT ALL ON FUNCTION "public"."recalc_announcement_remaining"("p_announcement_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."recalc_announcement_remaining"("p_announcement_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."recalc_announcement_remaining"("p_announcement_id" "uuid") TO "service_role";

GRANT ALL ON FUNCTION "public"."reservations_after_change"() TO "anon";
GRANT ALL ON FUNCTION "public"."reservations_after_change"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."reservations_after_change"() TO "service_role";

GRANT ALL ON FUNCTION "public"."set_initial_remaining_quantity"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_initial_remaining_quantity"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_initial_remaining_quantity"() TO "service_role";

GRANT ALL ON FUNCTION "public"."set_reservation_client_id"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_reservation_client_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_reservation_client_id"() TO "service_role";

GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "service_role";

GRANT ALL ON TABLE "public"."messages" TO "anon";
GRANT ALL ON TABLE "public"."messages" TO "authenticated";
GRANT ALL ON TABLE "public"."messages" TO "service_role";

REVOKE ALL ON FUNCTION "public"."share_phone_number"("p_conversation_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."share_phone_number"("p_conversation_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."share_phone_number"("p_conversation_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."share_phone_number"("p_conversation_id" "uuid") TO "service_role";

GRANT ALL ON FUNCTION "public"."update_conversation_last_message"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_conversation_last_message"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_conversation_last_message"() TO "service_role";

GRANT ALL ON FUNCTION "public"."validate_wilaya"() TO "anon";
GRANT ALL ON FUNCTION "public"."validate_wilaya"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."validate_wilaya"() TO "service_role";

GRANT ALL ON TABLE "public"."admin_actions" TO "anon";
GRANT ALL ON TABLE "public"."admin_actions" TO "authenticated";
GRANT ALL ON TABLE "public"."admin_actions" TO "service_role";

GRANT ALL ON TABLE "public"."announcements" TO "anon";
GRANT ALL ON TABLE "public"."announcements" TO "authenticated";
GRANT ALL ON TABLE "public"."announcements" TO "service_role";

GRANT ALL ON TABLE "public"."conversations" TO "anon";
GRANT ALL ON TABLE "public"."conversations" TO "authenticated";
GRANT ALL ON TABLE "public"."conversations" TO "service_role";

GRANT ALL ON TABLE "public"."notifications" TO "anon";
GRANT ALL ON TABLE "public"."notifications" TO "authenticated";
GRANT ALL ON TABLE "public"."notifications" TO "service_role";

GRANT ALL ON TABLE "public"."products" TO "anon";
GRANT ALL ON TABLE "public"."products" TO "authenticated";
GRANT ALL ON TABLE "public"."products" TO "service_role";

GRANT ALL ON TABLE "public"."reports" TO "anon";
GRANT ALL ON TABLE "public"."reports" TO "authenticated";
GRANT ALL ON TABLE "public"."reports" TO "service_role";

GRANT ALL ON TABLE "public"."reservations" TO "anon";
GRANT ALL ON TABLE "public"."reservations" TO "authenticated";
GRANT ALL ON TABLE "public"."reservations" TO "service_role";

GRANT ALL ON TABLE "public"."reviews" TO "anon";
GRANT ALL ON TABLE "public"."reviews" TO "authenticated";
GRANT ALL ON TABLE "public"."reviews" TO "service_role";

GRANT ALL ON TABLE "public"."users" TO "anon";
GRANT ALL ON TABLE "public"."users" TO "authenticated";
GRANT ALL ON TABLE "public"."users" TO "service_role";

GRANT ALL ON TABLE "public"."user_public_profile" TO "anon";
GRANT ALL ON TABLE "public"."user_public_profile" TO "authenticated";
GRANT ALL ON TABLE "public"."user_public_profile" TO "service_role";

GRANT ALL ON TABLE "public"."wilayas" TO "anon";
GRANT ALL ON TABLE "public"."wilayas" TO "authenticated";
GRANT ALL ON TABLE "public"."wilayas" TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";

-- The dump above leaves the session without a search_path; put it back.
reset search_path;

-- Not part of a public-schema dump: sign-up trigger, storage bucket, wilayas.
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into storage.buckets (id, name, public)
values ('products', 'products', true)
on conflict (id) do nothing;

insert into public.wilayas (code, name) values
  (1, 'Adrar'), (2, 'Chlef'), (3, 'Laghouat'), (4, 'Oum El Bouaghi'), (5, 'Batna'),
  (6, 'Béjaïa'), (7, 'Biskra'), (8, 'Béchar'), (9, 'Blida'), (10, 'Bouira'),
  (11, 'Tamanrasset'), (12, 'Tébessa'), (13, 'Tlemcen'), (14, 'Tiaret'), (15, 'Tizi Ouzou'),
  (16, 'Alger'), (17, 'Djelfa'), (18, 'Jijel'), (19, 'Sétif'), (20, 'Saïda'),
  (21, 'Skikda'), (22, 'Sidi Bel Abbès'), (23, 'Annaba'), (24, 'Guelma'), (25, 'Constantine'),
  (26, 'Médéa'), (27, 'Mostaganem'), (28, 'M''Sila'), (29, 'Mascara'), (30, 'Ouargla'),
  (31, 'Oran'), (32, 'El Bayadh'), (33, 'Illizi'), (34, 'Bordj Bou Arréridj'), (35, 'Boumerdès'),
  (36, 'El Tarf'), (37, 'Tindouf'), (38, 'Tissemsilt'), (39, 'El Oued'), (40, 'Khenchela'),
  (41, 'Souk Ahras'), (42, 'Tipaza'), (43, 'Mila'), (44, 'Aïn Defla'), (45, 'Naâma'),
  (46, 'Aïn Témouchent'), (47, 'Ghardaïa'), (48, 'Relizane'), (49, 'Timimoun'), (50, 'Bordj Badji Mokhtar'),
  (51, 'Ouled Djellal'), (52, 'Béni Abbès'), (53, 'In Salah'), (54, 'In Guezzam'), (55, 'Touggourt'),
  (56, 'Djanet'), (57, 'El M''Ghair'), (58, 'El Meniaa')
on conflict (code) do nothing;
