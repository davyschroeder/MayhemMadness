; Mayhem Madness | dual fighter simulation. All values are 16-bit. X = 0 or 2.
; Positions and velocities are signed Q12.4. No PPU, OAM or DMA access here.
.al
.xl
cbOldTop   = $b0
cbPrevY    = $80
cbPlatX    = $82
cbPlatY    = $84
cbPlatEnd  = $86
cbPlatID   = $88
cbMaxV     = $8a
cbAccel    = $8c
cbDiffX    = $8e
cbDiffY    = $90
cbReach    = $92
cbHeight   = $94
cbDmg      = $96
cbPower    = $98
cbStyle    = $9a
cbDir      = $9c
cbScaled   = $9e
; Hit records are keyed by victim, delaying resolution until both checks are done.
cbHitDmg   = $a0
cbHitForce = $a4
cbHitStyle = $a8
cbHitDir   = $ac
cbGrace    = $0160
cbDrop     = $0164
cbConnected= $0168
cbLock     = $016c
cbBuffer   = $0170
cbIntent   = $0174
cbNoHit    = $0178
cbGuardAge = $017c
cbJumpBuf  = $0180
cbChargeTicks = $0184  ; extra held frames after normal A windup
cbHeavyHeld   = $0188  ; nonzero only while the original press is held
cbChargeMax   = 60

combat_init:
    ldx #$00ba
cbClearRound:
    stz px,x
    dex
    dex
    bpl cbClearRound
    stz freeze
    stz shake
    ldx #2
cbStartFighter:
    lda #3
    sta stock,x
    jsr cbSpawn
    lda #176*16
    sta py,x
    lda #1
    sta ground,x
    stz invul,x
    stz pose,x
    dex
    dex
    bpl cbStartFighter
    jmp rails_init

cbSpawn:
    ; Preserve stock and kind. Reset only this actor's paired fields.
    phx
    txa
    clc
    adc #$0018
    tax
cbZeroSelf:
    stz px,x
    txa
    clc
    adc #4
    tax
    cpx #$0088
    bcc cbZeroSelf
    plx
    stz vx,x
    stz vy,x
    stz ground,x
    txa
    lsr a
    sta face,x
    lda cbSpawnX,x
    sta px,x
    lda #56*16
    sta py,x
    lda #85
    sta invul,x
    lda #2
    sta jumps,x
    sta pose,x
    lda #60
    sta energy,x
    rts

combat_step:
    jsr rails_step
    stz cbHitDmg
    stz cbHitDmg+2
    ldx #0
    jsr cbMove
    ldx #2
    jsr cbMove
    jsr cbSeparate
    ldx #0
    jsr cbDetect
    ldx #2
    jsr cbDetect
    ldx #0
    jsr cbApply
    jsr cbPose
    ldx #2
    jsr cbApply
    jsr cbPose
    rts

cbMove:
    lda respawn,x
    beq cbAlive
    dec respawn,x
    bne cbWaitSpawn
    lda stock,x
    beq cbWaitSpawn
    jsr cbSpawn
cbWaitSpawn:
    rts
cbAlive:
    lda stock,x
    beq cbWaitSpawn
    lda flash,x
    beq cbNoFlash
    dec flash,x
cbNoFlash:
    lda cool,x
    beq cbNoCool
    dec cool,x
cbNoCool:
    lda invul,x
    beq cbNoProtection
    dec invul,x
cbNoProtection:
    lda cbNoHit,x
    beq cbNoGrace
    dec cbNoHit,x
cbNoGrace:
    lda cbDrop,x
    beq cbNoDrop
    dec cbDrop,x
cbNoDrop:
    lda cbLock,x
    beq cbNoLock
    dec cbLock,x
cbNoLock:
    lda cbGrace,x
    beq cbOffEdge
    dec cbGrace,x
    bne cbOffEdge
    lda jumps,x
    cmp #2
    bne cbOffEdge
    dec jumps,x
