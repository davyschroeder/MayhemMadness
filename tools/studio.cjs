'use strict';
// Build the Invict startup sequence as SNES tile, sprite and scanline data.
// All motion is played on the PPU. No frame bitmaps are stored in the ROM.
const fs=require('node:fs'), cp=require('node:child_process'), assert=require('node:assert/strict');
const run=cp.execFileSync, bank=()=>Buffer.alloc(32768);
const save=(i,b)=>fs.writeFileSync('build/bg'+i+'.bin',b);
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const ramp=(t,a,b)=>clamp((t-a)/(b-a));
const ease=t=>1-(1-t)**3;
const round=Math.round, {sin,cos,PI}=Math;
const five=x=>round(x*31/255);
const pack=(c,light=0)=>{
  const channel=shift=>five(round(((c>>shift)&255)*(1-light)+255*light));
  return channel(16)|(channel(8)<<5)|(channel(0)<<10);
};
const colors=[0,0x7a5a14,0xffe890,0xd8a830,0x4fc0f0,0x0a2a40,0xffffff,0x9aa8b8,
  0x2f9ae0,0x4a5868,0x1f6fd0,0xc83040,0x204060,0x90e0ff,0xffd650];
const logo=run('magick',['art/invict.png','-depth','8','rgb:-']);
assert.equal(logo.length,512*448*3);
// The reference is a doubled 256x224 SNES screen. Read its native pixel grid.
function source(x,y){
  const rgb=logo.readUIntBE(6*(x+512*y),3), index=colors.indexOf(rgb);
  assert(index>=0,'Unexpected Invict palette entry');
  return index;
}
function pixel(buf,base,tile,x,y,c){
  const p=base+tile*32+(y&7)*2;
  for(let b=0;b<4;b++) if(c&(1<<b))buf[p+(b&1)+(b>>1)*16]|=128>>(x&7);
}
const lake=bank(), gfx=bank();
run(process.execPath,['tools/pack-title.cjs','art/invict-lake.png','build/lake'],{stdio:'inherit'});
const load=ext=>fs.readFileSync('build/lake/title.'+ext);
const map=load('map'),pal=load('pal'),chr=load('chr');
assert(chr.length<=0x7000);
for(let p=0;p<2048;p+=2)map.writeUInt16LE(map.readUInt16LE(p)+1024,p);
chr.copy(lake); map.copy(lake,0x7000); pal.copy(lake,0x7820,0,224);
pal.copy(lake,0x7800,0,2);
for(let n=1;n<colors.length;n++) lake.writeUInt16LE(pack(colors[n]),0x7800+2*n);
save(12,lake);

// BG2 uses palette zero. Keep the two lines of type on their own window bands.
// Tile 0 is transparent. The old PRESENTS line is outside the logo area.
let count=1;
for(let ty=11;ty<=17;ty++)for(let tx=4;tx<28;tx++){
  const tile=count++;
  for(let y=0;y<8;y++)for(let x=0;x<8;x++)
    pixel(gfx,0,tile,x,y,source(tx*8+x,ty*8+y-16));
  gfx.writeUInt16LE(0x2000|tile,0x2000+(ty*32+tx)*2);
}
assert(count*32<=0x2000);

// Four separate parts of the crest. Each big sprite occupies 4x4 tiles.
const slot=n=>(n%4)*4+Math.floor(n/4)*64;
const objects=[];
function part(id,x0,y0,cols,rows,fn){
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const tile=slot(objects.length),x=x0+i*32,y=y0+j*32;
    objects.push({id,x,y,tile});
    for(let v=0;v<32;v++)for(let u=0;u<32;u++)
      pixel(gfx,0x2800,tile+(u>>3)+16*(v>>3),u,v,fn(x+u,y+v));
  }
}
function blade(x,y){
  if(y<18||y>57)return false;
  if(y>=44&&y<=46)return x>=119&&x<=137;
  if(y>=47)return x>=126&&x<=130;
  return x>=125&&x<=131&&source(x,y)!==4&&source(x,y)!==8;
}
const seam=y=>y<39?108:y<45?109:y<49?111:112;
const middle=(x,y)=>x>=seam(y)&&x<257-seam(y);
const emblem=(x,y)=>y>=12&&y<=61?source(x,y):0;
part('sword',112,16,1,2,(x,y)=>blade(x,y)?emblem(x,y):0);
part('shield',96,8,2,2,(x,y)=>!middle(x,y)?0:blade(x,y)?(y<30?source(124,y):10):emblem(x,y));
part('west',64,8,2,2,(x,y)=>x<seam(y)?emblem(x,y):0);
part('east',128,8,2,2,(x,y)=>x>=257-seam(y)?emblem(x,y):0);
assert.equal(objects.length,14);

