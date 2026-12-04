<div align="center">

<h1>🗓️ UngVakt</h1>

<p><strong>En enkel ukeplanlegger for skole og jobb – laget for unge arbeidstakere.</strong></p>

<p>
  <img alt="Ingen rammeverk" src="https://img.shields.io/badge/rammeverk-ingen-2563eb">
  <img alt="Ingen byggesteg" src="https://img.shields.io/badge/byggesteg-ingen-ea580c">
  <img alt="Vanilla JS" src="https://img.shields.io/badge/HTML%20%2B%20CSS%20%2B%20JS-vanilla-16a34a">
  <img alt="Data lagres lokalt" src="https://img.shields.io/badge/data-lagres%20lokalt-7c3aed">
</p>

<p>
  <a href="#-kom-i-gang">Kom i gang</a> ·
  <a href="#-installer-som-app">Installer</a> ·
  <a href="#-slik-bruker-du-appen">Bruk</a> ·
  <a href="#-import-fra-visma-inschool">Visma-import</a> ·
  <a href="#-aldersregler">Aldersregler</a> ·
  <a href="#-filer">Filer</a> ·
  <a href="#-tester">Tester</a>
</p>

</div>

<hr>

<p>
  Legg inn alderen din, skoletimer og arbeidsvakter, så får du en fargekodet uke med varsler
  basert på de norske reglene for arbeidstid for ungdom. Ingen rammeverk, ingen byggesteg og
  ingen server – åpne <code>index.html</code> i en moderne nettleser, så fungerer det.
</p>

<h2>✨ Funksjoner</h2>

<table>
  <tr>
    <td width="50%" valign="top">
      <h4>🎨 Farger og kalender</h4>
      <ul>
        <li>Egen farge på hver time og vakt (ferdige valg eller fargevelger)</li>
        <li>Dra blokker til ny dag eller tid, og dra i kantene for å endre varighet</li>
        <li>Lys og mørk modus, og egne utskriftsstiler</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h4>⚖️ Regler og varsler</h4>
      <ul>
        <li>Arbeidstidsreglene til Arbeidstilsynet sjekket mot alderen din</li>
        <li>Kollisjoner mellom skole og jobb markert i rødt</li>
        <li>Daglig og ukentlig arbeidstid, pluss månedlig anslag</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h4>📥 Visma-import</h4>
      <ul>
        <li>Hent timeplanen din fra Visma InSchool med et bokmerke</li>
        <li>Rom, lærer og farge tas med, og importerte timer låses</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h4>🔒 Personvern</h4>
      <ul>
        <li>Alt lagres i nettleseren (<code>localStorage</code>)</li>
        <li>Ingenting sendes til en server</li>
        <li>Demouke som viser de viktigste varslene</li>
      </ul>
    </td>
  </tr>
</table>

<h2>🚀 Kom i gang</h2>

<p>Dobbeltklikk på <code>index.html</code>, eller åpne den fra terminalen:</p>

<pre><code>open index.html        # macOS
xdg-open index.html    # Linux</code></pre>

<table>
  <tr>
    <td><strong>Demo med en gang</strong></td>
    <td><code>index.html?demo=1</code> – eller lenken <em>«eller se en demouke»</em> på første steg</td>
  </tr>
  <tr>
    <td><strong>Lagring</strong></td>
    <td><code>ungvakt:v1</code> (alder og timeplan) og <code>ungvakt:theme</code> (tema)</td>
  </tr>
  <tr>
    <td><strong>Slette alt</strong></td>
    <td><strong>Start på nytt</strong> – krever bekreftelse</td>
  </tr>
</table>

<h2>📲 Installer som app</h2>

<p>
  Når siden ligger på HTTPS (for eksempel GitHub Pages), kan den installeres som en
  egen app på hjemskjermen. Trykk på <em>Installer UngVakt</em> på første steg eller
  på installasjonsknappen i toppen, eller bruk nettleserens eget valg:
</p>

<table>
  <tr>
    <td><strong>Android (Chromium)</strong></td>
    <td>Chrome, Edge, Brave, Opera eller Samsung Internet: menyen <em>⋮</em> → <em>Installer app</em> / <em>Legg til på Hjem-skjermen</em></td>
  </tr>
  <tr>
    <td><strong>Firefox på Android</strong></td>
    <td>Menyen <em>⋮</em> → <em>Legg til på hjemskjermen</em> (snarvei), eller <em>Last ned offline-kopi</em></td>
  </tr>
  <tr>
    <td><strong>iPhone / iPad</strong></td>
    <td>Safari → Del-ikonet → <em>Legg til på Hjem-skjermen</em>. Firefox tilbyr også <em>Last ned offline-kopi</em></td>
  </tr>
  <tr>
    <td><strong>PC / Mac (Chromium + Safari)</strong></td>
    <td>Installasjonsikonet i adressefeltet, eller menyen → <em>Installer UngVakt</em> / <em>Legg til i Dock</em></td>
  </tr>
  <tr>
    <td><strong>Firefox på PC / Mac</strong></td>
    <td>Kan ikke installere nettapper – last ned offline-kopien, bokmerk siden, eller bruk en Chromium-nettleser</td>
  </tr>