cbOffEdge:
    stz guard,x
    lda kind,x
    asl a
    tay
    lda cbSpeed,y
    sta cbMaxV
    lda stun,x
    beq cbNotStunned
    dec stun,x
    stz cbBuffer,x
    stz cbJumpBuf,x
    stz cbGuardAge,x
    lda #1
    jsr cbFriction
    jmp cbPhysics

cbNotStunned:
    ; Queue short taps near the end of recovery or just before landing.
    lda cbJumpBuf,x
    beq cbReadJump
    dec cbJumpBuf,x
cbReadJump:
    lda pressed,x
    and #btnB|btnU
    beq cbNoJumpPress
    lda #6
    sta cbJumpBuf,x
cbNoJumpPress:
    lda cbBuffer,x
    beq cbReadAttack
    dec cbBuffer,x
cbReadAttack:
    lda pressed,x
    and #btnX
    beq cbReadHeavy
    lda cool,x
    bne cbReadHeavy
    lda #3
    bra cbQueue
cbReadHeavy:
    lda pressed,x
    and #btnA
    beq cbReadQuick
    lda pad,x
    bit #btnD
    bne cbQueueDown
    bit #btnU
    beq cbPlainHeavy
    ; A simultaneous Up is part of the launcher, not a jump.
    stz cbJumpBuf,x
    lda #6
    bra cbQueue
cbQueueDown:
    ; Choose ground or air on execution, including a buffered landing.
    lda #5
    bra cbQueue
cbPlainHeavy:
    lda #2
    bra cbQueue
cbReadQuick:
    lda pressed,x
    and #btnY
    beq cbAge
    lda pad,x
    and #btnD
    beq cbPlainQuick
    lda #4
    bra cbQueue
cbPlainQuick:
    lda #1
cbQueue:
    sta cbIntent,x
    lda #6
    sta cbBuffer,x
cbAge:
    lda action,x
    beq cbFree
    inc elapsed,x
    cmp #1
    bne cbMaybeHeavy
    lda elapsed,x
    cmp #16
    bra cbCheckDone
cbMaybeHeavy:
    cmp #2
    bne cbIsSpecial
    ; A tap keeps the original startup. A continuous hold parks the swing
    ; on the final windup frame. Physics, vulnerability and the opponent run.
    lda pad,x
    and cbHeavyHeld,x
    beq cbDisarm
    lda elapsed,x
    cmp #9
    bne cbHeavyAge
    lda cbChargeTicks,x
    cmp #cbChargeMax
    bcs cbDisarm
    inc cbChargeTicks,x
    dec elapsed,x
    lda cbChargeTicks,x
    cmp #8
    beq cbChime
    cmp #32
    bne cbHeavyAge
cbChime:
    lda #13
    jsr audio_play
    bra cbHeavyAge
cbDisarm:
    stz cbHeavyHeld,x
cbHeavyAge:
    lda elapsed,x
    cmp #31
    bra cbCheckDone
cbIsSpecial:
    cmp #3
    beq cbAgeSpecial
    phy
    asl a
    tay
    lda elapsed,x
    cmp cbMoveEnd-8,y
    ply
    bra cbCheckDone
cbAgeSpecial:
    lda elapsed,x
    cmp cbDuration,y
cbCheckDone:
    bcc cbOngoing
    stz action,x
    stz elapsed,x
    stz cbChargeTicks,x
    stz cbHeavyHeld,x
    bra cbFree
cbOngoing:
    ; Friction damps the lunge while leaving a short committed attack window.
    lda #2
    jsr cbFriction
    jmp cbAttackMotion

cbFree:
    lda cbJumpBuf,x
    beq cbTryDrop
    lda jumps,x
    beq cbTryDrop
    dec jumps,x
    stz ground,x
    stz cbGrace,x
    stz cbJumpBuf,x
    stz cbDrop,x
    lda cbLeap,y
    sta vy,x
    lda #6
    jsr audio_play
    bra cbCheckGuard
cbTryDrop:
    ; Do not drop through a ledge when starting a directional attack.
    lda cbBuffer,x
    beq cbPlainDrop
    lda cbIntent,x
    cmp #4
    bcs cbCheckGuard
