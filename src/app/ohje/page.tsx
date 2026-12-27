import Link from "next/link";

export const metadata = {
  title: "Käyttöohje – Timovaaran Hirvosten sukumuseo",
  description: "Yksinkertainen ohje sukumuseon käyttöön.",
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
      className="scroll-mt-6 mt-10 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] p-5 md:p-6"
    >
      <h2 className="text-2xl font-bold mb-3">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Steps({ children }: { children: React.ReactNode }) {
  return <ol className="list-decimal pl-6 space-y-2 marker:font-bold">{children}</ol>;
}

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 text-lg leading-relaxed">
      <h1 className="text-4xl font-bold mb-3">Käyttöohje</h1>
      <p>
        Tämä sivusto on suvun yhteinen museo. Täältä löytyvät suvun henkilöt,
        vanhat valokuvat, paikat ja tarinat. Mitään ei voi rikkoa, joten
        kaikkea saa rauhassa kokeilla.
      </p>

      <nav
        aria-label="Ohjeen sisällys"
        className="mt-6 rounded-md border border-[color:var(--border)] p-5"
      >
        <p className="font-bold mb-2">Mitä haluat tehdä?</p>
        <ul className="space-y-1.5">
          <li>
            <a href="#alku" className={linkCls}>
              Päästä sivustolle ja liiku sivulta toiselle
            </a>
          </li>
          <li>
            <a href="#henkilo" className={linkCls}>
              Etsiä tietty henkilö
            </a>
          </li>
          <li>
            <a href="#sukupuu" className={linkCls}>
              Katsoa sukupuuta
            </a>
          </li>
          <li>
            <a href="#kuvat" className={linkCls}>
              Katsoa valokuvia
            </a>
          </li>
          <li>
            <a href="#tarinat" className={linkCls}>
              Lukea tarinoita ja vanhoja asiakirjoja
            </a>
          </li>
          <li>
            <a href="#paikat" className={linkCls}>
              Katsoa paikkoja kartalta
            </a>
          </li>
          <li>
            <a href="#korjaus" className={linkCls}>
              Kertoa virheestä tai lisätä tietoa
            </a>
          </li>
          <li>
            <a href="#tulosta" className={linkCls}>
              Tulostaa sivu paperille
            </a>
          </li>
        </ul>
      </nav>

      <Section id="alku" title="Päästä sivustolle ja liiku sivulta toiselle">
        <Steps>
          <li>
            Kirjoita kysyttäessä <strong>pääsykoodi</strong>, jonka olet saanut
            suvun yhteyshenkilöltä, ja paina <strong>Kirjaudu</strong>. Koodia
            kysytään harvoin, ja selain muistaa sen.
          </li>
          <li>
            Sivun <strong>ylälaidassa</strong> on valikko: Etusivu, Sukupuu,
            Kuvat, Historia ja Paikat. Paina sitä sanaa, jonka sivulle haluat.
          </li>
          <li>
            <strong>Puhelimella tai tabletilla</strong> valikko on napin
            takana. Paina oikeassa yläkulmassa olevaa{" "}
            <strong>☰ Valikko</strong> -nappia, niin valikko aukeaa.
          </li>
          <li>
            Takaisin etusivulle pääset aina painamalla sivun vasemmassa
            yläkulmassa olevaa nimeä <strong>Timovaaran Hirvosten sukumuseo</strong>.
          </li>
        </Steps>
        <p>
          Jos olet eksynyt, paina selaimen <strong>nuolta taaksepäin</strong>{" "}
          tai sivun nimeä ylhäällä.
        </p>
      </Section>

      <Section id="henkilo" title="Etsiä tietty henkilö">
        <Steps>
          <li>
            Mene <Link href="/" className={linkCls}>etusivulle</Link>.
          </li>
          <li>
            Paina kenttää, jossa lukee <strong>&quot;Hae henkilöä nimellä&quot;</strong>, ja
            kirjoita nimi tai vain osa nimestä. Isoja ja pieniä kirjaimia ei
            tarvitse miettiä.
          </li>
          <li>
            Kun oikea nimi ilmestyy listaan, paina sitä. Näet henkilön
            elinvuodet, tarinan, kuvat ja sukulaiset.
          </li>
        </Steps>
        <p>
          Henkilön sivulla olevista nimistä pääset painamalla seuraavan
          sukulaisen sivulle. Näin voit kulkea suvussa eteenpäin vaikka
          loputtomiin.
        </p>
        <p>
          Kaikki henkilöt näet myös listana:{" "}
          <Link href="/persons" className={linkCls}>
            Kaikki henkilöt
          </Link>
          .
        </p>
      </Section>

      <Section id="sukupuu" title="Katsoa sukupuuta">
        <Steps>
          <li>
            Paina ylhäältä valikosta{" "}
            <Link href="/tree" className={linkCls}>
              Sukupuu
            </Link>
            .
          </li>
          <li>
            Sukupuu näyttää, ketkä ovat kenenkin lapsia. Paina mitä tahansa
            nimeä, niin pääset henkilön omalle sivulle.
          </li>
          <li>
            Haluatko nähdä jonkun toisen suvun? Kirjoita{" "}
            <strong>Lähtöhenkilö</strong>-kenttään nimi ja valitse se listasta.
            Paina sitten <strong>Näytä</strong>.
          </li>
        </Steps>
        <p>
          Valinnalla <strong>Jälkeläiset</strong> näet henkilön lapset, lapsenlapset
          ja heidän lapsensa. Valinnalla <strong>Esivanhemmat</strong> näet
          vanhemmat, isovanhemmat ja heidän vanhempansa.
        </p>
      </Section>

      <Section id="kuvat" title="Katsoa valokuvia">
        <Steps>
          <li>
            Paina valikosta{" "}
            <Link href="/photos" className={linkCls}>
              Kuvat
            </Link>
            . Kuvat ovat vanhimmasta uusimpaan.
          </li>
          <li>
            Paina kuvaa, niin se aukeaa isompana.
          </li>
          <li>
            Painamalla kuvan alakulmassa olevaa{" "}
            <strong>🔍 Suurenna</strong> -nappia näet kuvan koko ruudulla ja
            voit lähentää sitä.
          </li>
          <li>
            Napilla <strong>👤 Näytä nimet</strong> näet, ketkä kuvassa ovat.
            Paina nimeä, niin pääset henkilön sivulle.
          </li>
          <li>
            Jos tunnet kuvan henkilön, paina{" "}
            <strong>👤 Tunnetko kuvan henkilöt?</strong>. Napauta sitten
            henkilön kasvoja kuvassa (tai rajaa ne vetämällä). Kirjoita nimi
            ja valitse henkilö listasta. Jos häntä ei löydy suvusta, kirjoita
            koko nimi, niin ylläpito lisää hänet uutena henkilönä. Paina
            lopuksi <strong>Lähetä ehdotus</strong>. Ylläpito tarkistaa
            ehdotuksen ennen kuin mitään muuttuu. Ehdotus on aina
            vapaaehtoinen.
          </li>
          <li>
            Kuvan nimen alla olevilla linkeillä <strong>← Edellinen</strong> ja{" "}
            <strong>Seuraava →</strong> pääset katsomaan seuraavaa tai
            edellistä kuvaa.
          </li>
        </Steps>
        <p>
          <strong>Kuvien etsiminen:</strong> sivun yläreunassa olevista
          valikoista voit valita yhden henkilön, paikan tai vuosikymmenen.
          Silloin näet vain ne kuvat. Painamalla <strong>Tyhjennä suodatus</strong>{" "}
          näet taas kaikki kuvat.
        </p>
        <p>
          <strong>Kansio &quot;Tuntemattomia henkilöitä&quot;:</strong> siellä ovat kuvat,
          joiden ihmisiä ei vielä tunneta. Jos tunnistat jonkun kuvasta, kerro
          siitä meille (ohje alempana). Siitä on suuri apu.
        </p>
      </Section>

      <Section id="tarinat" title="Lukea tarinoita ja vanhoja asiakirjoja">
        <Steps>
          <li>
            Paina valikosta{" "}
            <Link href="/stories" className={linkCls}>
              Historia
            </Link>
            .
          </li>
          <li>Paina sitä tarinaa, jonka haluat lukea.</li>
          <li>
            Sivun alalaidassa ovat vanhat asiakirjat, kuten kirjeet ja
            perhekuntalehdet. Niiden alla on oma osionsa kuolinilmoituksille.
            Paina kuvaa, niin näet sen isompana.
          </li>
        </Steps>
      </Section>

      <Section id="paikat" title="Katsoa paikkoja kartalta">
        <Steps>
          <li>
            Paina valikosta{" "}
            <Link href="/places" className={linkCls}>
              Paikat
            </Link>
            .
          </li>
          <li>
            Kartalla olevaa pistettä painamalla näet paikan nimen. Painamalla
            nimeä pääset paikan omalle sivulle, jossa näkyvät siihen liittyvät
            ihmiset ja kuvat.
          </li>
          <li>
            Karttaa voi lähentää <strong>+</strong>-napilla ja loitontaa{" "}
            <strong>−</strong>-napilla. Karttaa voi myös siirtää vetämällä.
          </li>
        </Steps>
      </Section>

      <Section id="korjaus" title="Kertoa virheestä tai lisätä tietoa">
        <p>
          Huomasitko virheen? Tiedätkö, kuka kuvassa on? Muistatko tarinan?
          Kerro siitä meille.
        </p>
        <Steps>
          <li>
            Mene sille sivulle (henkilö, kuva tai paikka), jota asia koskee.
          </li>
          <li>
            Paina linkkiä <strong>✎ Ehdota korjausta tai lisäystä</strong>.
          </li>
          <li>
            Kirjoita viesti isoon kenttään. Esimerkiksi: &quot;Kuvassa vasemmalla
            on Liisan sisko Anna.&quot;
          </li>
          <li>
            Voit kirjoittaa myös oman nimesi, jos haluat että voimme kysyä
            lisää. Se ei ole pakollista.
          </li>
          <li>
            Paina <strong>Lähetä</strong>. Kun ruutuun tulee kiitos, viesti on
            perillä.
          </li>
        </Steps>
        <p>
          Viesti menee sivuston ylläpitäjälle, joka tarkistaa sen ja tekee
          muutoksen. Muutos ei näy heti.
        </p>
      </Section>

      <Section id="tulosta" title="Tulostaa sivu paperille">
        <Steps>
          <li>
            Mene henkilön sivulle tai sukupuuhun.
          </li>
          <li>
            Paina nappia <strong>🖨 Tulosta / PDF</strong>.
          </li>
          <li>
            Valitse tulostin ja paina <strong>Tulosta</strong>. Voit myös
            tallentaa sivun PDF-tiedostoksi valitsemalla tulostimeksi
            &quot;Tallenna PDF-tiedostona&quot;.
          </li>
        </Steps>
      </Section>

      <section className="mt-10 rounded-md border border-[color:var(--border)] p-5 md:p-6">
        <h2 className="text-2xl font-bold mb-3">Vinkkejä</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li>
            <strong>Tekstit liian pieniä?</strong> Suurenna kaikkea
            pitämällä <strong>Ctrl</strong>-näppäintä pohjassa ja painamalla{" "}
            <strong>+</strong>-näppäintä. Puhelimessa voit lähentää kahdella
            sormella. Pienennys onnistuu <strong>Ctrl</strong> ja{" "}
            <strong>−</strong>.
          </li>
          <li>
            <strong>Mitään ei tapahdu?</strong> Odota hetki, sivu saattaa vielä
            latautua. Jos ei auta, päivitä sivu selaimen kiertonuolesta tai
            paina näppäimistön <strong>F5</strong>-näppäintä.
          </li>
          <li>
            <strong>Et löydä henkilöä?</strong> Kokeile kirjoittaa pelkkä
            etunimi tai sukunimi.
          </li>
          <li>
            <strong>Tarvitsetko apua?</strong> Kysy sukulaiselta tai suvun
            yhteyshenkilöltä. Mielellään autamme.
          </li>
        </ul>
      </section>
    </div>
  );
}
