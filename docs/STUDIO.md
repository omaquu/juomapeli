# Hahmostudio · toteutussuunnitelma

Pohja: 21 lajia, pelaajan GLB- ja FBX-urheilijat, oma Three.js-animeshader, Rapier-työntekijä. Alkuperäisiä malleja tai hiuspakettia ei ylikirjoiteta. Muokattavat hahmot ovat aikuisia. Pidetään urheiluasun peittävä pohjakerros myös vaatteita vaihdettaessa.

## Työnjako ja rajapinnat

Yhteinen sopimus: src/core/Types.ts. Look-lisäkentät valinnaisia. Vartalo ja kasvot −1…1, oletus 0. Liike ja syvyys 0…1, oletus 0.65. Värit #rrggbb, valinnat kokonaislukuja nollasta. Säilytetään vanhat tunnisteet. Alle 350 riviä/moduuli. Ei päällekkäisiä kirjoituksia. Agenttien tulee käyttää omia tools/ ja qa/ etuliitteitä ja tarvittaessa Viten omaa testipalvelinta (node node_modules/vite/bin/vite.js --host 127.0.0.1 --port PORT --strictPort --bypass-lock); EI buildia tai dist-muutoksia. Testaa visuaalisesti Playwrightilla oikeilla urheilijoilla.

1. Vartalo / 5411: kit/Pattern.ts ja Motion.ts, uudet apurit. patternFor(m,female,look?) ja registerKit(m,female,pieces,look?). Reisien, pohkeiden, rinnan, takamuksen, lantion, vatsan ja ylävartalon muoto + motion-jousi. Säilytä skin ja vaatekerrokset samassa liikkeessä.
2. Muotokuva / 5412: FaceGenerator, portrait/Illustration, Neck, uudet kasvoapurit. Paranna erityisesti miehen kasvoja. Kasvoagentti vastaa myös headSize-skaalasta head-socketille kerran ja kaulasaumasta. Vie makeupNames:string[] FaceGeneratorista. Pose.emotion tai automaattiset ilmeet, meikit, iiriksen syvyys.
3. Hiukset / 5413: Hair, portrait/Cuts ja Silk, KumpuCaps + uudet hiusapurit. hairNames 105 alkuperäistä ja 95 selkeästi merkittyä uutta muunnelmaa. Hiusten liike, hatut. Olemassa oleva kutsurajapinta. Hattu syntyy heti hair-kutsun jälkeen.
4. Asut / 5414: TeamKit, kit/Tailoring, Fabric, SummerDress + uudet vaateapurit. Vie tops,bottoms,patterns:string[] tiedostosta src/entities/kit/Designs.ts. Kutsu patternFor ja registerKit look-argumentilla. Kustomoitavat kuviot ja värit, erilliset puettavat kerrokset.
5. Asusteet / 5415: src/entities/extras/index.ts + saman kansion apurit. Vie footwearNames,hosieryNames,neckwearNames:string[] ja extras(model:T.Group,head:T.Group,spine:T.Group,waist:T.Group,look:Look):void. Jalkineiden socketit shoeL,shoeR. Sukkahousut, sukat, goottikorut ja kengät.
6. Pinnat / 5416: src/entities/Exposure.ts (exposure(model:T.Group):(p:Pose,dt:number)=>void), uudet apurit ja world/weather/RaceWeather.ts. Pose.weather, soaked, mud/crawl. Pisarat, muta, lumisade ja kertyminen, kuivuminen. Säilytä onBeforeCompile-ketju.
7. Valo / 5417: core/Stage, Ink, AnimeShader, ui/Graphics.ts ja omat apurit. new Graphics(stage:Stage) kytkeytyy #options-painikkeeseen. Sisä- ja ulkovalo, säädettävä cel, laatu ja FPS. Pääagentti poistaa Engine.sunlight-ylikirjoituksen ja asettaa stage.weather = sky ennen stage.view-kutsua. Toteuta Stage.weather:Weather.
8. Liike / 5418: AthleteRig, RunnerStride ja liikeapurit. Miehen tyhjäkäynti, kädet, juoksu, siirtymät; säilytetään alkuperäinen GLB ja luuranko.
9. Pääagentti: hahmostudio, videovalikon kytkentä, pelitilanteet ja lumi, tietojen validointi, tallennus ja PeerJS, suorituskyky ja julkaisu.

## Hyväksyminen

Vertaa muotokuvia ja kokonaisia hahmoja etu-, sivu- ja takakulmasta, paikallaan ja liikkeessä. Tarkista ääriarvot, hatut, vaatteet, ilmeet, eri säät, liikkuva kamera, sisä–ulkosiirtymä ja laatuasetukset. Tarkista tallennuksen palautuminen, vanha profiili, kaksi selainta, kilpailut ja editori. Kokoa peli ja lähdekoodi vasta onnistuneen tuotantotestin jälkeen.