</table>

<p>
  Firefox har ikke samme installasjonsvindu som Chromium og Safari. På Firefox viser
  installasjonsvinduet derfor en <em>Last ned offline-kopi</em>-knapp som lager en
  selvstendig HTML-fil. Filen kan åpnes direkte i nettleseren og fungerer uten nett,
  men gir ikke et eget app-ikon på hjemskjermen. Kopien lages i nettleseren fra filene
  som allerede ligger på nettstedet, så du trenger ikke laste opp noen ekstra fil.
</p>

<p>
  Etterpå åpnes UngVakt i et eget vindu, og appen fungerer uten nett. Installasjon
  fra <code>file://</code> støttes ikke av nettleserne, men planleggeren fungerer
  fortsatt når du åpner <code>index.html</code> direkte.
</p>

<h2>🧭 Slik bruker du appen</h2>

<p>Appen har fire steg: <strong>Alder → Skole → Jobb → Uke</strong>.</p>

<table>
  <tr>
    <th width="60">Steg</th>
    <th width="110">Navn</th>
    <th>Hva du gjør</th>
  </tr>
  <tr>
    <td align="center">1</td>
    <td><strong>Alder</strong></td>
    <td>
      Skriv inn alderen din. Er du 15 eller 16, svarer du også på om du fortsatt går på
      ungdomsskolen, fordi det avgjør hvilke regler som gjelder. En forhåndsvisning viser
      reglene for aldersgruppen din.
    </td>
  </tr>
  <tr>
    <td align="center">2</td>
    <td><strong>Skole</strong></td>
    <td>
      Legg inn timer mandag–fredag med dag, start, slutt, valgfritt navn, farge, rom og lærer.
      Tomrom mellom timene vises som pauser («Lille fri», og «Store fri» fra 30 minutter).
      Pausene beregnes automatisk fra timeplanen og kan ikke redigeres.
    </td>
  </tr>
  <tr>
    <td align="center">3</td>
    <td><strong>Jobb</strong></td>
    <td>
      Legg inn vakter på alle ukedager, også i helgen. Grensekortet og tipset per dag
      oppdateres mens du skriver. Har du ikke jobb ennå, kan du hoppe over steget og trykke
      <strong>Jeg har fått jobb</strong> senere.
    </td>
  </tr>
  <tr>
    <td align="center">4</td>
    <td><strong>Uke</strong></td>
    <td>
      Se varsler, nøkkeltall og kalender. Her finner du også reglene for alderen din og
      <strong>Start på nytt</strong>.
    </td>
  </tr>
</table>

<p>
  Timer og vakter kan redigeres, dupliseres og slettes fra listene og fra kalenderen.
  Varsler kan lukkes når du har sett dem.
</p>

<h3>📆 Kalenderen</h3>

<table>
  <tr><td><strong>Flytt</strong></td><td>Dra en blokk til en annen dag eller et annet tidspunkt</td></tr>
  <tr><td><strong>Endre varighet</strong></td><td>Dra i øvre eller nedre kant av blokken</td></tr>
  <tr><td><strong>Snapping</strong></td><td>15 minutter (også minste varighet)</td></tr>
  <tr><td><strong>Skole</strong></td><td>Holder seg mandag–fredag. Arbeid kan flyttes til alle dager.</td></tr>
  <tr><td><strong>Avbryt</strong></td><td>Trykk <kbd>Esc</kbd> mens du drar</td></tr>
  <tr><td><strong>Smale skjermer</strong></td><td>Kalenderen scroller sidelengs</td></tr>
</table>

<h2>📥 Import fra Visma InSchool</h2>

<p>Du kan hente timeplanen fra Visma i stedet for å legge inn timene for hånd:</p>

<ol>
  <li>På skolesiden, velg <strong>Last ned timeplanen fra Visma</strong>. Du får et bokmerke (eller en kode du kan kopiere).</li>
  <li>Logg inn i Visma, åpne timeplansiden og kjør bokmerket. Det laster ned <code>timeplan.json</code> for uka.</li>
  <li>Velg filen i UngVakt med <strong>Importer</strong>.</li>
