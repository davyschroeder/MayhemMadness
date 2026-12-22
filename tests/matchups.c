/*
 * CPU matchups for a TEST build of Mayhem Madness.
 *
 * Link the Snes9x libretro core built for this machine.
 *   cc -O2 -std=c99 tests/matchups.c /absolute/path/snes9x_libretro.so -o build/matchups
 *   build/matchups build/test.sfc build/results.csv 0 1
 *
 * The optional numbers after the CSV path are stage (0..3), number of full
 * sweeps, worker index (zero based) and number of workers. Use a separate
 * CSV file per worker. Each full sweep runs 90 matches with identical RNG
 * seeds for both seatings of each non-mirror pair. No inputs are injected
 * during combat. The ordinary game ROM does not contain this test interface.
 */
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

/* Required subset of the libretro C interface. */
struct game_info { const char *path; const void *data; size_t size; const char *meta; };
struct system_info {
    const char *name, *version, *extensions;
    bool need_fullpath, block_extract;
};
extern void retro_set_environment(bool (*)(unsigned, void *));
extern void retro_set_audio_sample(void (*)(int16_t, int16_t));
extern void retro_set_audio_sample_batch(size_t (*)(const int16_t *, size_t));
extern void retro_set_video_refresh(void (*)(const void *, unsigned, unsigned, size_t));
extern void retro_set_input_poll(void (*)(void));
extern void retro_set_input_state(int16_t (*)(unsigned, unsigned, unsigned, unsigned));
extern void retro_init(void), retro_deinit(void), retro_run(void), retro_unload_game(void);
extern void retro_get_system_info(struct system_info *);
extern bool retro_load_game(const struct game_info *);
extern void *retro_get_memory_data(unsigned);
extern size_t retro_get_memory_size(unsigned);

static bool environment(unsigned cmd, void *data) {
    switch (cmd) {
        case 3: *(bool *)data = true; return true;  /* Allow duplicate frames. */
        case 9: case 30: case 31: *(const char **)data = "."; return true;
        case 10: return *(unsigned *)data <= 2;  /* Any pixel format. */
        case 17: *(bool *)data = false; return true;
        case 0x10000 | 47: *(int *)data = 0; return true; /* Headless. */
        case 51: return true; /* Input bitmasks. */
        case 52: *(unsigned *)data = 0; return true;
        default: return false;
    }
}
static void poll(void) {}
static int16_t input(unsigned p, unsigned d, unsigned i, unsigned k) {
    (void)p; (void)d; (void)i; (void)k; return 0;
}
static void audio(int16_t l, int16_t r) { (void)l; (void)r; }
static size_t batch(const int16_t *s, size_t n) { (void)s; return n; }
static void video(const void *src, unsigned w, unsigned h, size_t pitch) {
    (void)src; (void)w; (void)h; (void)pitch;
}

enum {
    SYSTEM_RAM = 2,
    TEST_P1 = 0x70, TEST_P2 = 0x72, TEST_STAGE = 0x74, TEST_SEED = 0x76,
    TEST_STATUS = 0x78, START = 1, PLAYING = 2, DONE = 3,
    STAGE = 0x06, WINNER = 0x0c, TIMER = 0x0e, FIGHTER = 0x100,
    LIVES = 0x118, DAMAGE = 0x11c
};
static uint8_t *ram;
static unsigned read16(unsigned offset) {
    return ram[offset] | (ram[offset+1] << 8);
}
static void write16(unsigned offset, unsigned n) {
    ram[offset] = n & 255;
    ram[offset+1] = (n >> 8) & 255;
}
static int await_status(unsigned target, int limit) {
    for (int frames = 0; frames <= limit; frames++) {
        if (read16(TEST_STATUS) == target) return frames;
        retro_run();
    }
    fprintf(stderr, "Timeout waiting for status %u. Status=%u timer=%u. Check TEST build.\n",
            target, read16(TEST_STATUS), read16(TIMER));
    exit(2);
}
static int number(const char *text, int low, int high) {
    char *end;
    long v = strtol(text, &end, 10);
    if (!text[0] || *end || v < low || v > high) {
        fprintf(stderr, "Expected %d..%d, got %s\n", low, high, text);
        exit(1);
    }
    return (int)v;
}

