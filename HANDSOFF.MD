# Mayhem Madness. Overdracht aan Claude.

## Uploaden naar GitHub zonder vastlopen.

Grote uploads via een chatkoppeling zijn eerder blijven hangen, waarna de tijdelijke werkmap weg was. Kleine uploads en een gewone `git push` werkten wel. De oorzaak is waarschijnlijk de omvang en niet de toegangsrechten. Daarom:

1. **Stel het werk eerst veilig.** Geef Davy vóór de eerste schrijfactie een ZIP met alleen de gewijzigde bestanden op hun oorspronkelijke pad. Noem de basiscommit en de doelbranch.
2. **Gebruik bij voorkeur een echte `git push`** vanuit een clone, als je omgeving dat kan. Dan gaat alles als één pakket.
3. **Gebruik anders de koppeling in kleine stappen.** Maak eerst de branch. Stuur alleen gewijzigde tekstbestanden, hooguit zo'n 5 bestanden of 1 MB per stap (een vuistregel, geen limiet van GitHub). Zet als het kan eerst alle bestanden klaar en maak aan het eind één commit, zodat de branch nooit half is bijgewerkt.
4. **Stuur geen grote of binaire bestanden via de koppeling** (grofweg alles boven 1 MB, en geen base64 in een opdracht). Hier zijn dat vooral de ROM's en de afbeeldingen in `art/`. Lever die in de ZIP: Davy laat Claude ze pushen of uploadt ze op github.com (25 MB per bestand in de browser; boven 100 MB weigert GitHub een bestand).
5. **Blijft een schrijfactie hangen, kijk dan eerst.** Lees de nieuwste commit op de branch, want de actie kan gelukt zijn. Probeer het één keer opnieuw met minder bestanden. Hangt het weer, stop dan en lever de ZIP. Blijf niet herhalen.
6. **Controleer voordat je zegt dat het klaar is.** Lees de branch terug, vergelijk de bestandslijst en groottes met je eigen kopie en meld de commit-SHA en wat niet is geüpload.
7. **Laat weg:** caches, tussentijdse bouwbestanden, `node_modules` en ZIP's in de ZIP. Nooit force-pushen en nooit nieuwer werk op `main` overschrijven.

## 23 december 2026. Vijf bewegende arena’s.

**Spel.** De eerste vier arena’s zijn behouden. Het [nieuwe keuzescherm](preview/arenas.png) heeft drie rijen van drie en loopt aan de randen door. In 2P Versus kan iedere speler kiezen. X kiest uit alle negen. Arcade Tour volgt de negen velden in leesvolgorde en behoudt het veld bij een herkansing. De hoofdvloer blijft op y=176. Alle tien vechters kunnen de bovenste platforms berijden, erdoor springen of met omlaag zakken.

| ID | Arena | Beweging | Muziek en commando |
| --- | --- | --- | --- |
| 4 | [Neon Rush](preview/neon-rush.png) | Twee treinen passeren elkaar op verschillende hoogtes | Slipstream · 20 |
| 5 | [Tide Ruins](preview/tide-ruins.png) | Tegengesteld bewegende liften | Undertow · 21 |
| 6 | [Dune Vault](preview/dune-vault.png) | Poorten die naar het midden schuiven en aan de uiteinden wachten | Jackal Oath · 22 |
| 7 | [Gear Keep](preview/gear-keep.png) | Twee vierkante banen met een stop op iedere hoek | Escapement · 23 |
| 8 | [Star Fall](preview/star-fall.png) | Twee kristallen aan weerszijden van één ellips | Nova Cascade · 24 |

**Fysica en beeld.** [tools/arenas.cjs](tools/arenas.cjs) genereert per arena één baan van 256 simulatiestappen voor beeld en botsingen. [src/arenas.asm](src/arenas.asm) bewaart de Q12.4-posities en fase op $0190–$01A1. Een landing vergelijkt de vorige voetpositie met de oude platformhoogte en de nieuwe met de huidige. Staande spelers krijgen eerst de verplaatsing van hun platform. Pauze, hitstop en uitslag stoppen de baan. De vijf PNG’s in art/stage4.png tot en met art/stage8.png zijn de landschappen. [tools/ledges.cjs](tools/ledges.cjs) tekent de vloeren en losse plateaus. Draai na wijzigingen aan het beeld of de startpositie eerst `node tools/menu.cjs` en daarna `make`.