cbPlainDrop:
    lda pressed,x
    and #btnD
    beq cbCheckGuard
    lda ground,x
    cmp #2
    bcc cbCheckGuard
    stz ground,x
    stz cbGrace,x
    lda #1
    sta jumps,x
    lda #10
    sta cbDrop,x
    lda #32
    sta vy,x
cbCheckGuard:
    lda pad,x
    and #btnL|btnR
    beq cbNoGuard
    lda ground,x
    beq cbNoGuard
    lda cbLock,x
    bne cbNoGuard
    lda energy,x
    beq cbNoGuard
    dec energy,x
    beq cbTired
    inc cbGuardAge,x
    lda #1
    sta guard,x
    stz cbBuffer,x
    lda #12
    jsr cbFriction
    jmp cbPhysics
cbTired:
    lda #45
    sta cbLock,x
cbNoGuard:
    stz cbGuardAge,x
    lda energy,x
    cmp #60
    bcs cbSteer
    inc energy,x
cbSteer:
    lda #9
    sta cbAccel
    lda ground,x
    bne cbDirection
    lda #5
    sta cbAccel
cbDirection:
    lda pad,x
    and #btnLft|btnRgt
    cmp #btnLft
    beq cbLeft
    cmp #btnRgt
    beq cbRight
    lda ground,x
    beq cbCoast
    txa
    eor #2
    phy
    tay
    lda px,x
    sec
    sbc px,y
    ply
    cmp #0
    beq cbBrake
    bmi cbLookRight
    lda #1
    sta face,x
    bra cbBrake
cbLookRight:
    stz face,x
cbBrake:
    lda #10
    bra cbSlow
cbCoast:
    lda #2
cbSlow:
    jsr cbFriction
    bra cbCheckAttack
cbLeft:
    lda #1
    sta face,x
    lda vx,x
    sec
    sbc cbAccel
    eor #$ffff
    inc a
    cmp cbMaxV
    bmi cbNegSpeed
    lda cbMaxV
cbNegSpeed:
    eor #$ffff
    inc a
    sta vx,x
    bra cbCheckAttack
cbRight:
    stz face,x
    lda vx,x
    clc
    adc cbAccel
    cmp cbMaxV
    bmi cbSetSpeed
    lda cbMaxV
cbSetSpeed:
    sta vx,x
cbCheckAttack:
    lda cbBuffer,x
    beq cbPhysics
    stz cbBuffer,x
    stz invul,x
    stz cbConnected,x
    stz elapsed,x
    lda cbIntent,x
    cmp #5
    bne cbCommit
    ldy ground,x
    bne cbCommit
    lda #7
cbCommit:
    sta action,x
    cmp #2
    bne cbNotHeavy
    lda pad,x
    and #btnA
    sta cbHeavyHeld,x
    bra cbPhysics
cbNotHeavy:
    cmp #4
    bcc cbBasic
    ; Age zero is part of the windup. Anchor the stomp immediately.
    cmp #5
    bne cbAttackMotion
    stz vx,x
    bra cbPhysics
cbBasic:
    cmp #3
    bne cbPhysics
    lda cbCooldown,y
    sta cool,x
    lda #9
    jsr audio_play

cbAttackMotion:
    lda action,x
    cmp #3
    beq cbSpecialMotion
    bcc cbNormalMotion
    jsr cbDirectionalMotion
    bra cbPhysics
cbNormalMotion:
    cmp #2
    beq cbCharge
    lda elapsed,x
    cmp #3
    bne cbPhysics
    lda #7
    jsr audio_play
    lda #18
    jsr cbForward
    bra cbPhysics
cbCharge:
    lda elapsed,x
    cmp #9
    bne cbPhysics
    lda #8
    ldy cbChargeTicks,x
    cpy #8
    bcc cbSwing
    lda #9
cbSwing:
    jsr audio_play
    lda #31
    jsr cbForward
    bra cbPhysics
cbSpecialMotion:
    lda elapsed,x
    cmp cbStartup,y
    bne cbPhysics
    jsr cbActivate

