# Suomi-kesäolympialaiset

## Käynnistys

Pura **koko** ZIP. Pelipaketissa käynnistä **Pelaa.cmd** (Windows, Node.js 24) tai aja `node tools/serve.mjs` ja avaa päätteen osoite. Pelipaketti ei tarvitse npm-asennusta. Lähdekoodipaketissa aja `npm ci` ja `npm run dev`. Palvelin on paikallinen. Älä avaa dist/index.html:ää suoraan levyltä: worker, ES-moduulit ja mallit tarvitsevat HTTP:n. Peli on suunniteltu näppäimistölle ja hiirelle. Pidä sama osoite ja portti, jotta selain löytää vanhat tallennukset.

## Huippu 4.9 • Pulssi ja vaatteiden kireys

- **Hahmo → Asu → Pue Pulssi · koko asu**: mustavalkoinen remmitoppi, irtohihat, solkivyö, reisiremmit, panta ja solkisaappaat. Kampaus ja vartalon säädöt säilyvät. Varren voi vaihtaa **Asusteet → Sukat** -valikosta. Koko valinnan voi kumota kerralla.
- Urheilubikineissä on oma lantion mukaan leikattu alaosa. Verkkopaidan aukoista näkyy läpi, kun taas nyöritopin kangas pysyy peittävänä.

- **Hahmo → Asu**: säädä ylä- ja alaosan kireys erikseen. **Asusteet**: säädä sukkien kireys. Asteikolla 0–100 nolla poistaa puristuksen ja 100 on napakin istuvuus. Kaksoisnapsautus palauttaa oletuksen 50. Vanhat hahmot käyttävät samaa oletusta. Valinnat kulkevat hahmon mukana moninpelissä.
- Kuminauhan kohdalla pinta painuu sisään ja kohoaa reunoilla. Muutos lasketaan sovitusvaiheessa ja seuraa luurankoa. Varsinainen kankaan liike pysyy erillisessä three-simplecloth-työntekijässä. Kyynärpää levenee maltillisesti, kun sekä hauis että kyynärvarsi ovat suuret.
- Pelin piirto käyttää WebGL2:ta. WebGPU:ta käytetään vain puristusprofiilin laskentaan, jos laite ja selain tukevat sitä. Ilman WebGPU:ta sama laskenta tehdään prosessorilla. Valinta löytyy grafiikka-asetuksista.

## Huippu 4.8 • istuvuus ja materiaalit

- **Mökki:** klikkaa vapaata lattiaa tai terassia. Keltainen rengas merkitsee kohteen. Vedä hiirellä katseen kääntämiseksi, W liikuttaa katseen suuntaan. WASD tai Esc keskeyttää kävelyn. Klikkaa välietappeja, jos matkalla on huonekaluja.
- **Esterata:** pidä vasen hiiripainike pohjassa juostaksesi ja liikuta hiirtä sivuille ohjataksesi. Vapaa hiiri korjaa tasapainoa, oikealla vedetään kameraa. Rytmiesteiden näppäimet säilyvät.
- **Hiukset:** Karhunkorvien, Baskerin, Pupunkorvien ja Noitahatun kangas ei värjäydy hiusvärillä. Erillinen päähine korvaa kampauksen oman hatun.

- Erilliset paidat nousevat kiristyessään edestä enemmän kuin takaa, myös hameiden kanssa. Verkkopaidan ja kisapaidan etukangas ylittää vartalon poimut. Väljällä paidalla on enemmän liikevaraa. Yhtenäisten mekkojen yläosa pysyy vyöllä.
- Hameiden alla on hameen väristä riippumaton, ihonsävyinen ja peittävä vuori. Erilliset shortsit ja housut säilyttävät omat värinsä.
- **Vartalo → Kyynärvarret** korvaa Ranteet-otsikon. Vanha säätöarvo toimii edelleen. Pyöreys painottuu kyynärtaipeen puolelle, josta käsivarsi kapenee rannetta kohti.
- **Sovitus → Pinta → Hikinen** näyttää paikalliset valonvälähdykset. Pelissä hien määrä riippuu rasituksesta; pisaroiva sade ja vedestä nousu ovat eri tiloja.

