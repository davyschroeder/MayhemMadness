; Native 65C816, 16-bit A/X/Y. Both ports use the same policy.
; Only the public movement and attack states are observed, never the other pad.
.al
.xl
ai_old     = $01c0
ai_seed    = $01c4
ai_wait    = $01c8
ai_hold    = $01cc
ai_think   = $01d0
ai_react   = $01d4
ai_parry   = $01d8
ai_walk    = $01dc
ai_breathe = $01e0
ai_hop     = $01e4
ai_guarded = $01e8
ai_dir     = $c0
ai_dist    = $c2
ai_diff    = $c4
ai_height  = $c6
ai_dice    = $c8
ai_space   = $ca
ai_risk    = $cc
ai_optimal = $ce
ai_shot    = $d0
ai_gate    = $d2

cpu_init:
    phx
    ldx #$003e
ai_clear:
    stz $01c0,x
    dex
    dex
    bpl ai_clear
    ldx #2
ai_init_actor:
    txa
    xba
    eor ticks
    eor rng
    eor #$716b
    ora #$0001
    sta ai_seed,x
    lda level
    asl
    tay
    lda ai_delay,y
    sta ai_think,x
    clc
    adc #7
    sta ai_wait,x
    lda ai_lag,y
    sta ai_react,x
    lda ai_chance,y
    sta ai_parry,x
    dex
    dex
    bpl ai_init_actor
    plx
    rts

ai_delay:    .word 16,8,4
ai_lag:      .word 11,6,3
ai_chance:   .word 20,43,70
; Style-specific engagement ranges in 1/16-pixel units.
;                      Pip  Bolt  Roxy  Kiko  Vex  Toro  Inky  Lux  Cinder  Moss
ai_special_max: .word  384,  624,  928,  864,  816,  976,  912, 2240,  576, 2688
ai_special_min: .word    0,  192,  304,  192,  304,  320,  368,  576,    0,  544
ai_prefer:      .word  304,  368,  288,  304,  336,  384,  400,  448,  384,  416

cpu_step:
    stz pad,x
    stz pressed,x
    lda mode
    cmp #3
    beq ai_off
    lda respawn,x
    ora stun,x
    beq ai_active
ai_off:
    stz ai_hold,x
    stz ai_walk,x
    stz ai_old,x
    stz ai_breathe,x
    lda ai_react,x
    sta ai_wait,x
    rts

ai_active:
    ; Advance an independent random stream per player every simulation tick.
    lda ai_seed,x
    lsr
    bcc ai_shifted
    eor #$b400
ai_shifted:
    sta ai_seed,x
    xba
    eor ai_seed,x
    and #$007f
    sta ai_dice
    lda ai_hop,x
    beq ai_ready
    dec ai_hop,x
ai_ready:
    txa
    eor #2
    tay
    lda px,y
    sec
    sbc px,x
    bmi ai_west
    sta ai_dist
    lda #btnRgt
    bra ai_direction
ai_west:
    eor #$ffff
    inc a
    sta ai_dist
    lda #btnLft
ai_direction:
    sta ai_dir
    lda py,x
    sec
    sbc py,y
    sta ai_diff
    bpl ai_dy
    eor #$ffff
    inc a
ai_dy:
    sta ai_height
    ; Enough room to retreat? Is there runway for a forward rush?
    lda px,x
    sec
    sbc #28*16
    sta ai_space
    lda #227*16
    sec
    sbc px,x
    sta ai_risk
    lda ai_dir
    cmp #btnRgt
    beq ai_edge
    lda ai_risk
    ldy ai_space
    sty ai_risk
    sta ai_space
    txa
    eor #2
    tay
ai_edge:
    lda px,x
    cmp #32*16
    bmi ai_save_left
    cmp #224*16
    bpl ai_save_right
    lda respawn,y
    beq ai_can_act
    ; Recover centre control while waiting for the next stock.
    lda px,x
    cmp #106*16
    bmi ai_save_left
    cmp #150*16
    bpl ai_save_right
    stz ai_walk,x
    jmp ai_commit
ai_save_left:
    lda #btnRgt
    bra ai_recover
ai_save_right:
    lda #btnLft
ai_recover:
    sta pad,x
    sta ai_walk,x
    stz ai_hold,x
    stz ai_wait,x
    lda ground,x
    ora action,x
    bne ai_commit
    lda vy,x
    bmi ai_commit
    lda py,x
    cmp #151*16
    bmi ai_commit
    lda jumps,x
    bne ai_jump
    ; Use an aerial recovery move as a last resort.
    lda cool,x
    bne ai_commit
    lda kind,x
    beq ai_special
    cmp #2
    bcc ai_commit
    cmp #6
    bcc ai_special
    jmp ai_commit