cbPhysics:
    lda px,x
    clc
    adc vx,x
    sta px,x
    lda py,x
    sta cbPrevY
    lda vy,x
    clc
    adc #4
    sta vy,x
    bmi cbApplyY
    lda pad,x
    and #btnD
    beq cbFallLimit
    lda stun,x
    bne cbFallLimit
    lda vy,x
    clc
    adc #7
    sta vy,x
cbFallLimit:
    lda vy,x
    cmp #104
    bcc cbApplyY
    lda #104
    sta vy,x
cbApplyY:
    lda vy,x
    clc
    adc py,x
    sta py,x
    jsr cbLand
    ; Land in the brief impact window even when diving from a low jump.
    lda action,x
    cmp #7
    bne cbCheckBounds
    lda ground,x
    beq cbCheckBounds
    lda elapsed,x
    cmp #19
    bcs cbCheckBounds
    lda #19
    sta elapsed,x
    jsr cbThump
cbCheckBounds:
    lda px,x
    cmp #$fd80
    bmi cbFallout
    cmp #296*16
    bpl cbFallout
    lda py,x
    cmp #$fa00
    bmi cbFallout
    cmp #244*16
    bpl cbFallout
    rts
cbFallout:
    stz shot,x
    stz action,x
    stz cbChargeTicks,x
    stz cbHeavyHeld,x
    stz guard,x
    stz stun,x
    lda #46
    sta respawn,x
    lda mode
    cmp #3
    beq cbKeepLife
    dec stock,x
cbKeepLife:
    lda #11
    jsr audio_play
    lda #10
    sta shake
    lda #5
    sta freeze
    rts

; Low Sweep, Ground Slam, Sky Break and Meteor. The same timing table
; drives hit detection, the fighter poses and the directional artwork.
cbMoveStart:  .word 4,10,6,4
cbMoveStop:   .word 10,15,12,22
cbMoveEnd:    .word 21,34,27,34
cbMoveDamage: .word 8,12,11,13
cbMoveForce:  .word 32,42,40,47
cbMoveReach:  .word 27*16,31*16,22*16,19*16
cbMoveHeight: .word 12*16,14*16,24*16,21*16
cbMoveOffset: .sint -4*16,0,15*16,-9*16
cbDirectionalMotion:
    cmp #7
    bne cbWindup
    lda elapsed,x
    cmp #4
    bcs cbPlunge
    ; Briefly suspend the diver and cut sideways drift.
    lda #$fffc
    sta vy,x
    lda #10
    jmp cbFriction
cbPlunge:
    bne cbMotionDone
    lda #100
    sta vy,x
    bra cbWhoosh
cbWindup:
    asl a
    tay
    lda elapsed,x
    cmp cbMoveStart-8,y
    bne cbMotionDone
    cpy #8
    bne cbStrongMove
    lda #40
    jsr cbForward
    lda #7
    jmp audio_play
cbStrongMove:
    cpy #10
    bne cbWhoosh
cbThump:
    lda #3
    sta shake
cbWhoosh:
    lda #8
    jmp audio_play
cbMotionDone:
    rts

; A is a positive horizontal damping rate.
cbFriction:
    sta cbAccel
    lda vx,x
    bmi cbDragLeft
    sec
    sbc cbAccel
    bmi cbHalt
    sta vx,x
    rts
cbDragLeft:
    clc
    adc cbAccel
    bpl cbHalt
    sta vx,x
    rts
cbHalt:
    stz vx,x
    rts

cbForward:
    jsr cbSigned
    sta vx,x
    rts
cbSigned:
    pha
    lda face,x
    beq cbPositive
    pla
    eor #$ffff
    inc a
    rts
cbPositive:
    pla
    rts

; One-way landing, topmost eligible crossing first. With terminal velocity 6.5 px
; and at least 28 px between surfaces there can be only one crossing per step.
cbLand:
    lda vy,x
    bmi cbAir
    lda #28*16
    sta cbPlatX
    lda #227*16
    sta cbPlatEnd
    lda #176*16
    sta cbPlatY
    sta cbOldTop
    lda #1
    sta cbPlatID
    jsr cbSurface
    bcs cbLanded
    lda cbDrop,x
    bne cbAir
    lda stage
    cmp #4
    bcs railLanding
    asl a
    asl a
    tay
    inc cbPlatID
    jsr cbLedge
    bcs cbLanded
    iny
    iny
    inc cbPlatID
    jsr cbLedge
    bcs cbLanded
    bra cbAir
