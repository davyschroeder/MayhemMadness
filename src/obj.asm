; Two foreground effects and two animated fighters occupy large OBJ slots.
; The two back halves of the ground shockwaves use slots 34 and 35.
; Smaller objects are reserved for markers, projectiles and scenery particles.
ox = $40
oy = $42
oflip = $44
oattr = $46
oactor = $48
oseed = $4a
ody = $4c
oframe = $4e
obits = $50
draw_objects:
    ldx #0
    jsr sprite
    ldx #2
    jsr sprite
    jmp weather

sprite:
    stx oactor
    txa
    asl
    tay
    lda #0
    sta oflip
    lda face,x
    beq noflip
    lda #$4000
    sta oflip
noflip:
    lda respawn,x
    bne ko_sparks
    lda stock,x
    beq oskip
    lda shot,x
    beq noshot
    jsr drawshot
noshot:
    ; Signed coordinates stay signed until clipped to the extended OAM field.
    lda px,x
    jsr asr4
    sec
    sbc #16
    sta ox
    cmp #$ffe1
    bmi offscreen
    cmp #256
    bpl offscreen
    lda py,x
    jsr asr4
    sec
    sbc #32
    sta oy
    cmp #$ffe1
    bmi offscreen
    cmp #224
    bpl offscreen
    jsr display_pose
    sta oframe
    cmp #0
    bne no_bob
    lda ticks
    clc
    adc oactor
    and #16
    beq no_bob
    dec oy
no_bob:
    lda invul,x
    beq visible
    lda ticks
    and #3
    beq oskip
visible:
    lda oframe
    asl
    tay
    lda frames,y
    ora oflip
    ora #$3000
    cpx #0
    beq first_body
    ora #$0280
first_body:
    sta oattr
    txa
    asl
    clc
    adc #8
    tay
    jsr place_big
    jsr marker
    jsr trail
    lda flash,x
    bne effect_hit
    lda guard,x
    bne effect_guard
    lda action,x
    beq oskip
    cmp #4
    bcs directional_fx
    ; Y and tapped A use only the fighter animation. Contact sparks
    ; belong to the defender, so a miss never draws an attack outline.
    cmp #2
    bcc oskip
    beq effect_heavy
    lda elapsed,x
    cmp #3
    bcc oskip
    cmp #18
    bcs oskip
    bra effect_special
oskip:
    rts
effect_guard:
    lda #$3700
    bra effect_draw
effect_hit:
    cmp #7
    bne impact_fade
    lda cbHitStyle,x
    cmp #13
    bcc basic_hit
    lda #$3fcc
    bra effect_draw
impact_fade:
    cmp #4
    bcc fine_hit
basic_hit:
    lda #$3504
    bra effect_draw
fine_hit:
    lda #$3f48
    bra effect_draw
effect_heavy:
    lda cbChargeTicks,x
    beq oskip
    lda elapsed,x
    cmp #9
    bcc charge_sparks
    cmp #14
    bcs oskip
    lda cbChargeTicks,x
    cmp #8
    bcc oskip
    lda #16
    jsr offset_front
    lda #$3740
    bra effect_draw

; Four small sparks spiral inward while A is held. Their phase follows
; simulation time, so hitstop and pause freeze the charge animation too.
charge_sparks:
    lda cbChargeTicks,x
    cmp #40
    lda #$3790
    bcc spark_color
    lda #$3f90
spark_color:
    sta oattr
    txa
    asl
    asl
    asl
    tay
    lda cbChargeTicks,x
    asl
    and #30
    tax
    lda #4
    sta oframe
spark_next:
    lda spark_y,x
    clc
    adc oy
    cmp #224
    bcs spark_skip
    xba
    sta obits
    lda spark_x,x
    clc
    adc ox
    cmp #249
    bcs spark_skip
    ora obits
    sta OAM+144,y
    txa
    lsr
    lsr
    lsr
    ora oattr
    sta OAM+146,y
