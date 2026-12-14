import { Providers } from "./providers";
import { AppShell } from "../components/layout/AppShell";
import { Feed } from "../components/cards/Feed";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category } = await searchParams;
  return (
    <AppShell current="/" available={["/saved"]}>
      <Providers>
        <Feed
          initialFilter={
            category === "food" || category === "life_hacks" ? category : "all"
          }
        />
      </Providers>
    </AppShell>
  );
}
