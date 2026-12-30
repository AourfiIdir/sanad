import { cookies } from "next/headers";
import { Suspense } from "react";
import { AnnouncementsBrowser, type AnnouncementPreview } from "@/components/announcements-browser";
import { createClient } from "@/utils/supabase/server";
import { resolveProductImageSrc } from "@/lib/product-images";


type AnnouncementSearchParams = {
  wilaya?: string | string[];
  type?: string | string[];
};

type AnnouncementsPageProps = {
  searchParams?: AnnouncementSearchParams | Promise<AnnouncementSearchParams>;
};

function AnnouncementsPageSkeleton() {
  return (
    <div className="min-h-screen">
      <div className="h-16 border-b border-outline-variant/60 bg-surface md:h-[72px]" />
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-6 md:px-6 xl:flex-row xl:px-8 xl:py-8">
        <div className="hidden h-[560px] w-72 shrink-0 animate-pulse rounded-xl bg-surface-container-high xl:block" />
        <div className="flex-1">
          <div className="h-10 w-64 animate-pulse rounded-lg bg-surface-container-high" />
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-60 animate-pulse rounded-xl border border-outline-variant/60 bg-surface" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function normalizeSearchParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function AnnouncementsPageContent({ searchParams }: AnnouncementsPageProps) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const resolvedSearchParams = searchParams ? await searchParams : {};

  const { data: { user } } = await supabase.auth.getUser();

  const { data: announcements, error } = await supabase
    .from('announcements')
    .select(`
      *,
      product:products(*)
    `)
    .not('status', 'in', '(cancelled,expired)')
    .order('created_at', { ascending: false });

  if (error) {
    console.error("Failed to load announcements page:", error);
  }

  const raw = (announcements ?? []) as (Omit<AnnouncementPreview, "user"> & { user_id: string; remaining_quantity: number | null; status: string })[];

  // fetch users separately (avoids dependency on FK relationships for joins)
  const userIds = [...new Set(raw.map((a) => a.user_id).filter(Boolean))];
  const userMap: Record<string, { id: string; name: string; city: string | null }> = {};

  if (userIds.length > 0) {
    const { data: users } = await supabase
      .from("user_public_profile")
      .select("id, name, city")
      .in("id", userIds);
    for (const u of users ?? []) {
      userMap[u.id] = u;
    }
  }

  const enriched = raw.map((a) => ({
    ...a,
    product: a.product
      ? {
          ...a.product,
          imageUrl: (() => {
            const imageSrc = resolveProductImageSrc(a.product);

            if (!imageSrc) {
              return null;
            }

            if (typeof imageSrc === "string") {
              return imageSrc;
            }

            return supabase.storage.from(imageSrc.bucket).getPublicUrl(imageSrc.path).data.publicUrl;
          })(),
        }
      : null,
    user: userMap[a.user_id] ?? null,
  })) as AnnouncementPreview[];

  return (
    <AnnouncementsBrowser
      announcements={enriched}
      initialTab={normalizeSearchParam(resolvedSearchParams.type) === "need" ? "need" : normalizeSearchParam(resolvedSearchParams.type) === "offer" ? "offer" : "all"}
      initialWilaya={normalizeSearchParam(resolvedSearchParams.wilaya) ?? ""}
      user={user}
    />
  );
}

export default function AnnouncementsPage(props: AnnouncementsPageProps) {
  return (
    <Suspense fallback={<AnnouncementsPageSkeleton />}>
      <AnnouncementsPageContent {...props} />
    </Suspense>
  );
}