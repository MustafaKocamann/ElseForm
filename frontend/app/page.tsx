import { Providers } from "./providers";
import { AppShell } from "../components/layout/AppShell";
import { Feed } from "../components/cards/Feed";
import Guest from "../components/auth/Guest";
import { initialQuery } from "../lib/session";
import { cardsPath } from "../lib/api";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category } = await searchParams;
  const filter =
    category === "food" || category === "life_hacks" ? category : "all";
  const session = await initialQuery(cardsPath(filter, null), [
    "cards",
    filter,
  ]);
  if (!session) return <Guest />;
  return (
    <AppShell current="/" available={["/saved", "/cards/new", "/mine"]}>
      <Providers session={session}>
        <Feed initialFilter={filter} />
      </Providers>
    </AppShell>
  );
}
