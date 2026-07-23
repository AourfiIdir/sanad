import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { MobileNav } from "@/components/mobile-nav";
import Chat from "@/components/chat";

export default async function ConversationPage({ params }: { params: Promise<{ id: string; convId: string }> | { id: string; convId: string } }) {
    const { id, convId } = await params;
    const cookieStore = await cookies();
    const supabase = createClient(cookieStore);

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        return (
            <main className="bg-background text-on-background">
                <div className="mx-auto flex min-h-screen max-w-[1280px] flex-col items-center justify-center px-4 text-center">
                    <span className="material-symbols-outlined mb-4 text-5xl text-outline">lock</span>
                    <p className="text-on-surface-variant">Vous devez être connecté pour accéder à cette conversation.</p>
                    <Link className="mt-4 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary" href="/">
                        Retour à l&apos;accueil
                    </Link>
                </div>
            </main>
        );
    }

    const { data: conv, error: convErr } = await supabase
        .from("conversations")
        .select("id, announcement_id, owner_id, client_id")
        .eq("id", convId)
        .maybeSingle();

    if (convErr || !conv) {
        return (
            <main className="bg-background text-on-background">
                <div className="mx-auto flex min-h-screen max-w-[1280px] flex-col items-center justify-center px-4 text-center">
                    <span className="material-symbols-outlined mb-4 text-5xl text-outline">error</span>
                    <p className="text-on-surface-variant">Impossible de charger cette conversation.</p>
                    {convErr?.message && (
                        <p className="mt-2 text-xs text-on-surface-variant/80">Détail: {convErr.message}</p>
                    )}
                    <Link className="mt-4 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary" href="/messages">
                        Ouvrir mes messages
                    </Link>
                </div>
            </main>
        );
    }

    if (String(conv.announcement_id) !== String(id)) {
        redirect(`/announcements/${conv.announcement_id}/${convId}`);
    }

    if (conv.owner_id !== user.id && conv.client_id !== user.id) {
        return (
            <main className="bg-background text-on-background">
                <div className="mx-auto flex min-h-screen max-w-[1280px] flex-col items-center justify-center px-4 text-center">
                    <span className="material-symbols-outlined mb-4 text-5xl text-outline">block</span>
                    <p className="text-on-surface-variant">Vous n&apos;avez pas accès à cette conversation.</p>
                    <Link className="mt-4 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary" href="/messages">
                        Voir mes conversations
                    </Link>
                </div>
            </main>
        );
    }

    const otherUserId = conv.owner_id === user.id ? conv.client_id : conv.owner_id;
    const isOwner = conv.owner_id === user.id;

    const { data: otherUser } = await supabase
        .from("user_public_profile")
        .select("name")
        .eq("id", otherUserId)
        .single();

    const otherName = otherUser?.name ?? "Utilisateur";

    const { data: announcementRow, error: announcementErr } = await supabase
        .from("announcements")
        .select("type, message, quantity, remaining_quantity, status, product:products(name)")
        .eq("id", conv.announcement_id)
        .maybeSingle();

    if (announcementErr || !announcementRow) {
        return (
            <main className="bg-background text-on-background">
                <div className="mx-auto flex min-h-screen max-w-[1280px] flex-col items-center justify-center px-4 text-center">
                    <span className="material-symbols-outlined mb-4 text-5xl text-outline">error</span>
                    <p className="text-on-surface-variant">Impossible de charger l&apos;annonce liée à cette conversation.</p>
                    {announcementErr?.message && (
                        <p className="mt-2 text-xs text-on-surface-variant/80">Détail: {announcementErr.message}</p>
                    )}
                    <Link className="mt-4 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary" href="/messages">
                        Ouvrir mes messages
                    </Link>
                </div>
            </main>
        );
    }

    const normalizedProduct = Array.isArray(announcementRow.product)
        ? (announcementRow.product[0] ?? null)
        : (announcementRow.product ?? null);

    const announcement = {
        ...announcementRow,
        product: normalizedProduct,
    } as {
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
            <main className="bg-background text-on-background">
                <div className="mx-auto flex min-h-screen max-w-[1280px] flex-col items-center justify-center px-4 text-center">
                    <span className="material-symbols-outlined mb-4 text-5xl text-outline">error</span>
                    <p className="text-lg font-semibold text-on-surface">Annonce indisponible</p>
                    <p className="mt-2 max-w-md text-on-surface-variant">
                        Cette annonce a été supprimée ou n&apos;est plus disponible. La conversation n&apos;est plus accessible.
                    </p>
                    <Link className="mt-6 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary" href="/messages">
                        Retour aux messages
                    </Link>
                </div>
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
                        <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/messages">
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
                    <Link className="inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface-variant transition-colors hover:text-primary" href={`/announcements/${id}`}>
                        <span className="material-symbols-outlined text-lg">arrow_back</span>
                        Retour à l&apos;annonce
                    </Link>
                </div>

                <div className="mx-auto max-w-2xl">
                    <div className="mb-6">
                        <div className="mb-2 flex items-center gap-2">
                            <span className="inline-flex rounded-full bg-primary-container px-3 py-0.5 text-xs font-semibold text-on-primary-container">
                                {announcement.type === "need" ? "Demande" : "Offre"}
                            </span>
                            <span className="text-sm font-medium text-on-surface-variant">
                                {announcement.product?.name ?? "Annonce"}
                            </span>
                        </div>
                        <h1 className="text-xl font-semibold text-primary">Conversation avec {otherName}</h1>
                        {announcement.remaining_quantity != null && announcement.quantity != null && (
                            <p className="mt-1 text-sm text-on-surface-variant">
                                Stock : {announcement.remaining_quantity} / {announcement.quantity} disponible{(announcement.remaining_quantity ?? 0) > 1 ? "s" : ""}
                            </p>
                        )}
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
