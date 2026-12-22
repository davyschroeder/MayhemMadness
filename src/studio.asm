; Reset-only sequence. BG1 = lake, BG2 = lettering, OBJ = crest and stars.
; $36..$3b are scratch until the title screen starts.
studio_ptr = $36
studio_bank = $38
studio_time = $3a
studio_intro:
    lda #12
    jsr scene
    sep #$20
    .as
    lda #$50
    sta $210b             ; BG2 tile base $5000, above the font
    lda #$3c
    sta $2108
    stz $210f
    stz $210f
    lda #$13
    sta $212c             ; BG1, BG2 and OBJ
    lda #$30
    sta $2123             ; mask BG2 outside window 1
    lda #2
    sta $212e
    lda #$80
    sta $2125             ; color window uses window 2
    lda #$10
    sta $2130             ; fixed color addition only inside window 2
    rep #$20
    .al
    lda #$5000
    sta $2116
    ldx #$8000
    ldy #8192
    lda #13
    jsr to_vram
    lda #$3c00
    sta $2116
    ldx #$a000
    ldy #2048
    lda #13
    jsr to_vram
    lda #$6000
    sta $2116
    ldx #$a800
    ldy #8192
    lda #13
    jsr to_vram
    sep #$20
    .as
    lda #144
    sta $2121
    rep #$20
    .al
    ldx #$c800
    ldy #32
    lda #13
    jsr to_cgram
    stz OAM+512
    lda #$aaaa
    sta OAM+514
    sta OAM+516
    stz $2102
    stz $4304
    ldx #OAM
    ldy #544
    lda #$0400
    jsr copy_to_port
    lda #$0d02           ; HDMA 1 -> BG1 scroll
    sta $4310
    lda #$2801           ; HDMA 2 -> glint edges
    sta $4320
    lda #$2601           ; HDMA 3 -> wordmark reveal
    sta $4330
    lda #13
    sta $4314
    sta $4324
    lda #$8000
    sta studio_ptr
    lda #14
    sta studio_bank
    stz studio_time
    lda #19
    jsr audio_play
studio_next:
    jsr vsync
    sep #$20
    .as
    stz $420c
    rep #$20
    .al
    stz $2102
    lda studio_bank
    sta $4304
    ldx studio_ptr
    ldy #208
    lda #$0400
    jsr copy_to_port
    sep #$20
    .as
    lda #128
    sta $2121
    rep #$20
    .al
    lda studio_ptr
    ora #208
    tax
    ldy #32
    lda studio_bank
    jsr to_cgram
    lda studio_ptr
    ora #246
    sta $4332
    lda studio_bank
    sta $4334
    ; Table entries are $80 bytes each. The low byte of a frame pointer
    ; is always zero, so this indirect read never spans a bank boundary.
    ldy #242
    lda [studio_ptr],y
    and #31
    xba
    lsr
    ora #$d000
    sta $4312
    iny
    lda [studio_ptr],y
    and #63
    xba
    lsr
    ora #$e000
    sta $4322
    sep #$20
    .as
    iny
    lda [studio_ptr],y
    sta $2132
    iny
    lda [studio_ptr],y
    sta $2131
    ldy #241
    lda [studio_ptr],y
    sta $2110
    lda #$ff
    sta $2110
    lda #14
    sta $420c
    dey
    lda [studio_ptr],y
    sta $2100
    inc studio_ptr+1
    bne studio_advanced
    lda #$80
    sta studio_ptr+1
    inc studio_bank
studio_advanced:
    rep #$20
    .al
    jsr read_keys
    lda pad
    bit #OK
    bne studio_done
    inc studio_time
    lda studio_time
    cmp #225
    bcc studio_next
studio_done:
    ; Preserve prevpad so holding skip cannot start the game. The following
    ; title_enter reloads BG1, the HUD colors and the regular menu score.
    sep #$20
    .as
    lda #$80
    sta $2100
    stz $420c
    stz $210b
    stz $2108
    stz $2123
    stz $2125
    stz $212e
    stz $2130
    stz $2131
    lda #$15
    sta $212c
    rep #$20
    .al
    stz studio_ptr
    stz studio_bank
    stz studio_time
    rts
