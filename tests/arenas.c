/*
 * Nine-stage release ROM checks. Run from the repository root.
 *   cc -std=c99 -O2 tests/arenas.c /absolute/path/snes9x_libretro.so -o build/arenas
 *   build/arenas MayhemMadness.smc
 *
 * Navigate with both pads. For the landing tests, place each idle fighter
 * just above a ledge with downward velocity in WRAM. Let the game handle
 * all landings, carrying, movement and input. Compare actual raster output
 * to the collision data throughout each platform cycle.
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

static unsigned format;
static bool env(unsigned cmd, void *data) {
    switch (cmd) {
        case 3: *(bool *)data = true; return true;
        case 9: case 30: case 31: *(const char **)data = "."; return true;
        case 10: format=*(unsigned *)data; return format <= 2;
        case 17: *(bool *)data = false; return true;
        case 51: return true;
        case 52: *(unsigned *)data = 0; return true;
        default: return false;
    }
}
static void poll(void) {}
static void audio(int16_t l, int16_t r) { (void)l; (void)r; }
static size_t batch(const int16_t *s, size_t n) { (void)s; return n; }
static uint8_t screen[224][256*4];
static void video(const void *src, unsigned w, unsigned h, size_t pitch) {
    if (!src) return;
    if (w!=256 || h!=224) {
        fprintf(stderr,"Expected a 256x224 SNES picture, got %ux%u\n",w,h);
        exit(2);
    }
    for (unsigned y=0;y<h;y++)
        memcpy(screen[y], (const uint8_t *)src+y*pitch, w*(format==1 ? 4 : 2));
}
static uint32_t pixel(int x, int y) {
    uint32_t color=0;
    int bytes=format==1 ? 4 : 2;
    memcpy(&color,screen[y]+bytes*x,bytes);
    return color;
}
static uint16_t buttons[2];
static int16_t input(unsigned p, unsigned d, unsigned i, unsigned k) {
    (void)i;
    if (p >= 2 || d != 1) return 0;
    if (k == 256) return buttons[p];
    return k < 16 ? (buttons[p] >> k) & 1 : 0;
}

enum { B=1, Y=2, SELECT=4, START=8, UP=16, DOWN=32, LEFT=64, RIGHT=128, A=256, X=512 };
enum { TITLE=0, RULES=1, ROSTER=2, ARENAS=3, COUNTDOWN=4, LIVE=5, PAUSED=6 };
enum { STATE=0, MODE=4, STAGE=6, CLOCK=14, FREEZE=0x12, TIME=0x24, BANK=0x26,
       PX=0x104, PY=0x108, VY=0x110, GROUND=0x120, JUMPS=0x124,
       LEDGE_X=0x190, LEDGE_Y=0x194, PHASE=0x198 };
static uint8_t *ram;
static int frame;
static const char *scenario="boot";
static int get(int addr) { return (int16_t)(ram[addr] | (ram[addr+1]<<8)); }
static void put(int addr, int v) { ram[addr]=v; ram[addr+1]=v>>8; }
static void failed(const char *expr, int line) {
    fprintf(stderr,"%s, line %d: %s. Frame %d state %d stage %d phase %d\n",
            scenario,line,expr,frame,get(STATE),get(STAGE),get(PHASE));
    for (int p=0; p<=2; p+=2)
        fprintf(stderr,"P%d pos=(%d,%d) ground=%d ledge=(%d,%d) in sixteenths\n",
                p/2+1,get(PX+p),get(PY+p),get(GROUND+p),get(LEDGE_X+p),get(LEDGE_Y+p));
    exit(2);
}
#define CHECK(expr) do { if (!(expr)) failed(#expr,__LINE__); } while (0)
static void run(int n, int p1, int p2) {
    buttons[0]=p1; buttons[1]=p2;
    while (n-- > 0) { retro_run(); frame++; }
}
static void tap(int p1, int p2) { run(2,p1,p2); run(5,0,0); }
static void menu(int mode) {
    scenario="open stage select";
    CHECK(get(STATE)==TITLE && get(BANK)==1);
    tap(START,0);
    CHECK(get(STATE)==RULES);
    for (int i=0; i<5 && get(MODE)!=mode; i++) tap(RIGHT,0);
    CHECK(get(MODE)==mode);
    tap(A,0);
    CHECK(get(STATE)==ROSTER);
    if (mode==2) tap(A,A);
    else { tap(A,0); tap(A,0); }
    CHECK(get(STATE)==ARENAS && get(BANK)==3);
}
static void grid(void) {
    scenario="grid wrap and shared keys";
    CHECK(get(STAGE)==0);
    for (int row=0; row<3; row++) {
        for (int col=0; col<3; col++) {
            CHECK(get(STAGE)==row*3+col);
            tap(0,LEFT); CHECK(get(STAGE)==row*3+(col+2)%3);
            tap(RIGHT,0); CHECK(get(STAGE)==row*3+col);
            tap(UP,0); CHECK(get(STAGE)==((row+2)%3)*3+col);
            tap(0,DOWN); CHECK(get(STAGE)==row*3+col);
            tap(0,RIGHT);
        }
        tap(DOWN,0);
    }
    CHECK(get(STAGE)==0);
    scenario="random selection";
    unsigned seen=0;
    for (unsigned n=0; n<160 && seen!=0x1ff; n++) {
        tap(n%2 ? X : 0,n%2 ? 0 : X);
        int s=get(STAGE);
        CHECK(s>=0 && s<9);
        seen|=1u<<s;
    }
    CHECK(seen==0x1ff);
}
static void choose(int stage) {
    scenario="select arena";
    for (int n=0; n<3 && get(STAGE)/3!=stage/3; n++) tap(DOWN,0);
    for (int n=0; n<3 && get(STAGE)%3!=stage%3; n++) tap(RIGHT,0);
    CHECK(get(STAGE)==stage);
    if (stage%2 && get(MODE)==2) tap(0,A); else tap(A,0);
    CHECK(get(STATE)==COUNTDOWN && get(BANK)==stage+(stage<4 ? 4 : 12));
    if (stage>=4) CHECK(get(PHASE)==0);
    run(60,0,0);
    if (stage>=4) CHECK(get(PHASE)==0);
    for (int i=0; i<90 && get(STATE)==COUNTDOWN; i++) run(1,0,0);
    CHECK(get(STATE)==LIVE && get(STAGE)==stage);
    run(50,0,0); /* Let FIGHT clear the middle of the screen. */
    CHECK(get(GROUND)==1 && get(GROUND+2)==1);
}
static void leave(void) {
    tap(START,0); CHECK(get(STATE)==PAUSED);
    tap(SELECT,0); CHECK(get(STATE)==TITLE && get(BANK)==1);
}
typedef struct { int x,y; } Point;
static Point ledge(int p) {
    Point a={get(LEDGE_X+p),get(LEDGE_Y+p)};
    CHECK(a.x>=0 && a.x<=200*16 && a.y>=32*16 && a.y<=160*16);
    return a;
}
static void aligned(int p, int offset) {
    Point a=ledge(p);
    CHECK(get(GROUND+p)==2+p/2 && get(JUMPS+p)==2);
    CHECK(get(PY+p)==a.y && get(PX+p)==a.x+offset);
}
static uint32_t rim_color(Point a) {
    /* The 56-pixel top edge is solid. Ignore occasional weather sprites. */
    int x=a.x/16, y=a.y/16, votes=0;
    uint32_t color=0;
    for (int i=0;i<56;i++) {
        uint32_t c=pixel(x+i,y);
        if (!votes) color=c;
        votes+=c==color ? 1 : -1;
    }
    return color;
}
static bool visible(Point a, uint32_t rim) {
    int x=a.x/16, y=a.y/16, top=0, below=0;
    for (int i=0;i<56;i++) {
        top+=pixel(x+i,y)==rim;
        below+=pixel(x+i,y+1)==rim;
    }
    return top>=46 && below<10;
}
static bool ends_match(Point a, uint32_t rim) {
    int x=a.x/16, y=a.y/16;
    return pixel(x,y)==rim && pixel(x+55,y)==rim &&
           (!x || pixel(x-1,y)!=rim) && (x==200 || pixel(x+56,y)!=rim);
}
/* The left lift is about to rise and the right lift to descend. The first
 * player's feet cross the rising rim. The second player was already below
 * the opposite rim, so the descending lift must not catch them. */