railLanding:
    ldy #0
    inc cbPlatID
    jsr rail_surface
    bcs cbLanded
    ldy #2
    inc cbPlatID
    jsr rail_surface
    bcs cbLanded
cbAir:
    lda ground,x
    beq cbInFlight
    lda #4
    sta cbGrace,x
    stz ground,x
cbInFlight:
    rts
cbLanded:
    lda cbPlatY
    sta py,x
    lda cbPlatID
    sta ground,x
    lda #2
    sta jumps,x
    stz cbGrace,x
    stz vy,x
    rts
cbLedge:
    lda cbPlatformX,y
    sta cbPlatX
    clc
    adc #55*16
    sta cbPlatEnd
    lda cbPlatformY,y
    sta cbPlatY
    sta cbOldTop
cbSurface:
    lda px,x
    cmp cbPlatX
    bmi cbMiss
    sec
    sbc cbPlatEnd
    cmp #16
    bpl cbMiss
    lda py,x
    cmp cbPlatY
    bmi cbMiss
    lda cbPrevY
    cmp cbOldTop
    beq cbTouch
    bpl cbMiss
cbTouch:
    sec
    rts
cbMiss:
    clc
    rts

cbActivate:
    lda kind,x
    cmp #7
    beq cbFire
    cmp #9
    beq cbFire
    cmp #4
    bne cbDash
    ; A short phase step, with an invulnerable crossing.
    lda #27*16
    jsr cbSigned
    clc
    adc px,x
    sta px,x
    lda #5
    sta cbNoHit,x
cbDash:
    lda cbDashSpeed,y
    jsr cbForward
    lda cbLift,y
    beq cbActivated
    sta vy,x
    stz ground,x
    stz cbGrace,x
    lda jumps,x
    cmp #2
    bne cbActivated
    dec jumps,x
cbActivated:
    rts
cbFire:
    lda cbShotSpeed,y
    jsr cbSigned
    sta svx,x
    lda #11*16
    jsr cbSigned
    clc
    adc px,x
    sta sx,x
    lda py,x
    sec
    sbc #13*16
    sta sy,x
    lda #84
    sta shot,x
    rts

; Soft body separation applies to free grounded actors. Dodge by passing above.
cbSeparate:
    lda ground
    and ground+2
    beq cbNoPush
    lda ground
    cmp ground+2
    bne cbNoPush
    lda action
    ora action+2
    ora stun
    ora stun+2
    ora respawn
    ora respawn+2
    bne cbNoPush
    ldx #0
    lda px
    sec
    sbc px+2
    bmi cbPushLeft
    beq cbEven
    ldx #2
    eor #$ffff
    inc a
cbPushLeft:
    cmp #$ff00
    bmi cbNoPush
cbEven:
    txa
    eor #2
    tay
    lda px,x
    sec
    sbc #26
    sta px,x
    lda px,y
    clc
    adc #26
    sta px,y
cbNoPush:
    rts

; First detect contacts for both fighters, then resolve trades. cbStyle is
; 1 quick, 2 heavy, 3 + kind for specials, 13..16 for directional attacks.
; A connected attack cannot retrigger.
cbDetect:
    lda respawn,x
    ora stock,x
    beq cbIgnore
    lda respawn,x
    bne cbIgnore
    txa
    eor #2
    tay
    lda shot,x
    beq cbMelee
    dec shot,x
    lda sx,x
    clc
    adc svx,x
    sta sx,x
    cmp #$fe00
    bmi cbExpire
    cmp #288*16
    bpl cbExpire
    sec
    sbc px,y
    jsr cbAbs
    cmp #14*16
    bcs cbMelee
    lda sy,x
    clc
    adc #13*16
    sec
    sbc py,y
    jsr cbAbs
    cmp #16*16
    bcs cbMelee
    jsr cbVulnerable
    bne cbMelee
    stz shot,x
    lda svx,x
    asl a
    lda #0
    rol a
    sta cbDir
    jsr cbSpecialProfile
    jmp cbRecord
