import { cookies } from "next/headers";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { MobileNav } from "@/components/mobile-nav";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default async function MyDemandsPage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return <SignInPrompt title="Connectez-vous pour voir vos demandes" />;
  }

  // Fetch conversations where user is the client, with reservation + announcement data
  const { data: convs } = await supabase
    .from("conversations")
    .select(`
      id,
      announcement_id,
      owner_id,
      announcement:announcements(
        type,
        status,
        product:products(name)
      )
    `)
    .eq("client_id", user.id)
    .order("created_at", { ascending: false });

  const conversations = (convs ?? []).filter(
    (c) => {
      const ann = Array.isArray(c.announcement) ? c.announcement[0] : c.announcement;
      return ann?.type === "offer";
    }
  );

  // Fetch reservations for these conversations
  const convIds = conversations.map((c) => c.id);
  const { data: resRows } = convIds.length > 0
    ? await supabase
        .from("reservations")
        .select("id, quantity, status, created_at, conversation_id")
        .in("conversation_id", convIds)
        .order("created_at", { ascending: false })
    : { data: null };

  // Fetch owner names
  const ownerIds = [...new Set(conversations.map((c) => c.owner_id))];
  const { data: owners } = ownerIds.length > 0
    ? await supabase
        .from("user_public_profile")
        .select("id, name")
        .in("id", ownerIds)
    : { data: null };
  const ownerMap = new Map<string, string>(
    (owners ?? []).map((o: { id: string; name: string | null }) => [o.id, o.name ?? "Utilisateur"]),
  );

  // Build map: conversation_id -> reservations
  const reservationsByConv = new Map<string, Array<{
    id: string;
    quantity: number;
    status: string;
    created_at: string;
  }>>();
  for (const r of resRows ?? []) {
    const list = reservationsByConv.get(r.conversation_id) ?? [];
    list.push({ id: r.id, quantity: r.quantity, status: r.status, created_at: r.created_at });
    reservationsByConv.set(r.conversation_id, list);
  }

  // Merge into conversations
  type DemandItem = {
    id: string;
    ownerName: string;
    productName: string;
    announcementStatus: string;
    reservations: Array<{
      id: string;
      quantity: number;
      status: string;
      created_at: string;
    }>;
  };

  const demands: DemandItem[] = conversations.map((c) => {
    const rawAnn = Array.isArray(c.announcement) ? c.announcement[0] : c.announcement;
    const ann = rawAnn as { type: string; status: string; product: { name: string } | { name: string }[] | null } | null;
    // supabase-js types to-one embeds as arrays, but at runtime it returns an object
    const product = Array.isArray(ann?.product) ? ann.product[0] : ann?.product;
    return {
      id: c.id,
      ownerName: ownerMap.get(c.owner_id) ?? "Utilisateur",
      productName: product?.name ?? "Annonce",
      announcementStatus: ann?.status ?? "active",
      reservations: reservationsByConv.get(c.id) ?? [],
    };
  });

  const statusConfig: Record<string, { label: string; className: string }> = {
    pending: { label: "En attente", className: "bg-tertiary-container text-on-tertiary-container" },
    accepted: { label: "Acceptée", className: "bg-secondary-container text-on-secondary-container" },
    completed: { label: "Terminée", className: "bg-surface-container-high text-on-surface-variant" },
    cancelled: { label: "Annulée", className: "bg-error-container/40 text-on-error-container" },
  };

  return (
    <main className="flex min-h-screen flex-col pb-16 lg:pb-0">
      <SiteHeader user={user} />

      <div className="mx-auto w-full max-w-[1280px] px-4 py-8 md:px-6 xl:px-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight text-on-surface md:text-4xl">Mes demandes</h1>
          <p className="mt-1 text-base text-on-surface-variant md:text-lg">Les réservations que les donateurs ont faites pour vous.</p>
        </div>

        {demands.length === 0 ? (
          <div className="rounded-xl border border-solid border-outline-variant/60 bg-surface-container-lowest px-6 py-16 text-center">
            <span className="material-symbols-outlined mb-3 block text-5xl text-outline">shopping_bag</span>
            <p className="text-lg font-semibold text-on-surface">Aucune demande</p>
            <p className="mx-auto mt-2 max-w-md text-base text-on-surface-variant">
              Lorsque vous contactez un annonceur et qu&apos;il accepte de vous réserver des unités, elles apparaîtront ici.
            </p>
            <Link className="mt-6 inline-flex rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover" href="/announcements">
              Voir les annonces
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {demands.map((demand) => {
              const activeReservations = demand.reservations.filter((r) => r.status !== "cancelled");
              const latestReservation = demand.reservations[0];

              return (
                <div key={demand.id} className="overflow-hidden rounded-xl border border-outline-variant/60 bg-surface-container-lowest">
                  <div className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-hope-verified-container px-2.5 py-0.5 text-xs font-semibold text-hope-verified">
                            Offre
                          </span>
                          {latestReservation && (
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusConfig[latestReservation.status]?.className ?? "bg-surface-container-high text-on-surface-variant"}`}>
                              {statusConfig[latestReservation.status]?.label ?? latestReservation.status}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-2 text-lg font-bold text-on-surface">{demand.productName}</h3>
                        <p className="mt-1 text-sm text-on-surface-variant">
                          Offert par {demand.ownerName}
                        </p>
                      </div>
                    </div>

                    {activeReservations.length > 0 ? (
                      <div className="mt-4 space-y-2 border-t border-outline-variant/60 pt-3">
                        {activeReservations.map((r) => (
                          <div key={r.id} className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2 text-sm">
                            <div className="flex items-center gap-2">
                              <span className="material-symbols-outlined text-[16px] text-primary">inventory_2</span>
                              <span className="font-medium text-on-surface">
                                {r.quantity} unité{r.quantity > 1 ? "s" : ""} réservée{r.quantity > 1 ? "s" : ""}
                              </span>
                            </div>
                            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusConfig[r.status]?.className ?? "bg-surface-container-high text-on-surface-variant"}`}>
                              {statusConfig[r.status]?.label ?? r.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-3 border-t border-outline-variant/60 pt-3">
                        <p className="text-sm text-on-surface-variant">Aucune réservation active.</p>
                      </div>
                    )}

                    <div className="mt-3">
                      <Link
                        href={`/messages/${demand.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant px-3 py-1.5 text-sm font-medium text-on-surface-variant transition hover:bg-surface-container-high"
                      >
                        <span className="material-symbols-outlined text-[16px]">chat</span>
                        Voir la conversation
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <SiteFooter />
      <MobileNav user={user} />
    </main>
  );
}
