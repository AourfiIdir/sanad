import { ReportButton } from "@/components/report-button";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { MobileNav } from "@/components/mobile-nav";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import Chat from "@/components/chat";

export default async function MessagesThreadPage({ params }: { params: Promise<{ convId: string }> }) {
  const { convId } = await params;
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    notFound();
  }

  const { data: conv, error: convErr } = await supabase
    .from("conversations")
    .select("*, announcement:announcements(type, message, quantity, remaining_quantity, status, product:products(name))")
    .eq("id", convId)
    .maybeSingle();

  if (convErr || !conv) {
    notFound();
  }

  if (conv.owner_id !== user.id && conv.client_id !== user.id) {
    notFound();
  }

  const otherUserId = conv.owner_id === user.id ? conv.client_id : conv.owner_id;
  const isOwner = conv.owner_id === user.id;

  const { data: otherUser } = await supabase
    .from("user_public_profile")
    .select("name, city")
    .eq("id", otherUserId)
    .maybeSingle();

  const otherName = otherUser?.name ?? "Utilisateur";
  const otherCity = otherUser?.city ?? null;

  const announcement = conv.announcement as {
    type: string;
    message: string | null;
    quantity: number | null;
    remaining_quantity: number | null;
    status: string | null;
    product: { name: string } | null;
  };

  // Show error page if announcement is cancelled/expired
  if (announcement.status === "cancelled" || announcement.status === "expired") {
    return (
      <main className="flex min-h-screen flex-col pb-16 lg:pb-0">
        <SiteHeader user={user} />
        <div className="mx-auto w-full flex max-w-[1280px] flex-col items-center justify-center px-4 py-20 text-center">
          <span className="material-symbols-outlined mb-4 text-5xl text-outline">error</span>
          <p className="text-lg font-semibold text-on-surface">Annonce indisponible</p>
          <p className="mt-2 max-w-md text-on-surface-variant">
            Cette annonce a été supprimée ou n&apos;est plus disponible. La conversation n&apos;est plus accessible.
          </p>
          <Link className="mt-6 rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary" href="/messages">
            Retour aux messages
          </Link>
        </div>
        <SiteFooter />
        <MobileNav user={user} />
      </main>
    );
  }

  // Fetch reservation for this conversation
  const { data: reservation } = await supabase
    .from("reservations")
    .select("id, quantity, status")
    .eq("conversation_id", convId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return (
    <main className="flex min-h-screen flex-col pb-16 lg:pb-0">
      <SiteHeader user={user} />

      <div className="mx-auto w-full max-w-[1280px] px-4 py-6 md:px-6 xl:px-8">
        <div className="mb-4">
          <Link className="inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface-variant transition-colors hover:text-primary" href="/messages">
            <span className="material-symbols-outlined text-lg">arrow_back</span>
            Toutes les conversations
          </Link>
        </div>

        <div className="mx-auto max-w-2xl">
          <div className="mb-6">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-base font-bold text-primary">
                {getInitials(otherName)}
              </div>
              <div>
                <h1 className="text-xl font-semibold text-on-surface">{otherName}</h1>
                {otherCity && (
                  <p className="text-sm text-on-surface-variant">{otherCity}</p>
                )}
              </div>
              <div className="ml-auto">
                <ReportButton conversationId={convId} signedIn />
              </div>
            </div>

            <div className="mt-3 rounded-lg bg-surface-container-low px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-on-surface-variant">
                {announcement.type === "need" ? "Demande" : "Offre"}
              </p>
              <p className="text-sm font-semibold text-on-surface">
                {announcement.product?.name ?? "Annonce"}
              </p>
              {announcement.message && (
                <p className="mt-1 text-xs text-on-surface-variant line-clamp-1">
                  {announcement.message}
                </p>
              )}
              {announcement.remaining_quantity != null && announcement.quantity != null && (
                <p className="mt-1 text-xs text-on-surface-variant">
                  Stock : {announcement.remaining_quantity} / {announcement.quantity} disponible{(announcement.remaining_quantity ?? 0) > 1 ? "s" : ""}
                </p>
              )}
            </div>
          </div>

          <Chat
            conversationId={convId}
            currentUserId={user.id}
            otherUserName={otherName}
            announcementType={announcement.type as "offer" | "need"}
            totalQuantity={announcement.quantity}
            remainingQuantity={announcement.remaining_quantity}
            announcementStatus={announcement.status}
            isOwner={isOwner}
            existingReservation={reservation}
          />
        </div>
      </div>
      <SiteFooter />
      <MobileNav user={user} />
    </main>
  );
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 2);
}
