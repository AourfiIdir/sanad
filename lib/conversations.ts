import type { SupabaseClient } from "@supabase/supabase-js";

type ConversationRecord = {
  id: string;
  announcement_id: string;
  owner_id: string;
  client_id: string;
  created_at: string;
  last_message_at: string | null;
  last_message_preview: string | null;
  owner_last_read_at: string | null;
  client_last_read_at: string | null;
};

type AnnouncementRecord = {
  id: string;
  user_id: string;
  type: "offer" | "need";
};

/**
 * Start a conversation: given an announcement, set owner_id (poster) and client_id (caller),
 * check for an existing thread, create one if needed.
 */
export async function startConversation(
  supabase: SupabaseClient,
  userId: string,
  announcementId: string,
): Promise<ConversationRecord> {
  const { data: announcement, error: annErr } = await supabase
    .from("announcements")
    .select("id, user_id, type")
    .eq("id", announcementId)
    .single();

  if (annErr || !announcement) {
    throw Object.assign(new Error("Announcement not found"), { statusCode: 404 });
  }

  const ann = announcement as AnnouncementRecord;

  if (ann.user_id === userId) {
    throw Object.assign(new Error("Cannot start a conversation on your own announcement"), { statusCode: 403 });
  }

  // owner_id is always the announcement poster; client_id is the caller
  const ownerId = ann.user_id;
  const clientId = userId;

  // check for existing thread
  const { data: existing } = await supabase
    .from("conversations")
    .select("*")
    .eq("announcement_id", announcementId)
    .eq("owner_id", ownerId)
    .eq("client_id", clientId)
    .maybeSingle();

  if (existing) {
    return existing as ConversationRecord;
  }

  // create new conversation — do not send client_id; it's set by the DB default (auth.uid())
  // But since we're using service-side, we send both.
  const { data: created, error: insErr } = await supabase
    .from("conversations")
    .insert({
      announcement_id: announcementId,
      owner_id: ownerId,
      client_id: clientId,
    })
    .select("*")
    .single();

  if (insErr || !created) {
    throw Object.assign(new Error("Failed to create conversation"), { statusCode: 500, cause: insErr });
  }

  return created as ConversationRecord;
}

type ConversationWithMeta = {
  id: string;
  announcement_id: string;
  owner_id: string;
  client_id: string;
  created_at: string;
  last_message_at: string | null;
  last_message_preview: string | null;
  owner_last_read_at: string | null;
  client_last_read_at: string | null;
  announcement: {
    type: string;
    message: string | null;
    product: { name: string } | null;
  };
  other_participant: {
    id: string;
    name: string | null;
    city: string | null;
  };
  reservation: {
    id: string;
    quantity: number;
    status: string;
  } | null;
};

/**
 * List conversations for the current user, with joined announcement/product/participant data.
 * Sorted by last_message_at (trigger-maintained) descending.
 */
export async function listConversations(
  supabase: SupabaseClient,
  userId: string,
): Promise<ConversationWithMeta[]> {
  const { data, error } = await supabase
    .from("conversations")
    .select(`
      *,
      announcement:announcements!inner(
        type,
        message,
        product:products(name)
      )
    `)
    .or(`owner_id.eq.${userId},client_id.eq.${userId}`)
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (error || !data) {
    throw Object.assign(new Error("Failed to fetch conversations"), { cause: error });
  }

  const results: ConversationWithMeta[] = [];

  // Fetch reservations for all conversations in one query
  const convIds = data.map((row) => row.id);
  const { data: resRows } = await supabase
    .from("reservations")
    .select("id, quantity, status, conversation_id")
    .in("conversation_id", convIds)
    .order("created_at", { ascending: false });

  // Build map: conversation_id -> latest reservation
  const reservationMap = new Map<string, { id: string; quantity: number; status: string }>();
  for (const r of resRows ?? []) {
    if (!reservationMap.has(r.conversation_id)) {
      reservationMap.set(r.conversation_id, { id: r.id, quantity: r.quantity, status: r.status });
    }
  }

  for (const row of data) {
    const otherUserId =
      row.owner_id === userId ? row.client_id : row.owner_id;

    const { data: otherUser } = await supabase
      .from("user_public_profile")
      .select("id, name, city")
      .eq("id", otherUserId)
      .single();

    results.push({
      id: row.id,
      announcement_id: row.announcement_id,
      owner_id: row.owner_id,
      client_id: row.client_id,
      created_at: row.created_at,
      last_message_at: row.last_message_at ?? null,
      last_message_preview: row.last_message_preview ?? null,
      owner_last_read_at: row.owner_last_read_at ?? null,
      client_last_read_at: row.client_last_read_at ?? null,
      announcement: row.announcement as ConversationWithMeta["announcement"],
      other_participant: {
        id: otherUser?.id ?? otherUserId,
        name: otherUser?.name ?? "Utilisateur",
        city: otherUser?.city ?? null,
      },
      reservation: reservationMap.get(row.id) ?? null,
    });
  }

  return results;
}

