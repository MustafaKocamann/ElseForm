import { AppShell } from "../../../components/layout/AppShell";
import { CardDetail } from "../../../components/cards/CardDetail";
import { Providers } from "../../providers";
import Link from "next/link";

export default async function CardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AppShell current={null} available={["/saved"]}>
      <Link href="/" className="mb-4 inline-flex min-h-11 items-center">
        Keşfe dön
      </Link>
      <Providers>
        <CardDetail id={Number(id)} />
      </Providers>
    </AppShell>
  );
}
