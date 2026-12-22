# Mayhem Madness. Overdracht aan Claude.

## 22 december 2026. Muziek die versnelt tijdens de ontknoping.

Davy vroeg om spannendere muziek. De vier arena’s hebben nu elk 32 maten met een eigen openingsriff, een rustiger middenstuk en een opbouw naar de finale. De muziek versnelt één keer per duel zodra een van beide spelers nog één leven heeft of de klok op 30 seconden komt. Het nummer speelt op dezelfde plek verder. Bij een revanche of herstart begint de muziek weer op normaal tempo. Training houdt het gewone tempo. De spelregels, vechters en aanvalstiming zijn ongewijzigd.

| Arena | Nummer | Maatsoort | Timertikken per zestiende, normaal → finale |
| --- | --- | --- | --- |
| Sky Dock | Full Throttle | 4/4 | 12 → 11 |
| Frost Peak | Avalanche | 4/4 | 13 → 12 |
| Ember Core | Redline | 4/4 | 10 → 9 |
| Moon Grove | Night Hunt | 6/8 | 12 → 11 |

**Audio aanpassen.** In [src/main.asm](src/main.asm) zet `init_round` het veld `rush` op $2E terug op nul. Tijdens een duel stuurt `raise_tempo` commando 18 naar de SPC700. In [tools/sound.cjs](tools/sound.cjs) duurt een timertik ongeveer 8 ms. Het commando verkort de tijd per zestiende met één tik. De elf effecten op stemmen 6 en 7 behouden hun eigen interval van 16 ms. De melodie en begeleiding hebben een stereo-echo van 144 ms. Reserveer daarvoor $8000 tot en met $C7FF in het audiogeheugen. De BRR-samples worden in de broncode gesynthetiseerd. De huidige `assets/audio.bin` is 19.723 bytes groot. Controleer bij uitbreiding ook `endcode` in `build/game.lbl`. De grens in ROM-bank 0 is $FFC0.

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

De hoofdvloer loopt van x=28 tot en met x=227 met y=176. De bovenste platforms zijn 56 pixels breed. Houd de tekeningen, de platformtabellen in combat.asm en bewegende stroken in graphics.cjs op elkaar afgestemd. De achtergrondbanken zijn 1 voor de titel, 2 en 3 voor de menu’s, 4 tot en met 7 voor de arena’s en 10 voor de trofee. Banken 8 en 9 bevatten sprites, paletten en tekst. Bank 11 bevat de scrolltabellen.

## Teststatus en aandachtspunten.

- De SFC is 524.288 bytes groot en de SMC 524.800 bytes. De SHA-256-waarden staan in de README.
- In Snes9x 1.63 zijn alle vijf spelstanden, beide controllerpoorten, pauze, opnieuw starten, selectie en het einde van Arcade Tour gecontroleerd. De test in [tests/arcade.c](tests/arcade.c) haalde met Bolt op Easy via controllerinvoer alle negen rondes en keerde via het trofeescherm terug naar het titelscherm.
- In [tests/matches.csv](tests/matches.csv) staan 3.600 CPU-duels. De totale winstpercentages lagen tussen 47,5 en 53,8 procent. De helft van de proeven gebruikte nieuwe startwaarden na het afstellen. Kijk bij latere wijzigingen ook naar afzonderlijke combinaties. Kiko won 51 van de 80 duels tegen Toro.
- De belangrijkste resterende controles zijn twee menselijke spelers, een fysieke SNES en PAL-timing. De huidige NTSC-versie telt zestig spelstappen per seconde. Op een geforceerd 50 Hz-systeem kunnen de snelheid en het tijdsverloop afwijken.