int main(int argc, char **argv) {
    if (argc < 3 || argc > 7) {
        fprintf(stderr, "Usage: %s test.sfc results.csv [stage] [sweeps] [worker] [workers]\n", argv[0]);
        return 1;
    }
    int stage = argc > 3 ? number(argv[3], 0, 3) : 0;
    int sweeps = argc > 4 ? number(argv[4], 1, 1000) : 1;
    int workers = argc > 6 ? number(argv[6], 1, 45) : 1;
    int worker = argc > 5 ? number(argv[5], 0, workers-1) : 0;

    FILE *fp = fopen(argv[1], "rb");
    if (!fp) { perror(argv[1]); return 1; }
    fseek(fp, 0, SEEK_END);
    long size = ftell(fp);
    rewind(fp);
    if (size < 32768 || size > 16777216) { fputs("Bad ROM size\n", stderr); return 1; }
    void *rom = malloc((size_t)size);
    if (!rom || fread(rom, 1, size, fp) != (size_t)size) return 1;
    fclose(fp);

    retro_set_environment(environment);
    retro_set_video_refresh(video);
    retro_set_audio_sample(audio);
    retro_set_audio_sample_batch(batch);
    retro_set_input_poll(poll);
    retro_set_input_state(input);
    struct system_info info = {0};
    retro_get_system_info(&info);
    fprintf(stderr, "%s %s, stage %d, worker %d/%d\n",
            info.name, info.version, stage, worker + 1, workers);
    retro_init();
    struct game_info game = {argv[1], info.need_fullpath ? NULL : rom, (size_t)size, NULL};
    if (!retro_load_game(&game)) { fputs("Core rejected the ROM\n", stderr); return 1; }
    for (int i = 0; i < 100; i++) retro_run();
    ram = retro_get_memory_data(SYSTEM_RAM);
    if (!ram || retro_get_memory_size(SYSTEM_RAM) < 0x200) {
        fputs("Core did not expose SNES WRAM\n", stderr);
        return 1;
    }
    FILE *out = fopen(argv[2], "w");
    if (!out) { perror(argv[2]); return 1; }
    fputs("trial,stage,seed,p1,p2,winning_seat,seconds_left,stock1,stock2,damage1,damage2,frames\n", out);
    unsigned wins[10] = {0}, draws[10] = {0}, played[10] = {0};
    int pair = 0, count = 0;
    for (int trial = 0; trial < sweeps; trial++) {
        for (int a = 0; a < 10; a++) for (int b = a + 1; b < 10; b++) {
            if (pair++ % workers != worker) continue;
            unsigned seed = (0x4d4d + 7919 * trial + 263 * a + 6553 * b) & 0xffff;
            if (!seed) seed = 1;
            for (int swap = 0; swap < 2; swap++) {
                int p = swap ? b : a, q = swap ? a : b;
                write16(TEST_P1, p);
                write16(TEST_P2, q);
                write16(TEST_STAGE, stage);
                write16(TEST_SEED, seed);
                write16(TEST_STATUS, START);
                await_status(PLAYING, 300);
                int frames = await_status(DONE, 15000);
                unsigned winner = read16(WINNER);
                if (read16(FIGHTER) != (unsigned)p || read16(FIGHTER+2) != (unsigned)q ||
                    read16(STAGE) != (unsigned)stage || (winner != 0 && winner != 2 && winner != 4)) {
                    fprintf(stderr, "Unexpected state. %u v %u, stage %u, winner code %u. Expected %d v %d at %d.\n",
                            read16(FIGHTER), read16(FIGHTER+2), read16(STAGE), winner, p, q, stage);
                    return 2;
                }
                played[p]++; played[q]++; count++;
                if (winner == 4) { draws[p]++; draws[q]++; }
                else wins[winner == 0 ? p : q]++;
                fprintf(out, "%d,%d,%u,%d,%d,%d,%u,%u,%u,%u,%u,%d\n",
                        trial, stage, seed, p, q, winner == 4 ? 0 : winner == 0 ? 1 : 2,
                        read16(TIMER), read16(LIVES), read16(LIVES+2),
                        read16(DAMAGE), read16(DAMAGE+2), frames);
                fflush(out);
            }
        }
    }
    if (fclose(out) != 0) { perror(argv[2]); return 1; }
    fprintf(stderr, "%d matches. Fighter W-L-D\n", count);
    for (int i = 0; i < 10; i++) if (played[i]) {
        fprintf(stderr, "%d  %u-%u-%u\n", i, wins[i], played[i] - wins[i] - draws[i], draws[i]);
    }
    retro_unload_game(); retro_deinit(); free(rom);
    return 0;
}
