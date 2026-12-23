; Native 65816, A/X/Y 16-bit, DB=0. All routines preserve registers and flags.
; Upload through the stock SPC700 IPL protocol while the display is blank.
; Every wait is bounded so an absent APU cannot prevent gameplay.
.al
.xl
; Standalone audio test cartridges may keep the full image in bank zero.
audio_size = len(binary("../assets/audio.bin"))
.weak
AUDIO_FIRST = audio_size
.endweak
audio_init:
    php
    pha
    phx
    phy
    ldy #$0000
audio_ipl:
    lda $2140
    cmp #$bbaa
    beq audio_begin
    dey
    bne audio_ipl
    bra audio_return
audio_begin:
    lda #$0200
    sta $2142
    sep #$20
    .as
    lda #$01
    sta $2141
    lda #$cc
    sta $2140
    jsr audio_ack
    bne audio_return
    ldx #$0000
audio_transfer:
    lda audio_image,x
    sta $2141
    txa
    sta $2140
    jsr audio_ack
    bne audio_return
    inx
    cpx #AUDIO_FIRST
    bne audio_transfer
.if AUDIO_FIRST < audio_size
    ; Continue the same IPL transfer and 8-bit sequence counter across banks.
audio_remainder:
    lda AUDIO_TAIL-AUDIO_FIRST,x
    sta $2141
    txa
    sta $2140
    jsr audio_ack
    bne audio_return
    inx
    cpx #audio_size
    bne audio_remainder
.endif
    ldy #$0200
    sty $2142
    stz $2141
    txa
    inc a
    bne audio_go
    inc a
audio_go:
    sta $2140
    lda #$00
    jsr audio_ack
    bra audio_return

; A = 1 menu, 2 Sky Dock, 3 win, 4 cursor, 5 confirm, 6 jump, 7 quick,
; 8 heavy, 9 special, 10 hit, 11 launch, 12 shield, 13 count, 14 fight.
; 15 Frost Peak, 16 Ember Core, 17 Moon Grove, 18 speed up the current theme.
; 19 Invict Game Studio opening sting. 20..24 are the five moving arenas.
; Toggling bit 7 allows consecutive instances of the same sound.
.al
audio_play:
    php
    pha
    phx
    phy
    sep #$20
    .as
    bit $2140
    bmi audio_send
    ora #$80
audio_send:
    sta $2140
    jsr audio_ack
audio_return:
    rep #$20
    .al
    ply
    plx
    pla
    plp
    rts

.as
audio_ack:
    ldy #$3000
audio_wait:
    cmp $2140
    beq audio_received
    dey
    bne audio_wait
    cmp $2140
audio_received:
    rts

audio_image:
    .binary "../assets/audio.bin",0,AUDIO_FIRST
.al
.xl
