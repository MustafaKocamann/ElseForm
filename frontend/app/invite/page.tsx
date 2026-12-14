import { InviteGate } from "../../components/auth/InviteGate";
export default function InvitePage() {
  return (
    <main className="mx-auto grid max-w-form gap-6 px-4 py-8">
      <h1>Bir fikir bul, dene ve nasıl gittiğini paylaş.</h1>
      <InviteGate />
    </main>
  );
}
