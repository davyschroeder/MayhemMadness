; Mayhem Madness | LoROM, native mode, 16-bit AXY, DBR and D = 0.
.cpu "65816"
.enc "ascii"
.cdef " ~",32
.include "ram.asm"
* = $8000
reset:
    sei
    clc
    xce
    cld
    rep #$38
    .al
    .xl
    lda #0
    tcd
    ldx #$1fff
    txs
    sep #$20
    .as
    lda #$80
    sta $2100
    stz $4200
    stz $420b
    stz $420c
    rep #$20
    .al
    ldx #$1ffe
initram:
    stz $0000,x
    dex
    dex
    bpl initram
    lda #1
    sta level
    sta kind+2
    lda #$7d2f
    sta rng
.if TEST
waittest:
    lda $78
    cmp #1
    bne waittest
    lda $70
    sta kind
    lda $72
    sta kind+2
    lda $74
    sta stage
    lda $76
    sta rng
    stz ticks
    jsr init_round
    lda #2
    sta $78
    jsr vsync
testtick:
    inc ticks
    jsr simulate
    lda state
    cmp #7
    bne testtick
    lda #3
    sta $78
    bra waittest
audio_play:
    rts
.else
    jsr video_init
    jsr audio_init
    jsr studio_intro
    jsr title_enter
loop:
    jsr vsync
    jsr present
    jsr read_keys
    inc ticks
    lda rng
    asl
    bcc seedok
    eor #$002d
seedok:
    sta rng
    jsr controls
    jsr draw
    bra loop
.endif

vsync:
    sep #$20
    .as
vout:
    bit $4212
    bmi vout
vin:
    bit $4212
    bpl vin
    rep #$20
    .al
    rts

init_round:
    stz rush
    jsr combat_init
    jsr cpu_init
    lda #120
    sta clock
    lda #60
    sta subsecond
    stz roundtime
    lda #5
    sta state
    rts

simulate:
    inc roundtime
    lda shake
    beq sh_done
    dec shake
sh_done:
    lda freeze
    beq moving
    dec freeze
    bra timetick
moving:
.if !TEST
    lda mode
    cmp #4
    bne primary_human
.endif
    ldx #0
    jsr cpu_step
primary_human:
    lda mode
    cmp #2
    beq human
    ldx #2
    jsr cpu_step
human:
    jsr combat_step
    lda stock
    beq endround
    lda stock+2
    beq endround
timetick:
    lda mode
    cmp #3
    beq round_done
    dec subsecond
    bne keepfight
    lda #60
    sta subsecond
    dec clock
    beq endround
keepfight:
.if !TEST
    lda rush
    bne round_done
    lda clock
    cmp #31
    bcc raise_tempo
    lda stock
    cmp #1
    beq raise_tempo
    lda stock+2
    cmp #1
    bne round_done
raise_tempo:
    inc rush
    lda #18
    jsr audio_play
.endif
round_done:
    rts
endround:
    lda stock
    cmp stock+2
    bne decide
    lda damage+2
    cmp damage
    beq drawmatch
decide:
    bcc wintwo
    lda #0
    bra scorewin
wintwo:
    lda #2
    bra scorewin
drawmatch:
    lda #4
scorewin:
    sta winner
    stz resultRow
    lda #7
    sta state
    stz roundtime
    stz freeze
    stz shake
    lda #3
    jsr audio_play
    rts

.include "cpu.asm"
.include "combat.asm"
.include "arenas.asm"
.if !TEST
.include "audio.asm"
.include "video.asm"
.include "studio.asm"
.include "flow.asm"
.include "paint.asm"
.include "obj.asm"
.endif
ignore:
    rti
endcode:
.cerror * > $ffc0, "Code exceeds bank zero"
.fill $ffc0-*, $ff
.text "MAYHEM MADNESS       "
.byte $20,$00,$0a,$00,$01,$00,$00
.word $ffff,$0000
.fill 4,$00
.word ignore,ignore,ignore,ignore,ignore,ignore
.fill 4,$00
.word ignore,ignore,ignore,ignore,reset,ignore