cbExpire:
    stz shot,x
cbMelee:
    lda action,x
    beq cbIgnore
    lda cbConnected,x
    bne cbIgnore
    jsr cbVulnerable
    bne cbIgnore
    lda face,x
    sta cbDir
    lda px,y
    sec
    sbc px,x
    jsr cbSigned
    sta cbDiffX
    lda py,y
    sec
    sbc py,x
    sta cbDiffY
    lda action,x
    sta cbStyle
    cmp #3
    beq cbSpecialCheck
    bcs cbDirectionalCheck
    cmp #2
    beq cbHeavyCheck
    lda elapsed,x
    cmp #3
    bcc cbIgnore
    cmp #7
    bcs cbIgnore
    phy
    lda kind,x
    asl a
    tay
    lda cbQuick,y
    sta cbDmg
    lda cbRange,y
    sta cbReach
    ply
    lda #29
    sta cbPower
    lda #18*16
    sta cbHeight
    bra cbContact
cbHeavyCheck:
    lda elapsed,x
    cmp #9
    bcc cbIgnore
    cmp #14
    bcs cbIgnore
    phy
    lda kind,x
    asl a
    tay
    lda cbHeavy,y
    sta cbDmg
    lda cbRange,y
    clc
    adc #6*16
    sta cbReach
    ply
    ; Up to seven extra pixels of reach. Each eight frames add one
    ; damage point, with a larger reward for committing to the full windup.
    lda cbChargeTicks,x
    lsr a
    clc
    adc #50
    sta cbPower
    lda cbChargeTicks,x
    and #$fff8
    asl a
    clc
    adc cbReach
    sta cbReach
    lda cbChargeTicks,x
    cmp #cbChargeMax
    bcc cbPartial
    lda #10
    bra cbBonus
cbPartial:
    lsr a
    lsr a
    lsr a
cbBonus:
    clc
    adc cbDmg
    sta cbDmg
    lda #21*16
    sta cbHeight
    bra cbContact
cbSpecialCheck:
    lda kind,x
    cmp #7
    beq cbIgnore
    cmp #9
    beq cbIgnore
    jsr cbSpecialProfile
    phy
    lda kind,x
    asl a
    tay
    lda elapsed,x
    cmp cbStartup,y
    bcc cbOutOfWindow
    cmp cbEndActive,y
    bcs cbOutOfWindow
    ply
    lda kind,x
    cmp #8
    beq cbAround
    cmp #4
    beq cbAround
    cmp #0
    bne cbContact
    lda cbDiffY
    clc
    adc #11*16
    sta cbDiffY
    bra cbContact
cbOutOfWindow:
    ply
cbIgnore:
    rts
cbAround:
    lda cbDiffX
    bpl cbContact
    jsr cbAbs
    sta cbDiffX
    lda cbDir
    eor #1
    sta cbDir
cbContact:
    lda cbDiffX
    cmp #$ff70
    bmi cbIgnore
    cmp cbReach
    bpl cbIgnore
    lda cbDiffY
    jsr cbAbs
    cmp cbHeight
    bcs cbIgnore
    lda #1
    sta cbConnected,x
cbRecord:
    lda cbDmg
    sta cbHitDmg,y
    lda cbPower
    sta cbHitForce,y
    lda cbStyle
    sta cbHitStyle,y
    lda cbDir
    sta cbHitDir,y
    rts
cbVulnerable:
    lda invul,y
    ora cbNoHit,y
    ora respawn,y
    rts
cbAbs:
    bpl cbAbsDone
    eor #$ffff
    inc a
cbAbsDone:
    rts
