import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { CONTACT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = { title: "Mentions légales et règles d'utilisation – Sanad" };

export default function MentionsLegalesPage() {
  return (
    <LegalPage
      title="Mentions légales et règles d'utilisation"
      intro="Qui est derrière Sanad, ce que fait le site, et les règles que chacun accepte en l'utilisant."
    >
      <LegalSection title="Éditeur du site">
        <p>
          Sanad est un projet d&apos;entraide bénévole et non commercial. Pour joindre l&apos;éditeur, écrivez à{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </LegalSection>

      <LegalSection title="Hébergement des données">
        <p>
          Les comptes, les annonces et les messages sont hébergés par Supabase (
          <a href="https://supabase.com" rel="noreferrer">supabase.com</a>). La connexion se fait avec un compte Google.
        </p>
      </LegalSection>

      <LegalSection title="Ce que fait Sanad">
        <p>
          Sanad met en relation des personnes qui ont du Fortimel à donner, des voyageurs qui peuvent le transporter et
          des patients qui en ont besoin. Nous ne vendons, ne stockons et ne transportons aucun produit. Les échanges se
          font directement entre les utilisateurs, dont nous ne vérifions pas l&apos;identité.
        </p>
        <p>
          Fortimel est une marque de Nutricia. Sanad est indépendant : le site n&apos;est ni affilié à Nutricia, ni
          approuvé par cette société.
        </p>
      </LegalSection>

      <LegalSection id="regles" title="Règles d'utilisation">
        <ul>
          <li><strong>Tout est gratuit.</strong> Vendre un produit, ou demander de l&apos;argent pour le remettre ou le transporter, est interdit.</li>
          <li><strong>Dites la vérité</strong> sur le produit, la quantité, la date d&apos;expiration et votre trajet.</li>
          <li><strong>Donnez uniquement des bouteilles scellées,</strong> non périmées et conservées selon les indications de l&apos;emballage.</li>
          <li><strong>Transporteurs :</strong> vérifiez vous-même ce que vous transportez, et respectez les règles des compagnies et des douanes.</li>
          <li><strong>Restez respectueux</strong> et n&apos;utilisez pas les coordonnées reçues pour autre chose que l&apos;échange prévu.</li>
          <li><strong>Vous devez être majeur.</strong> Pour un enfant malade, c&apos;est un parent ou son représentant légal qui publie la demande.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Santé">
        <p>
          Sanad ne donne pas de conseil médical. Le Fortimel s&apos;utilise sous contrôle médical : demandez l&apos;avis
          du médecin ou du diététicien du patient avant d&apos;en consommer ou d&apos;en changer. En cas d&apos;urgence,
          contactez les secours ou l&apos;hôpital le plus proche.
        </p>
      </LegalSection>

      <LegalSection title="Signaler un problème">
        <p>
          Utilisez le bouton « Signaler » sur l&apos;annonce ou dans la conversation, ou écrivez-nous. Nous pouvons
          retirer une annonce ou fermer un compte qui ne respecte pas ces règles.
        </p>
      </LegalSection>

      <LegalSection title="Responsabilité">
        <p>
          Chaque utilisateur est responsable de ce qu&apos;il publie, donne, transporte ou accepte. Vérifiez toujours le
          produit avant de l&apos;accepter. Ces règles ne limitent aucun droit que la loi vous garantit.
        </p>
      </LegalSection>

      <LegalSection title="Données personnelles">
        <p>
          Tout est expliqué dans notre page <Link href="/confidentialite">Confidentialité</Link>. Le droit algérien
          s&apos;applique à ce site.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
