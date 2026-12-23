'use strict';
// Keep collision and rendering in phase. Each row is x0,x1,y0,y1 in screen pixels.
// A full cycle is 256 simulation steps, independent of title, pauses and hitstop.
const fs=require('node:fs'), cp=require('node:child_process'), assert=require('node:assert/strict');
const ledges=require('./ledges.cjs');
const write=(i,bytes)=>fs.writeFileSync('build/bg'+i+'.bin',bytes);
const make=()=>Buffer.alloc(32768);
function path(stage,frame) {
  const rad=frame*Math.PI/128, s=Math.sin(rad), c=Math.cos(rad);
  switch(stage){
    case 4: { // Two trains run in opposite directions at different heights.
      const x=Math.round(85*c);
      return [100-x,100+x,94,136];
    }
    case 5: { // Counterweighted lifts.
      const y=Math.round(31*c);
      return [40,160,112+y,112-y];
    }
    case 6: { // Hold the gates at each end of the run before reversing.
      const x=Math.round(28*Math.max(-1,Math.min(1,c*1.65)));
      return [38-x,162+x,120,120];
    }
    case 7: { // Clock escapement. Lock for part of each quarter turn.
      const t=Math.max(0,Math.min(1,((frame&63)-10)/44));
      const d=Math.round(48*t*t*(3-2*t));
      const [x,y]=[[d,0],[48,d],[48-d,48],[0,48-d]][frame>>6];
      return [18+x,182-x,88+y,136-y];
    }
    case 8: { // Opposite points on one orbit.
      const x=Math.round(83*c), y=Math.round(33*s);
      return [100-x,100+x,111+y,111-y];
    }
    default: throw Error('Unknown moving stage');
  }
}
function compose(stage,includeLedges=false){
  const rgb=cp.execFileSync('magick',['art/stage'+stage+'.png','-depth','8','rgb:-']);
  assert.equal(rgb.length,256*224*3);
  const {floor,ledge}=ledges(stage);
  function paint(rows,x,y){
    rows.forEach((row,j)=>row.forEach((ink,i)=>{
      if(ink!==null) rgb.writeUIntBE(ink,((j+y)*256+i+x)*3,3);
    }));
  }
  paint(floor,28,176);
  if(includeLedges){
    const [a,b,y,z]=path(stage,0);
    paint(ledge,a,y);paint(ledge,b,z);
  }
  return rgb;
}
function graphics(stage,bank){
  cp.execFileSync('magick',['-size','256x224','-depth','8','rgb:-','-strip','PNG24:build/stage'+stage+'.png'],{input:compose(stage)});
  const pixels=ledges(stage).ledge;
  const colors=[null,...new Set(pixels.flat().filter(c=>c!==null))];
  assert(colors.length<=16);
  const pair=[make(),make()];
  // Each sub-tile offset gets a pre-shifted 8 by 3 tile rectangle. Two
  // 768-byte transfers per frame allow independent XY motion with no OBJ cost.
  for(let offset=0;offset<64;offset++){
    const dx=offset&7,dy=offset>>3;
    const bytes=pair[offset>>5],base=(offset&31)*768;
    pixels.forEach((row,v)=>row.forEach((c,u)=>{
      if(c===null)return;
      const x=u+dx,y=v+dy,idx=colors.indexOf(c);
      const addr=base+((y>>3)*8+(x>>3))*32+2*(y&7);
      for(let b=0;b<4;b++) if(idx&(1<<b)) bytes[addr+(b&1)+(b>>1)*16]|=128>>(x&7);
    }));
  }
  // Bank pair 21/22 through 29/30. The final 8 KiB of the first
  // contains BG1 HDMA. Never displace the floor or the BG2 play surfaces.
  for(let phase=0;phase<32;phase++){
    const scroll=Array(224).fill(0);
    const [lo,hi,amp,freq]=[
      [107,161,1.3,0.12], [0,157,1.7,0.10], [92,169,2.1,0.34],
      [103,166,1.1,0.09], [98,167,1.7,0.08],
    ][stage-4];
    for(let y=lo;y<hi;y++)scroll[y]=Math.round(amp*Math.sin(phase*Math.PI/16+y*freq));
    let p=0x6000+phase*256;
    for(let y=0;y<224;){
      let n=1;
      while(n<127&&y+n<224&&scroll[y]===scroll[y+n])n++;
      pair[0][p++]=n;pair[0].writeInt16LE(scroll[y],p);p+=2;y+=n;
    }
    assert(p<0x6000+(phase+1)*256);
  }
  write(21+2*(stage-4),pair[0]);write(22+2*(stage-4),pair[1]);
  // BG1 palettes 1-6 leave CGRAM bank 7 exclusively for BG2.
  for(let i=1;i<colors.length;i++){
    const n=colors[i], c=((n>>19)&31)|((n>>6)&992)|((n&248)<<7);
    bank.writeUInt16LE(c,0x78e0+2*i);
  }
}
function motion(){
  const bank=make();
  for(let stage=4;stage<9;stage++) for(let phase=0;phase<256;phase++){
    const row=path(stage,phase),prev=path(stage,(phase+255)&255);
    const [x,z,y,w]=row.map(v=>v>>3);
    assert([x,z].every(i=>i>=0 && i<25)&&[y,w].every(i=>i>=8&&i<=18));
    assert(Math.abs(x-z)>=8||Math.abs(y-w)>=3,'Overlapping BG2 rectangles');
    row.forEach((v,i)=>{
      assert(Math.abs(v-prev[i])<=3);
      bank.writeUInt16LE(v*16,(stage-4)*2048+phase*8+i*2);
    });
  }
  write(31,bank);
}
module.exports={graphics,motion,compose,path};
