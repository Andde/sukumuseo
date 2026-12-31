import HelpView from "@/components/HelpView";
import { getSettings } from "@/lib/data";
import { DEFAULT_HELP } from "@/lib/helpDefault";

export const metadata = {
  title: "Käyttöohje – Timovaaran Hirvosten sukumuseo",
  description: "Lyhyt ohje sukumuseon käyttöön.",
};

export const dynamic = "force-dynamic";

export default async function HelpPage() {
  const settings = await getSettings();
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <HelpView source={settings.help?.trim() || DEFAULT_HELP} />
    </div>
  );
}