## Huippu 4.7 • hahmon sovitus

- **Oma hahmo → Nainen → Vartalo**: Kaari · 100 asettaa Rinta / Vasen / Oikea arvoihin 100 / 100 / 100. Kaari · 200 asettaa arvot 100 / 200 / 200. Laskeutuminen loppuu kohdassa 160. **Lantio ja jalat** muuttaa vain alavartaloa. Voit hienosäätää lantiota, pakaroita, reisiä ja pohkeita erikseen ja palata edelliseen muotoon Kumoa-painikkeella.
- **Asu**: valitse ylä- ja alaosa erikseen. Vapaa paidanhelma nousee edestä vartalon muodon mukaan. Mekon oma yläosa pysyy vyön alla. Lahkeiden nousuun vaikuttavat lantiomitta, reidet ja pitkissä housuissa myös pohkeet. Juokse-painikkeella näet kankaan liikkeen.
- **Sovitus → Pinta**: vertaile kuivaa ja hikistä ihoa, sadetta sekä vedestä nousua. Kokeile samaa kappaletta sekä paikallaan että liikkeessä. Sovitussää ei tallennu asuun.

## Huippu 4 • kangas ja kallistukset

- **Ratakartat → Rantaralli (495 m)** sisältää kaksi kuoppatietä ja kolme sivukallistusta. Vanhat omat radat eivät vaihdu itsestään. Lisää Karttapajasta **+ Kallistus vasemmalle**, **+ Kallistus oikealle** tai **+ Kuoppatie** valitun osan jälkeen.
- Kun rata laskee vasemmalle, korjaa **F** tai hiirellä oikealle. Kun rata laskee oikealle, korjaa **Q** tai hiirellä vasemmalle. Vaihda juoksulinjaa **A/D** tai hyppää kuopan yli **välilyönnillä**. Maan muoto vaikuttaa törmäyksiin; kumpaakaan nilkkaa ei vielä soviteta erikseen.
- **Hahmo → Asu**: paidat, alaosat ja sukat ovat erillisiä vaatekappaleita. Urheilubikinien kanssa ei näy sinistä aluspaitaa. Poistetun vaatekappaleen tilalle tulee perustoppi tai uimahousut. Kokeile väljää T-paitaa ja Juokse-esikatselua. Kankaan jousto käyttää WebGL:lle sovitettua three-simplecloth-laskentaa erillisessä Workerissa; kyse ei ole WebGPU-versiosta eikä täydestä kankaan itsetörmäyssimulaatiosta.
- **Hahmo → Vartalo → Rinta · säädä puolia erikseen**: naishahmon sivusäätimet −100…200. Yli 100:n puoli kasvaa, laskeutuu ja joustaa enemmän. Jousiliike 0 poistaa heilunnan, ei muotoa. Käytä moninpelissä kaikilla samaa versiota.

## Huippu • uutta

- **Ratakartat → + Uusi kartta**: piirrä reitti vasemmalta oikealle, valitse osa ja vedä sitä ylös tai alas. Kokeile **Vasemmalle**, **Oikealle**, **S-mutka** tai **Oikaise**. S-mutka muotoilee peräkkäiset osat, toinen painallus peilaa sen. Sivuttaissiirto on enintään 8 m keskiviivasta kumpaankin suuntaan. Tiukka mutka pidentää lähestymistä automaattisesti. Rata etenee aina kohti maalia, ei takaisin itsensä päälle. Vanha tallennettu kartta ei vaihdu itsestään: valitse seinältä uusi Rantaralli tai tee oma kopio.
- **Seinä ja kallio**: lähesty juosten, seuraa otteita ja paina pyydettyä näppäintä merkin osuessa vihreälle. Seinä: A, D, A, välilyönti. Kallio: seitsemän vuorottelevaa otetta alkaen A:sta, sitten välilyönti. Kasseja ei tarvitse siirtää itse. Vedä hiirtä ilman painiketta mittarin osoittamaan suuntaan.
- **Hahmo → Kasvot → Aava** avaa uuden Girl_Base_GLB-mallin käännettävän kasvokokeen. Se ei ole uusi pelirunko. Helmi ja Ruska vaihtavat kampauksen, kasvot, sävyt ja meikin. Palaa aiempaan valinnalla Kumoa. Hahmon muut mittasuhteet ja asu pysyvät ennallaan.
- **Kisataulu → Vuorilajit**: kiipeilyssä A ja D vaihtavat kättä, keltaiseen otteeseen ponnistetaan välilyönnillä ja tartutaan oikealla näppäimellä. Korinostossa W nostaa, S laskee, A/D ohjaavat ja välilyönti jarruttaa. Molemmat löytyvät myös olympialaisten lopusta.

