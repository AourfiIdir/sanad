import Link from "next/link";

export type AnnouncementPreview = {
  id: string;
  type: "offer" | "need";
  quantity: number | string | null;
  remaining_quantity: number | null;
  status: string;
  wilaya: string | null;
  daira: string | null;
  travel_date: string | null;
  message: string | null;
  created_at: string;
  product: {
    id: string;
    name: string;
    photo_path?: string | null;
    imageUrl?: string | null;
    category: string | null;
  } | null;
  user: {
    id: string;
    name: string;
    city: string | null;
  } | null;
};

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" }).format(date);
}

function describeQuantity({ type, quantity, remaining_quantity: remaining }: AnnouncementPreview) {
  if (remaining === 0) {
    return "Entièrement réservé";
  }

  if (remaining == null || quantity == null) {
    return "Quantité à préciser";
  }

  const plural = remaining > 1 ? "s" : "";

  return type === "need"
    ? `${remaining} unité${plural} recherchée${plural}`
    : `${remaining} sur ${quantity} disponible${plural}`;
}

export function AnnouncementCard({ announcement }: { announcement: AnnouncementPreview }) {
  const isNeed = announcement.type === "need";
  const isFull = announcement.remaining_quantity === 0;

  return (
    <article className="h-full">
      <Link
        className="group flex h-full flex-col rounded-xl border border-outline-variant/60 bg-surface p-5 transition-[border-color,box-shadow] hover:border-primary hover:shadow-[0_8px_24px_rgba(11,95,92,0.10)]"
        href={`/announcements/${announcement.id}`}
      >
        <div className="flex items-center justify-between gap-3 text-sm">
          <span
            className={`rounded-md px-2.5 py-1 font-semibold ${
              isNeed ? "bg-hope-urgent-container text-hope-urgent" : "bg-hope-verified-container text-hope-verified"
            }`}
          >
            {isNeed ? "Demande" : "Offre"}
          </span>
          {announcement.travel_date && (
            <span className="text-on-surface-variant">
              {isNeed ? "Avant le" : "Voyage le"} {formatDate(announcement.travel_date)}
            </span>
          )}
        </div>

        <h3 className="mt-4 text-xl font-bold text-on-surface">{announcement.product?.name ?? "Fortimel"}</h3>

        <ul className="mb-5 mt-3 space-y-2 text-[15px] text-on-surface-variant">
          <li className="flex items-center gap-2">
            <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-primary">location_on</span>
            {announcement.wilaya ?? "Wilaya à préciser"}
            {announcement.daira ? `, ${announcement.daira}` : ""}
          </li>
          <li className={`flex items-center gap-2 ${isFull ? "font-semibold text-on-surface" : ""}`}>
            <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-primary">inventory_2</span>
            {describeQuantity(announcement)}
          </li>
        </ul>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-outline-variant/60 pt-4 text-sm">
          <span className="truncate text-on-surface-variant">{announcement.user?.name ?? "Anonyme"}</span>
          <span className="shrink-0 font-semibold text-primary group-hover:underline">Voir l&apos;annonce</span>
        </div>
      </Link>
    </article>
  );
}