// Two unused 32x32 objects provide independent 8x8 tiles for particles.
const particle=n=>slot(14)+(n%8)+16*(n>>3);
for(let hue=0;hue<2;hue++)for(let n=0;n<8;n++){
  const [edge,light,core]=hue?[3,2,6]:[8,13,6];
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    let u=Math.abs(x-3),v=Math.abs(y-3),d=u+v,c=0;
    if(n===0&&d===0)c=edge;
    if(n===1&&d===0)c=light;
    if(n===2&&x>=3&&x<=4&&y>=3&&y<=4)c=(x===3&&y===3)?core:light;
    if(n>=3&&n<=5){
      if(u*v===0&&d<=n-2)c=d===0?core:d===n-2?edge:light;
      else if(n===5&&u===1&&v===1)c=light;
    }
    if(n===6&&v===0)c=u<2?core:u<3?light:edge;
    if(n===7&&u===0)c=v<2?core:v<3?light:edge;
    pixel(gfx,0x2800,particle(8*hue+n),x,y,c);
  }
}
colors.forEach((c,i)=>gfx.writeUInt16LE(pack(c),0x4800+i*2));

// HDMA channel 1 moves the water below the shore. Channel 2 defines a
// diagonal stripe of additive light that only brightens the BG2 lettering.
for(let phase=0;phase<32;phase++){
  let p=0x5000+phase*128;
  for(const n of [100,94]){gfx[p++]=n;gfx.writeUInt16LE(0,p);p+=2;}
  for(let j=0;j<30;j++){
    const theta=phase*PI/16;
    const dx=round((.65+j*.03)*sin(theta+j*1.25)+.6*sin(theta*2+j*.64));
    gfx[p++]=1; gfx.writeInt16LE(dx,p); p+=2;
  }
}
for(let phase=0;phase<64;phase++){
  let p=0x6000+phase*128;
  if(phase===63){gfx.set([112,0,255,112,0,255,0],p);continue;}
  gfx.set([80,255,0],p);p+=3;
  for(let y=80;y<152;y+=2){
    let x=phase*4-15-round((y-105)/2);
    gfx.set([2,clamp(x,0,255),clamp(x+11,0,255)],p);p+=3;
  }
  gfx.set([72,255,0,0],p);
}
save(13,gfx);