## Hahmostudio 2

- **Vartalo**: hauikset ja ranteet säätyvät erikseen. Polvi seuraa jalan muotoa. Vatsan positiivista säätövaraa on kasvatettu. Naishahmon rintasäädön alla avautuu kummankin puolen hienosäätö. **Juokse** näyttää liikkeen paikallaan; vertaa jousiliikkeen ja hiusten liikkeen nollaa täyteen voimakkuuteen.
- **Kasvot**: säädä kasvojen pituutta pään koosta riippumatta. Leuan leveys ja terävyys ovat eri säätimiä. Meikki ja kasvojen muoto päivittyvät samaan malliin. Kaksoisnapsautus palauttaa yhden säätimen, **Kumoa** peruu viimeisimmän muutoksen.
- Vanha tallennus toimii: puuttuvat uudet muotosäädöt avautuvat nollassa. Verkkohuoneessa käytä kaikilla samaa peliversiota.

## Mökillä

- **WASD** liiku, **hiiriveto** katso, rulla zoomaa, kaksoisklikkaus palauttaa kameran. **Välilyönti** hyppää, **T** tönäisee, **Enter** avaa chatin ja lähettää viestin; Esc sulkee. Yläpalkin liukusäädinkuvakkeesta avaat grafiikka-asetukset.
- **Hahmo**: säädä molempien urheilijoiden mittasuhteita ja kasvoja, valitse meikki, silmät, kampaus, puettavat asut, kuosit ja varusteet. **Hiukset** → Paketti näyttää käyttäjän OBJ:n 105 alkuperäistä mallia, Uudet pelin 95 muunnelmaa. Numero mallin lopussa viittaa alkuperäiseen OBJ-ryhmään, ei ryhmien lukumäärään. Merkitse suosikki tähdellä. **Sovitus** testaa tunnetiloja ja pintoja sekä tallentaa kolme hahmopaikkaa. Esikatselun ilme ja sää eivät seuraa kilpailuun. Pyöritä vetämällä hahmon kohdalta tai Käännä-painikkeella.
- **K** tai **Kisataulu**: valitse laji tai koko sarja, osallistujat ja sää. Vuorot ja eräkoot näkyvät lajiluettelossa. Vapaaehtoisessa juomapelissä tauot voi ohittaa pisteitä menettämättä. Vesi käy; virtuaalijuomat ja pelimerkit eivät määrää todellista juomamäärää.

## Ratojen suunnittelu

**Ratakartat** avaa mökin piirto­seinän. Muokkaa kopiota tai tee uusi kartta. Piirrä reitti, pidennä sitä ja avaa 20 metrin osuuksia esteiden ja tarkistuspisteiden sijoittamiseen. Valitse maisema, vuodenaika ja sää. Suunnistukseen sijoitetaan rastit; koriralliin ja romuralliin rakennetaan omat areenat. Koodiin tallentuvat vain mitat, paikat, valinnat ja siemen. Se ei sisällä suoritettavaa JavaScriptiä. K2-radat toimivat myös uuden karttamuodon rinnalla. Valinnat säilytetään erikseen esteradalle, suunnistukselle ja kummallekin areenalle, myös olympialaisia varten.

Valitse **Ratakartat → + Uusi kartta**. Piirrä vasemmalta oikealle, valitse **Jatka +20 m** tai napsauta metrilukemaa. Valitse merkki ja napauta haluttua paikkaa. **Kokeile** käynnistää kartan, **Mökille** palaa muokkaukseen. Jos vapaa reitti tukkeutuu, peli siirtää esteitä tai jättää ylimääräiset pois ja näyttää varoituksen. **Kiinnitä seinälle** jakaa kartan nykyiseen huoneeseen, **Kopioi koodi** toimii myös huoneiden välillä.

