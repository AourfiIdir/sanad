import { CONTACT_EMAIL } from "@/lib/contact";
import Link from "next/link";
import { BrandMark } from "@/components/brand";

const linkClass = "text-white/80 underline-offset-4 transition-colors hover:text-white hover:underline";

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-primary-deep text-white">
      <div className="mx-auto grid w-full max-w-[1280px] gap-10 px-4 py-12 md:grid-cols-[1.6fr_1fr_1fr] md:px-6 xl:px-8">
        <div className="max-w-md">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-9 w-9" />
            <span className="text-xl font-bold">Sanad</span>
          </div>
          <p className="mt-4 leading-7 text-white/80">
            Entraide bénévole et gratuite pour acheminer le Fortimel jusqu&apos;aux patients atteints de cancer en Algérie.
          </p>
        </div>

        <nav aria-label="Pied de page">
          <h2 className="font-semibold">Participer</h2>
          <ul className="mt-4 space-y-3">
            <li><Link className={linkClass} href="/announcements">Voir les annonces</Link></li>
            <li><Link className={linkClass} href="/publish?intent=need">Demander du Fortimel</Link></li>
            <li><Link className={linkClass} href="/publish?intent=offer">Proposer mon aide</Link></li>
          </ul>
        </nav>

        <div>
          <h2 className="font-semibold">Besoin d&apos;aide</h2>
          <ul className="mt-4 space-y-3">
            <li><Link className={linkClass} href="/#aide">Aide et sécurité</Link></li>
            <li><a className={linkClass} href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>
            <li><Link className={linkClass} href="/mentions-legales">Mentions légales</Link></li>
            <li><Link className={linkClass} href="/confidentialite">Confidentialité</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/15">
        <p className="mx-auto w-full max-w-[1280px] px-4 py-5 text-sm text-white/70 md:px-6 xl:px-8">
          © {new Date().getFullYear()}{" "}
          Sanad. La revente des produits est interdite.
        </p>
      </div>
    </footer>
  );
}
