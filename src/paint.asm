; ASCII tile IDs. Bit 7 places an opaque navy plate under a glyph.
ink = $36
number = $38
field = $3a
slot = $3c
white = $2000
gold = $2400
red = $2800
cyan = $2c00
W = white+$80
G = gold+$80
P = red+$80
C = cyan+$80
at .macro col,row,tint,msg
    ldx #(\row*64+\col*2)
    lda #\tint
    ldy #string
    jsr put
    bra after
string: .null \msg
after:
    .endmacro
put:
    sta ink
putmore:
    lda $0000,y
    and #255
    beq putdone
    ora ink
    sta HUD,x
    inx
    inx
    iny
    bra putmore
putdone:
    rts
; Right aligned 3-digit unsigned integer.
dec3:
    sta number
    lda #0
    sta field
    lda #100
    jsr decplace
    lda #10
    jsr decplace
    lda number
    bra showdigit
decplace:
    sta slot
    ldy #0
    lda number
nextdigit:
    cmp slot
    bcc letter
    sbc slot
    iny
    bra nextdigit
letter:
    sta number
    tya
    bne nonzero
    ldy field
    bne showdigit
    lda #32
    bra numwrite
nonzero:
    inc field
showdigit:
    clc
    adc #48
numwrite:
    ora ink
    sta HUD,x
    inx
    inx
    rts

draw:
    jsr rail_draw
    jsr clear_hud
    jsr blank_objects
    lda state
    asl
    tax
    jmp (screens,x)
screens:
    .word dtitle,drules,dpick,darenas,dgame,dgame,dgame,dgame,dguide,dchamp
dtitle:
    lda ticks
    and #32
    beq title_a
    #at 10,25,white,"PRESS START"
    rts
title_a:
    #at 10,25,gold,"PRESS START"
    rts
drules:
    lda mode
    asl
    tax
    ldy gametypes,x
    lda #gold
    ldx #25*64+16
    jsr put
    #at 1,26,white,"Y GUIDE"
    #at 23,26,white,"A PLAY"
    lda mode
    cmp #2
    beq paint_done
    cmp #3
    beq paint_done
    lda level
    asl
    tax
    ldy difficulties,x
    lda #cyan
    ldx #26*64+22
    jmp put
paint_done:
    rts
gametypes: .word arcade,versus,localduel,practice,showdown
showdown: .null "< CPU SHOWDOWN >"
arcade: .null "<  ARCADE TOUR >"
versus: .null "<   VS CPU     >"
localduel: .null "<  2P VERSUS   >"
practice: .null "<   TRAINING   >"
difficulties: .word easy,normal,pro
easy: .null "X EASY"
normal: .null "X NORMAL"
pro: .null "X EXPERT"

dguide:
    ldx #2*64+6
    ldy #20
    jsr panel
    #at 4,3,G,"      HOW TO BRAWL      "
    #at 3,6,W,"   D-PAD    MOVE          "
    #at 3,7,W,"   DOWN     DROP / DIVE   "
    #at 3,8,W,"   B / UP   DOUBLE JUMP   "
    #at 3,9,W,"   Y        QUICK STRIKE  "
    #at 3,10,W,"   TAP A    HEAVY ATTACK  "
    #at 3,11,W,"   X        SPECIAL       "
    #at 3,12,W,"   L / R    GUARD         "
    #at 3,13,W,"   START    PAUSE         "
    #at 3,14,G,"   HOLD A   POWER STRIKE  "
    #at 3,15,C,"   DOWN+Y   LOW SWEEP     "
    #at 3,16,C,"   DOWN+A   GROUND SLAM   "
    #at 3,17,C,"   UP+A     SKY BREAK     "
    #at 3,18,C," AIR DOWN+A METEOR DIVE   "
    #at 3,20,G," GUARD ON IMPACT TO PARRY "
    #at 10,25,gold,"START  BACK"
    rts

dpick:
    lda controlport
    beq pfirst
    #at 7,1,cyan,"CHOOSE AN OPPONENT"
    bra print_names
pfirst:
    #at 8,1,gold,"CHOOSE A FIGHTER"
print_names:
    #at 3,11,white,"PIP"
    #at 8,11,white,"BOLT"
    #at 14,11,white,"ROXY"
    #at 20,11,white,"KIKO"
    #at 27,11,white,"VEX"
    #at 2,18,white,"TORO"
    #at 8,18,white,"INKY"
    #at 15,18,white,"LUX"
    #at 19,18,white,"CINDER"
    #at 26,18,white,"MOSS"
    ldx #0
    jsr picklabel
    lda mode
    beq tourpanel
    ldx #2
    jsr picklabel
    bra pickfoot
