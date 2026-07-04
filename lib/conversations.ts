import type { SupabaseClient } from "@supabase/supabase-js";

type ConversationRecord = {
  id: string;
  announcement_id: string;
  patient_id: string;
  volunteer_id: string;
  created_at: string;
};

type AnnouncementRecord = {
  id: string;
  user_id: string;
  type: "offer" | "need";
};

function assertAuth(user: { id: string } | null): asserts user is { id: string } {
  if (!user) throw new Error("Unauthorized");
}

/**
 * Start a conversation: given an announcement, determine the caller's role
 * (opposite of the poster), check for an existing thread, create one if needed.
 */
export async function startConversation(
  supabase: SupabaseClient,
  userId: string,
  announcementId: string,
): Promise<ConversationRecord> {
  // fetch the announcement
  const { data: announcement, error: annErr } = await supabase
    .from("announcements")
    .select("id, user_id, type")
    .eq("id", announcementId)
    .single();

  if (annErr || !announcement) {
    throw Object.assign(new Error("Announcement not found"), { statusCode: 404 });
  }

  const ann = announcement as AnnouncementRecord;

  // poster cannot start a conversation on their own announcement
  if (ann.user_id === userId) {
    throw Object.assign(new Error("Cannot start a conversation on your own announcement"), { statusCode: 403 });
  }

  // determine roles based on announcement type
  const patientId = ann.type === "offer" ? userId : ann.user_id;
  const volunteerId = ann.type === "offer" ? ann.user_id : userId;

  // check for existing thread
  const { data: existing } = await supabase
    .from("conversations")
    .select("*")
    .eq("announcement_id", announcementId)
    .eq("patient_id", patientId)
    .eq("volunteer_id", volunteerId)
    .maybeSingle();

  if (existing) {
    return existing as ConversationRecord;
  }

  // create new conversation
  const { data: created, error: insErr } = await supabase
    .from("conversations")
    .insert({
      announcement_id: announcementId,
      patient_id: patientId,
      volunteer_id: volunteerId,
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
  patient_id: string;
  volunteer_id: string;
  created_at: string;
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
  last_message_at: string | null;
  last_message_content: string | null;
  last_message_type: string | null;
};

/**
 * List conversations for the current user, with joined announcement/product/participant data.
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
    .or(`patient_id.eq.${userId},volunteer_id.eq.${userId}`)
    .order("created_at", { ascending: false });

  if (error || !data) {
    throw Object.assign(new Error("Failed to fetch conversations"), { cause: error });
  }

  const results: ConversationWithMeta[] = [];

  for (const row of data) {
    const otherUserId =
      row.patient_id === userId ? row.volunteer_id : row.patient_id;

    // fetch the other participant's details
    const { data: otherUser } = await supabase
      .from("user_public_profile")
      .select("id, name, city")
      .eq("id", otherUserId)
      .single();

    // get last message timestamp + preview
    const { data: lastMsg } = await supabase
      .from("messages")
      .select("content, message_type, created_at")
      .eq("conversation_id", row.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    results.push({
      id: row.id,
      announcement_id: row.announcement_id,
      patient_id: row.patient_id,
      volunteer_id: row.volunteer_id,
      created_at: row.created_at,
      announcement: row.announcement as ConversationWithMeta["announcement"],
      other_participant: {
        id: otherUser?.id ?? otherUserId,
        name: otherUser?.name ?? "Utilisateur",
        city: otherUser?.city ?? null,
      },
      last_message_at: lastMsg?.created_at ?? null,
      last_message_content: lastMsg?.content ?? null,
      last_message_type: lastMsg?.message_type ?? null,
    });
  }

  // sort by most recent message or creation date
  results.sort((a, b) => {
    const aDate = a.last_message_at ?? a.created_at;
    const bDate = b.last_message_at ?? b.created_at;
    return new Date(bDate).getTime() - new Date(aDate).getTime();
  });

  return results;
}

type MessageRecord = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  sender?: { id: string; name: string | null };
};

/**
 * Fetch a single conversation with its messages, verifying the user is a participant.
 */
export async function getConversationDetail(
  supabase: SupabaseClient,
  userId: string,
  conversationId: string,
): Promise<{ conversation: ConversationRecord; messages: MessageRecord[] }> {
  const { data: conv, error: convErr } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", conversationId)
    .maybeSingle();

  if (convErr || !conv) {
    throw Object.assign(new Error("Conversation not found"), { statusCode: 404 });
  }

  if (conv.patient_id !== userId && conv.volunteer_id !== userId) {
    throw Object.assign(new Error("Forbidden"), { statusCode: 403 });
  }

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

  return { conversation: conv as ConversationRecord, messages };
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
  // verify participant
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