**Geheugen.** De LoROM is nu 1 MiB, met headerwaarde $0A. Banken 16–20 bevatten de vijf achtergronden. Bankparen 21/22 tot en met 29/30 bevatten per arena 64 verschoven versies van een platform. In de eerste bank van elk paar staan vanaf $E000 de HDMA-stroken. Bank 31 bevat de bewegingstabellen op $8000–$A7FF en vanaf $B000 het vervolg van de 30.199 bytes grote SPC700-image. De eerste $3800 bytes zitten in bank 0. De smalle menutekst zit nu in bank 9 op $D600. BG2 gebruikt palet 7 en VRAM-woordadressen $5000 voor de tegels en $5C00 voor de kaart. De schaduwkaart gebruikt WRAM $1000–$17FF. In VBlank gaan per beeld 4.704 bytes naar OAM en VRAM inclusief de interface. De platforms kosten geen extra sprites. `endcode` staat op $ED83.

**Getest.** Beide ROM’s doorliepen [de arenatest](tests/arenas.c) in Snes9x 1.63. Per formaat klopten de zichtbare bovenranden in 2.560 controles over vijf volledige cycli. Arcade Tour, het uitslagmenu en de gevechtsproeven slaagden. Bij 420 beelden per nieuwe arena waren beeld en stereo-audio tussen SFC en SMC gelijk. [16.200 CPU-duels](BALANCE.md) gaven winstpercentages van 46,0 tot 54,3 procent. De eerste 7.200 duels hadden dezelfde uitkomst als voorheen. Test vooral de kruising van de twee banen op echte NTSC-hardware en controleer PAL-timing. De eerdere notities hieronder beschrijven oudere builds.

## 22 december 2026. Uitslagmenu voor beide spelers en Power Strike.

**Probleem uit de foto.** De vorige ROM negeerde op het uitslagscherm alle invoer van speler twee en de eerste 42 frames van speler één. Dit is gereproduceerd met Moss tegen Vex op Frost Peak. Het [nieuwe menu](preview/results.png) reageert direct op een nieuwe druk. Een knop die tijdens de knock-out al vastzat moet je eerst loslaten. In 2P Versus kan iedere speler met omhoog en omlaag kiezen en met A of Start bevestigen. X opent de vechterkeuze en Select gaat naar het titelscherm. Beide controllers werken ook op het arenascherm. Arcade slaat de arenakeuze over en behoudt de opties voor opnieuw proberen, de volgende ronde en de trofee. De pauzeknop tijdens het gevecht blijft op controller één.

**Implementatie.** In [src/flow.asm](src/flow.asm) voegt `shared_keys` alleen voor 2P de nieuwe knopdrukken van beide controllers samen. Bij de uitslag zet `scorewin` de selectie op rij nul. `resultRow` gebruikt $58. [src/paint.asm](src/paint.asm) tekent de gouden keuzebalk met omgekeerde letters op BG3-tegels $81–$9F. Y en kort A tonen alleen de vechterpose en de flits op een geraakte tegenstander. De oude lijn en boog vóór de vechter zijn verwijderd. De gewone botsingsafstanden blijven behouden. De lijntegel blijft beschikbaar voor Inky.

**Power Strike.** Houd A vast zonder omhoog of omlaag in te drukken. Bij actie 2 pauzeert de slag op leeftijd 8. De tegenstander kan de vechter tijdens het opladen raken. Loslaten start de slag. Na 60 extra frames volgt de slag automatisch. Volledig opladen geeft 10 procentpunten extra schade, 7 pixels extra bereik en 30 eenheden extra lanceerkracht. In [src/combat.asm](src/combat.asm) staan de tellers op $0184 en de vastgehouden knoppen op $0188, elk met offset 0 of 2. Houd bij wijzigingen de meter, de vonken en de aanvalstabel in [COMBAT.md](COMBAT.md) gelijk. De CPU kan op Normal en Expert maximaal 32 extra frames wachten. In [src/obj.asm](src/obj.asm) gebruiken de vier vonken per speler OAM-slots 36–43 en tegels $90–$93. De [elektrische uithaal](preview/power-strike.gif) gebruikt tegel $40 van de tweede OBJ-pagina.

**ROM-indeling.** De audio is byte voor byte behouden. De eerste 16.384 bytes staan in bank nul. De laatste 4.014 bytes staan vanaf $09:D600 na de alternatieve paletten. [tools/rom.cjs](tools/rom.cjs) controleert die ruimte en [src/audio.asm](src/audio.asm) zet de overdracht naar de SPC700 voort zonder de teller te resetten. Bouw de ROM via de bestaande Makefile.

