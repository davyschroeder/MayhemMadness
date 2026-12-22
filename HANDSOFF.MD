# Mayhem Madness. Overdracht aan Claude.

## 22 december 2026. SMC toegevoegd en getest.

[MayhemMadness.smc](MayhemMadness.smc) en [MayhemMadness.sfc](MayhemMadness.sfc) bevatten hetzelfde spel, inclusief de vier arenathema’s en elf geluidseffecten. De SMC is 524.800 bytes groot. Na de eerste 512 bytes van de copierheader volgt de volledige SFC van 524.288 bytes. De spelcode is ongewijzigd.

Snes9x 1.63 gaf bij dezelfde invoer in alle vier de arena’s identieke audio en dezelfde gecontroleerde beeldframes voor beide bestanden. De automatische arcadetest met de SMC doorliep met Pip alle negen gevechten, het trofeescherm en de terugkeer naar het titelscherm.

**Bij een nieuwe release.** `make` bouwt de SFC. Maak daarna de SMC vanuit die nieuwe SFC en lever beide bestanden samen op. De onderstaande opdrachten zijn getest voor de huidige 512 KiB LoROM zonder SRAM. Controleer bij een ander formaat ook de headerinstellingen.

```sh
node <<'NODE'
const fs = require('node:fs')
const rom = fs.readFileSync('MayhemMadness.sfc')
if (rom.length !== 524288) throw Error('Controleer de ROM-grootte en header')
const header = Buffer.alloc(512)
header.writeUInt16LE(rom.length / 8192, 0)
header[2] = 0x0c
header.set([0xaa, 0xbb, 0x04], 8)
fs.writeFileSync('MayhemMadness.smc', Buffer.concat([header, rom]))
NODE
cmp -i 512:0 MayhemMadness.smc MayhemMadness.sfc
sha256sum MayhemMadness.smc
```

SHA-256 van de SMC bij deze overdracht is `724e0ebed68bc2def461addcd5a2860974e19bc8c373cd8c1c3632a14367fd1b`.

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
| [tools/rom.cjs](tools/rom.cjs) | Bouwt de ROM-banken, schrijft de checksum en controleert de resetvector. |

## Grafische afspraken.

De volgorde van de rijen in [art/fighters.png](art/fighters.png) is Pip, Bolt, Roxy, Kiko, Vex, Toro, Inky, Lux, Cinder en Moss. Iedere rij heeft acht vakken van 32 × 32 pixels. De volgorde is rust, lopen, springen, snel, zwaar, special, geraakt en dekking. Iedere rij heeft maximaal vijftien zichtbare BGR555-kleuren en één transparante index. Pas bij wijzigingen aan de rustposes of arena’s ook de menuschermen aan met `node tools/menu.cjs` en bouw daarna opnieuw.

BG1 gebruikt de achtergrond op 256 × 224 pixels. BG3 verzorgt de interface met vier eigen paletten. De twee vechters gebruiken elk 4 KiB aan tegels. In VRAM zijn de woordadressen voor BG1, BG1-kaart, BG3-kaart, tekst en objecten respectievelijk $0000, $3800, $3C00, $4000 en $6000.

De hoofdvloer loopt van x=28 tot en met x=227 met y=176. De bovenste platforms zijn 56 pixels breed. Houd de tekeningen, de platformtabellen in combat.asm en bewegende stroken in graphics.cjs op elkaar afgestemd. De achtergrondbanken zijn 1 voor de titel, 2 en 3 voor de menu’s, 4 tot en met 7 voor de arena’s en 10 voor de trofee. Banken 8 en 9 bevatten sprites, paletten en tekst. Bank 11 bevat de scrolltabellen.

## Teststatus en aandachtspunten.

- Een schone build leverde exact dezelfde ROM van 524.288 bytes op. De SHA-256 staat in de README.
- In Snes9x 1.63 zijn alle vijf spelstanden, beide controllerpoorten, pauze, opnieuw starten, selectie en het einde van Arcade Tour gecontroleerd. De test in [tests/arcade.c](tests/arcade.c) haalde met Bolt op Easy via controllerinvoer alle negen rondes en keerde via het trofeescherm terug naar het titelscherm.
- In [tests/matches.csv](tests/matches.csv) staan 3.600 CPU-duels. De totale winstpercentages lagen tussen 47,5 en 53,8 procent. De helft van de proeven gebruikte nieuwe startwaarden na het afstellen. Kijk bij latere wijzigingen ook naar afzonderlijke combinaties. Kiko won 51 van de 80 duels tegen Toro.
- De belangrijkste resterende controles zijn twee menselijke spelers, een fysieke SNES en PAL-timing. De huidige NTSC-versie telt zestig spelstappen per seconde. Op een geforceerd 50 Hz-systeem kunnen de snelheid en het tijdsverloop afwijken.