ai_can_act:
    lda action,x
    beq ai_defend
    ; On Normal and Expert, delay a heavy against a guard or a rival
    ; just beyond reach. Only continue holding A, never read their pad.
    cmp #2
    bne ai_coast
    lda level
    beq ai_coast
    lda ground,x
    beq ai_coast
    lda cbHeavyHeld,x
    beq ai_coast
    lda elapsed,x
    cmp #9
    bcs ai_coast
    lda cbChargeTicks,x
    cmp #32
    bcs ai_coast
    lda guard,y
    bne ai_charge
    lda ai_dist
    cmp #31*16
    bcc ai_coast
    cmp #48*16
    bcs ai_coast
ai_charge:
    lda #btnA
    sta pad,x
    bra ai_brake
ai_coast:
    ; Coast during committed attacks and steer back when near a ledge.
    lda ai_risk
    cmp #24*16
    bcc ai_brake
    lda ai_dist
    cmp #23*16
    bcc ai_brake
    lda ai_dir
    sta pad,x
ai_brake:
    stz ai_hold,x
    stz ai_walk,x
    lda ai_react,x
    sta ai_wait,x
    jmp ai_commit

ai_defend:
    lda action,y
    bne ai_threat
    stz ai_guarded,x
ai_threat:
    lda energy,x
    cmp #9
    bcc ai_let_go
    lda ai_hold,x
    beq ai_check_cool
    dec ai_hold,x
    lda #btnL
    sta pad,x
    jmp ai_commit
ai_check_cool:
    lda ai_breathe,x
    beq ai_see
    dec ai_breathe,x
    bra ai_plan
ai_see:
    lda ground,x
    beq ai_plan
    lda shot,y
    beq ai_hand
    lda sy,y
    sec
    sbc py,x
    clc
    adc #32*16
    cmp #35*16
    bcs ai_hand
    lda sx,y
    sec
    sbc px,x
    bpl ai_shot_right
    eor #$ffff
    inc a
    sta ai_shot
    lda svx,y
    bmi ai_hand
    bra ai_shot_near
ai_shot_right:
    sta ai_shot
    lda svx,y
    bpl ai_hand
ai_shot_near:
    lda ai_shot
    cmp #43*16
    bcs ai_hand
    lda ai_dice
    cmp ai_parry,x
    bcc ai_block
    lda #15
    sta ai_breathe,x
    bra ai_plan
ai_hand:
    lda action,y
    beq ai_plan
    lda ai_guarded,x
    bne ai_plan
    lda ai_dist
    cmp #39*16
    bcs ai_plan
    lda ai_height
    cmp #25*16
    bcs ai_plan
    lda elapsed,y
    cmp ai_react,x
    bcc ai_plan
    cmp #14
    bcs ai_plan
    inc ai_guarded,x
    lda ai_dice
    cmp ai_parry,x
    bcs ai_plan
ai_block:
    lda ai_seed,x
    and #7
    clc
    adc #8
    sta ai_hold,x
    lda #20
    sta ai_breathe,x
    stz ai_walk,x
    stz ai_wait,x
    lda #btnL
    sta pad,x
    jmp ai_commit
ai_let_go:
    stz ai_hold,x

ai_plan:
    ; A movement decision lasts several frames. Recovery takes precedence.
    lda ai_wait,x
    beq ai_choose
    dec ai_wait,x
    lda ai_walk,x
    sta pad,x
    jmp ai_commit
ai_choose:
    lda ai_seed,x
    and #$0003
    clc
    adc ai_think,x
    sta ai_wait,x
    stz ai_walk,x
    lda invul,y
    cmp #10
    bcc ai_chase
    lda ai_dist
    cmp #68*16
    bcc ai_retreat
    jmp ai_commit

ai_chase:
    lda ai_diff
    bmi ai_below
    ; Sometimes intercept a descending opponent before committing to a jump.
    cmp #12*16
    bcc ai_aligned
    cmp #37*16
    bcs ai_above
    lda ai_dist
    cmp #20*16
    bcs ai_above
    lda vy,y
    bmi ai_above
    lda ai_dice
    cmp #48
    bcs ai_above
    lda ai_dir
    ora #btnU|btnA
    sta pad,x
    jmp ai_commit
ai_above:
    lda ai_diff
    cmp #22*16
    bcc ai_aligned
    ; Cross one-way platforms from underneath. Save the second jump until
    ; the first arc is near its apex, especially on the higher stages.
    lda ai_dist
    cmp #68*16
    bcs ai_approach
    lda ai_hop,x
    bne ai_approach
    lda ground,x
    bne ai_leap
    lda jumps,x
    beq ai_approach
    lda vy,x
    clc
    adc #12
    bmi ai_approach
ai_leap:
    lda ai_dist
    cmp #13*16
    bcc ai_jump
    lda ai_dir
    sta ai_walk,x
    sta pad,x
