/*
 * Combat regression tests for the release ROM, using Snes9x.
 *   cc -std=c99 -O2 tests/moves.c /absolute/path/snes9x_libretro.so -o build/moves
 *   build/moves MayhemMadness.smc
 *
 * Select each fighter with real pad inputs in local Versus. Restore a fresh
 * round's actor records between cases and position the actors in WRAM.
 * All attacks, movement, damage, guarding and recovery run in the ROM.
 */
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

struct game { const char *path; const void *data; size_t size; const char *meta; };
struct system_info { const char *name, *version, *ext; bool path, extraction; };
extern void retro_set_environment(bool (*)(unsigned, void *));
extern void retro_set_audio_sample(void (*)(int16_t, int16_t));
extern void retro_set_audio_sample_batch(size_t (*)(const int16_t *, size_t));
extern void retro_set_video_refresh(void (*)(const void *, unsigned, unsigned, size_t));
extern void retro_set_input_poll(void (*)(void));
extern void retro_set_input_state(int16_t (*)(unsigned, unsigned, unsigned, unsigned));
extern void retro_init(void), retro_deinit(void), retro_run(void), retro_unload_game(void);
extern void retro_get_system_info(struct system_info *);
extern bool retro_load_game(const struct game *);
extern void *retro_get_memory_data(unsigned);
extern size_t retro_get_memory_size(unsigned);

static bool env(unsigned cmd, void *data) {
    switch (cmd) {
        case 3: *(bool *)data = true; return true;
        case 9: case 30: case 31: *(const char **)data = "."; return true;
        case 10: return *(unsigned *)data <= 2;
        case 17: *(bool *)data = false; return true;
        case 51: return true;
        case 52: *(unsigned *)data = 0; return true;
        default: return false;
    }
}
static void poll(void) {}
static void audio(int16_t l, int16_t r) { (void)l; (void)r; }
static size_t batch(const int16_t *s, size_t n) { (void)s; return n; }
static void video(const void *src, unsigned w, unsigned h, size_t pitch) {
    (void)src; (void)w; (void)h; (void)pitch;
}
static uint16_t buttons[2];
static int16_t input(unsigned p, unsigned d, unsigned i, unsigned k) {
    (void)i;
    if (p >= 2 || d != 1) return 0;
    if (k == 256) return buttons[p];
    return k < 16 ? (buttons[p] >> k) & 1 : 0;
}

enum { Y=2, SELECT=4, START=8, UP=16, DOWN=32, LEFT=64, RIGHT=128, A=256, X=512, L=1024, R=2048 };
enum { SWEEP=4, SLAM=5, SKY_BREAK=6, METEOR=7 };
enum {
    STATE=0, MODE=4, STAGE=6, FREEZE=0x12, SHAKE=0x14, BANK=0x26,
    KIND=0x100, PX=0x104, PY=0x108, VX=0x10c, VY=0x110, FACE=0x114,
    DAMAGE=0x11c, GROUND=0x120, JUMPS=0x124, STUN=0x128, ACTION=0x130,
    AGE=0x134, GUARD=0x138, ENERGY=0x13c, POSE=0x15c, LOCK=0x16c, GUARD_AGE=0x17c,
    CHARGE=0x184, EFFECT_Y=0x201, EFFECT_TILE=0x202, SPARKS=0x290, HUD=0x800
};
static uint8_t *ram, fresh[0xc0];
static int player, frame;
static const char *scenario = "boot";
static int get(int addr) { return (int16_t)(ram[addr] | (ram[addr+1] << 8)); }
static void put(int addr, int v) { ram[addr] = v; ram[addr+1] = v >> 8; }
static void failed(const char *expr, int line) {
    fprintf(stderr, "%s, line %d: %s. Frame %d state %d P%d\n",
            scenario, line, expr, frame, get(STATE), player/2+1);
    for (int p=0; p<=2; p+=2)
        fprintf(stderr, "id=%d act=%d age=%d charge=%d pos=(%d,%d) vel=(%d,%d) ground=%d damage=%d guard=%d\n",
                get(KIND+p),get(ACTION+p),get(AGE+p),get(CHARGE+p),get(PX+p)/16,get(PY+p)/16,
                get(VX+p),get(VY+p),get(GROUND+p),get(DAMAGE+p),get(GUARD+p));
    exit(2);
}
#define CHECK(expr) do { if (!(expr)) failed(#expr,__LINE__); } while (0)
static void run(int n, int first, int second) {
    buttons[0]=first; buttons[1]=second;
    while (n-- > 0) { retro_run(); frame++; }
}
static void tick(int own, int rival) {
    run(1, player ? rival : own, player ? own : rival);
}
static void tap(int key) { run(3,key,0); run(8,0,0); }