spark_skip:
    tya
    clc
    adc #4
    tay
    txa
    clc
    adc #8
    and #30
    tax
    dec oframe
    bne spark_next
    ldx oactor
    rts
spark_x: .sint -13,-12,-11,-9,-6,-3, 2, 7, 13,19,24,29,33,33,32,28
spark_y: .sint  20, 14,  9, 5, 0,-4,-7,-9,-10,-9,-7,-4, 1, 7,14,19
effect_special:
    lda kind,x
    asl
    tay
    lda special_fx,y
    beq oskip
    cpy #16
    beq effect_draw
    cpy #12
    bne effect_front
    pha
    lda #30
    jsr offset_front
    pla
    bra effect_draw
effect_front:
    pha
    lda #10
    jsr offset_front
    pla
effect_draw:
    ora oflip
    sta oattr
    txa
    asl
    tay
    jmp place_big
; Follow the strike with moving arcs. Age is frozen during hitstop.
directional_fx:
    asl
    tay
    lda elapsed,x
    sec
    sbc cbMoveStart-8,y
    bmi oskip
    sta oframe
    cpy #8
    beq sweep_fx
    cpy #10
    beq slam_fx
    cpy #12
    beq launch_fx
    lda ground,x
    bne meteor_landing
    lda elapsed,x
    cmp #22
    bcs oskip
    lda elapsed,x
    and #2
    clc
    adc #6
    adc oy
    sta oy
    lda #$35c4
    bra effect_draw
meteor_landing:
    lda elapsed,x
    sec
    sbc #19
    sta oframe
    bra slam_fx
sweep_fx:
    lda oframe
    cmp #8
    bcs oskip
    asl
    adc #8
    jsr offset_front
    lda #$3788
    bra effect_draw
launch_fx:
    lda oframe
    cmp #8
    bcs oskip
    asl
    asl
    adc #2
    sta ody
    lda oy
    sec
    sbc ody
    cmp #$ffe1
    bmi oskip
    sta oy
    lda #10
    jsr offset_front
    lda #$39c0
    bra effect_draw
slam_fx:
    lda oframe
    cmp #9
    bcs oskip
    cmp #2
    bcs spreading
    lda #$358c
    bra effect_draw
spreading:
    ; Offset from the centre by 11..23 pixels. Draw the back half behind
    ; the actor and the opposite plume on the main foreground layer.
    asl
    adc #7
    sta ody
    lda ox
    sec
    sbc ody
    cmp #256
    bcc left_place
    cmp #$ffe1
    bcc right_crest
    ; A partly visible left plume needs its ninth X bit in the high table.
    pha
    lda #$10
    cpx #0
    beq left_bit
    lda #$40
left_bit:
    ora OAM+520
    sta OAM+520
    pla
    and #255
left_place:
    sta obits
    txa
    asl
    tay
    lda oy
    xba
    and #$ff00
    ora obits
    sta OAM+136,y
    lda #$75c8
    sta OAM+138,y
    lda OAM+520
    ora #$00a0
    sta OAM+520
right_crest:
    lda ox
    clc
    adc ody
    sta ox
    stz oflip
    lda #$35c8
    bra effect_draw
offset_front:
    ldy face,x
    beq facing_right
    eor #$ffff
    inc a
facing_right:
    clc
    adc ox
    sta ox
    rts
frames: .word 0,4,8,12,64,68,72,76
special_fx: .word $3508,$3708,$390c,$3b08,$3d0c,$3508,$394c,0,$3544,0
asr4:
    cmp #$8000
    ror
    cmp #$8000
    ror
    cmp #$8000
    ror
    cmp #$8000
    ror
    rts
big_x: .word 1,4,16,64
place_big:
    lda ox
    cmp #256
    bcc lowx
    cmp #$ffe1
    bcc oskip
    phy
    tya
    lsr
    tay
    lda big_x,y
    ora OAM+512
    sta OAM+512
    ply
lowx:
    lda oy
    xba
    and #$ff00
    sta obits
    lda ox
    and #255
    ora obits
    sta OAM,y
    lda oattr
    sta OAM+2,y
    rts

