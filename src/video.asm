; Frame handoff. WRAM holds a complete tile map and shadow OAM.
bg_bank = $26
brightness = $28
OAM = $0200
HUD = $0800
video_init:
    sep #$20
    .as
    lda #$23
    sta $2101         ; 8 and 32 pixel objects, base word $6000
    lda #9
    sta $2105         ; Mode 1 with high priority BG3
    stz $2106
    lda #$38
    sta $2107
    lda #$3c
    sta $2109
    stz $210b
    lda #4
    sta $210c
    stz $210d
    stz $210d
    stz $2111
    stz $2111
    lda #$ff
    sta $210e
    sta $210e
    sta $2112
    sta $2112
    stz $2123
    stz $2124
    stz $2125
    lda #$15
    sta $212c
    stz $212d
    stz $212e
    stz $212f
    stz $2130
    stz $2131
    stz $2133
    lda #$80
    sta $2115
    lda #1
    sta $4200
    rep #$20
    .al
    lda #$4000
    sta $2116
    ldx #$c400
    ldy #4096
    lda #9
    jsr to_vram
    lda #$4800
    sta $2116
    ldx #$d600
    ldy #4096
    lda #9
    jsr to_vram
    lda #$7000
    sta $2116
    ldx #$a200
    ldy #8192
    lda #9
    jsr to_vram
    sep #$20
    .as
    lda #160
    sta $2121
    rep #$20
    .al
    ldx #$c200
    ldy #192
    lda #9
    jsr to_cgram
    jsr blank_objects
    jsr clear_hud
    rts
to_vram:
    sta $4304
    lda #$1801
    bra copy_to_port
to_cgram:
    sta $4304
    lda #$2200
copy_to_port:
    sta $4300
    stx $4302
    sty $4305
    sep #$20
    .as
    lda #1
    sta $420b
    rep #$20
    .al
    rts

scene:
    sta bg_bank
    stz brightness
    sep #$20
    .as
    lda #$80
    sta $2100
    stz $420c
    rep #$20
    .al
    jsr rail_scene
    stz $2116
    ldx #$8000
    ldy #$7800
    lda bg_bank
    jsr to_vram
    sep #$20
    .as
    stz $2121
    rep #$20
    .al
    ldx #$f800
    ldy #256
    lda bg_bank
    jsr to_cgram
    jmp blank_objects

load_actors:
    ldx #0
    jsr load_actor
    ldx #2
load_actor:
    phx
    txa
    xba
    asl
    asl
    clc
    adc #$6000
    sta $2116
    lda kind,x
    and #7
    xba
    asl
    asl
    asl
    asl
    ora #$8000
    tay
    lda kind,x
    lsr
    lsr
    lsr
    clc
    adc #8
    tyx
    ldy #4096
    jsr to_vram
    plx
    txa
    asl
    asl
    asl
    ora #128
    sep #$20
    .as
    sta $2121
    rep #$20
    .al
    lda kind,x
    asl
    asl
    asl
    asl
    asl
    clc
    cpx #2
    bne base_palette
    ldy kind
    cpy kind+2
    bne base_palette
    clc
    adc #$d400
    bra use_palette
base_palette:
    clc
    adc #$a000
use_palette:
    tax
    ldy #32
    lda #9
    jmp to_cgram

present:
    jsr ripple
    jsr rail_present
    stz $2102
    stz $4304
    ldx #OAM
    ldy #544
    lda #$0400
    jsr copy_to_port
    lda #$3c00
    sta $2116
    ldx #HUD
    ldy #1792
    lda #0
    jsr to_vram
    lda #0
    ldx shake
    beq offset_ok
    lda ticks
    and #2
    bne offset_ok
    lda #$fffe
offset_ok:
    sep #$20
    .as
    sta $210d
    xba
    sta $210d
    xba
    sta $210f
    xba
    sta $210f
    lda brightness
    cmp #15
    bcs fade_ok
    inc brightness
fade_ok:
    sta $2100
    rep #$20
    .al
    rts
read_keys:
    lda $4212
    and #1
    bne read_keys
    ldx #2
pollpad:
    lda $4218,x
    and #$fff0
    sta pad,x
    eor prevpad,x
    and pad,x
    sta pressed,x
    lda pad,x
    sta prevpad,x
    dex
    dex
    bpl pollpad
    rts
clear_hud:
    ldx #222
wipe_band:
.for i:=0,i<8,i+=1
    stz HUD+224*i,x
.endfor
    dex
    dex
    bpl wipe_band
    rts
blank_objects:
    ldx #124
    lda #$e000
clearobj:
.for i:=0,i<4,i+=1
    sta OAM+128*i,x
.endfor
    dex
    dex
    dex
    dex
    bpl clearobj
    ldx #30
clean_high:
    stz OAM+512,x
    dex
    dex
    bpl clean_high
    lda #$00aa
    sta OAM+512
    rts

; 32 horizontal BG1 scroll tables per stage. Original arenas use $0b.
; Each new arena keeps its tables at $e000 in its first BG2 art bank.
ripple:
    sep #$20
    .as
    stz $420c
    rep #$20
    .al
    lda bg_bank
    cmp #4
    bcc steady
    cmp #8
    bcc classic_strips
    cmp #16
    bcc steady
    lda railBank
    sta $4314
    lda #$e0
    bra strip_base
classic_strips:
    lda #11
    sta $4314
    lda stage
    asl
    asl
    asl
    asl
    asl
    ora #$80
strip_base:
    sta $52
    lda shake
    bne steady
    lda #$0d02
    sta $4310
    lda ticks
    lsr
    lsr
    and #31
    ora $52
    xba
    sta $4312
    sep #$20
    .as
    lda #2
    sta $420c
    rep #$20
    .al
steady:
    rts