</ol>

<details>
<summary><strong>Hva skjer ved import?</strong></summary>
<br>
<ul>
  <li>Bare timer mandag–fredag blir med. Avlyste timer hoppes over.</li>
  <li>Fagnavn brukes som tittel. Gruppekoder med «/» brukes ikke som navn.</li>
  <li>Rom, lærer og farge fra Visma tas med.</li>
  <li>Timer som henger sammen med samme fag, rom og lærer slås sammen til én økt.</li>
  <li>Importerte timer er <strong>låst</strong> (vist med en lås). Egne timer berøres ikke.</li>
  <li>En ny import erstatter forrige import. Du kan også fjerne hele importen.</li>
  <li>Appen husker hvilken uke filen gjelder, og spør om du vil fortsette eller importere på nytt når timeplanen er eldre enn denne uka.</li>
</ul>
<p>
  Bokmerket leser timeplan-ID-en fra siden (<code>index_typeId</code>) og henter data fra
  Vismas <code>timetablev2</code>-endepunkt med innloggingen din. Alt skjer i nettleseren din.
</p>
</details>

<h2>⚖️ Aldersregler</h2>

<p>
  Reglene bygger på
  <a href="https://www.arbeidstilsynet.no/arbeidstid-og-organisering/tilrettelegging/ungdom-i-arbeid/arbeidstid-for-personer-under-18-ar/">Arbeidstilsynets veiledning for personer under 18 år</a>.
  Appen er et planleggingsverktøy og ingen juridisk rådgivning.
</p>

<table>
  <tr>
    <th>Gruppe</th>
    <th>Daglig grense</th>
    <th>Ukentlig grense</th>
    <th>Nattarbeid</th>
    <th>Hvile</th>
    <th>Overtid</th>
  </tr>
  <tr>
    <td>Under 15, eller 15–16 og fortsatt på ungdomsskolen</td>
    <td>2 t på skoledager<br>7 t på dager uten skole</td>
    <td>12 t i en skoleuke</td>
    <td>Ikke mellom 20:00 og 06:00</td>
    <td>14 t sammenhengende</td>
    <td>Ikke tillatt</td>
  </tr>
  <tr>
    <td>15–17, ferdig med ungdomsskolen</td>
    <td>8 t</td>
    <td>40 t</td>
    <td>Hovedregel: ikke mellom 21:00 og 06:00</td>
    <td>12 t sammenhengende</td>
    <td>Ikke tillatt</td>
  </tr>
  <tr>
    <td>18+</td>
    <td colspan="5" align="center">Voksenregler (normalt 40 t i uka)</td>
  </tr>
</table>

<p>
  For den strengeste gruppen bruker appen skoleukereglene (2 t / 7 t / 12 t).
  Reglene for skoleferie (7 t per dag og 35 t per uke) sjekkes <strong>ikke</strong>,
  fordi appen går ut fra en vanlig skoleuke.
</p>

<p>Varslene har tre nivåer: 🔴 <strong>feil</strong> (regelbrudd eller kollisjon), 🟠 <strong>advarsel</strong> og 🔵 <strong>info</strong>.</p>

<table>
  <tr>
    <th width="50%">✅ Dette sjekkes</th>
    <th width="50%">🚫 Dette sjekkes ikke</th>
  </tr>
  <tr>
    <td valign="top">
      <ul>
        <li>Skole og jobb som overlapper (ett varsel per sammenhengende overlapp)</li>
        <li>To arbeidsvakter som overlapper hverandre</li>
        <li>Daglige grenser (under 15: 2 t / 7 t, 15–17: 8 t)</li>
        <li>Ukentlige grenser (12 t eller 40 t)</li>
        <li>Nattarbeid: 20:00–06:00 (feil) og 21:00–06:00 (advarsel)</li>
        <li>Daglig hvile mellom vakter på påfølgende dager (14 t eller 12 t)</li>
        <li>Voksne: ingen ungdomsgrenser, men kollisjoner meldes, og over 40 t gir bare info</li>
      </ul>
    </td>
    <td valign="top">
      <ul>
        <li>Pauser og avbrekk (f.eks. 30 minutter etter 4 t 30 m)</li>
        <li>48 timers sammenhengende ukehvile</li>
        <li>Skoleferie og feriegrenser</li>
        <li>Kombinert grense på 8 t/dag og 40 t/uke for arbeid som er del av læreplanen</li>
        <li>Hvilke typer arbeid som er tillatt, særlig for under 15</li>
        <li>Unntak og dispensasjoner (kultur, idrett, enkelte nattjobber, tid til 23:00)</li>
        <li>Reisetid, delte vakter, overtid for voksne og lokale avtaler</li>
        <li>Flere uker på rad (hvile mellom søndag og neste mandag)</li>
      </ul>
    </td>
  </tr>
