import { Providers } from "../providers";
import { AppShell } from "../../components/layout/AppShell";
import { SavedList } from "../../components/cards/SavedList";
import { initialQuery } from "../../lib/session";
export default async function SavedPage() {
  const session = await initialQuery("/me/bookmarks", ["saved"]);
  if (!session) return <p>İçerik artık erişilebilir değil</p>;
  return (
    <AppShell current="/saved" available={["/saved", "/cards/new", "/mine"]}>
      <Providers session={session}>
        <SavedList />
      </Providers>
    </AppShell>
  );
}
