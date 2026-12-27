import { Providers } from "../../providers";
import { AppShell } from "../../../components/layout/AppShell";
import { CardForm } from "../../../components/cards/CardForm";
import { destinations } from "../../../lib/navigation";
import { initialQuery } from "../../../lib/session";
export default async function CardFormPage() {
  const session = await initialQuery("/me/cards");
  if (!session)
    return (
      <main className="page-width py-8">
        <p role="alert">Oturum doğrulanamadı.</p>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Retry needs a full load to read the session on the server again. */}
        <a className="inline-flex min-h-11 items-center" href="/cards/new">
          Tekrar dene
        </a>
      </main>
    );
  return (
    <AppShell current="/cards/new" available={destinations(session)}>
      <Providers session={session}>
        <CardForm />
      </Providers>
    </AppShell>
  );
}
