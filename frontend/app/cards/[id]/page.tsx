import { AppShell } from "../../../components/layout/AppShell";
import { CardDetail } from "../../../components/cards/CardDetail";
import { Providers } from "../../providers";
import Link from "next/link";

import { destinations } from "../../../lib/navigation";
import { initialQuery } from "../../../lib/session";
export default async function CardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = /^[1-9]\d*$/.test(id)
    ? await initialQuery("/cards/" + id, ["card", Number(id)])
    : null;
  return (
    <AppShell current={null} available={destinations(session)}>
      {session ? (
        <Providers session={session}>
          <CardDetail id={Number(id)} />
        </Providers>
      ) : (
        <>
          <Link href="/" className="mb-4 inline-flex min-h-11 items-center">
            Keşfe dön
          </Link>
          <h1>İçerik artık erişilebilir değil</h1>
        </>
      )}
    </AppShell>
  );
}