marker:
    lda oy
    sec
    sbc #9
    bmi marker_done
    xba
    sta obits
    lda ox
    clc
    adc #12
    cmp #249
    bcs marker_done
    ora obits
    sta OAM+8,y
    lda #$3580
    cpx #0
    beq set_arrow
    lda #$3780
set_arrow:
    sta OAM+10,y
marker_done:
    rts

offscreen:
    lda px,x
    jsr asr4
    sec
    sbc #4
    bpl side_right
    lda #3
side_right:
    cmp #245
    bcc edge
    lda #245
edge:
    sta ox
    lda py,x
    jsr asr4
    sec
    sbc #16
    cmp #32
    bpl high_edge
    lda #32
high_edge:
    cmp #196
    bcc edgeok
    lda #196
edgeok:
    xba
    ora ox
    sta OAM+16,y
    lda #$3581
    cpx #0
    beq arrow_col
    lda #$3781
arrow_col:
    sta OAM+18,y
    rts

drawshot:
    lda sy,x
    jsr asr4
    sec
    sbc #4
    cmp #224
    bcs marker_done
    xba
    sta obits
    lda sx,x
    jsr asr4
    sec
    sbc #4
    cmp #249
    bcs marker_done
    ora obits
    sta OAM+24,y
    sta ox
    lda #$3782
    sta oattr
    lda kind,x
    cmp #9
    bne iceball
    lda #$3f83
    sta oattr
iceball:
    lda svx,x
    bmi shootsleft
    lda ox
    sec
    sbc #8
    bra setshot
shootsleft:
    lda oattr
    ora #$4000
    sta oattr
    lda ox
    clc
    adc #8
setshot:
    sta OAM+32,y
    lda oattr
    sta OAM+26,y
    and #$ff00
    ora #$85
    sta OAM+34,y
    rts
ko_sparks:
    lda respawn,x
    cmp #23
    bcc marker_done
    lda #46
    sec
    sbc respawn,x
    asl
    sta ody
    lda px,x
    jsr asr4
    cmp #16
    bpl ko_right
    lda #16
ko_right:
    cmp #232
    bcc ko_center
    lda #232
ko_center:
    sta ox
    lda py,x
    jsr asr4
    cmp #36
    bpl ko_bottom
    lda #36
ko_bottom:
    cmp #200
    bcc ko_ready
    lda #200
ko_ready:
    sta oy
    sec
    sbc ody
    xba
    and #$ff00
    ora ox
    sta OAM+16,y
    lda oy
    xba
    sta obits
    lda ox
    sec
    sbc ody
    and #255
    ora obits
    sta OAM+24,y
    lda ox
    clc
    adc ody
    and #255
    ora obits
    sta OAM+32,y
    lda #$3f81
    sta OAM+18,y
    sta OAM+26,y
    sta OAM+34,y
    rts

; Twenty light motes, snowflakes or embers. Travel at two different rates.
weather:
    lda ticks
    lsr
    sta oseed
    lsr
    lsr
    sta ody
    lda stage
    asl
    tax
    lda weather_pal,x
    sta oattr
    ; Fast diagonal rain, a horizontal sandstorm or a falling star.
    lda stage
    cmp #6
    beq sand_wind
    cmp #4
    beq rain_wind
    cmp #8
    bne wind_done
    lda ticks
    sta oseed
    bra wind_left
rain_wind:
    lda ticks
    asl
    sta oseed
    lda ticks
    lsr
wind_left:
    eor #$ffff
    sta ody
    bra wind_done
sand_wind:
    lda ticks
    asl
    sta ody
    lda ticks
    lsr
    lsr
    lsr
    sta oseed
wind_done:
    ldx #0
wloop:
    lda wx,x
    clc
    adc ody
    and #255
    sta ox
    lda oseed
    cpx #20
    bcc quick_mote
    lsr
quick_mote:
    clc
    adc wy,x
    and #127
    ldy stage
    cpy #1
    beq descending
    cpy #4
    beq descending
    cpy #8
    beq descending
    eor #127
