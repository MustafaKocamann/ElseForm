import { Providers } from "../providers";
import { AppShell } from "../../components/layout/AppShell";
import { SavedList } from "../../components/cards/SavedList";
export default function SavedPage() {
  return (
    <AppShell current="/saved" available={["/saved"]}>
      <Providers>
        <SavedList />
      </Providers>
    </AppShell>
  );
}
