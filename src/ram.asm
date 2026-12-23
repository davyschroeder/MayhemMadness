; All fields are 16-bit. For paired actors use ,x where X = 0 or 2.
state = $00
ticks = $02
mode = $04            ; 0 arcade, 1 CPU exhibition, 2 local versus, 3 sparring, 4 CPU showcase
stage = $06           ; 0..8
level = $08           ; CPU difficulty 0 easy, 1 normal, 2 expert
roundno = $0a
winner = $0c          ; 0 or 2, 4 draw
clock = $0e
subsecond = $10
freeze = $12          ; hitstop, decremented by main
shake = $14           ; camera ticks, decremented by main
rng = $16
pad = $18
pressed = $1c
prevpad = $20
roundtime = $24
; $26..$7f UI, renderer and music
rush = $2e            ; final-life tempo change already sent this round
labMove = $56         ; last attack shown in Training
resultRow = $58       ; rematch / roster / stage / title. Arcade skips stage.
; $80..$bf combat scratch
; $c0..$ff AI scratch
kind = $0100          ; character 0..9
px = $0104            ; center, 16 units per pixel
py = $0108            ; feet, 16 units per pixel
vx = $010c
vy = $0110
face = $0114          ; 0 right, 1 left
stock = $0118         ; remaining lives
damage = $011c        ; 0..999
ground = $0120        ; 0 airborne, 1 main, 2 or 3 platforms
jumps = $0124         ; jumps LEFT
stun = $0128          ; hitstun
invul = $012c         ; spawn protection
action = $0130        ; 0 free, 1 quick, 2 heavy, 3 special, 4 sweep, 5 slam, 6 launcher, 7 meteor
elapsed = $0134       ; current attack age
guard = $0138         ; guarding if nonzero
energy = $013c        ; guard meter 0..60
cool = $0140          ; special cooldown, frames
respawn = $0144       ; delay offstage after KO
flash = $0148         ; ticks for impact
shot = $014c          ; projectile lifetime
sx = $0150            ; projectile center fixed point
sy = $0154
svx = $0158
pose = $015c          ; 0..7 as in atlas
; $0160..$01bf combat persistent
railX = $0190         ; paired moving ledges, Q12.4
railY = $0194
railPhase = $0198     ; 256 frames, advances only during simulation
railLastX = $019a
railLastY = $019e
; $01c0..$01ff CPU persistent
; $0200..$041f OAM, $0800..$0fff HUD tilemap
btnB = $8000
btnY = $4000
btnSel = $2000
btnStart = $1000
btnU = $0800
btnD = $0400
btnLft = $0200
btnRgt = $0100
btnA = $0080
btnX = $0040
btnL = $0020
btnR = $0010