</table>

<h2>📌 Forutsetninger</h2>

<ul>
  <li>Skole er mandag–fredag. Arbeid kan ligge på alle dager.</li>
  <li>En vakt starter og slutter samme dag. Vakter over midnatt avvises med en feilmelding.</li>
  <li>Spørsmålet om ungdomsskole stilles bare ved 15 og 16 år. Fra 17 gjelder reglene for 15–17, og fra 18 behandles du som voksen.</li>
  <li>Klokkeslett skrives som <code>TT:MM</code>.</li>
  <li>Arbeidstiden regnes ut fra det du har lagt inn her. Har du flere jobber, må du legge inn alle vaktene.</li>
  <li>Timer over en grense vises likevel. Appen advarer, men blokkerer ikke.</li>
  <li>Månedsanslaget er et estimat: ukesummen ganges med 52/12 (ca. 4,33 uker per måned), ikke en sum for en bestemt kalendermåned.</li>
</ul>

<h2>📁 Filer</h2>

<table>
  <tr><th>Fil</th><th>Innhold</th></tr>
  <tr><td><code>index.html</code></td><td>Markup, ikoner og de fire visningene</td></tr>
  <tr><td><code>styles.css</code></td><td>Layout, kalender, varselkort, lys/mørk modus, responsiv og utskrift</td></tr>
  <tr><td><code>logic.js</code></td><td>Rene funksjoner for tid, overlapp, aldersregler, validering og Visma-parsing</td></tr>
  <tr><td><code>app.js</code></td><td>Tilstand, <code>localStorage</code>, skjemaer, navigasjon, kalender og tegning</td></tr>
  <tr><td><code>test.js</code></td><td>Node-tester for <code>logic.js</code></td></tr>
  <tr><td><code>manifest.json</code></td><td>Navn, farger og ikoner for installasjon på hjemskjermen</td></tr>
  <tr><td><code>sw.js</code></td><td>Service worker som gjør appen tilgjengelig uten nett</td></tr>
  <tr><td><code>icons/</code></td><td>Appikoner i SVG og PNG (vanlige, maskable og Apple)</td></tr>
  <tr><td><code>README.md</code></td><td>Denne filen</td></tr>
</table>

<p>
  <code>logic.js</code> har ingen DOM-avhengighet og kjører både i nettleseren
  (<code>window.ScheduleLogic</code>) og i Node (<code>require</code>).
</p>

<h2>🧪 Tester</h2>

<pre><code>node test.js</code></pre>

<p>
  Testene dekker tidskonvertering og formatering, sammenslåing av intervaller, overlapp,
  aldersgrupper, daglige og ukentlige grenser, nattarbeid, hvile, voksenregler, demouka og
  Visma-import (rom, lærer, sammenslåing og utdatert timeplan).
</p>

<p>Syntakssjekk:</p>

<pre><code>node --check logic.js
node --check app.js</code></pre>

<h2>📝 Merknader</h2>

<ul>
  <li>Installasjon, offline-modus og service worker krever HTTPS eller <code>localhost</code>. Åpner du <code>index.html</code> fra <code>file://</code>, virker alt annet som før.</li>
  <li>Appen er laget for å fungere fra <code>file://</code>. Støtten for <code>localStorage</code> på fil-adresser varierer. Blokkerer nettleseren lagring, fungerer planleggeren fortsatt i den åpne økten.</li>
  <li>Hver time er 60 px høy i kalenderen.</li>
  <li>
    Demoen bruker alder 14: skole mandag–fredag og jobb mandag, tirsdag, torsdag og lørdag.
    Den gir med vilje tre feil: kollisjon mellom skole og jobb på tirsdag, en ukesum på 13 t mot
    grensen på 12 t, og en vakt på 3 t på tirsdag mot grensen på 2 t på skoledager.
  </li>
</ul>

<hr>

<p align="center">
  <sub>
    Dette er veiledning til planlegging. Sjekk gjeldende regler hos
    <a href="https://www.arbeidstilsynet.no/arbeidstid-og-organisering/tilrettelegging/ungdom-i-arbeid/arbeidstid-for-personer-under-18-ar/">Arbeidstilsynet</a>
    eller en voksen du stoler på før du bruker dem i en reell jobbsituasjon.
  </sub>
</p>