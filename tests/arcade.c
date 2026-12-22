/* Snes9x release smoke test. Read WRAM for assertions and steering only.
 * The default run waits for the full studio intro, then plays nine rounds on
 * Easy with normal pad inputs. Use fighter 1. Optional --skip-start, --skip-a
 * and --skip-b run only the corresponding held-button boot test.
 * Run from the repository root with a writable build directory. */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <stdbool.h>
#include <string.h>
struct game { const char *path; const void *data; size_t size; const char *meta; };
struct sys { const char *name,*version,*ext; bool path, extraction; };
extern void retro_set_environment(bool (*)(unsigned,void*));
extern void retro_set_audio_sample(void(*)(int16_t,int16_t));
extern void retro_set_audio_sample_batch(size_t(*)(const int16_t*,size_t));
extern void retro_set_video_refresh(void(*)(const void*,unsigned,unsigned,size_t));
extern void retro_set_input_poll(void(*)(void));
extern void retro_set_input_state(int16_t(*)(unsigned,unsigned,unsigned,unsigned));
extern void retro_init(void),retro_deinit(void),retro_get_system_info(struct sys *),retro_run(void),retro_unload_game(void);
extern bool retro_load_game(const struct game *);
static unsigned fmt=0,w=0,h=0,frames=0;
static uint8_t rgb[1024*1024*3];
static bool env(unsigned cmd,void *data){
  switch(cmd){
    case 3: *(bool*)data=true; return true; // can skip unchanged frames
    case 9: case 30: case 31: *(const char**)data="."; return true;
    case 10: fmt=*(unsigned*)data; return fmt<=2;
    case 17: *(bool*)data=false;return true;
    case 2: *(bool*)data=false;return true;
    case 51: return true;
    case 52: *(unsigned*)data=0; return true;
    default: return false;
  }
}
static void poll(void){}

extern void *retro_get_memory_data(unsigned);
extern size_t retro_get_memory_size(unsigned);
static uint16_t buttons[4];
static unsigned long clockcounter=0;
static int16_t input(unsigned p,unsigned d,unsigned i,unsigned k){
   (void)i;
   if (p>=4 || d!=1) return 0;
   if(k==256) return buttons[p];
   if(k>=16) return 0;
   return (buttons[p]>>k)&1;
}
static unsigned parse(const char *v){
  // libretro in order B Y SELECT START UP DOWN LEFT RIGHT A X L R
  char map[]="BYsSudlrAXLR";
  unsigned result=0;
  for (;*v;++v) {
    char *t=strchr(map,*v);
    if(t) result|=(1<<(t-map));
    else if(*v!='-'&&*v!='.') {fprintf(stderr,"Bad button: %c\n",*v);exit(3);}
  }
  return result;
}
static void capture(const char *name){
  char path[512];
  snprintf(path,sizeof(path),"%s.ppm",name);
  FILE *fp=fopen(path,"wb"); if(!fp){perror(path);exit(3);}
  fprintf(fp,"P6\n%u %u\n255\n",w,h);
  fwrite(rgb,3,w*h,fp);fclose(fp);
  snprintf(path,sizeof(path),"%s.wram",name);
  fp=fopen(path,"wb");fwrite(retro_get_memory_data(2),1,retro_get_memory_size(2),fp);fclose(fp);
  fprintf(stderr,"%6ld frames saved %s.ppm, %s.wram (%ld bytes)\n",clockcounter,name,name,retro_get_memory_size(2));
}

