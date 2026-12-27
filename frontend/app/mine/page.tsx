import { Providers } from "../providers";
import { AppShell } from "../../components/layout/AppShell";
import { MyCards } from "../../components/cards/MyCards";
import { destinations } from "../../lib/navigation";
import { initialQuery } from "../../lib/session";
export default async function MyCardsPage() {
  const session = await initialQuery("/me/cards", ["mine"]);
  if (!session)
    return (
      <main className="page-width py-8">
        <p role="alert">Oturum doğrulanamadı.</p>
        <a className="inline-flex min-h-11 items-center" href="/mine">
          Tekrar dene
        </a>
      </main>
    );
  return (
    <AppShell current="/mine" available={destinations(session)}>
      <Providers session={session}>
        <MyCards />
      </Providers>
    </AppShell>
  );
}
