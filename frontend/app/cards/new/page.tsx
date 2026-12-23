import { Providers } from "../../providers";
import { AppShell } from "../../../components/layout/AppShell";
import { CardForm } from "../../../components/cards/CardForm";
import { initialQuery } from "../../../lib/session";
export default async function CardFormPage() {
  const session = await initialQuery("/me/cards");
  if (!session)
    return (
      <main className="page-width py-8">
        <p role="alert">Oturum doğrulanamadı.</p>
        <a className="inline-flex min-h-11 items-center" href="/cards/new">
          Tekrar dene
        </a>
      </main>
    );
  return (
    <AppShell
      current="/cards/new"
      available={["/saved", "/cards/new", "/mine"]}
    >
      <Providers session={session}>
        <CardForm />
      </Providers>
    </AppShell>
  );
}
