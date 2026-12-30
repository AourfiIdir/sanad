import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <span className="material-symbols-outlined mb-4 text-6xl text-outline">search_off</span>
      <h1 className="mb-2 text-2xl font-bold text-on-surface">Page introuvable</h1>
      <p className="mb-6 text-on-surface-variant">
        La page que vous recherchez n&apos;existe pas ou a été déplacée.
      </p>
      <Link
        className="rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover active:scale-95"
        href="/"
      >
        Retour à l&apos;accueil
      </Link>
    </main>
  );
}