ai_jump:
    lda #14
    sta ai_hop,x
    lda pad,x
    ora #btnB
    sta pad,x
    jmp ai_commit

ai_below:
    lda ai_height
    cmp #22*16
    bcc ai_aligned
    lda ground,x
    cmp #2
    bcc ai_falling
    lda ai_dist
    cmp #72*16
    bcs ai_approach
    lda #btnD
    sta pad,x
    jmp ai_commit
ai_falling:
    lda ai_dist
    cmp #15*16
    bcs ai_approach
    lda vy,x
    bmi ai_commit
    lda ground,x
    bne ai_fastfall
    lda ai_height
    ; Keep the risky dive rare. A miss can carry the fighter offstage.
    cmp #86*16
    bcs ai_fastfall
    lda ai_dice
    cmp #8
    bcs ai_fastfall
    lda #btnD|btnA
    sta pad,x
    jmp ai_commit
ai_fastfall:
    lda #btnD
    sta pad,x
    jmp ai_commit

ai_aligned:
    lda kind,x
    asl
    tay
    lda ai_prefer,y
    sta ai_optimal
    lda cool,x
    ora shot,x
    bne ai_melee
    lda ai_dist
    cmp ai_special_min,y
    bcc ai_melee
    cmp ai_special_max,y
    bcs ai_melee
    ; Dash specialists should never choose to propel themselves into a pit.
    cpy #4
    bcc ai_roll
    cpy #12
    bcs ai_roll
    lda ai_risk
    cmp #52*16
    bcc ai_melee
ai_roll:
    lda ai_dist
    cmp #31*16
    bcc ai_point_blank
    lda ai_dice
    cmp #100
    bcc ai_special
    bra ai_melee
ai_point_blank:
    lda ai_dice
    cmp #46
    bcs ai_melee
ai_special:
    lda ai_dir
    ; When recovering offstage, preserve the direction back to the ledge.
    ldy pad,x
    beq ai_cast
    tya
ai_cast:
    ora #btnX
    sta pad,x
    jmp ai_commit

ai_melee:
    txa
    eor #2
    tay
    lda ai_dist
    cmp ai_optimal
    bcs ai_outside
    lda guard,y
    beq ai_hit
    lda ai_dice
    cmp #58
    bcc ai_retreat
ai_hit:
    lda level
    bne ai_strike
    lda ai_dice
    cmp #88
    bcs ai_commit
ai_strike:
    ; Mix in low attacks on level ground. Leave stopping room for a slide.
    lda ground,x
    beq ai_standard
    cmp ground,y
    bne ai_standard
    lda ai_dice
    cmp #120
    bcc ai_standard
    cmp #124
    bcs ai_slam
    lda ai_risk
    cmp #32*16
    bcc ai_standard
    lda ai_dir
    ora #btnD|btnY
    sta pad,x
    bra ai_commit
ai_slam:
    lda #btnD|btnA
    sta pad,x
    bra ai_commit
ai_standard:
    ; Quick pressure at low damage, heavier finishers at high damage.
    lda ai_dist
    cmp #22*16
    bcs ai_heavy
    lda damage,y
    cmp #55
    bcs ai_finish
    lda ai_dice
    cmp #36
    bcc ai_heavy
    bra ai_quick
ai_finish:
    lda ai_dice
    cmp #76
    bcc ai_heavy
ai_quick:
    lda ai_dir
    ora #btnY
    sta pad,x
    bra ai_commit
ai_heavy:
    lda ai_dir
    ora #btnA
    sta pad,x
    bra ai_commit

ai_outside:
    lda ai_dist
    cmp #39*16
    bcs ai_flank
    lda ai_dice
    cmp #25
    bcc ai_heavy
    ; Projectile users back up briefly while their special is recharging.
    lda kind,x
    cmp #7
    beq ai_kite
    cmp #9
    bne ai_approach
ai_kite:
    lda cool,x
    beq ai_approach
    lda ai_dice
    cmp #83
    bcc ai_retreat
ai_flank:
    lda ai_dist
    cmp #90*16
    bcs ai_approach
    lda ground,x
    beq ai_approach
    lda ai_hop,x
    bne ai_approach
    lda ai_dice
    cmp #12
    bcc ai_leap
    cmp #22
    bcc ai_commit
ai_approach:
    lda ai_dist
    cmp #9*16
    bcc ai_commit
    lda ai_dir
    bra ai_move
ai_retreat:
    lda ai_space
    cmp #37*16
    bcc ai_commit
    lda ai_dir
    eor #(btnRgt | btnLft)
ai_move:
    sta pad,x
    sta ai_walk,x
ai_commit:
    lda ai_old,x
    eor #$ffff
    and pad,x
    sta pressed,x
    lda pad,x
    sta ai_old,x
    rts