static void setup(const char *name, int p, int y, int other_y) {
    scenario=name; player=p;
    run(3,0,0);
    CHECK(get(STATE)==5 && get(MODE)==2);
    memcpy(ram+KIND,fresh,sizeof fresh);
    put(FREEZE,0); put(SHAKE,0);
    put(PX,119*16); put(PX+2,137*16);
    for (int i=0; i<=2; i+=2) {
        int feet=(i==p ? y : other_y);
        put(PY+i,feet*16);
        put(GROUND+i,feet==176);
        put(JUMPS+i,feet==176 ? 2 : 1);
    }
}
static void start(int keys, int action) {
    for (int n=0; n<4 && !get(ACTION+player); n++) tick(keys,0);
    CHECK(get(ACTION+player)==action);
}
static void controls(int p) {
    setup("Up jumps",p,176,176);
    run(3, p ? 0 : UP, p ? UP : 0);
    CHECK(!get(GROUND+p) && get(VY+p)<0 && get(JUMPS+p)==1);
    for (int key=0; key<3; key++) {
        setup("upper platform",p,128,176);
        put(PX+p,68*16); put(GROUND+p,2);
        if (!key) {
            for (int i=0; i<4; i++) tick(DOWN,0);
            CHECK(!get(GROUND+p) && get(PY+p)>128*16);
        } else {
            start(DOWN | (key==1 ? Y : A),key==1 ? SWEEP : SLAM);
            run(4,0,0);
            CHECK(get(GROUND+p)==2 && get(PY+p)==128*16);
        }
    }
    setup("special",p,176,176); start(X,3);
    setup("Down held before Y",p,176,176);
    for (int n=0; n<4; n++) tick(DOWN,0);
    start(DOWN|Y,SWEEP);
    setup("Down held before A",p,176,176);
    for (int n=0; n<4; n++) tick(DOWN,0);
    start(DOWN|A,SLAM);
    setup("buffered Down+A",p,176,176);
    put(PX,72*16); put(PX+2,184*16);
    start(Y,1);
    for (int n=0; n<20 && get(AGE+p)<13; n++) tick(0,0);
    CHECK(get(ACTION+p)==1 && get(AGE+p)==13);
    tick(DOWN|A,0); run(5,0,0);
    CHECK(get(ACTION+p)==SLAM);
}
/* The tile word survives OAM clearing. Its Y byte determines visibility. */
static bool effect_visible(int p) { return ram[EFFECT_Y+2*p]!=0xe0; }
static const int heavy[]={14,14,13,14,12,15,14,14,16,13};
static int normal_hit(int p, int key) {
    static const int quick[]={7,6,6,7,5,7,6,6,8,6};
    int t=p^2, first=key==Y ? 3 : 9, force=0;
    setup(key==Y ? "ordinary Y" : "tap A",p,176,176);
    int damage=(key==Y ? quick : heavy)[get(KIND+p)];
    start(key,key==Y ? 1 : 2);
    for (int n=0; n<42 && get(ACTION+p); n++) {
        CHECK(!effect_visible(p));
        if (get(AGE+p)<first) CHECK(!get(DAMAGE+t));
        else {
            CHECK(get(DAMAGE+t)==damage);
            if (!force) {
                CHECK(get(AGE+p)==first && effect_visible(t));
                force=abs(get(VX+t));
            }
        }
        tick(0,0);
    }
    CHECK(force && !get(ACTION+p) && get(DAMAGE+t)==damage);
    return force;
}
static void check_feedback(int p, int ticks, bool charging) {
    int meter=HUD+3*64+(p ? 38 : 2);
    for (int i=0; i<4; i++) {
        int slot=SPARKS+8*p+4*i;
        CHECK((ram[slot+1]!=0xe0)==charging);
        if (charging) CHECK((get(slot+2)&0x1fc)==0x190);
    }
    if (!ticks) {
        CHECK(!get(meter));
        return;
    }
    CHECK((ram[meter]&0x7f)=='A');
    int filled=ticks==60 ? 8 : ticks/8;
    for (int i=0; i<8; i++)
        CHECK((ram[meter+4+2*i]&0x7f)==(i<filled ? '#' : '.'));
}
static void wind_up(int p, int extra) {
    start(A,2);
    for (int n=1; n<=8+extra; n++) {
        tick(A,0);
        CHECK(get(ACTION+p)==2 && get(AGE+p)==(n<8 ? n : 8));
        CHECK(get(CHARGE+p)==(n<8 ? 0 : n-8) && !effect_visible(p));
        CHECK(!get(DAMAGE+(p^2)) && !get(FREEZE));
        check_feedback(p,get(CHARGE+p),n>8);
        check_feedback(p^2,0,false);
    }
}
static void check_range(int p) {
    /* Pip and Bolt have 31 and 32 pixels of base heavy reach. Leave another
       8.5 pixels between fighters, just beyond the full uncharged lunge. */
    int t=p^2, gap=(p ? -1 : 1)*((p ? 32 : 31)*16+136);
    for (int type=1; type<=2; type++) {
        setup("missed ordinary attack",p,176,176);
        put(PX+t,get(PX+p)+gap);
        start(type==1 ? Y : A,type);
        for (int n=0; n<32; n++) {
            tick(0,0);
            CHECK(!effect_visible(p) && !get(DAMAGE+t));
        }
    }
    setup("charged reach",p,176,176);
    put(PX+t,get(PX+p)+gap);
    wind_up(p,60);
    tick(0,0);
    CHECK(get(DAMAGE+t)==heavy[get(KIND+p)]+10);
}
static void check_repeat(int p) {
    setup("second tap during windup",p,176,176);
    start(A,2);
    run(3,0,0);
    for (int n=4; n<=9; n++) tick(A,0);
    CHECK(get(AGE+p)==9 && !get(CHARGE+p) && !effect_visible(p));
    CHECK(get(DAMAGE+(p^2))==heavy[get(KIND+p)]);
}
static void charge(int p) {
    int t=p^2;
    if (get(KIND)==0) check_range(p);
    normal_hit(p,Y);
    int force=normal_hit(p,A);
    check_repeat(p);
    static const int durations[]={30,60,7,8,59};
    /* Check every fighter at half and full power, then both sides of the
       damage thresholds with one representative pairing on each port. */
    for (int i=0; i<(get(KIND)==0 ? 5 : 2); i++) {
        int ticks=durations[i], full=ticks==60, bonus=full ? 10 : ticks/8;
        setup(full ? "auto-release" : "manual release",p,176,176);
        wind_up(p,ticks);
        tick(full ? A : 0,0);
        CHECK(get(AGE+p)==9 && get(FREEZE) && get(STUN+t));
        check_feedback(p,ticks,false);
        int amount=heavy[get(KIND+p)]+bonus;
        CHECK(get(DAMAGE+t)==amount && abs(get(VX+t))==force+bonus+ticks/2);
        CHECK(effect_visible(p)==(bonus>0));
        if (bonus) CHECK((get(EFFECT_TILE+2*p)&0x1ff)==0x140);
        /* Leaving the button down after auto-release must not start a new attack. */
        for (int n=0; n<38; n++) {
            tick(full ? A : 0,0);
            if (!get(ACTION+p) || get(AGE+p)>=14) CHECK(!effect_visible(p));
        }
        CHECK(!get(ACTION+p) && get(DAMAGE+t)==amount);
        check_feedback(p,0,false);
    }
    setup("interrupt a charge",p,176,176);
    wind_up(p,20);
    tick(A,Y);
    for (int n=0; n<6 && !get(STUN+p); n++) tick(A,0);
    CHECK(get(DAMAGE+p)>0 && get(STUN+p)>0 && !get(ACTION+p) && !get(CHARGE+p));
    check_feedback(p,0,false);
    run(24,0,0);
    CHECK(!get(DAMAGE+t) && !get(ACTION+p));
    setup("parry a charge",p,176,176);
    wind_up(p,30);
    tick(0,R);
    CHECK(get(FREEZE) && get(GUARD+t) && !get(DAMAGE+t) && get(ENERGY+t)==59);
}
static void attack(int p, int move, bool back, bool airborne) {
    static const int damage[]={8,12,11,13}, startup[]={4,10,6,4};
    static const int tile[]={0x188,0x18c,0x1c0,0x1c4};
    int t=p^2;
    const char *name=move==SWEEP ? "sweep" : move==SLAM ? (back ? "rear slam" : "slam") :
                     move==SKY_BREAK ? "Sky Break" : (airborne ? "air meteor" : "ground meteor");
    setup(name,p,move==METEOR ? (airborne ? 88 : 134) : 176,airborne ? 130 : 176);
    int keys=move==SWEEP ? DOWN|Y : move==SKY_BREAK ? UP|A : DOWN|A;
    if (back) keys |= p ? RIGHT : LEFT;
    start(keys,move);
    if (back) CHECK(get(FACE+p)==!p);
    if (move==SKY_BREAK) CHECK(get(GROUND+p)==1 && get(JUMPS+p)==2);
    for (int n=0; n<32 && !get(DAMAGE+t); n++) {
        CHECK(get(POSE+p)>=0 && get(POSE+p)<8);
        tick(keys,0);
    }
    int amount=get(DAMAGE+t);
    CHECK(!get(CHARGE+p));
    CHECK(amount==damage[move-SWEEP] && get(STUN+t)>0 && get(FREEZE)>0);
    if (move==METEOR) CHECK(get(AGE+p)>=startup[move-SWEEP] && get(AGE+p)<22);
    else CHECK(get(AGE+p)==startup[move-SWEEP]);
    CHECK(effect_visible(p) && (get(EFFECT_TILE+2*p)&0x1ff)==tile[move-SWEEP]);
    CHECK(!get(DAMAGE+p));
    CHECK(airborne ? get(VY+t)>0 : get(VY+t)<0);
    if (move==SLAM) CHECK((p ? -1 : 1)*get(VX+t)>0);
    if (move==SKY_BREAK) CHECK(-get(VY+t)>abs(get(VX+t)));
    run(48,0,0);
    CHECK(get(DAMAGE+t)==amount && !get(ACTION+p));
}
static void defense(int p) {
    int t=p^2;
    for (int parry=0; parry<=1; parry++) {
        setup(parry ? "parry" : "guard",p,176,176);
        start(DOWN|A,SLAM);
        for (int n=0; n<25 && !get(FREEZE); n++)
            tick(0,parry ? (get(AGE+p)>=8 ? L : 0) : R);
        int age=get(GUARD_AGE+t);
        CHECK(get(FREEZE) && get(GUARD+t) && !get(DAMAGE+t) && !get(STUN+t));
        CHECK(parry ? (age>=1 && age<=4) : age>=5);
        CHECK(get(ENERGY+t)==60-age-(parry ? 0 : 24));
    }
    setup("guard break",p,176,176);
    put(ENERGY+t,25);
    start(DOWN|A,SLAM);
    for (int i=0; i<20 && !get(FREEZE); i++) tick(0,R);
    CHECK(!get(GUARD+t) && !get(ENERGY+t) && !get(DAMAGE+t));
    CHECK(get(LOCK+t)==58 && get(STUN+t)==23);
    setup("simultaneous slams",p,176,176);
    for (int i=0; i<30 && !get(FREEZE); i++) tick(DOWN|A,DOWN|A);
    CHECK(get(DAMAGE)>0 && get(DAMAGE+2)>0 && get(STUN)>0 && get(STUN+2)>0);
}
static void test(void) {
    run(350,0,0);
    CHECK(get(STATE)==0 && get(BANK)==1);
    tap(START); tap(RIGHT); tap(RIGHT);
    CHECK(get(STATE)==1 && get(MODE)==2);
    for (int k=0; k<10; k++) {
        scenario="Versus selection";
        tap(START);
        CHECK(get(STATE)==2);
        if (k) { run(3,RIGHT,RIGHT); run(8,0,0); }
        CHECK(get(KIND)==k && get(KIND+2)==(k+1)%10);
        run(3,START,START); run(8,0,0);
        CHECK(get(STATE)==3 && get(STAGE)==0);
        tap(START); run(140,0,0);
        CHECK(get(STATE)==5);
        memcpy(fresh,ram+KIND,sizeof fresh);
        for (int p=0; p<=2; p+=2) {
            controls(p);
            charge(p);
            attack(p,SWEEP,false,false);
            attack(p,SLAM,false,false);
            attack(p,SLAM,true,false);
            attack(p,SKY_BREAK,false,false);
            attack(p,METEOR,false,false);
            attack(p,METEOR,false,true);
            defense(p);
        }
        tap(START); tap(SELECT);
        CHECK(get(STATE)==0);
        tap(START);
    }
    fprintf(stderr,"Normal, charged and directional attacks passed for all 10 fighters on both pads (%d frames).\n",frame);
}
int main(int argc, char **argv) {
    if (argc!=2) { fprintf(stderr,"Usage: %s MayhemMadness.smc\n",argv[0]); return 1; }
    FILE *f=fopen(argv[1],"rb");
    if (!f) { perror(argv[1]); return 1; }
    fseek(f,0,SEEK_END); long size=ftell(f); rewind(f);
    if (size<32768 || size>16777216) return 1;
    void *rom=malloc(size);
    if (!rom || fread(rom,1,size,f)!=(size_t)size) return 1;
    fclose(f);
    struct system_info info={0};
    retro_set_environment(env); retro_set_video_refresh(video);
    retro_set_audio_sample(audio); retro_set_audio_sample_batch(batch);
    retro_set_input_poll(poll); retro_set_input_state(input);
    retro_get_system_info(&info);
    retro_init();
    struct game game={argv[1],info.path ? NULL : rom,info.path ? 0 : (size_t)size,NULL};
    if (!retro_load_game(&game)) { fprintf(stderr,"ROM rejected\n"); return 1; }
    ram=retro_get_memory_data(2);
    if (!ram || retro_get_memory_size(2)<HUD+4*64) { fprintf(stderr,"Missing WRAM\n"); return 1; }
    test();
    retro_unload_game(); retro_deinit(); free(rom); return 0;
}
