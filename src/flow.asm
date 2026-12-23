; Game states: title, rules, fighters, arena, countdown, live, pause, results, guide.
ready = $2a
controlport = $30
choice = $32
delay = $34
OK = btnA | btnB | btnStart
nav = btnLft | btnRgt | btnU | btnD
controls:
    lda state
    asl
    tax
    jmp (handlers,x)
handlers:
    .word welcome,configure,pickfighters,pickstage,countdown,playing,paused,results,helpkeys,champ_keys

title_enter:
    stz state
    stz roundno
    stz shake
    lda #1
    jsr scene
    lda #1
    jsr audio_play
    rts
welcome:
    lda pressed
    and #btnY
    bne guide
    lda pressed
    and #OK
    beq creturn
    inc state
accept:
    lda #5
    jmp audio_play
tap:
    lda #4
    jmp audio_play
guide:
    lda #8
    sta state
    jmp accept
helpkeys:
    lda pressed
    and #(OK | btnY | btnSel)
    beq creturn
    lda #1
    sta state
    jmp tap
configure:
    lda pressed
    bit #btnY
    bne guide
    bit #btnSel
    bne goback
    bit #btnX
    bne skill
    bit #OK
    bne to_roster
    bit #(btnRgt | btnD)
    bne nextmode
    bit #(btnLft | btnU)
    beq creturn
    dec mode
    bra modwrap
nextmode:
    inc mode
modwrap:
    lda mode
    bpl mode_pos
    lda #4
mode_pos:
    cmp #5
    bcc valid_mode
    lda #0
valid_mode:
    sta mode
    jmp tap
goback:
    stz state
    jmp tap
skill:
    lda mode
    cmp #2
    beq creturn
    cmp #3
    beq creturn
    inc level
    lda level
    cmp #3
    bcc skdone
    stz level
skdone:
    jmp tap
creturn:
    rts

to_roster:
    stz ready
    stz ready+2
    stz roundno
    stz controlport
    lda #2
    sta state
    jsr scene
    jmp accept
pickfighters:
    lda pressed
    bit #btnSel
    bne rosterback
    lda mode
    cmp #2
    beq two_players
    ldx controlport
    lda pressed
    jsr choose_actor
    lda ready
    beq creturn
    lda mode
    beq tourstart
    lda ready+2
    bne to_stage
    lda #2
    sta controlport
    rts
two_players:
    ldx #0
    lda pressed
    jsr choose_actor
    ldx #2
    lda pressed+2
    jsr choose_actor
    lda ready
    and ready+2
    bne to_stage
    rts
rosterback:
    lda mode
    cmp #2
    beq rulesagain
    lda controlport
    beq rulesagain
    stz controlport
    stz ready
    jmp tap
rulesagain:
    lda #1
    sta state
    jsr scene
    jmp tap

choose_actor:
    sta choice
    bit #btnX
    beq stillready
    stz ready,x
    jmp tap
stillready:
    lda ready,x
    bne creturn
    lda choice
    bit #OK
    beq notlock
    inc ready,x
    jmp accept
notlock:
    bit #nav
    beq creturn
    bit #(btnU | btnD)
    beq horizontal
    lda kind,x
    clc
    adc #5
    bra normalize
horizontal:
    bit #btnRgt
    beq prevkind
    lda kind,x
    inc a
    bra normalize
prevkind:
    lda kind,x
    clc
    adc #9
normalize:
    cmp #10
    bcc goodkind
    sbc #10
goodkind:
    sta kind,x
    jmp tap

tourstart:
    ; Face the other nine exactly once. The stage rotation follows the tour.
    lda kind
    clc
    adc roundno
    inc a
    cmp #10
    bcc tourkind
    sbc #10
tourkind:
    sta kind+2
    lda roundno
    sta stage
    jmp startfight
to_stage:
    lda #3
    sta state
    jsr scene
    jmp accept
pickstage:
    jsr shared_keys
    bit #btnSel
    bne to_roster
    bit #OK
    bne startfight
    bit #btnX
    beq arena_normal
    ; 252 of the 256 low-byte values divide evenly between nine choices.
    lda rng
    and #255
    cmp #252
    bcc roll_arena
    lda rng
    xba
    and #255
roll_arena:
    cmp #9
    bcc setstage
    sbc #9
    bra roll_arena
arena_normal:
    bit #nav
    beq creturn
    ldx stage
    bit #btnRgt
    bne arena_right
    bit #btnLft
    bne arena_left
    bit #btnD
    beq arena_up
    txa
    clc
    adc #3
    bra arena_wrap
arena_up:
    txa
    clc
    adc #6
arena_wrap:
    cmp #9
    bcc setstage
    sbc #9
    bra setstage
arena_left:
    lda left_cell,x
    bra arena_column
arena_right:
    lda right_cell,x
arena_column:
    and #255
setstage:
    sta stage
    jmp tap
left_cell:  .byte 2,0,1,5,3,4,8,6,7
right_cell: .byte 1,2,0,4,5,3,7,8,6,0

startfight:
    lda stage
    cmp #4
    bcc first_four
    adc #7              ; carry set, skip graphics and studio banks 8..15
first_four:
    clc
    adc #4
    jsr scene
    jsr load_actors
    jsr init_round
    lda #4
    sta state
    lda #120
    sta delay
    lda stage
    asl
    tax
    lda songlist,x
    jsr audio_play
    rts
countdown:
    lda delay
    cmp #120
    beq beep
    cmp #80
    beq beep
    cmp #40
    bne late
beep:
    lda #13
    jsr audio_play
late:
    dec delay
    bne creturn
    inc state
    lda #14
    jmp audio_play
playing:
    lda pressed
    bit #btnStart
    bne pause_it
    bit #btnSel
    beq run_live
    lda mode
    cmp #3
    bne run_live
    jsr init_round
    jmp tap
run_live:
    jmp simulate
pause_it:
    inc state
    jmp tap
paused:
    lda pressed
    bit #btnSel
    bne title_enter
    bit #btnX
    bne startfight
    bit #btnStart
    beq creturn
    dec state
    jmp tap
; Use new presses only. Held combat buttons must not accept a results option.
; In Versus either player can make a choice, including the next arena.
shared_keys:
    lda pressed
    ldx mode
    cpx #2
    bne shared_done
    ora pressed+2
shared_done:
    rts
results:
    jsr shared_keys
    bit #btnSel
    bne title_enter
    bit #btnX
    bne change_select
    bit #(btnU | btnLft)
    bne result_up
    bit #(btnD | btnRgt)
    bne result_down
    bit #(OK | btnY)
    beq creturn
    lda resultRow
    beq replay
    cmp #1
    beq change_select
    cmp #2
    bne title_enter
    jsr accept
    jmp to_stage
result_up:
    lda resultRow
    dec a
    and #3
    cmp #2
    bne result_pick
    ldx mode
    bne result_pick
    dec a
    bra result_pick
result_down:
    lda resultRow
    inc a
    and #3
    cmp #2
    bne result_pick
    ldx mode
    bne result_pick
    inc a
result_pick:
    sta resultRow
    jmp tap
replay:
    lda mode
    bne startfight
    lda winner
    bne startfight
    inc roundno
    lda roundno
    cmp #9
    bcs champ_enter
    jmp tourstart
change_select:
    lda #1
    jsr audio_play
    jmp to_roster

songlist: .word 2,15,16,17,20,21,22,23,24
champ_enter:
    lda #10
    jsr scene
    lda #9
    sta state
    lda #3
    jsr audio_play
    rts
champ_keys:
    lda pressed
    and #(OK | btnSel)
    bne title_enter
    rts