Suunnistuksessa lue vihje ja lähtöpisteestä annettu asteluku, säädä kompassi Z/X:llä ja seuraa asetettua suuntaa F:llä. **M** suurentaa kartan. Korirallissa WASD tai nuolet juoksevat, välilyönti ryntää ja Shift jarruttaa. Autolla W/S on kaasu ja peruutus, A/D ohjaus, välilyönti käsijarru, C taakse katsominen. Pysähtyneen auton voit palauttaa pitämällä R:ää sekunnin. Eukonkannon mutahaasteessa vapauta W ja paina uudelleen merkin kohdalla. Noudata kaikissa kantolajeissa esteen rytmimerkkejä. Portaissa askella A/D-ohjeen mukaan. Ryömi W + C, ajoita liuku välilyönnillä.

## Lajit

1. Eukonkanto yksin tekoälyä tai muita pelaajia vastaan ja parina. Pidä W pohjassa juostessa. Seuraa esteiden rytmimerkkejä: muta W, kiipeäminen A/D, liukkaalla ruudun osoittama korjaus. Korjaa tasapainoa hiirellä tai Q/F. C ryömii, Shift kiihdyttää, välilyönti hyppää. Kaatuessa naputa R viisi kertaa. Parissa ensimmäinen juoksee, toinen tasapainottaa (hiiri tai ← →) ja antaa vauhtia ↑.
2. Kaljakorin kanto, kauppakassikisa ja paperikassiralli. Koriin kuuluu 24 irtonaista pulloa. Pudotukset ja rikkoutumiset lisäävät aikaa. Märkä paperi kestää huonommin.
3. Korkeus- ja pituushyppy sekä kaljapikajuoksu. Pikajuoksussa vuorottele A ja D, R palauttaa kaatumisesta.
4. Kaljakeilaus, mölkky, pullonheitto ja pöytäcurling.
5. Pullosuunnistus, sukellus, juoksukaljat ja kaljalabyrintti.
6. Löylykisa, kaljaduelli, hidas huikka, kaljaruletti ja hedelmäpeli. Hitaassa huikassa kallistusta ohjataan hiiren korkeudella.
7. Koriralli ja autojen romuralli. Autorallin sijoitus ratkeaa pisteillä: aiheutettu vaurio tuo yhden pisteen yksiköltä ja romutus 25 lisäpistettä. Kentän, vastustajien ja törmäysten yhteinen tila simuloidaan ensimmäisen osallistujan koneella. Muut osallistujat lähettävät omat ohjaussyötteensä.

8. Vuorikiipeily ja Tuulinen korinosto pelataan vuorotellen.

## Verkko ja rajat

Pelikaverit → nimi → Luo huone. Anna kuusimerkkinen tunnus kavereille, jotka avaavat saman peliversion, syöttävät koodin ja painavat Liity. Ei kirjautumista, enintään kuusi paikkaa. Tavallinen yhteys käyttää PeerJS:n julkista signalointipalvelua vasta huonetta luotaessa tai liityttäessä. Pelkkä paikallinen 127.0.0.1-linkki ei jaa sovellusta toiselle koneelle. Jakelulla käytetään HTTPS:ää. COOP/COEP-otsikoita (ks. vite.config.ts) ei tarvita GitHub Pagesilla, koska fysiikka ei käytä SharedArrayBufferia; ne kannattaa silti asettaa, jos peliä ajetaan palvelimella, joka vaatii cross-origin isolation. NAT/palomuuri voi vaatia TURN-palvelimen. Ei julkista sijoituslistaa tai huijauksenestoa: isäntä valitsee osallistujat ja kierroksen, kukin juoksija simuloi oman fysiikkansa. Parissa matkustajan syöte yhdistetään kantajan päässä. Isännän poistuminen päättää huoneen. Esteradoilla ja romuralleissa pelaajat kohtaavat reaaliajassa. Muissa minipeleissä jokaisella on oma 3D-suoritus ja verkossa jaetaan vuorot, eteneminen ja tulokset.