**Controles.** De SMC en SFC zijn opnieuw opgebouwd en in Snes9x 1.63 getest. [tests/results.c](tests/results.c) speelt per formaat tien volledige lokale duels met alleen controllerinvoer. [tests/moves.c](tests/moves.c) controleert alle tien vechters op beide poorten, waaronder handmatig loslaten, automatisch afvuren, onderbreken, afweren, de twee meters en het verdwijnen van de gewone aanvalsoverlays. De arcadeproef haalde de trofee. Na toevoeging van opladen zijn [7.200 CPU-duels](BALANCE.md) opnieuw gespeeld. Het winstpercentage loopt van 45,8% tot 55,2%. Test nog op een fysieke SNES en met twee menselijke spelers.

## 22 december 2026. Vier nieuwe aanvallen voor alle tien vechters.

Druk richting en aanval tegelijk in. Omlaag + Y is Low Sweep, een lage glijaanval van 8%. Omlaag + A op een platform geeft Ground Slam, een schokgolf van 12% naar beide kanten. Omhoog + A is Sky Break, een opwaartse slag van 11%. Omlaag + A in de lucht is Meteor Dive van 13%. Die slaat een tegenstander in de lucht omlaag en laat een tegenstander op de grond omhoog stuiteren. Y op het titelscherm opent de bijgewerkte uitleg. Training toont de herkende combinatie onder het podium en meldt HIT bij een treffer. [Bekijk de vier aanvallen](preview/moves.gif).

**Besturing en timing.** In [src/combat.asm](src/combat.asm) gebruiken de aanvallen acties 4 tot en met 7 en trefferstijlen 13 tot en met 16. De invoerbuffer onthoudt de richting zes frames. Voor omlaag + A bepaalt de positie bij het uitvoeren welke aanval start. Bij de landing gaat de duik zo nodig door naar frame 19. De treffer blijft mogelijk tot en met frame 21. De vlag `cbConnected` voorkomt dubbele schade. Omlaag alleen laat je nog door een platform zakken. Omhoog alleen blijft springen. Het [overzicht van de aanvalstijden](COMBAT.md) volgt de tabellen `cbMoveStart`, `cbMoveStop` en `cbMoveEnd`.

**Beeld.** [tools/graphics.cjs](tools/graphics.cjs) tekent zes 32 × 32-effecten in de tweede OBJ-pagina op $88, $8C, $C0, $C4, $C8 en $CC. [src/obj.asm](src/obj.asm) combineert de bestaande vechterposes met bewegende slagen, een korte aanloop voor de sprong, een vuurstreep, een trefkring en een uitwaaierende grondgolf. De extra helft van de golf gebruikt OAM-slots 34 en 35. Houd rekening met de SNES-limiet van 34 sprite-tegels per beeldlijn. [src/paint.asm](src/paint.asm) bewaart de laatste aanval in Training op $56. De bestaande muziek en intro zijn behouden.

**Controle.** [tests/moves.c](tests/moves.c) zette in Snes9x 1.63 de beginsituaties in WRAM en stuurde beide controllerpoorten aan. Beide ROM-formaten doorliepen elk 12.322 beelden voor de tien vechters. De tests controleren onder meer de schade, animatietegels, invoerbuffer, platforms, afweren en gelijktijdige treffers. Ook het overslaan van de intro en alle negen Arcade Tour-gevechten slaagden in beide versies. De beeld-, geluids- en RAM-controles in de vier arena’s waren gelijk voor SMC en SFC bij gelijke invoer. Bouw- en testcommando’s staan in de [README](README.md).

**Balans.** [src/cpu.asm](src/cpu.asm) gebruikt dezelfde richtingscombinaties als de speler. Laat de CPU terughoudend zijn met duiken buiten het podium. In de eerste proef met veel luchtacties won Kiko 59,2% en Cinder 39,3%. Na bijstelling liggen de totale winstpercentages in [7.200 CPU-duels](BALANCE.md) tussen 45,8 en 54,9%. Test vooral Roxy tegen Vex en Cinder op Frost Peak met twee menselijke spelers.

## 22 december 2026. Acht Steam-afbeeldingen.