cbDirectionalCheck:
    ; X indexes the attacker, Y the victim. Temporarily index by action.
    phy
    asl a
    tay
    lda elapsed,x
    cmp cbMoveStart-8,y
    bcc cbOutOfWindow
    cmp cbMoveStop-8,y
    bcs cbOutOfWindow
    lda cbMoveDamage-8,y
    sta cbDmg
    lda cbMoveForce-8,y
    sta cbPower
    lda cbMoveReach-8,y
    sta cbReach
    lda cbMoveHeight-8,y
    sta cbHeight
    lda cbDiffY
    clc
    adc cbMoveOffset-8,y
    sta cbDiffY
    ply
    lda action,x
    clc
    adc #9
    sta cbStyle
    cmp #14
    bcc cbContact
    beq cbAround
    cmp #16
    bcc cbContact
    ; A meteor spikes airborne opponents and pops grounded ones up.
    lda ground,y
    beq cbAround
    lda #14
    sta cbStyle
    bra cbAround

cbSpecialProfile:
    phy
    lda kind,x
    clc
    adc #3
    sta cbStyle
    lda kind,x
    asl a
    tay
    lda cbSpecialDmg,y
    sta cbDmg
    lda cbSpecialForce,y
    sta cbPower
    lda cbSpecialReach,y
    sta cbReach
    lda cbSpecialHeight,y
    sta cbHeight
    ply
    rts

cbApply:
    lda cbHitDmg,x
    beq cbIgnoreApply
    lda guard,x
    beq cbImpact
    lda #12
    jsr audio_play
    lda #2
    sta freeze
    lda cbGuardAge,x
    cmp #5
    bcc cbParry
    lda cbHitDmg,x
    asl a
    sta cbDmg
    lda energy,x
    sec
    sbc cbDmg
    beq cbBreak
    bmi cbBreak
    sta energy,x
    lda #22
    bra cbShove
cbParry:
    lda #6
cbShove:
    jsr cbDirectionHit
    sta vx,x
    rts
cbBreak:
    stz energy,x
    stz guard,x
    lda #58
    sta cbLock,x
    lda #23
    sta stun,x
    lda #10
    sta flash,x
    lda #4
    sta shake
cbIgnoreApply:
    rts

cbImpact:
    stz action,x
    stz elapsed,x
    stz cbChargeTicks,x
    stz cbHeavyHeld,x
    stz cbBuffer,x
    stz cbJumpBuf,x
    stz cbGrace,x
    stz cbDrop,x
    lda ground,x
    beq cbAlreadyFlying
    lda #1
    sta jumps,x
    stz ground,x
cbAlreadyFlying:
    lda damage,x
    clc
    adc cbHitDmg,x
    cmp #1000
    bcc cbStoreDamage
    lda #999
cbStoreDamage:
    sta damage,x
    cmp #180
    bcc cbUsePercent
    lda #180
cbUsePercent:
    sta cbScaled
    lda kind,x
    asl a
    tay
    lda cbHitStyle,x
    cmp #13
    beq cbLight
    cmp #1
    bne cbStrong
cbLight:
    lsr cbScaled
    lda #7
    sta cbPower
    lda #3
    sta freeze
    lda #2
    sta shake
    bra cbKnockback
cbStrong:
    cmp #9
    beq cbHalf
    cmp #10
    beq cbHalf
    cmp #12
    bne cbFull
cbHalf:
    lsr cbScaled
cbFull:
    lda #13
    sta cbPower
    lda #5
    sta freeze
    sta shake
cbKnockback:
    lda cbScaled
    lsr a
    lsr a
    lsr a
    clc
    adc cbPower
    sta stun,x
    clc
    adc #4
    sta cbNoHit,x
    lda cbScaled
    clc
    adc cbHitForce,x
    sec
    sbc cbWeight,y
    sta cbPower
    lsr a
    clc
    adc #20
    sta cbHeight
    lda cbHitStyle,x
    cmp #16
    beq cbSpike
    cmp #14
    bcs cbUpward
    cmp #3
    beq cbUpward
    cmp #6
    beq cbUpward
    cmp #11
    beq cbUpward
    cmp #9
    beq cbHook
    cmp #10
    bne cbLaunch
    ; A cold hit holds the enemy still longer but launches less.
    lda stun,x
    clc
    adc #9
    sta stun,x
    clc
    adc #4
    sta cbNoHit,x
    bra cbLaunch