## Arkkitehtuuri

- `src/core/Engine.ts` sitoo näkymät ja istunnon. `Types.ts` määrittelee rajapinnat. `Stage.ts`, `ShaderLibrary.ts`, `AnimeShader.ts` ja `Ink.ts` hoitavat WebGL:n. `src/ui` ja `src/network` ovat erillään fysiikasta. Anime.js animoi valikot.
- Esteradan Rapier-WASM alustetaan `PhysicsWorker.ts`:ssä. Kiinteä askel 1/60 s; kolme kierrätettyä siirrettävää puskuria, ei SharedArrayBuffer-pakkoa. `PhysicsClient.frame` on voimassa vain seuraavaan worker-viestiin asti. Älä säilytä sen taulukkonäkymiä async-rajan yli. Tekoälyllä on oma simulaatio. Ratamuodot ovat `src/modes`-hakemistossa ja erikseen ladattavat kilpailut `src/festival`-hakemistossa. Aikataulu ja pisteytys: `Schedule.ts`.
- `src/world/TrackPlan.ts` tuottaa yhteisen törmäys- ja piirtosuunnitelman. -Z etenee maaliin. Siemen ohjaa splineä ja lauttoja, ei opeteltavien esteiden järjestystä. Huoneen verkkopäivitykset n. 20 Hz. Ohjaus- ja fysiikkataajuus eivät ole samoja kuin ruudunpäivitys.
- `public/modellit/` sisältää siirretyt alkuperäiset tiedostot. GLB:ssä käytetään tekijän animaatioita. FBX:n liike luodaan luilla ohjelmallisesti; Three.js rajoittaa ihon painot neljään per kärki. Vaatteet ja muut pinnat luodaan ohjelmallisesti. Asusteet perustuvat käyttäjän Kumpukuume-projektiin. Ulkoisia kuvia ei haeta. Katso `public/CREDITS.txt`, `public/AnimeShader.md` sekä `public/LICENSE-*`. Mallien jakeluoikeudet on varmistettava ennen ulkopuolista julkaisua.

## Julkaisu (GitHub Pages)

Peli on julkaistu osoitteessa **https://omaquu.github.io/juomapeli/**.

- `main` -haarassa on lähdekoodi.
- `gh-pages` -haarassa on valmis build (`npm run build`), ja se palvelee GitHub Pages -sivustoa juuri tai juuren tasolla.
- Build on tehty `base: './'` -asetuksella, joten se toimii alikansiossa `https://omaquu.github.io/juomapeli/` ilman muutoksia.
- Verkkopelaaminen ei vaadi lisäasetuksia: käytä samalla peliversiolla, anna huonekoodi ja liity. PeerJS käyttää julkista signalointipalvelua.

## Testit

`npm test` tarkistaa TypeScriptin, 256 siementä ja Rapier-simulaation. `npm run build` tekee erillisen dist-kansion. Selaintesti: `npx playwright install chromium`, `npm run preview -- --host 127.0.0.1 --port 5276 --strictPort` ja toisessa terminaalissa `npm run broker`. Suorita sitten `node tools/studio.mjs`, `node tools/peer.mjs`, `node tools/arenaPeers.mjs` ja `node tools/festival.mjs`. Testit ajavat tällä koneella osoitetta `http://127.0.0.1:5276/?local`, kahdella eristetyllä selainistunnolla ja paikallisella PeerServerillä. Kilpailutesti käyttää ohjelmallista tasapainon korjausta sekä oikeita näppäintapahtumia. Tulokset eivät takaa nettipelin yhteyttä tai samaa suorituskykyä kaikilla laitteilla. `?hud=0` piilottaa käyttöliittymän.

`tools/shader.mjs` on erillinen testi skillin malliparille: tarjoa sen `templates` Viten kautta portissa 5328. `src/core/AnimeShader.ts` on itsenäinen kopio eikä lue Hermeksen kansioita. Käytä skillin nimeä `threejs-anime-shader` myös muissa projekteissa.