static void audio(int16_t x,int16_t y){ (void)x;(void)y; }
static size_t audio2(const int16_t* a,size_t n){(void)a;return n;}
static unsigned to8(unsigned c){return (c<<3)|(c>>2);}
static void video(const void *src,unsigned width,unsigned height,size_t pitch){
  if (!src || !width || !height || width>1024 || height>1024) return;
  w=width; h=height;
  ++frames;
  const uint8_t *base=src;uint8_t *out=rgb;
  for(unsigned y=0;y<h;y++) {
    const void *row=base+pitch*y;
    for(unsigned x=0;x<w;x++){
      unsigned color=fmt==1?((const uint32_t*)row)[x]:((const uint16_t*)row)[x];
      // Undo the presentation format to recover the original 5 bits per channel.
      unsigned r=color>>(fmt==1?19:fmt==2?11:10);
      unsigned g=color>>(fmt==1?11:fmt==2?6:5);
      unsigned b=color>>(fmt==1?3:0);
      *out++=to8(r&31);*out++=to8(g&31);*out++=to8(b&31);
    }
  }
}
int main(int argc, char **argv){
  const char *skip=NULL;
  if (argc==4) {
    if (!strcmp(argv[3],"--skip-start")) skip="S";
    if (!strcmp(argv[3],"--skip-a")) skip="A";
    if (!strcmp(argv[3],"--skip-b")) skip="B";
  }
  if (argc!=3 && !skip){
    fprintf(stderr,"Usage: %s rom.smc fighter-id [--skip-start|--skip-a|--skip-b]\n",argv[0]);
    return 1;
  }
  FILE *fp=fopen(argv[1],"rb");if(!fp){perror(argv[1]);return 1;}
  fseek(fp,0,SEEK_END);long size=ftell(fp);rewind(fp);
  if(size<32768 || size>16777216) return 1;
  void *rom=malloc(size);
  if(!rom || fread(rom,1,size,fp)!=(size_t)size)return 1;
  fclose(fp);
  struct sys meta={0};
  retro_set_environment(env);retro_set_video_refresh(video);retro_set_audio_sample(audio);
  retro_set_audio_sample_batch(audio2);retro_set_input_state(input);retro_set_input_poll(poll);
  retro_get_system_info(&meta);
  fprintf(stderr,"%s %s\n",meta.name,meta.version);
  retro_init();
  struct game game={argv[1],meta.path?NULL:rom,meta.path?0:(size_t)size,NULL};
  if(!retro_load_game(&game)){fprintf(stderr,"ROM rejected\n");return 2;}

uint8_t *ram=retro_get_memory_data(2);
if(!ram || retro_get_memory_size(2)<0x200){fprintf(stderr,"Missing WRAM\n");return 2;}
#define R(n) ((int)ram[(n)] | ((int)ram[(n)+1]<<8))
#define FRAME(key,n) do {buttons[0]=parse(key);for(int tt=0;tt<n;tt++) {retro_run(); clockcounter++;}}while(0)
#define KEY(k) do{ FRAME(k,3);FRAME("-",8);}while(0)
#define TEST(p) do { if(!(p)){fprintf(stderr,"FAILED %s line %d, frame=%lu bank=%d ticks=%d state=%d mode=%d level=%d round=%d delay=%d actor=%d,%d\n",#p,__LINE__,clockcounter,R(0x26),R(2),R(0),R(4),R(8),R(10),R(0x34),R(0x100),R(0x102));capture("build/fail");return 2;} }while(0)
// Wait for the studio scene independently of SPC upload time. Both studio
// and title have game state zero, so state alone cannot establish progress.
enum { TICKS=0x02, BG_BANK=0x26, STUDIO=12, TITLE=1 };
for(int i=0;i<240 && R(BG_BANK)!=STUDIO;i++){FRAME("-",1);}
TEST(R(BG_BANK)==STUDIO && R(TICKS)==0);
unsigned long start=clockcounter;
if(skip){
  FRAME("-",16);
  TEST(R(BG_BANK)==STUDIO);
  for(int i=0;i<24 && R(BG_BANK)==STUDIO;i++){FRAME(skip,1);}
  TEST(R(BG_BANK)==TITLE);
  unsigned long skipped=clockcounter-start;
  // The press belongs to the splash. Holding through the title fade must
  // never select a mode or dismiss the title until a fresh press arrives.
  FRAME(skip,45);
  TEST(R(0)==0 && R(BG_BANK)==TITLE && R(TICKS)>0);
  FRAME("-",6);
  TEST(R(0)==0 && R(BG_BANK)==TITLE);
  KEY("S");
  TEST(R(0)==1);
  fprintf(stderr,"%s passed after %lu intro frames, held input consumed\n",argv[3],skipped);
  retro_unload_game();retro_deinit();free(rom);return 0;
}

// Check the actual video stream for a visible, changing logo. A blank
// timed wait or a static splash alone should fail even if WRAM looks right.
uint32_t prev_frame=0;
unsigned changes=0,visible=0;
while(R(BG_BANK)==STUDIO && clockcounter-start<250){
  TEST(R(TICKS)==0);
  uint32_t hash=2166136261u;
  unsigned lit=0;
  for(size_t p=0;p<3u*w*h;p++){
    hash=(hash^rgb[p])*16777619u;
    if(rgb[p]>64) lit++;
  }
  if(lit>256) visible++;
  if(hash!=prev_frame) changes++;
  prev_frame=hash;
  if(clockcounter-start==125) capture("build/studio");
  FRAME("-",1);
}
unsigned long duration=clockcounter-start;
fprintf(stderr,"Studio intro: %lu frames, %u visible, %u frame changes\n",duration,visible,changes);
TEST(duration>=223 && duration<=228);
TEST(visible>=60 && changes>=12);
TEST(R(BG_BANK)==TITLE);
FRAME("-",30);
TEST(R(0)==0 && R(BG_BANK)==TITLE && R(TICKS)>0);
KEY("S");TEST(R(0)==1);
KEY("X");KEY("X");TEST(R(8)==0);KEY("S");
int player=atoi(argv[2]); TEST(player>=0 && player<10);
for(int i=0;i<player;i++)KEY("r");
TEST(R(0x100)==player);
KEY("S");
int seen=0,matches=0;
#define SX(n) ((int16_t)R(n))
for(int ii=0;ii<9;ii++){
  int losses=0;
  retry:
  TEST(R(0)==4);TEST(R(0x2e)==0);
  FRAME("-",130);
  TEST(R(0)==5);TEST(R(10)==ii);TEST(R(6)==(ii%4)); TEST(R(0x100)==player&&R(0x102)==(player+1+ii)%10);
  TEST(R(0x11a)==3);
  seen|=1<<R(0x102);
  fprintf(stderr,"Round %d: vs. %d stage %d\n",ii+1,R(0x102),R(6));
  int hold=0,parry=0;
  for(int tt=0;tt<15000&&R(0)==5;tt++){
     // Every live frame should agree with the in-game tempo change.
     TEST(R(0x2e)==(R(0x118)==1 || R(0x11a)==1 || R(0x0e)<=30));
     int x=SX(0x104)/16,y=SX(0x108)/16,tx=SX(0x106)/16,ty=SX(0x10a)/16;
     int dx=tx-x,dist=abs(dx),dy=y-ty,vy=SX(0x110),vx=SX(0x10c),dir=dx>=0?128:64;
     int e_act=R(0x132),action=R(0x130),etime=R(0x136),age=R(0x134),cd=R(0x140),jump=R(0x124),ground=R(0x120),enemy_stun=R(0x12a);
     int pad=dir;
     if(parry>0)parry--;
     if(!action&&!R(0x128)&&!parry&&R(0x13c)>=15&&ground){
       if(R(0x14e)&&abs(SX(0x152)/16-x)<28&&abs(SX(0x156)/16+13-y)<16){hold=12;parry=18;}
       else if(e_act&&dist<44&&abs(dy)<27&&etime<=(e_act==1?4:11)){
        hold=e_act==1?6:e_act==2?13:15;parry=19;
       }
     }
     if(x<=34||x>=221){
       pad=x<=34?128:64;
       if(jump&&vy>=0&&y>=148&&!ground)pad|=1;
       else if(!jump&&y>178&&cd==0)pad|=512;
       else if(ground&&dist<28&&abs(dy)<21)pad|=256;
     }else if(hold>0&&ground){
       pad=1024;hold--;
     }else if(R(0x146)){
       pad=x<112?128:x>140?64:0;
     }else if(R(0x12e)>6){
       pad=(dist<72&&x>50&&x<205)?(dir^192):0;
     }else if(dy>19){
       if(dist<60&&jump&&(ground||vy>=-12)) pad|=1;
       if(dist<12&&abs(vx)<30) pad&=~192;
     }else if(dy< -19){
       if(ground>=2||dist<22)pad|=32;
     }else if(!action||age>=(action==1?13:action==2?28:23)){
       if(dist<16&&abs(vx)>13)pad=0;
       if(cd==0&&((player==1&&dist<45)||(player==0&&dist<22)||(player==5&&dist<60)||(player==6&&dist>27&&dist<58)||(player==8&&dist<48)||(player==9&&dist>45)))pad|=512;
       else if(dist<25&&enemy_stun<4&&R(0x11e)<46)pad|=2;
       else if(dist<34||(dist<45&&abs(vx)>20))pad|=256;
     }
     pad &= ~(buttons[0]&(1|2|256|512));
     buttons[0]=pad;
     retro_run();clockcounter++;
  }
  FRAME("-",60);TEST(R(0)==7);
  fprintf(stderr,"match=%d outcome=%d, %d-%d; frames=%ld\n",++matches,R(12),R(0x118),R(0x11a),clockcounter);
  if(R(12)!=0){TEST(++losses<6);KEY("S");goto retry;}
  if(ii==8) capture("build/fairwin9");
  KEY("S");
}
TEST(seen==(1023^(1<<player)));TEST(R(0)==9);FRAME("-",90);capture("build/fairtrophy");
KEY("S");TEST(R(0)==0);TEST(R(10)==0);FRAME("-",45);capture("build/fairtitle2");
fprintf(stderr,"ALL CHECKS PASSED\n");
retro_unload_game();retro_deinit();free(rom);return 0;
}