tourpanel:
    #at 18,20,cyan,"ARCADE TOUR"
    #at 18,22,white,"9 OPPONENTS"
    #at 18,23,white,"3 LIVES"
pickfoot:
    #at 1,25,gold,"A READY   X UNLOCK   SEL BACK"
    rts
picklabel:
    stx slot
    lda kind,x
    asl
    tay
    lda pick_pos,y
    cpx #0
    bne pickright
    tax
    lda #P+49
    sta HUD,x
    lda #red+62
    sta HUD+190,x
    lda ready
    beq pleft
    lda #G+42
    sta HUD+2,x
pleft:
    lda mode
    cmp #4
    bne activehuman
    #at 2,20,red,"CPU"
    bra pfirst_done
activehuman:
    #at 2,20,red,"P1"
pfirst_done:
    ldx #20*64+12
    lda #red
    bra pname
pickright:
    tax
    lda #C+50
    sta HUD+8,x
    lda #cyan+60
    sta HUD+200,x
    lda ready+2
    beq pright
    lda #G+42
    sta HUD+6,x
pright:
    lda mode
    cmp #2
    beq humanpick
    #at 17,20,cyan,"CPU"
    bra p_right_name
humanpick:
    #at 17,20,cyan,"P2"
p_right_name:
    ldx #20*64+42
    lda #cyan
pname:
    ldy slot
    phy
    pha
    lda kind,y
    asl
    tay
    lda names,y
    tay
    pla
    jsr put
    ply
    lda kind,y
    asl
    tay
    ldx #22*64+4
    lda slot
    beq putclass
    ldx #22*64+34
putclass:
    phx
    phy
    lda styles,y
    tay
    lda #white
    jsr put
    ply
    plx
    txa
    clc
    adc #64
    tax
    lda skills,y
    tay
    lda #gold
    jmp put
pick_pos: .word 324,336,348,360,372,772,784,796,808,820
names: .word n0,n1,n2,n3,n4,n5,n6,n7,n8,n9
n0: .null "PIP"
n1: .null "BOLT"
n2: .null "ROXY"
n3: .null "KIKO"
n4: .null "VEX"
n5: .null "TORO"
n6: .null "INKY"
n7: .null "LUX"
n8: .null "CINDER"
n9: .null "MOSS"
styles: .word s0,s1,s2,s3,s4,s5,s6,s7,s8,s9
s0: .null "BOXER"
s1: .null "MIDDLE RANGE"
s2: .null "RUSH DOWN"
s3: .null "ACROBAT"
s4: .null "TRICKSTER"
s5: .null "BRUISER"
s6: .null "GRAPPLER"
s7: .null "ICE MONK"
s8: .null "TANK"
s9: .null "ARCHER"
skills: .word m0,m1,m2,m3,m4,m5,m6,m7,m8,m9
m0: .null "X UPPERCUT"
m1: .null "X VOLT FIST"
m2: .null "X SPIN KICK"
m3: .null "X SKY LEAP"
m4: .null "X BLINK"
m5: .null "X BULL RUSH"
m6: .null "X REEL IN"
m7: .null "X ICE ORB"
m8: .null "X QUAKE"
m9: .null "X SUN ARROW"

darenas:
    #at 9,1,gold,"PICK THE STAGE"
    #at 2,25,gold,"A FIGHT   X RANDOM  SEL BACK"
    lda stage
    asl
    sta slot
    ldy #0
arena_label:
    ldx arena_pos,y
    tya
    asl
    asl
    cpy slot
    beq arena_focus
    ora #white+$100
    bra arena_strip
arena_focus:
    pha
    lda #gold+$190
    sta HUD-322,x
    ora #$4000
    sta HUD-304,x
    lda #gold+$190+$8000
    sta HUD-66,x
    ora #$4000
    sta HUD-48,x
    pla
    clc
    adc #gold+$148
arena_strip:
.for i:=0,i<8,i+=1
    sta HUD+2*i,x
    inc a
.endfor
    iny
    iny
    cpy #18
    bcc arena_label
    rts
arena_pos: .word 8*64+4,8*64+24,8*64+44,15*64+4,15*64+24,15*64+44
           .word 22*64+4,22*64+24,22*64+44
.include "../build/names.asm"

dgame:
    lda state
    cmp #7
    bne live_objects
    ; A frozen fighter or charge should not protrude under the results card.
    jsr weather
    bra hud_mode
live_objects:
    jsr draw_objects
hud_mode:
    lda mode
    cmp #4
    bne playerone
    #at 1,1,P," CPU        "
    bra header2
playerone:
    #at 1,1,P," P1         "
header2:
    lda mode
    cmp #2
    beq p2header
    #at 19,1,C," CPU        "
    bra hudnames
p2header:
    #at 19,1,C," P2         "