static void crossing(int phase) {
    scenario="one-way collision relative to moving platforms";
    CHECK(phase>=0);
    run((phase-get(PHASE)+256)%256,0,0);
    Point left=ledge(0), right=ledge(2);
    put(PX,left.x+28*16); put(PY,left.y-4); put(GROUND,0); put(VY,0);
    put(PX+2,right.x+28*16); put(PY+2,right.y+4); put(GROUND+2,0); put(VY+2,3*16);
    run(1,0,0);
    CHECK(ledge(0).y<left.y && ledge(2).y>right.y);
    aligned(0,28*16);
    CHECK(!get(GROUND+2) && get(PY+2)>ledge(2).y);
}
static void hitstop(void) {
    scenario="motion during hitstop";
    put(PX,119*16); put(PX+2,137*16);
    for (int n=0; n<12 && !get(FREEZE); n++) run(1,Y,0);
    CHECK(get(FREEZE)>0 && get(FREEZE)<30);
    int phase=get(PHASE);
    run(get(FREEZE),0,0);
    CHECK(!get(FREEZE) && get(PHASE)==phase);
    run(1,0,0);
    CHECK(get(PHASE)==((phase+1)&255));
}
static void ride(void) {
    scenario="fall onto both platforms";
    for (int p=0; p<=2; p+=2) {
        Point a=ledge(p);
        put(PX+p,a.x+28*16); put(PY+p,a.y-3*16);
        put(GROUND+p,0); put(VY+p,6*16); put(JUMPS+p,1);
    }
    run(3,0,0);
    int offsets[2], hits[2]={0}, edges[2]={0};
    bool dx[2]={false}, dy[2]={false}, crossed=false;
    Point first[2];
    uint32_t rim[2];
    for (int i=0; i<2; i++) {
        offsets[i]=get(PX+2*i)-ledge(2*i).x;
        aligned(2*i,offsets[i]);
    }
    scenario="pause freezes the ride";
    tap(START,0); CHECK(get(STATE)==PAUSED);
    int paused=get(PHASE);
    Point stop[]={ledge(0),ledge(2)};
    run(37,0,0);
    CHECK(get(STATE)==PAUSED && get(PHASE)==paused);
    for (int i=0; i<2; i++) {
        CHECK(ledge(2*i).x==stop[i].x && ledge(2*i).y==stop[i].y);
        aligned(2*i,offsets[i]);
    }
    tap(START,0); CHECK(get(STATE)==LIVE && get(PHASE)!=paused);
    scenario="carry both fighters over one complete cycle";
    int start=get(PHASE), rising=-1;
    for (int i=0; i<2; i++) first[i]=ledge(2*i);
    for (int n=0; n<256; n++) {
        Point before[]={ledge(0),ledge(2)};
        if (before[0].x>before[1].x) crossed=true;
        if (get(STAGE)==6) CHECK(before[0].y==before[1].y);
        run(1,0,0);
        CHECK(get(STATE)==LIVE && get(PHASE)==((start+n+1)&255));
        if (ledge(0).y<before[0].y && ledge(2).y>before[1].y) rising=(start+n)&255;
        for (int i=0; i<2; i++) {
            Point current=ledge(2*i);
            aligned(2*i,offsets[i]);
            if (current.x!=before[i].x) dx[i]=true;
            if (current.y!=before[i].y) dy[i]=true;
            /* present() transfers the previous tick's shadow buffer.
             * Compare against that tick, not the next physics position. */
            if (!n) rim[i]=rim_color(before[i]);
            hits[i]+=visible(before[i],rim[i]);
            edges[i]+=ends_match(before[i],rim[i]);
        }
    }
    scenario="each stage follows its intended motion";
    CHECK(crossed==(get(STAGE)==4 || get(STAGE)==8));
    for (int i=0; i<2; i++) {
        Point last=ledge(2*i);
        CHECK(last.x==first[i].x && last.y==first[i].y);
        CHECK(dx[i]==(get(STAGE)!=5));
        CHECK(dy[i]==(get(STAGE)==5 || get(STAGE)>=7));
    }
    scenario="platform pixels and collision agree";
    /* A weather particle may cover an endpoint on an occasional frame. */
    for (int i=0; i<2; i++) {
        if (hits[i]!=256 || edges[i]<240)
            fprintf(stderr,"ledge %d: %d visible bars, %d exact endpoints of 256\n",i,hits[i],edges[i]);
        CHECK(hits[i]==256 && edges[i]>=240);
    }
    scenario="jump and drop from opposite sides";
    run(4,B,DOWN);
    CHECK(!get(GROUND) && get(VY)<0 && get(JUMPS)==1);
    CHECK(!get(GROUND+2) && get(VY+2)>0 && get(JUMPS+2)==1);
    run(3,0,0);
    scenario="restart at rest";
    tap(START,0); CHECK(get(STATE)==PAUSED);
    tap(X,0); CHECK(get(STATE)==COUNTDOWN && get(PHASE)==0 && !get(TIME));
    run(135,0,0);
    CHECK(get(STATE)==LIVE && get(GROUND)==1 && get(GROUND+2)==1);
    if (get(STAGE)==5) crossing(rising);
    else hitstop();
    fprintf(stderr,"Stage %d both riders passed, visible rims %d/256 and %d/256.\n",
            get(STAGE),hits[0],hits[1]);
}
static void test(void) {
    run(350,0,0);
    for (int s=0; s<9; s++) {
        menu(2);
        if (!s) grid();
        choose(s);
        if (s>=4) ride();
        leave();
    }
    menu(3); choose(8);
    scenario="training reset";
    CHECK(get(MODE)==3 && get(PHASE)>10);
    tap(SELECT,0);
    CHECK(get(STATE)==LIVE && get(STAGE)==8 && get(PHASE)<10);
    run(120,0,0);
    CHECK(get(CLOCK)==120 && get(PHASE)>100);
    leave();
    fprintf(stderr,"Arena tests passed in %d emulator frames.\n",frame);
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
    if (!ram || retro_get_memory_size(2)<0x19a) { fprintf(stderr,"Missing WRAM\n"); return 1; }
    test();
    retro_unload_game(); retro_deinit(); free(rom); return 0;
}
