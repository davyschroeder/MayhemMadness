'use strict';
// BG3 uses 2bpp text over the seven 4bpp BG1 palettes. OBJ uses its own CGRAM half.
const fs = require('node:fs'), cp = require('node:child_process');
const out = (name,data)=>fs.writeFileSync('build/'+name,data);
const load = name=>fs.readFileSync(name);
const pack = n=>((n>>19)&31) | ((n>>6)&992) | ((n&248)<<7);
const glyphs = {
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],
 D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
 G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[31,4,4,4,4,4,31],
 J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
 M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],
 P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],
 S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],
 V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,21,10],X:[17,17,10,4,10,17,17],
 Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
 0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,6,8,16,31],
 3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
 6:[14,16,16,30,17,17,14],7:[31,1,2,2,4,4,4],8:[14,17,17,14,17,17,14],9:[14,17,17,15,1,1,14],
 ':':[0,4,4,0,4,4,0],'.':[0,0,0,0,0,4,4],'-':[0,0,0,31,0,0,0],'+':[0,4,4,31,4,4,0],
 '%':[25,26,2,4,8,11,19],'/':[1,1,2,4,8,16,16], '!':[4,4,4,4,4,0,4],
 '>':[16,24,28,30,28,24,16],'<':[1,3,7,15,7,3,1],'*':[4,4,31,31,14,27,17],
 '=':[0,31,31,0,31,31,0], '[':[14,8,8,8,8,8,14],']':[14,2,2,2,2,2,14],
 '#':[0,0,31,31,31,0,0], '^':[4,14,31,0,0,0,0], '_':[0,0,0,0,0,0,31],
 '@':[0,0,0,0,31,14,4], '|':[4,4,4,4,4,4,4],
};
const font=Buffer.alloc(4096);
for(let ch=0;ch<256;ch++){
 const rows=glyphs[String.fromCharCode(ch&127)]||[];
 let prev=0;
 for(let y=0;y<8;y++){
   let f=(rows[y]||0)<<2; f|=f>>1;
   let bg=ch>=128?255:prev|prev>>1|f<<1|f>>1;
   let i=ch*16+2*y;
   font[i]=(bg&~f)|(y<5?f:0); font[i+1]=f;
   prev=f;
 }
}
const ui=Buffer.alloc(32);
[0xf4f8ff,0xffdb44,0xff7860,0x52eeff].forEach((col,i)=>{
 [0,0x090d27, [0xb7cbea,0xff9918,0xff3848,0x25baff][i],col].forEach((n,j)=>ui.writeUInt16LE(pack(n),i*8+j*2));
});
fs.mkdirSync('build',{recursive:true});
cp.execFileSync('magick',['art/title.png','-filter','Lanczos','-resize','256x224!','-unsharp','0x0.65+0.65+0.012','-strip','PNG24:build/title.png']);
for(const [i,bg] of ['title','roster','venues','stage0','stage1','stage2','stage3','champion'].entries()){
 const dir='build/'+bg;
 cp.execFileSync(process.execPath,['tools/pack-title.cjs',(i?'art/':'build/')+bg+'.png',dir],{stdio:'inherit'});
 const read=ext=>load(dir+'/title.'+ext);
 const bank=Buffer.alloc(32768),pal=read('pal'),map=read('map'),chr=read('chr');
 if(chr.length>28672)throw Error('BG1 overflow');
 for(let p=0;p<2048;p+=2)map.writeUInt16LE(map.readUInt16LE(p)+1024,p);
 chr.copy(bank);map.copy(bank,0x7000);ui.copy(bank,0x7800);pal.copy(bank,0x7800,0,2);pal.copy(bank,0x7820,0,224);
 out('bg'+(i===7?10:i+1)+'.bin',bank);
}
const obj=Buffer.alloc(8192), pal=Buffer.alloc(192);
const colors=[0xff6039,0x48ceff,0xff3880,0x89e827,0xb16eff,0xffcd38];
for(let i=0;i<6;i++) {
 [0,0x130e31,colors[i],0xffffff,0xfff98a,0xff9a28,0x68fff9,0x3845aa].forEach((c,j)=>pal.writeUInt16LE(pack(c),32*i+j*2));
}
function pixel(t,x,y,index) {
 if(x<0||x>31||y<0||y>31)return;
 const addr=(t+(x>>3)+(y>>3)*16)*32+2*(y&7);
 for(let b=0;b<4;b++) if(index>>b&1)obj[addr+(b&1)+(b>>1)*16]|=128>>(x&7);
}
for (let y=0;y<32;y++)for(let x=0;x<32;x++){
 const a=x-15.5,b=y-15.5,d=Math.hypot(a,b),angle=Math.atan2(b,a);
 if(d>=14&&d<16)pixel(0,x,y,d>15?2:3);
 else if(d>11&&d<13&&a<0&&b<0)pixel(0,x,y,6);
 if(d<5+11*(.5+.5*Math.cos(angle*8))**5)pixel(4,x,y,d<4?3:d<9?4:2);
 if(d>9&&d<15&&a>-4&&b<12)pixel(8,x,y,d>13?3:2);
 if(d>11&&d<15&&((x+y)%3!==0))pixel(12,x,y,d>13?2:3);
 if(d<4+11*(.5+.5*Math.cos(angle*5))**3)pixel(64,x,y,d<5?3:2);
 if(d>10&&d<15&&b>0)pixel(68,x,y,d>13?3:2);
 if(((x+y*2)%9===0)&&d>6&&d<15)pixel(72,x,y,4);
 if(Math.abs(b)<2 && x>1 && x<31)pixel(76,x,y,Math.abs(b)<1?3:2);
}
const small=[
 ['11111111','12222221','11222211','01233210','00122100','00111100','00011000','00000000'],
 ['00030000','00030000','00232000','33333330','00232000','00030000','00030000','00000000'],
 ['00022000','00233200','02333320','23366332','23366332','02333320','00233200','00022000'],
 ['00002000','00002200','22223320','33333332','22223320','00002200','00002000','00000000'],
 ['00000000','00000000','00000000','00022000','00033000','00000000','00000000','00000000'],
 ['00000000','00000000','00000000','22222222','03333330','00000000','00000000','00000000'],
 ['00000000','00000000','00000000','00022000','02233220','22333322','00000000','00000000'],
 ['00000000','00000000','00000000','00111100','01111110','11111111','00000000','00000000']
];
small.forEach((s,t)=>s.forEach((r,y)=>[...r].forEach((c,x)=>pixel(128+t,x,y,+c))));
const fighters=load('assets/fighters.chr'), misc=Buffer.alloc(32768);
out('bg8.bin',fighters.subarray(0,32768));
fighters.copy(misc,0,32768);load('assets/fighters.pal').copy(misc,0x2000);
obj.copy(misc,0x2200);pal.copy(misc,0x4200);font.copy(misc,0x4400);