cbHook:
    lda cbHitDir,x
    eor #1
    sta cbHitDir,x
    lda #40
    sta cbPower
    lda #23
    sta cbHeight
    bra cbLaunch
cbSpike:
    lda cbPower
    eor #$ffff
    inc a
    sta cbHeight
    lsr cbPower
    bra cbLaunch
cbUpward:
    lda cbPower
    clc
    adc #17
    sta cbHeight
    lsr cbPower
cbLaunch:
    lda cbPower
    jsr cbDirectionHit
    sta vx,x
    lda cbHeight
    eor #$ffff
    inc a
    sta vy,x
    lda #7
    sta flash,x
    lda #10
    jsr audio_play
    rts
cbDirectionHit:
    pha
    lda cbHitDir,x
    beq cbPositive
    pla
    eor #$ffff
    inc a
    rts

cbPose:
    lda stun,x
    beq cbGuardPose
    lda #6
    bra cbSavePose
cbGuardPose:
    lda guard,x
    beq cbAttackPose
    lda #7
    bra cbSavePose
cbAttackPose:
    lda action,x
    beq cbMovePose
    cmp #4
    bcc cbBasicPose
    asl a
    tay
    lda elapsed,x
    cmp cbMoveStart-8,y
    bcc cbCrouch
    cmp cbMoveStop-8,y
    bcs cbMovePose
    lda cbMovePoseID-8,y
    bra cbSavePose
cbCrouch:
    lda #7
    bra cbSavePose
cbMovePoseID: .word 3,4,5,2
cbBasicPose:
    clc
    adc #2
    bra cbSavePose
cbMovePose:
    lda ground,x
    beq cbAirPose
    lda vx,x
    jsr cbAbs
    cmp #9
    bcc cbIdlePose
    lda ticks
    and #4
    beq cbIdlePose
    lda #1
    bra cbSavePose
cbAirPose:
    lda #2
    bra cbSavePose
cbIdlePose:
    lda #0
cbSavePose:
    sta pose,x
    rts

cbSpawnX:       .word 72*16,184*16
cbPlatformX:    .word 40*16,160*16,52*16,148*16,100*16,12*16,28*16,172*16
cbPlatformY:    .word 128*16,128*16,132*16,102*16,116*16,88*16,104*16,132*16

; PIP, BOLT, ROXY, KIKO, VEX, TORO, INKY, LUX, CINDER, MOSS.
cbSpeed:         .word 46,40,54,49,51,36,39,42,37,48
cbLeap:          .sint -91,-87,-91,-101,-95,-83,-88,-93,-85,-94
cbWeight:        .word 7,10,5,3,3,12,8,7,13,6
cbQuick:         .word 7,6,6,7,5,7,6,6,8,6
cbHeavy:         .word 14,14,13,14,12,15,14,14,16,13
cbRange:         .word 25*16,26*16,26*16,26*16,24*16,24*16,30*16,26*16,26*16,27*16
cbStartup:       .word 4,9,5,4,6,12,6,8,10,5
cbEndActive:     .word 14,15,17,16,12,22,14,9,17,6
cbDuration:      .word 25,32,28,25,29,40,23,27,34,24
cbCooldown:      .word 65,82,65,84,78,108,70,83,78,50
cbSpecialDmg:    .word 15,14,12,13,10,14,10,11,16,8
cbSpecialForce:  .word 61,50,45,61,40,48,42,27,61,34
cbSpecialReach:  .word 26*16,41*16,27*16,29*16,27*16,26*16,60*16,0,45*16,0
cbSpecialHeight: .word 31*16,19*16,19*16,27*16,23*16,20*16,15*16,25*16,27*16,14*16
cbDashSpeed:     .word 31,13,81,56,20,65,0,0,0,0
cbLift:          .sint -92,0,0,-94,-30,0,0,0,0,0
cbShotSpeed:     .word 0,0,0,0,0,0,0,46,0,93