// Each $100-byte record contains the moving OAM entries, one dynamic
// palette, and a 16-byte PPU control block. Two banks cover 225 frames.
const blocks=[bank(),bank()];
let seed=617;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const stars=Array.from({length:13},(_,i)=>({
  x:8+rand()*239,y:7+rand()*(i<7?18:130),phase:rand()*6.28,rate:.035+.053*rand()
}));
const sparks=Array.from({length:20},(_,i)=>{
  let angle=i*Math.PI/10+.22*rand();
  const speed=1.6+rand()*3.8;
  return {vx:speed*cos(angle),vy:speed*.61*sin(angle)-.9,life:27+rand()*30};
});
for(let f=0;f<225;f++){
  const p=(f%128)*256, buf=blocks[f>>7].subarray(p,p+256);
  for(let i=0;i<52;i++)buf[i*4+1]=224;
  let next=24, front=0;
  // A scanline can fetch 34 OBJ tiles and evaluate 32 objects. Account for
  // transparent areas too. Drop low-priority sparks before the crest can tear.
  const fetched=new Uint8Array(224), sprites=new Uint8Array(224);
  function obj(i,x,y,tile,attr){
    const size=i>=8&&i<24?32:8;
    x=round(x);y=round(y);
    if(y<=-size||y>=224||x<0||x>255)return;
    assert(i<52,'Studio OAM limit');
    const start=Math.max(0,y),end=Math.min(224,y+size);
    for(let row=start;row<end;row++){
      if(fetched[row]+size/8>34||sprites[row]>=32){
        assert(size===8,'Crest exceeds hardware limits');
        return false;
      }
    }
    for(let row=start;row<end;row++){fetched[row]+=size/8;sprites[row]++;}
    buf.set([x,y&255,tile,attr],4*i);
    return true;
  }
  function star(x,y,n,gold=0){
    if(n<0||x<3||x>252||y<3||y>221)return;
    const over=front<8 && n>=3;
    if(!over&&next>=52)return;
    if(obj(over?front:next,x-3,y-3,particle(n+8*gold),0x32)){
      if(over)front++;else next++;
    }
  }
  function glint(x,y,d,gold=0){
    if(Math.abs(d)>8)return;
    star(x,y,5-Math.floor(Math.abs(d)/2),gold);
    const len=8-Math.abs(d)*2;
    if(len>0){
      star(x-6,y,6,gold);star(x+6,y,6,gold);
      star(x,y-6,7,gold);star(x,y+6,7,gold);
    }
  }
  const impact=f-48;
  const bounce=impact>=0&&impact<12?round(3*cos(impact*.7)*(1-impact/12)):0;
  objects.forEach(({id,x,y,tile},i)=>{
    const wing=id==='west'||id==='east';
    if(wing&&f<20||id==='shield'&&f<21||id==='sword'&&f<31)return;
    if(wing){
      const offset=round(63*(1-ease(ramp(f,20,47))));
      x+=id==='west'?-offset:offset;
      y-=round(14*(1-ramp(f,20,47))**2);
    }else if(id==='sword'){
      y-=round(99*(1-ramp(f,31,48)**2));
    }else{
      y+=round(18*(1-ease(ramp(f,21,45))));
    }
    obj(i+8,x,y+16+bounce,tile,0x30);
  });
  glint(128,54,f-21);
  glint(128,61,f-48,1);
  // Two orbiting trails converge in a flare as the crest forms.
  if(f<34)for(const side of [-1,1])for(let i=0;i<10;i++){
    const t=(f-i*.87)/23;
    if(t<0||t>1)continue;
    const radius=120*(1-t*t);
    star(128+side*radius*cos(t*3.65),59+side*radius*.37*sin(t*3.65),
      i===0?5:i<3?3:i<6?2:i<9?1:0,side===1?1:0);
  }
  // A distant shooting star crosses the sky while the lake ripples.
  if(f>144&&f<181)for(let i=0;i<8;i++){
    const t=f-145-i;
    if(t>=0&&t<28)star(108-t*3,5+t*1.35,i?i<4?1:0:3);
  }
  if(impact>=0)sparks.forEach(({vx,vy,life},i)=>{
    if(impact>=life)return;
    const d=impact+2;
    star(128+d*vx,60+d*vy+.026*d*d,Math.floor(4*(1-impact/life)),i%2);
  });
  if(f>=53&&f<80)for(const side of [-1,1])star(128+side*round(92*ease(ramp(f,53,79))),140,4,1);

  glint(68,31,f-89,1);
  glint(128,36,f-106);
  glint(192,91,f-126);
  glint(188,30,f-148,1);
  glint(134,193,f-172,1);
  glint(40,140,f-191,1);
  for(const s of stars){
    if(next>=52)break;
    const v=sin(s.phase+f*s.rate);
    if(s.y>25&&s.x>54&&s.x<204)continue;
    if(v>.1)star(s.x,s.y,v>.975?3:v>.82?1:0);
  }
  const flare=Math.max(1-ramp(f,20,34),impact>=0?.88*(1-ramp(f,48,58)):0);
  colors.forEach((c,i)=>buf.writeUInt16LE(pack(c,flare),208+i*2));
  buf[240]=clamp(Math.min(f,224-f),0,15);
  buf[241]=(-1-round(12*(1-ease(ramp(f,35,48))))-bounce)&255;
  buf[242]=(f>>1)&31;
  buf[243]=impact>=0&&impact<7?63:clamp((f-101)*2,0,62);
  buf[244]=0xe0|(impact>=0&&impact<7?round(14-2*impact):13);
  buf[245]=impact>=0&&impact<7||f>=101&&f<=132?2:0;
  // Channel 3 clips each line of type using a separate symmetric window.
  const title=round(81*ramp(f,36,48)),studio=round(93*ease(ramp(f,53,79)));
  buf.set([127,128-title,127+title,3,128-title,127+title,94,128-studio,127+studio,0],246);
}
save(14,blocks[0]);save(15,blocks[1]);
