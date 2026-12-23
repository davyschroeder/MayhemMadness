; The same Q12.4 paths feed both collision and BG2. On stage 4..8
; the shared clock advances once per live tick, never during hitstop.
rails_init:
    stz railPhase
    lda stage
    cmp #4
    bcc rails_done
    jsr rail_read
    bra rail_save
rails_step:
    lda stage
    cmp #4
    bcc rails_done
    jsr rail_save
    inc railPhase
    lda railPhase
    and #255
    sta railPhase
    jsr rail_read
    ldx #2
rail_carry:
    lda ground,x
    sec
    sbc #2
    bcc rail_next
    asl
    tay
    lda px,x
    sec
    sbc railLastX,y
    clc
    adc railX,y
    sta px,x
    lda railY,y
    sta py,x
rail_next:
    dex
    dex
    bpl rail_carry
rails_done:
    rts
rail_save:
    lda railX
    sta railLastX
    lda railX+2
    sta railLastX+2
    lda railY
    sta railLastY
    lda railY+2
    sta railLastY+2
    rts
rail_read:
    lda stage
    sec
    sbc #4
    xba
    ora railPhase
    asl
    asl
    asl
    tax
    lda $1f8000,x
    sta railX
    lda $1f8002,x
    sta railX+2
    lda $1f8004,x
    sta railY
    lda $1f8006,x
    sta railY+2
    rts

; Airborne actors must cross from above the PREVIOUS surface. A rider
; has already received the displacement and starts at the new height.
rail_surface:
    lda railX,y
    sta cbPlatX
    clc
    adc #55*16
    sta cbPlatEnd
    lda railY,y
    sta cbPlatY
    lda ground,x
    cmp cbPlatID
    beq rail_rider
    lda railLastY,y
    bra rail_check
rail_rider:
    lda cbPlatY
rail_check:
    sta cbOldTop
    jmp cbSurface

.if !TEST
; VRAM words $5000..$530f: blank tile then two 8x3 rectangles.
; The shadow map at $1000 has nonzero tiles only in rows 8 through 20.
; SNES Mode 1 gives high-priority BG2 precedence over low BG1.
railMap = $1000
railBank = $5a
railDMA = $5c
railSource = $60
railTemp = $64
rail_scene:
    sep #$20
    .as
    lda #$15
    sta $212c
    stz $210b
    rep #$20
    .al
    lda bg_bank
    cmp #16
    bcc rail_return
    sec
    sbc #16
    asl
    clc
    adc #21
    sta railBank
    sep #$20
    .as
    lda #$50
    sta $210b
    lda #$5c
    sta $2108
    stz $210f
    stz $210f
    lda #$ff
    sta $2110
    sta $2110
    lda #$17
    sta $212c
    rep #$20
    .al
    ; WRAM was zeroed at boot. Map row zero is permanently blank.
    lda #$5000
    sta $2116
    ldx #railMap
    ldy #32
    lda #0
    jsr to_vram
    lda #$5c00
    sta $2116
    ldx #railMap
    ldy #2048
    lda #0
    jmp to_vram
rail_return:
    rts

; Prepare all tile IDs and DMA source addresses during active display.
rail_draw:
    lda bg_bank
    cmp #16
    bcc rail_return
    ldx #62
rail_clear:
.for i:=8,i<=20,i+=1
    stz railMap+64*i,x
.endfor
    dex
    dex
    bpl rail_clear
    ldy #0
    jsr rail_rectangle
    ldy #2
rail_rectangle:
    ; y offset * 8 + x offset selects one of 64 shifts.
    lda railY,y
    and #$70
    asl
    asl
    asl
    sta railTemp
    lda railX,y
    and #$70
    ora railTemp
    lsr
    lsr
    lsr
    lsr
    pha
    lsr
    lsr
    lsr
    lsr
    lsr
    clc
    adc railBank
    sta railDMA,y
    pla
    and #31
    xba
    sta railTemp
    asl
    clc
    adc railTemp
    ora #$8000
    sta railSource,y
    ; Byte offset = 64 * floor(y/8) + 2 * floor(x/8).
    lda railY,y
    and #$ff80
    lsr
    sta railTemp
    lda railX,y
    and #$ff80
.rept 6
    lsr
.endrept
    ora railTemp
    tax
    lda #$3c01
    cpy #0
    beq rail_tiles
    lda #$3c19
rail_tiles:
.for i:=0,i<3,i+=1
.for j:=0,j<8,j+=1
    sta railMap+64*i+2*j,x
    inc a
.endfor
.endfor
    rts

; Keep the combined VBlank DMA below 4.7 KiB including OAM and HUD.
rail_present:
    lda bg_bank
    cmp #16
    bcc rail_return
    lda #$5010
    sta $2116
    ldx railSource
    ldy #768
    lda railDMA
    jsr to_vram
    ldx railSource+2
    ldy #768
    lda railDMA+2
    jsr to_vram
    lda #$5d00
    sta $2116
    ldx #railMap+512
    ldy #832
    lda #0
    jmp to_vram
.endif