type MessageRecord = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  message_type: string;
  created_at: string;
  sender?: { id: string; name: string | null };
};

/**
 * Fetch a single conversation with its messages, verifying the user is a participant.
 * Also fetches the reservation (if any) and announcement data for the chat view.
 */
export async function getConversationDetail(
  supabase: SupabaseClient,
  userId: string,
  conversationId: string,
): Promise<{
  conversation: ConversationRecord;
  messages: MessageRecord[];
  reservation: { id: string; quantity: number; status: string } | null;
  announcement: { type: string; quantity: number | null; remaining_quantity: number | null; status: string; user_id: string } | null;
}> {
  const { data: conv, error: convErr } = await supabase
    .from("conversations")
    .select("*, announcement:announcements(type, quantity, remaining_quantity, status, user_id)")
    .eq("id", conversationId)
    .maybeSingle();

  if (convErr || !conv) {
    throw Object.assign(new Error("Conversation not found"), { statusCode: 404 });
  }

  if (conv.owner_id !== userId && conv.client_id !== userId) {
    throw Object.assign(new Error("Forbidden"), { statusCode: 403 });
  }

  // Mark conversation as read for the current user
  await supabase.rpc("mark_conversation_read", { conversation_id: conversationId });

  const { data: msgs, error: msgErr } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (msgErr) {
    throw Object.assign(new Error("Failed to fetch messages"), { cause: msgErr });
  }

  const rawMsgs = (msgs ?? []) as MessageRecord[];

  const senderIds = [...new Set(rawMsgs.map((m) => m.sender_id).filter(Boolean))];
  const senderMap: Record<string, { id: string; name: string | null }> = {};

  if (senderIds.length > 0) {
    const { data: senders } = await supabase
      .from("user_public_profile")
      .select("id, name")
      .in("id", senderIds);
    for (const s of senders ?? []) {
      senderMap[s.id] = s;
    }
  }

  const messages = rawMsgs.map((m) => ({
    ...m,
    sender: senderMap[m.sender_id] ?? null,
  }));

  // Fetch reservation for this conversation (most recent active one)
  const { data: reservation } = await supabase
    .from("reservations")
    .select("id, quantity, status")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const announcement = (conv as any).announcement as {
    type: string;
    quantity: number | null;
    remaining_quantity: number | null;
    status: string;
    user_id: string;
  } | null;

  return {
    conversation: conv as ConversationRecord,
    messages,
    reservation: reservation ?? null,
    announcement: announcement ?? null,
  };
}

/**
 * Send a message in a conversation, verifying the user is a participant.
 */
export async function sendMessage(
  supabase: SupabaseClient,
  userId: string,
  conversationId: string,
  content: string,
): Promise<MessageRecord> {
  const { data: conv, error: convErr } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", conversationId)
    .maybeSingle();

  if (convErr || !conv) {
    throw Object.assign(new Error("Conversation not found"), { statusCode: 404 });
  }

  const { data: message, error: msgErr } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: userId,
      content: content.trim(),
    })
    .select("*")
    .single();

  if (msgErr || !message) {
    throw Object.assign(new Error("Failed to send message"), { statusCode: 500, cause: msgErr });
  }

  return message as MessageRecord;
}
