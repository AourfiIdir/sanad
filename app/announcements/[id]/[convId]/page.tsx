import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import Chat from "@/components/chat";

export default async function ConversationPage({ params }: { params: Promise<{ id: string; convId: string }> | { id: string; convId: string } }) {
    const { id, convId } = await params;
    const cookieStore = await cookies();
    const supabase = createClient(cookieStore);

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        notFound();
    }

    const { data: conv, error: convErr } = await supabase
        .from("conversations")
        .select("*, announcement:announcements(type, message, product:products(name))")
        .eq("id", convId)
        .maybeSingle();

    if (convErr || !conv) {
        notFound();
    }

    if (conv.announcement_id !== id) {
        notFound();
    }

    if (conv.patient_id !== user.id && conv.volunteer_id !== user.id) {
        notFound();
    }

    const otherUserId = conv.patient_id === user.id ? conv.volunteer_id : conv.patient_id;

    const { data: otherUser } = await supabase
        .from("user_public_profile")
        .select("name")
        .eq("id", otherUserId)
        .single();

    const otherName = otherUser?.name ?? "Utilisateur";

    const announcement = conv.announcement as {
        type: string;
        message: string | null;
        product: { name: string } | null;
    };

    return (
        <main className="bg-background text-on-background">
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
                        <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/messages">
                            Messages
                        </Link>
                    </nav>
                    <div className="flex items-center gap-2">
                        <Link className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary transition hover:opacity-90" href="/publish">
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
                    </div>

                    <Chat conversationId={convId} currentUserId={user.id} otherUserName={otherName} />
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
        </main>
    );
}
