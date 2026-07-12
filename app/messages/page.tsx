import { cookies } from "next/headers";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { listConversations } from "@/lib/conversations";
import { MobileNav } from "@/components/mobile-nav";

function formatRelativeTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const diffMinutes = Math.max(1, Math.round((Date.now() - date.getTime()) / 60000));
  if (diffMinutes < 60) return `Il y a ${diffMinutes} min`;
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `Il y a ${diffHours}h`;
  const diffDays = Math.round(diffHours / 24);
  return `Il y a ${diffDays}j`;
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function truncate(text: string, max: number) {
  if (text.length <= max) return text;
  return text.slice(0, max).trimEnd() + "…";
}

export default async function MessagesPage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <main className="bg-background text-on-background pb-20 md:pb-0">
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
            </nav>
            <Link className="hidden rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary transition hover:opacity-90 md:inline-flex" href="/">
              Retour
            </Link>
          </div>
        </header>
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-center px-4 py-20 text-center">
          <span className="material-symbols-outlined mb-4 text-5xl text-outline">chat</span>
          <p className="text-lg text-on-surface-variant">Connectez-vous pour voir vos messages.</p>
          <Link className="mt-4 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary" href="/">
            Retour à l&apos;accueil
          </Link>
        </div>
        <MobileNav user={null} />
      </main>
    );
  }

  let conversations: Awaited<ReturnType<typeof listConversations>> = [];
  let fetchError: string | null = null;

  try {
    conversations = await listConversations(supabase, user.id);
  } catch (err) {
    fetchError = err instanceof Error ? err.message : "Erreur lors du chargement des messages.";
  }

  return (
    <main className="bg-background text-on-background pb-20 md:pb-0">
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

      <div className="mx-auto max-w-[1280px] px-4 py-8 md:px-6 xl:px-8">
        <div className="mb-6">
          <h1 className="text-3xl font-semibold text-primary md:text-[32px] md:leading-10">Messages</h1>
          <p className="mt-1 text-base text-on-surface-variant md:text-lg">Toutes vos conversations d&apos;entraide.</p>
        </div>

        {fetchError ? (
          <div className="rounded-xl border border-dashed border-error/30 bg-error-container/20 px-6 py-12 text-center">
            <span className="material-symbols-outlined mb-2 text-3xl text-error">error</span>
            <p className="text-error">{fetchError}</p>
          </div>
        ) : conversations.length > 0 ? (
          <div className="space-y-3">
            {conversations.map((conv) => {
              const announcementLabel =
                conv.announcement.type === "need" ? "Demande" : "Offre";
              const previewText =
                conv.last_message_preview
                  ? truncate(conv.last_message_preview, 80)
                  : null;

              return (
                <Link
                  key={conv.id}
                  href={`/messages/${conv.id}`}
                  className="group flex items-center gap-4 rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-4 transition hover:shadow-md md:p-5"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary md:h-14 md:w-14 md:text-lg">
                    {getInitials(conv.other_participant.name ?? "?")}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="truncate text-base font-semibold text-on-surface md:text-lg">
                        {conv.other_participant.name ?? "Utilisateur"}
                      </h3>
                      {conv.last_message_at && (
                        <span className="shrink-0 text-xs text-on-surface-variant">
                          {formatRelativeTime(conv.last_message_at)}
                        </span>
                      )}
                    </div>

                    <p className="mt-0.5 text-sm text-on-surface-variant">
                      {conv.announcement.product?.name ?? "Annonce"} · {announcementLabel}
                    </p>

                    {previewText && (
                      <p className="mt-1 truncate text-sm text-outline">
                        {previewText}
                      </p>
                    )}
                  </div>

                  <span className="material-symbols-outlined shrink-0 text-on-surface-variant group-hover:text-primary">
                    chevron_right
                  </span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-outline-variant/40 bg-surface-container-lowest px-6 py-16 text-center">
            <span className="material-symbols-outlined mb-3 block text-5xl text-outline">chat</span>
            <p className="text-lg font-semibold text-primary">Aucune conversation pour le moment</p>
            <p className="mx-auto mt-2 max-w-md text-base text-on-surface-variant">
              Les conversations apparaîtront ici lorsque vous contacterez un membre ou que quelqu&apos;un vous contactera à propos d&apos;une annonce.
            </p>
            <Link className="mt-6 inline-flex rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition hover:opacity-90" href="/announcements">
              Voir les annonces
            </Link>
          </div>
        )}
      </div>
      <MobileNav user={user} />
    </main>
  );
}
