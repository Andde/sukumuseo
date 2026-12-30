import Link from "next/link";

export const metadata = {
  title: "Käyttöohje – Timovaaran Hirvosten sukumuseo",
  description: "Lyhyt ohje sukumuseon käyttöön.",
};

const linkCls = "text-[color:var(--accent)] underline underline-offset-2";

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-6 mt-8 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-5 md:p-6"
    >
      <h2 className="text-2xl font-bold mb-3">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 text-lg leading-relaxed">
      <h1 className="text-4xl font-bold mb-3">Käyttöohje</h1>
      <p>
        Tämä sivusto on suvun yhteinen museo: henkilöt, valokuvat, asiakirjat, paikat ja
        tarinat. Pääsykoodin saat suvun yhteyshenkilöltä, ja hänelle voit myös esittää
        kysymykset.
      </p>

      <Section id="henkilo" title="Henkilöt ja sukupuu">
        <p>
          <Link href="/" className={linkCls}>
            Etusivun
          </Link>{" "}
          hakukenttään voi kirjoittaa nimen tai sen osan. Henkilön sivulla näkyvät elinvuodet,
          tarina, kuvat ja sukulaiset, ja sukulaisen nimestä pääsee hänen sivulleen.
        </p>
        <p>
          <Link href="/tree" className={linkCls}>
            Sukupuussa
          </Link>{" "}
          voit valita <strong>Lähtöhenkilön</strong> ja katsoa joko{" "}
          <strong>jälkeläisiä</strong> (lapset, lapsenlapset…) tai{" "}
          <strong>esivanhempia</strong> (vanhemmat, isovanhemmat…).
        </p>
      </Section>

      <Section id="kuvat" title="Valokuvat">
        <p>
          <Link href="/photos" className={linkCls}>
            Kuvat
          </Link>{" "}
          ovat vanhimmasta uusimpaan. Yläreunan valikoista voi valita yhden henkilön, paikan
          tai vuosikymmenen. Kuvaa painamalla se aukeaa isompana, ja{" "}
          <strong>🔍 Suurenna</strong> näyttää sen koko ruudulla. Napista{" "}
          <strong>👤 Näytä nimet</strong> näet, ketkä kuvassa ovat.
        </p>
        <p>
          <strong>Tunnetko kuvan henkilön?</strong> Paina{" "}
          <strong>👤 Tunnetko kuvan henkilöt?</strong> ja napauta henkilön kasvoja (tai rajaa
          ne vetämällä). Kirjoita nimi ja valitse henkilö listasta. Jos häntä ei löydy
          suvusta, kirjoita koko nimi, niin ylläpito lisää hänet. Ylläpito tarkistaa
          ehdotuksen ennen kuin mitään muuttuu.
        </p>
        <p>
          Kansiossa <strong>&quot;Tuntemattomia henkilöitä&quot;</strong> ovat kuvat, joiden
          ihmisiä ei vielä tunneta. Jos tunnistat jonkun, kerro siitä, sillä siitä on suuri
          apu.
        </p>
      </Section>

      <Section id="tarinat" title="Tarinat ja asiakirjat">
        <p>
          <Link href="/stories" className={linkCls}>
            Historiassa
          </Link>{" "}
          ovat suvun tarinat. Sivun alaosassa ovat vanhat asiakirjat, kuten kirjeet ja
          perhekuntalehdet, kansioihin ryhmiteltyinä. Monisivuisen asiakirjan sivuja selataan
          kuvan alla olevilla nuolilla tai sivunumeroilla. Niiden alla on kuolinilmoitukset.
        </p>
      </Section>

      <Section id="paikat" title="Paikat">
        <p>
          <Link href="/places" className={linkCls}>
            Paikat
          </Link>{" "}
          näkyvät kartalla. Pistettä painamalla näet paikan nimen, ja nimestä pääset paikan
          omalle sivulle, jossa ovat siihen liittyvät ihmiset ja kuvat.
        </p>
      </Section>

      <Section id="korjaus" title="Virheestä kertominen ja tiedon lisääminen">
        <p>
          Henkilön, kuvan tai paikan sivulla on linkki{" "}
          <strong>✎ Ehdota korjausta tai lisäystä</strong>. Kirjoita viesti ja paina{" "}
          <strong>Lähetä</strong>. Nimi on vapaaehtoinen, mutta sen avulla voimme kysyä
          lisää. Ylläpito tarkistaa viestin, eikä muutos näy heti.
        </p>
      </Section>

      <Section id="tulosta" title="Tulostus">
        <p>
          Henkilön sivulla ja sukupuussa on nappi <strong>🖨 Tulosta / PDF</strong>. Sillä
          saa paperituloksen tai PDF-tiedoston.
        </p>
      </Section>
    </div>
  );
}