descending:
    clc
    adc #31
    xba
    ora ox
    pha
    txa
    asl
    tay
    pla
    sta OAM+40,y
    lda ticks
    adc wy,x
    and #63
    cmp #6
    lda oattr
    bcs dimmer
    and #$ff00
    ora #$81
dimmer:
    sta OAM+42,y
    inx
    inx
    cpx #40
    bcc wloop
    rts
weather_pal: .word $1584,$1784,$1584,$1b84,$19a0,$17a1,$1fa2,$1fa3,$1da4
wx: .word 3,67,182,134,94,232,72,97,11,205,216,105,24,164,45,19,80,252,116,172
wy: .word 12,40,67,103,10,88,107,55,36,118,25,78,91,122,17,59,39,66,100,31

; Give heavy blows a readable wind-up, and return the arm during recovery.
; This changes presentation only. The damage windows remain in combat.asm.
display_pose:
    lda action,x
    cmp #4
    bcs directional_pose
    lda pose,x
    cmp #3
    beq quick_anim
    cmp #4
    beq heavy_anim
    cmp #5
    bne done_pose
    phy
    lda kind,x
    asl
    tay
    lda elapsed,x
    cmp cbStartup,y
    bcc loading_move
    sec
    sbc cbEndActive,y
    ply
    cmp #5
    bpl return_pose
    lda #5
    rts
loading_move:
    ply
    bra winding
heavy_anim:
    lda elapsed,x
    cmp #9
    bcc winding
    cmp #21
    bcs return_pose
    lda #4
    rts
winding:
    lda #7
    rts
quick_anim:
    lda elapsed,x
    cmp #11
    bcs return_pose
    lda #3
done_pose:
    rts
return_pose:
    lda ground,x
    beq air_recover
    lda #0
    rts
air_recover:
    lda #2
    rts

; Compose the new moves from individual poses in each fighter's own atlas.
; The first existing pose at contact is supplied by the combat routine.
directional_pose:
    asl
    tay
    lda elapsed,x
    cmp cbMoveStart-8,y
    bcc pre_swing
    cmp cbMoveStop-8,y
    bcs follow_through
    cpy #14
    beq dive_pose
    cpy #12
    beq rise_pose
    cpy #8
    bne contact_pose
    lda elapsed,x
    cmp #6
    bcs low_pose
contact_pose:
    lda pose,x
    rts
pre_swing:
    cpy #10
    bne winding
    lda elapsed,x
    cmp #5
    bcc winding
    ; A shallow hop telegraphs the slam. Land on the impact frame.
    sec
    sbc #5
    asl
    tay
    lda oy
    sec
    sbc hop_arc,y
    sta oy
    bra air_recover
hop_arc: .word 2,4,5,4,2
low_pose:
    lda #4
    rts
rise_pose:
    lda elapsed,x
    cmp #9
    bcs air_recover
    lda #3
    rts
dive_pose:
    lda ground,x
    bne low_pose
    bra air_recover
follow_through:
    sec
    sbc cbMoveStop-8,y
    cmp #4
    bcs return_pose
    cpy #12
    beq air_recover
    bra winding

; Thin, offset speed lines on fast horizontal travel and ejections.
trail:
    lda vx,x
    bpl trail_abs
    eor #$ffff
    inc a
trail_abs:
    cmp #45
    bcc trail_done
    lda oy
    clc
    adc #18
    cmp #210
    bcs trail_done
    xba
    sta obits
    lda vx,x
    bmi trail_west
    lda ox
    sec
    sbc #5
    bra trail_x
trail_west:
    lda ox
    clc
    adc #29
trail_x:
    cmp #248
    bcs trail_done
    ora obits
    sta OAM+112,y
    clc
    adc #$0500
    sta OAM+120,y
    lda #$2585
    cpx #0
    beq trail_color
    lda #$2785
trail_color:
    sta OAM+114,y
    lda #$2f84
    sta OAM+122,y
trail_done:
    rts
