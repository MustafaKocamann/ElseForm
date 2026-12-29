import type { InfiniteData } from "@tanstack/react-query";
import { Providers } from "../providers";
import { AppShell } from "../../components/layout/AppShell";
import { ReviewQueue } from "../../components/reviews/ReviewQueue";
import { destinations } from "../../lib/navigation";
import { initialQuery } from "../../lib/session";
import type { Page, PendingCard } from "../../lib/types";
export default async function ReviewPage() {
  const session = await initialQuery("/reviews/pending", ["reviews"]);
  if (!session?.key)
    return (
      <AppShell current={null} available={destinations(null)}>
        <h1>İçerik artık erişilebilir değil</h1>
      </AppShell>
    );
  const { pages } = session.value as InfiniteData<Page<PendingCard>>;
  return (
    <AppShell current="/review" available={destinations(session)}>
      <Providers session={session}>
        <ReviewQueue first={pages[0]} />
      </Providers>
    </AppShell>
  );
}