[Het overzicht](art/steam/README.md) bevat de oorspronkelijke PNG’s met hun afmetingen. [Store](art/steam/Store/) bevat Main, Header, Small en Vertical. [Library](art/steam/Library/) bevat Capsule, Header, Hero en Logo. De twee headers zijn allebei 920 × 430 en hebben elk een eigen compositie. Houd de Hero zonder tekst en plaats het transparante logo als losse laag linksonder. Alle acht bestanden komen byte voor byte overeen met de geleverde ZIP. Ze staan los van de SNES-build. Er is niets op Steam gepubliceerd.

## 22 december 2026. Invict-intro en nieuwe titelmuziek.

Bij het opstarten verschijnt het originele pixelwapen van Invict Game Studio. De vleugels komen samen, het zwaard valt op de slag van de jingle in het schild en een lichtstreep loopt over de letters. De animatie duurt 225 beelden, ongeveer 3,75 seconden op NTSC. Speler één kan de intro overslaan met Start, A of B. Eerst loslaten en opnieuw drukken om op het titelscherm verder te gaan. Terugkeren uit een gevecht of de trofee start de intro niet opnieuw.

**Beeld.** [src/studio.asm](src/studio.asm) draait één keer na `audio_init` en vóór `title_enter`. [tools/studio.cjs](tools/studio.cjs) leest het originele [Invict-logo](art/invict.png) op zijn oorspronkelijke pixelraster. Alleen het wapen en de twee regels van de studionaam zijn in beeld. De animatie gebruikt losse sprites, een masker voor de tekst en een bewegende reflectie op het [bergmeer](art/invict-lake.png). Bij extra deeltjes de limiet van 34 sprite-tegels per beeldlijn blijven controleren. Bij overslaan moet `prevpad` bewaard blijven. De intro leent $36–$3B tot het titelscherm en zet de videoregisters na afloop terug.

**Audio.** Commando 19 start de eenmalige jingle. Het zwaard landt op frame 48, ongeveer 800 ms na de eerste noot. Commando 1 neemt het daarna over met *Riot Engine*, het nieuwe titel- en menunummer in G mineur met een riff in groepen van 3+3+2, een trager aanvoelend middenstuk en een reprise een octaaf hoger. Het nummer telt 24 maten op circa 170 BPM en herhaalt na 33,75 seconden. De arenanummers, commando 18 en de gevechtseffecten zijn behouden.

**Controle.** Beide ROM’s doorliepen de intro, de drie manieren om over te slaan en alle negen arcadegevechten in Snes9x 1.63. De drie extra testopties staan in de README. Bij de stilstaande eindpositie kwamen alle 7.274 gekleurde logopixels overeen met de bron na omzetting naar SNES-kleuren. De opnamen van de vier arena’s waren voor beide formaten gelijk bij dezelfde invoer. De [GIF](preview/invict.gif) is een opname voor de README. De ROM speelt de animatie zelf af.


## 22 december 2026. Muziek die versnelt tijdens de ontknoping.

Davy vroeg om spannendere muziek. De vier arena’s hebben nu elk 32 maten met een eigen openingsriff, een rustiger middenstuk en een opbouw naar de finale. De muziek versnelt één keer per duel zodra een van beide spelers nog één leven heeft of de klok op 30 seconden komt. Het nummer speelt op dezelfde plek verder. Bij een revanche of herstart begint de muziek weer op normaal tempo. Training houdt het gewone tempo. De spelregels, vechters en aanvalstiming zijn ongewijzigd.

| Arena | Nummer | Maatsoort | Timertikken per zestiende, normaal → finale |
| --- | --- | --- | --- |
| Sky Dock | Full Throttle | 4/4 | 12 → 11 |
| Frost Peak | Avalanche | 4/4 | 13 → 12 |
| Ember Core | Redline | 4/4 | 10 → 9 |
| Moon Grove | Night Hunt | 6/8 | 12 → 11 |

**Audio aanpassen.** In [src/main.asm](src/main.asm) zet `init_round` het veld `rush` op $2E terug op nul. Tijdens een duel stuurt `raise_tempo` commando 18 naar de SPC700. In [tools/sound.cjs](tools/sound.cjs) duurt een timertik ongeveer 8 ms. Het commando verkort de tijd per zestiende met één tik. De elf effecten op stemmen 6 en 7 behouden hun eigen interval van 16 ms. De melodie en begeleiding hebben een stereo-echo van 144 ms. Reserveer daarvoor $8000 tot en met $C7FF in het audiogeheugen. De BRR-samples worden in de broncode gesynthetiseerd. Met de studio-intro en het nieuwe titelnummer is `assets/audio.bin` 20.398 bytes groot. Controleer bij uitbreiding ook `endcode` in `build/game.lbl`. De grens in ROM-bank 0 is $FFC0.

