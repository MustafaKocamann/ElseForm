import { createRoot } from "react-dom/client";
import { AppShell } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { RadioGroup } from "../components/ui/RadioGroup";
import { TextArea } from "../components/ui/TextArea";
import { TextField } from "../components/ui/TextField";

const words = "İşe yaradı, Işık, öğütülmüş, çığ. ";
const unbroken = "Değiştiremediklerimizden".repeat(5);

createRoot(document.getElementById("root")!).render(
  <AppShell
    current="/"
    available={["/cards/new", "/saved", "/mine", "/review"]}
  >
    <h1>{words}</h1>
    <Dialog title={words} trigger={<Button>Detayı aç</Button>}>
      <RadioGroup
        name="result"
        label="Sonuç"
        options={[
          { label: "İşe yaradı", value: "positive" },
          { label: "Kısmen işe yaradı", value: "mixed" },
        ]}
      />
      <TextArea label="Not" hint="Ne oldu?" error={unbroken} />
      <Button variant="risk">Notu sil</Button>
    </Dialog>
    <div className="card-grid">
      <p>{unbroken}</p>
      <p>{words}</p>
      <p>{words}</p>
    </div>
    <div className="detail-layout">
      <div>{words}</div>
      <div>{words}</div>
    </div>
    <p>{words.repeat(15)}</p>
    <TextField label="Başlık" hint="Kısa bir başlık yaz." />
  </AppShell>,
);