// Channel 1 writes BG1 horizontal scroll during HBlank. Runs never cross
// a platform edge. Sky Dock and Moon Grove ripple, the other stages shimmer.
const strips=Buffer.alloc(32768);
for(let stage=0;stage<4;stage++) for(let phase=0;phase<32;phase++){
 const yRuns=[[[118,126],[138,170]],[[3,40]],[[38,74],[126,166]],[[115,128],[142,168]]][stage];
 const angles=Array(224).fill(0);
 for(const [a,b] of yRuns)for(let y=a;y<b;y++) {
   let v=Math.sin(phase*Math.PI/16+y*[0.85,0.15,0.26,0.63][stage]);
   angles[y]=Math.round(v*[1.8,1,1,1.4][stage]);
 }
 let p=stage*8192+phase*256;
 for(let y=0;y<224;){
   let n=1;
   while(n<127&&y+n<224&&angles[y]===angles[y+n])n++;
   strips[p++]=n;
   strips.writeInt16LE(angles[y],p);p+=2;y+=n;
 }
 if(p>=(stage*32+phase+1)*256)throw Error('HDMA slot overflow');
}
out('bg11.bin',strips);
// Port 2 has an alternate costume in mirror matches. Keep neutral ink and
// highlights in place and rotate the saturated shades to a second colourway.
const colors2=load('assets/fighters.pal');
for(let i=0;i<colors2.length;i+=2){
 const c=colors2.readUInt16LE(i),a=c&31,b=c>>5&31,d=c>>10;
 if(Math.max(a,b,d)-Math.min(a,b,d)>4)colors2.writeUInt16LE(b|(d<<5)|(a<<10),i);
}
colors2.copy(misc,0x5400);
out('bg9.bin',misc);