**Bouwen en uitbrengen.** `make` maakt nu automatisch [MayhemMadness.sfc](MayhemMadness.sfc) en [MayhemMadness.smc](MayhemMadness.smc). De SMC bevat een copierheader van 512 bytes gevolgd door de volledige SFC. Bij een wijziging in ROM-grootte, mapper of SRAM moet je ook de header in [tools/rom.cjs](tools/rom.cjs) nalopen. Werk na een audiowijziging de broncode, `assets/audio.bin`, beide ROM’s en de SHA-256-waarden in de README samen bij.

```sh
make
cmp -i 512:0 MayhemMadness.smc MayhemMadness.sfc
sha256sum MayhemMadness.sfc MayhemMadness.smc
```

**Getest in Snes9x 1.63.** Een schone build leverde beide ROM’s byte voor byte opnieuw op. Bij gelijke invoer waren de geluidsopnamen en gecontroleerde beeldframes op alle vier de podia gelijk tussen SFC en SMC. De menu- en arenamuziek liepen door bij herhaling en de fanfare eindigde in stilte. Met twee virtuele controllers zijn het laatste leven en de revanche in elke arena getest. Een duel zonder knock-outs op Sky Dock bevestigde ook de versnelling bij 30 seconden. De SMC doorliep met Bolt alle negen Arcade Tour-gevechten en het trofeescherm zonder clipping in de opname. [De arcadetest](tests/arcade.c) controleert nu per spelframe de vlag voor de versnelling. Voor een hoorbare controle kun je in 2P Versus speler twee tweemaal van het platform laten lopen.

## 22 december 2026. Eerste SMC.