hudnames:
    lda kind
    asl
    tax
    ldy names,x
    ldx #76
    lda #W
    jsr put
    lda kind+2
    asl
    tax
    ldy names,x
    ldx #112
    lda #W
    jsr put
    #at 1,2,W,"    %       "
    #at 19,2,W,"    %       "
    ldx #132
    lda damage
    jsr percent
    ldx #168
    lda damage+2
    jsr percent
    ldx #0
    ldy #144
    jsr lives
    ldx #2
    ldy #180
    jsr lives
    lda state
    cmp #7
    beq nocharge
    ldx #0
    ldy #3*64+2
    jsr charge_bar
    ldx #2
    ldy #3*64+38
    jsr charge_bar
nocharge:
    lda mode
    cmp #3
    beq dojo
    #at 14,1,G,"    "
    ldx #92
    lda clock
    jsr dec3
    lda mode
    bne livebottom
    #at 14,2,W,"  /9"
    lda roundno
    clc
    adc #W+49
    sta HUD+158
    bra livebottom
dojo:
    #at 14,1,G,"LAB "
livebottom:
    ldx #0
    ldy #25*64+4
    jsr gauges
    ldx #2
    ldy #25*64+46
    jsr gauges
    lda mode
    cmp #3
    beq training_foot
    lda stage
    asl
    tax
    ldy stage_names,x
    lda #W
    ldx #25*64+22
    jsr put
    bra overlay
training_foot:
    #at 11,25,G,"SEL RESET"
    ; Show the last directional input until the next attack or reset.
    lda roundtime
    beq labClear
    lda respawn
    bne labClear
    lda action
    beq labRead
    cmp #2
    bne labRecord
    ldx cbChargeTicks
    cpx #8
    bcc labRecord
    lda #8
labRecord:
    sta labMove
labRead:
    lda labMove
    cmp #4
    bcc overlay
    asl
    tax
    ldy labNames-8,x
    ldx #23*64+4
    lda #C
    jsr put
    lda cbConnected
    beq overlay
    #at 25,23,G," HIT "
    bra overlay
labClear:
    stz labMove
overlay:
    lda state
    cmp #4
    beq showcount
    cmp #6
    beq showpause
    cmp #7
    beq showresult
    lda roundtime
    cmp #34
    bcs hud_done
    #at 12,8,G," FIGHT! "
hud_done:
    rts
labNames: .word labSweep, labSlam, labRise, labDive, labPower
labSweep: .null " DOWN+Y     LOW SWEEP  "
labSlam:  .null " DOWN+A     GROUND SLAM"
labRise:  .null " UP+A       SKY BREAK  "
labDive:  .null " AIR DOWN+A METEOR DIVE"
labPower: .null " HOLD A    POWER STRIKE"
; Separate meters for both pads. Keep the final amount during the strike.
charge_bar:
    lda cbChargeTicks,x
    beq meter_done
    lda elapsed,x
    cmp #18
    bcs meter_done
    lda #G+65
    sta HUD,y
    lda #W+91
    sta HUD+2,y
    lda #W+93
    sta HUD+20,y
    lda #W+32
    sta HUD+22,y
    lda #C+35
    sta ink
    lda cbChargeTicks,x
    cmp #cbChargeMax
    bcc partial_meter
    lda #G+35
    sta ink
    lda #8
    bra meter_begin
partial_meter:
    lsr
    lsr
    lsr
meter_begin:
    sta field
    ldx #8
meter_loop:
    dec field
    bmi empty_cell
    lda ink
    bra store_cell
empty_cell:
    lda #W+46
store_cell:
    sta HUD+4,y
    iny
    iny
    dex
    bne meter_loop
meter_done:
    rts
showcount:
    #at 10,8,G,"  READY  3  "
    lda delay
    cmp #81
    bcs hud_done
    dec HUD+550
    cmp #41
    bcs hud_done
    dec HUD+550
    rts
showpause:
    ldx #7*64+12
    ldy #7
    jsr minipanel
    #at 8,8,G,"     PAUSED     "
    #at 8,10,W,"  START RESUME  "
    #at 8,11,W,"  X     RETRY   "
    #at 8,12,W,"  SEL   QUIT    "
    rts
showresult:
    ldx #4*64+6
    ldy #17
    jsr panel
    ; A thin upper and lower rule frame the live menu.
    ldx #50
result_rule:
    lda #C+30
    sta HUD+4*64+6,x
    lda #C+31
    sta HUD+20*64+6,x
    dex
    dex
    bpl result_rule
    lda winner
    cmp #4
    bne victor_header
stalemate:
    #at 6,5,G,"     DRAW GAME      "
    bra result_choices
