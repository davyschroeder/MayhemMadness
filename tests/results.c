/*
 * End-of-match regression test for the release ROM in Snes9x.
 *   cc -std=c99 -O2 tests/results.c /absolute/path/snes9x_libretro.so -o build/results
 *   build/results MayhemMadness.smc
 *
 * Play Moss vs Vex on Frost Peak with two ordinary controllers. Read WRAM
 * only for assertions and timing. Every round ends with three actual KOs.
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

enum { SELECT=4, START=8, UP=16, DOWN=32, LEFT=64, RIGHT=128, A=256, X=512 };
enum { STATE=0, MODE=4, STAGE=6, WINNER=12, BANK=0x26, KIND=0x100, STOCK=0x118, DAMAGE=0x11c };
enum { TITLE=0, RULES=1, ROSTER=2, ARENAS=3, COUNTDOWN=4, LIVE=5, RESULTS=7 };
static const uint8_t *ram;
static int frame, rounds;
static const char *scenario = "boot";

static int get(int addr) { return ram[addr] | (ram[addr+1] << 8); }
static void failed(const char *expr, int line) {
    fprintf(stderr,"%s, line %d: %s. Frame %d state %d mode %d stage %d stocks %d/%d\n",
            scenario,line,expr,frame,get(STATE),get(MODE),get(STAGE),get(STOCK),get(STOCK+2));
    exit(2);
}
#define CHECK(expr) do { if (!(expr)) failed(#expr,__LINE__); } while (0)
static void run(int n, int p1, int p2) {
    buttons[0]=p1;
    buttons[1]=p2;
    while (n-- > 0) { retro_run(); frame++; }
}
static void tap(int p1, int p2) {
    run(2,p1,p2);
    run(5,0,0);
}
static void roster(void) {
    CHECK(get(STATE)==ROSTER);
    CHECK(get(KIND)==9 && get(KIND+2)==4);
    tap(A,A);
    CHECK(get(STATE)==ARENAS);
}
static void versus(void) {
    CHECK(get(STATE)==TITLE && get(BANK)==1);
    tap(START,0);
    CHECK(get(STATE)==RULES);
    for (int i=0; i<5 && get(MODE)!=2; i++) tap(RIGHT,0);
    CHECK(get(MODE)==2);
    tap(A,0);
    CHECK(get(STATE)==ROSTER);
    if (!rounds) {
        tap(LEFT,RIGHT);
        tap(0,RIGHT);
        tap(0,RIGHT);
    }
    roster();
    if (get(STAGE)==0) tap(RIGHT,0);
    CHECK(get(STAGE)==1);
    tap(A,0);
}

static void knockout(int loser, int held) {
    CHECK(get(STATE)==COUNTDOWN && get(MODE)==2 && get(STAGE)==1);
    CHECK(get(KIND)==9 && get(KIND+2)==4);
    for (int i=0; i<150 && get(STATE)==COUNTDOWN; i++) run(1,0,0);
    CHECK(get(STATE)==LIVE);
    CHECK(get(STOCK)==3 && get(STOCK+2)==3);
    CHECK(!get(DAMAGE) && !get(DAMAGE+2));
    /* Walk off the outside edge. The other player can be holding a button
     * as the final stock disappears. A held press must not confirm twice. */
    for (int i=0; i<480 && get(STATE)==LIVE; i++)
        run(1,loser ? held : LEFT,loser ? RIGHT : held);
    CHECK(get(STATE)==RESULTS);
    CHECK(!get(STOCK+loser) && get(STOCK+(loser^2))==3 && get(WINNER)==(loser^2));
    if (held) {
        run(55,loser ? held : 0,loser ? 0 : held);
        CHECK(get(STATE)==RESULTS);
    }
    run(2,0,0);
    rounds++;
}

static void test(void) {
    run(350,0,0);
    versus();
    scenario="P2 wins, immediate P2 Start";
    knockout(0,0);
    tap(0,START);
    CHECK(get(STATE)==COUNTDOWN);

    scenario="P1 wins, immediate P1 A";
    knockout(2,0);
    tap(A,0);
    CHECK(get(STATE)==COUNTDOWN);

    scenario="held P2 A across KO, release and wrap back to Rematch";
    knockout(0,A);
    tap(0,UP);
    tap(0,DOWN);
    tap(0,A);
    CHECK(get(STATE)==COUNTDOWN);

    scenario="pick fighters with P2";
    knockout(2,0);
    tap(0,DOWN);
    tap(0,A);
    roster();
    tap(0,START);

    scenario="change stage with P1 and P2";
    knockout(0,0);
    tap(DOWN,0);
    tap(0,DOWN);
    tap(START,0);
    CHECK(get(STATE)==ARENAS);
    tap(0,RIGHT);
    CHECK(get(STAGE)==0);
    tap(0,RIGHT);
    CHECK(get(STAGE)==1);
    tap(0,A);

    scenario="P2 X returns to fighters after waiting";
    knockout(2,0);
    run(120,0,0);
    tap(0,X);
    roster();
    tap(A,0);

    scenario="P1 X returns to fighters";
    knockout(0,0);
    tap(X,0);
    roster();
    tap(A,0);

    scenario="P2 wraps up from Rematch to Title";
    knockout(2,0);
    tap(0,UP);
    tap(0,A);
    CHECK(get(STATE)==TITLE);

    for (int p=0; p<=2; p+=2) {
        scenario=p ? "P2 Select" : "P1 Select";
        versus();
        knockout(p,0);
        tap(p ? 0 : SELECT,p ? SELECT : 0);
        CHECK(get(STATE)==TITLE);
    }
    fprintf(stderr,"Results menu passed %d complete 2P rounds (%d frames).\n",rounds,frame);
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
    if (!ram || retro_get_memory_size(2)<0x120) { fprintf(stderr,"Missing WRAM\n"); return 1; }
    test();
    retro_unload_game(); retro_deinit(); free(rom); return 0;
}