De [eerste SMC met de eerdere soundtrack](https://github.com/davyschroeder/MayhemMadness/blob/c83e3849c83abc1e105650ddcf36ac0e1e26e6c7/MayhemMadness.smc) blijft beschikbaar voor vergelijking. De bestanden in de hoofdmap bevatten de nieuwe muziek.

## 22 december 2026. Eerste speelbare versie.

Davy wil een originele multiplayer-platformvechter voor de SNES met tien gebalanceerde vechters. De game en de spelershandleiding zijn Engelstalig. Bespreek wijzigingen met Davy in het Nederlands.

De ROM bevat een arcadereeks met negen rivalen en een trofee, VS CPU, lokale duels met twee controllers, training en CPU Showdown. Er zijn vier arena’s en drie CPU-niveaus. Iedere vechter heeft acht poses en een eigen special. Bij twee gelijke vechters krijgt speler twee een tweede kleurstelling. Een duel duurt maximaal 120 seconden met drie levens per speler. Voortgang blijft alleen tijdens de huidige sessie bewaard.

## Snel verder werken.

1. Controleer de huidige Git-status en lees [README.md](README.md), [COMBAT.md](COMBAT.md) en [BALANCE.md](BALANCE.md). Vergelijk bij nieuwe wijzigingen de broncode met deze momentopname.
2. Bouw vanaf de hoofdmap met `make`. De vereisten zijn Node.js 18 of hoger, ImageMagick 7, 64tass en Make. Met `TASS=/pad/naar/64tass make` kies je een lokale assembler.
3. Na uitsluitend een wijziging in assembler kun je na de eerste volledige build sneller bouwen met `node tools/rom.cjs`. De speelbare bestanden staan in de hoofdmap. De versnelde test-ROM in `build/test.sfc` bevat geen spelmenu, beeld of geluid.
4. Test het spel met Snes9x en draai de controles die bij je wijziging passen. Lever beide ROM-formaten samen met de bijbehorende bronbestanden. Zet nieuwe bevindingen en open punten boven aan deze overdracht.

## Waar zit wat.

| Bestand | Verantwoordelijkheid |
| --- | --- |
| [src/main.asm](src/main.asm) | Reset, polling tijdens VBlank, tijd, levens, winst en de afzonderlijke testmodus. |
| [src/ram.asm](src/ram.asm) | Gedeelde RAM-indeling. Waarden zijn 16 bits. X is 0 voor speler één en 2 voor speler twee. Posities en snelheden gebruiken 16 eenheden per pixel. |
| [src/flow.asm](src/flow.asm) | Menubesturing, beide controllers, rondes, pauze, revanche en trofee. |
| [src/paint.asm](src/paint.asm) en [src/obj.asm](src/obj.asm) | Tekst, interface, animatiekeuze, treffers, projectielen, richtingaanwijzers en deeltjes. |
| [src/studio.asm](src/studio.asm) en [tools/studio.cjs](tools/studio.cjs) | Invict-intro, spritebeweging, vensters, glans en water. |
| [src/video.asm](src/video.asm) | Mode 1, DMA naar VRAM, CGRAM en OAM, vervaging en HDMA voor bewegende achtergrondstroken. |
| [src/combat.asm](src/combat.asm) | Beweging, platformen, botsingen, treffers, speciale aanvallen en alle balanswaarden onderaan. |
| [src/cpu.asm](src/cpu.asm) | Reactietijd, aanvalskeuze, verdediging en herstel aan de rand. De CPU vult dezelfde invoervelden als een controller. |
| [src/audio.asm](src/audio.asm) en [tools/sound.cjs](tools/sound.cjs) | Upload naar de SPC700, melodieën, instrumenten en geluidseffecten. Elke arena heeft een eigen muzieklus. |
| [tools/graphics.cjs](tools/graphics.cjs) en [tools/pack-title.cjs](tools/pack-title.cjs) | Achtergronden, lettertype, effecten, extra kostuumpaletten en scrolltabellen. |
| [tools/pack-fighters.cjs](tools/pack-fighters.cjs) | Controleert alle pixels van de atlas en verpakt de animaties in 4bpp OBJ-tegels. |
| [tools/rom.cjs](tools/rom.cjs) | Bouwt beide ROM-formaten, schrijft de checksum en controleert de resetvector. |

## Grafische afspraken.

De volgorde van de rijen in [art/fighters.png](art/fighters.png) is Pip, Bolt, Roxy, Kiko, Vex, Toro, Inky, Lux, Cinder en Moss. Iedere rij heeft acht vakken van 32 × 32 pixels. De volgorde is rust, lopen, springen, snel, zwaar, special, geraakt en dekking. Iedere rij heeft maximaal vijftien zichtbare BGR555-kleuren en één transparante index. Pas bij wijzigingen aan de rustposes of arena’s ook de menuschermen aan met `node tools/menu.cjs` en bouw daarna opnieuw.

BG1 gebruikt de achtergrond op 256 × 224 pixels. BG3 verzorgt de interface met vier eigen paletten. De twee vechters gebruiken elk 4 KiB aan tegels. In VRAM zijn de woordadressen voor BG1, BG1-kaart, BG3-kaart, tekst en objecten respectievelijk $0000, $3800, $3C00, $4000 en $6000.

De hoofdvloer loopt van x=28 tot en met x=227 met y=176. De bovenste platforms zijn 56 pixels breed. Houd de tekeningen, de platformtabellen in combat.asm en bewegende stroken in graphics.cjs op elkaar afgestemd. De achtergrondbanken zijn 1 voor de titel, 2 en 3 voor de menu’s, 4 tot en met 7 voor de arena’s en 10 voor de trofee. Banken 8 en 9 bevatten sprites, paletten en tekst. Bank 11 bevat de scrolltabellen. De studio-intro gebruikt bank 12 voor het landschap, bank 13 voor de letters, sprites en HDMA-tabellen en banken 14 en 15 voor de animatiegegevens van 256 bytes per beeld. De ROM gebruikt nu alle zestien banken. In bank 0 staat `endcode` op $F21F, met 3.489 bytes tot de header.

## Teststatus en aandachtspunten.

- De SFC is 524.288 bytes groot en de SMC 524.800 bytes. De SHA-256-waarden staan in de README.
- In Snes9x 1.63 zijn alle vijf spelstanden, beide controllerpoorten, pauze, opnieuw starten, selectie en het einde van Arcade Tour gecontroleerd. De test in [tests/arcade.c](tests/arcade.c) haalde met Bolt op Easy via controllerinvoer alle negen rondes en keerde via het trofeescherm terug naar het titelscherm.
- In [tests/matches.csv](tests/matches.csv) staan 7.200 CPU-duels. De proef gebruikt twintig startwaarden per combinatie en arena. Roxy won 107 van de 160 duels tegen Vex. Bekijk de uitsplitsing per arena in [BALANCE.md](BALANCE.md).
- De belangrijkste resterende controles zijn twee menselijke spelers, een fysieke SNES en PAL-timing. De huidige NTSC-versie telt zestig spelstappen per seconde. Op een geforceerd 50 Hz-systeem kunnen de snelheid en het tijdsverloop afwijken.
