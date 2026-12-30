import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { CONTACT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = { title: "Confidentialité – Sanad" };

export default function ConfidentialitePage() {
  const contact = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

  return (
    <LegalPage
      title="Confidentialité"
      intro="Quelles informations Sanad utilise, qui peut les voir, et comment les faire corriger ou supprimer."
    >
      <LegalSection title="En bref">
        <ul>
          <li>Votre e-mail et votre numéro de téléphone n&apos;apparaissent jamais publiquement.</li>
          <li>Vos annonces, votre nom et votre ville sont visibles par tout le monde.</li>
          <li>Nous ne vendons aucune donnée et n&apos;affichons aucune publicité.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Les informations que nous utilisons">
        <ul>
          <li><strong>Votre compte Google :</strong> nom, adresse e-mail et photo, pour créer votre compte et vous connecter.</li>
          <li><strong>Votre numéro et votre ville,</strong> seulement si vous les ajoutez.</li>
          <li><strong>Vos annonces :</strong> produit, quantité, lieu, date et description.</li>
          <li><strong>Vos conversations et réservations,</strong> pour organiser l&apos;échange.</li>
          <li><strong>Vos signalements,</strong> pour protéger les utilisateurs.</li>
        </ul>
        <p>Nous nous en servons uniquement pour faire fonctionner l&apos;entraide et assurer la sécurité du site.</p>
      </LegalSection>

      <LegalSection title="Informations de santé">
        <p>
          Demander du Fortimel peut laisser comprendre que vous, ou un proche, êtes malade. C&apos;est une information
          sensible, et une annonce est publique. Nous ne la traitons qu&apos;avec votre accord, que vous donnez en
          publiant la demande et que vous pouvez retirer à tout moment en annulant l&apos;annonce ou en nous écrivant.
        </p>
        <p>
          N&apos;écrivez pas de diagnostic, d&apos;ordonnance ou de nom de patient dans une annonce. Si vous publiez pour
          un proche, demandez-lui d&apos;abord son accord.
        </p>
      </LegalSection>

      <LegalSection title="Qui peut voir quoi">
        <ul>
          <li><strong>Tout le monde :</strong> vos annonces, votre nom, votre photo de profil et votre ville.</li>
          <li><strong>La personne avec qui vous échangez :</strong> vos messages, et votre numéro si vous choisissez de le partager.</li>
          <li><strong>L&apos;équipe de Sanad :</strong> les données du site, si c&apos;est nécessaire pour traiter un signalement, une demande ou une panne.</li>
          <li><strong>Nos prestataires :</strong> Supabase, qui héberge les données, et Google, pour la connexion.</li>
        </ul>
        <p>Les autorités peuvent aussi y accéder dans les cas prévus par la loi.</p>
      </LegalSection>

      <LegalSection title="Données hors d'Algérie">
        <p>
          Supabase et Google sont des services étrangers : vos données sont donc enregistrées sur des serveurs situés
          hors d&apos;Algérie. Si vous ne le souhaitez pas, n&apos;ouvrez pas de compte.
        </p>
      </LegalSection>

      <LegalSection title="Combien de temps">
        <p>
          Nous gardons vos données tant que votre compte existe. Quand vous demandez sa suppression, nous effaçons votre
          compte, vos annonces et vos conversations. Un signalement peut être conservé, sans lien avec votre compte, pour
          protéger les autres utilisateurs.
        </p>
      </LegalSection>

      <LegalSection title="Vos droits">
        <p>
          La loi algérienne n° 18-07 du 10 juin 2018, modifiée par la loi n° 25-11 du 24 juillet 2025, vous permet de
          demander une copie de vos données, de les faire corriger ou effacer, de vous opposer à leur utilisation et de
          retirer votre accord.
        </p>
        <p>
          Écrivez à {contact}{" "}
          depuis l&apos;adresse de votre compte. C&apos;est gratuit, et les corrections sont faites
          sous 10 jours. Sans réponse satisfaisante, vous pouvez saisir l&apos;Autorité nationale de protection des
          données à caractère personnel (<a href="https://www.anpdp.dz" rel="noreferrer">anpdp.dz</a>).
        </p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>
          Sanad utilise seulement les cookies nécessaires pour vous garder connecté. Il n&apos;y a ni publicité, ni
          mesure d&apos;audience.
        </p>
      </LegalSection>

      <LegalSection title="Sécurité">
        <p>
          La connexion est chiffrée et l&apos;accès aux données est limité dans la base elle-même. Aucun site n&apos;est
          infaillible : n&apos;envoyez jamais de mot de passe, de carte bancaire ou de pièce d&apos;identité dans la
          messagerie.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
