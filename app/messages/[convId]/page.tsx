import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { MobileNav } from "@/components/mobile-nav";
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
      <main className="bg-background text-on-background pt-28 md:pt-0">
        <header className="sticky top-0 z-50 border-b border-outline-variant/30 bg-surface/95 shadow-sm">
          <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 md:h-20 md:px-6 xl:px-8">
            <Link className="text-xl font-semibold tracking-tight text-primary md:text-2xl" href="/">
              L&apos;Escale Médicale
            </Link>
          </div>
        </header>
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-center px-4 py-20 text-center">
          <span className="material-symbols-outlined mb-4 text-5xl text-outline">error</span>
          <p className="text-lg font-semibold text-on-surface">Annonce indisponible</p>
          <p className="mt-2 max-w-md text-on-surface-variant">
            Cette annonce a été supprimée ou n&apos;est plus disponible. La conversation n&apos;est plus accessible.
          </p>
          <Link className="mt-6 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary" href="/messages">
            Retour aux messages
          </Link>
        </div>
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
    <main className="bg-background text-on-background pt-28 md:pt-0">
      <header className="sticky top-0 z-50 border-b border-outline-variant/30 bg-surface/95 shadow-sm">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 md:h-20 md:px-6 xl:px-8">
          <Link className="text-xl font-semibold tracking-tight text-primary md:text-2xl" href="/">
            L&apos;Escale Médicale
          </Link>
          <nav className="hidden items-center gap-8 md:flex">
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/">
              Accueil
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/announcements">
              Dons
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/my-announcements">
              Mes annonces
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/my-demands">
              Mes demandes
            </Link>
            <Link className="border-b-2 border-primary pb-1 text-sm font-semibold text-primary" href="/messages">
              Messages
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link className="hidden rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary transition hover:opacity-90 md:inline-flex" href="/publish">
              Publier
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1280px] px-4 py-6 md:px-6 xl:px-8">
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
                <h1 className="text-xl font-semibold text-primary">{otherName}</h1>
                {otherCity && (
                  <p className="text-sm text-on-surface-variant">{otherCity}</p>
                )}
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

      <footer className="border-t border-outline-variant bg-surface-container-highest">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-4 px-4 py-6 md:flex-row md:px-6 xl:px-8">
          <div className="flex flex-col items-center gap-2 md:items-start">
            <span className="text-xl font-bold text-primary">L&apos;Escale Médicale</span>
            <p className="text-sm text-on-surface-variant">© 2024 L&apos;Escale Médicale. Solidarité Fortimel Algérie.</p>
          </div>
          <div className="flex gap-4 text-sm">
            <Link className="transition-colors hover:text-secondary" href="/announcements">
              Retour aux annonces
            </Link>
            <Link className="transition-colors hover:text-secondary" href="/publish">
              Publier
            </Link>
          </div>
        </div>
      </footer>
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