victor_header:
    lda winner
    bne won_by_two
    lda mode
    cmp #4
    beq cpu_one
    lda mode
    bne won_by_one
    lda roundno
    cmp #8
    bne won_by_one
    #at 6,5,G,"  ARCADE CHAMPION!  "
    bra show_victor
cpu_one:
    #at 6,5,P,"    CPU 1 WINS      "
    bra show_victor
won_by_one:
    #at 6,5,P,"   PLAYER 1 WINS    "
    bra show_victor
won_by_two:
    lda mode
    cmp #4
    bne secondmode
    #at 6,5,C,"    CPU 2 WINS      "
    bra show_victor
secondmode:
    cmp #2
    beq second_win
    #at 6,5,C,"      CPU WINS      "
    bra show_victor
second_win:
    #at 6,5,C,"   PLAYER 2 WINS    "
show_victor:
    ldx winner
    lda kind,x
    asl
    tax
    ldy names,x
    lda namecenter,x
    sec
    sbc #17*64
    tax
    lda #G
    jsr put
result_choices:
    ldy #rematch_text
    lda mode
    bne first_option
    ldy #retry_text
    lda winner
    bne first_option
    ldy #next_text
    lda roundno
    cmp #8
    bne first_option
    ldy #trophy_text
first_option:
    ldx #8*64+12
    lda #W
    jsr put
    #at 6,10,W,"   PICK FIGHTERS    "
    lda mode
    beq tour_choices
    #at 6,12,W,"    CHANGE STAGE    "
    #at 6,14,W,"    TITLE SCREEN    "
    bra result_hint
tour_choices:
    #at 6,12,W,"    TITLE SCREEN    "
result_hint:
    #at 5,16,G," UP/DOWN    A/START OK"
    #at 5,17,W," X PICK    SELECT QUIT"
    lda mode
    cmp #2
    bne result_single
    #at 5,19,C,"EITHER PLAYER CAN PICK"
    bra highlight
result_single:
    #at 5,19,C,"     CONTROLLER 1     "
highlight:
    lda resultRow
    ldy mode
    bne row_ready
    cmp #3
    bne row_ready
    dec a
row_ready:
    asl
    tay
    ldx row_pos,y
    lda #G+28
    sta HUD-2,x
    lda #G+29
    sta HUD+40,x
    ldy #20
    ; Solid highlight, rendered with the inverse capitals in tiles $81..$9a.
row_glyph:
    lda HUD,x
    and #31
    bne row_letter
    lda #27
row_letter:
    ora #G
    sta HUD,x
    inx
    inx
    dey
    bne row_glyph
    rts
row_pos: .word 8*64+12,10*64+12,12*64+12,14*64+12
rematch_text: .null "      REMATCH       "
retry_text:   .null "       RETRY        "
next_text:    .null "     NEXT FIGHT     "
trophy_text:  .null "    CLAIM TROPHY    "
percent:
    ldy #G
    cmp #55
    bcc safepercent
    ldy #P
safepercent:
    sty ink
    jmp dec3
lives:
    lda stock,x
    tax
    beq end_lives
life:
    lda #G+42
    sta HUD,y
    iny
    iny
    dex
    bne life
end_lives:
    rts
gauges:
    lda #G+88
    sta HUD,y
    lda cool,x
    beq glow
    lda #W+45
    bra shown
glow:
    lda #G+42
shown:
    sta HUD+2,y
    lda energy,x
    ldx #0
bar:
    cmp #1
    bmi emptybar
    pha
    lda #C+35
    sta HUD+6,y
    pla
    bra afterbar
emptybar:
    pha
    lda #W+46
    sta HUD+6,y
    pla
afterbar:
    sec
    sbc #15
    iny
    iny
    inx
    cpx #4
    bcc bar
    rts
minipanel:
    lda #20
    bra paneldraw
panel:
    lda #26
paneldraw:
    sta $54
panelrow:
    phx
    phy
    ldy $54
    lda #W+32
panelfill:
    sta HUD,x
    inx
    inx
    dey
    bne panelfill
    ply
    pla
    clc
    adc #64
    tax
    dey
    bne panelrow
    rts
dchamp:
    #at 6,1,gold,"* ARCADE CHAMPION *"
    #at 9,3,white,"9 RIVALS DOWN"
    #at 10,25,gold,"START  TITLE"
    lda kind
    asl
    tax
    ldy names,x
    lda namecenter,x
    tax
    lda #gold
    jsr put
    lda #$8d70
    sta OAM+8
    lda ticks
    and #32
    beq champ_rest
    lda #$3044
    bra champ_pose
champ_rest:
    lda #$3000
champ_pose:
    sta OAM+10
    jmp weather
namecenter:
    .word 1500,1500,1500,1500,1500,1500,1500,1502,1498,1500
