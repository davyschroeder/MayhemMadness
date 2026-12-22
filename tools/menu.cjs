const fs=require('fs'), {execFileSync}=require('child_process');
const art='art/';
const magick=(args,input)=>execFileSync('magick',args,{input,maxBuffer:16000000});
const fighters=magick([art+'fighters.png','-depth','8','rgba:-']);
const data=Buffer.alloc(256*224*3);
function paint(x,y,c){if(x<0||x>=256||y<0||y>=224)return;let p=(x+(y<<8))*3; data[p]=c>>16; data[p+1]=c>>8; data[p+2]=c;}
function box(x,y,w,h,c){for(let v=0;v<h;v++)for(let u=0;u<w;u++)paint(x+u,y+v,c)}
function chamfer(x,y,w,h,r,c){for(let v=0;v<h;v++){const o=Math.max(r-Math.min(v,h-1-v),0);box(x+o,y+v,w-2*o,1,c)}}
function mix(a,b,t){let c=0;for(let shift=0;shift<24;shift+=8)c|=Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)<<shift;return c}
function base(lower,upper){
 box(0,0,256,224,0x080e29);
 for(let y=upper-1;y<lower;y++)for(let x=0;x<256;x++){
   let c=0x070b21;
   if(((x+y)&15)<3)c=0x0d1130;
   paint(x,y,c);
 }
 for(let y=0;y<upper-2;y++){
   let k=Math.floor((y+1)/4)/8;
   box(0,y,256,1,mix(0x191b49,0x0a0c28,k));
 }
 box(0,0,256,1,0x273062);
 box(0,upper-4,256,1,0x322c5c);
 box(0,upper-3,256,1,0x060c21);
 box(0,upper-2,256,1,0x495582);
 box(0,lower,256,1,0x414473);
 box(0,lower+1,256,1,0x05061d);
 box(0,lower+2,256,222-lower,0x0d1232);
 box(0,223,256,1,0x373a62);
 for(let side=0;side<2;side++) {
   let p=(x,y,c)=>paint(side?255-x:x,y,c);
   for(let v=0;v<6;v++)for(let x=0;x<55-v;x++){
     p(x,upper-6+v,[0xa4a3c8,0x45496a,0x272944,0x272944,0x161731,0x070b21][v]);
     if(v===2||v===3)p(x,upper-6+v,(x+v)%6<3?0xffbc2c:0x15122c);
   }
   for(let v=0;v<3;v++)for(let x=0;x<18-v;x++)p(x,lower+v,[0x7774a1,0x493d72,0x252044][v]);
   for(let y=6;y<upper-10;y++){p(2,y,0x434873);p(3,y,0x292d51)}
   for(let x=0;x<2;x++)for(let y=lower+4;y<222;y++)p(x+1,y,x?0x080c2b:0x2a3059);
 }
}
function frame(x,y,w,h,accent){
 chamfer(x-1,y-1,w+2,h+2,5,0x03051a);
 chamfer(x,y,w,h,4,0x3c4773);
 chamfer(x+1,y+1,w-2,h-2,3,0x161935);
 chamfer(x+2,y+2,w-4,h-4,2,0x030718);
 box(x+4,y,w-8,1,0x8992bd);
 box(x+5,y+1,w-10,1,0x465180);
 box(x,y+4,1,h-8,0x6d74a4);
 box(x+w-1,y+4,1,h-8,0x35395d);
 box(x+5,y+h-2,w-10,1,0x38456a);
 for(const left of [true,false]){
   let p=(i,j,c)=>paint(x+(left?i:w-1-i),y+j,c);
   for(let a=1;a<4;a++)p(4-a,a,0x717da5);
   for(let a=1;a<4;a++)p(4-a,h-1-a,0x3a496d);
   for(let a=0;a<5;a++)p(4+a,0,accent);
   p(2,3,0x030918);p(2,h-4,0x030918);
   p(1,4,0x8c97bc);p(1,h-3,0x6373ae);
 }
}
function sprite(i,cx,cy){
 let off=(i*32)*256*4;
 const dot=(u,v)=>off+(u+v*256)*4;
 let l=32,t=32,r=-1,b=-1;
 for(let v=0;v<32;v++)for(let u=0;u<32;u++)if(fighters[dot(u,v)+3]>127){l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v)}
 let x=cx-Math.floor((l+r+1)/2),y=cy+15-b;
 for(let pass=0;pass<2;pass++)for(let v=0;v<32;v++)for(let u=0;u<32;u++){
   const off=dot(u,v);
   if(fighters[off+3]<128)continue;
   if(!pass)paint(x+u+1,y+v+2,0x06071e);
   else paint(x+u,y+v,fighters.readUIntBE(off,3));
 }
}
const accents=[0xffad59,0x45deff,0xff57ce,0x91f265,0xcd84ff,0xff695b,0xffb345,0x98efff,0xff7536,0xb7ec32];
const colors=[0xba3b38,0x1762b4,0xa32383,0x207754,0x533096,0xc43254,0x923c1f,0x4490c4,0xb34324,0x67831f];
function roster(){
 base(153,36);
 for(let i=0;i<10;i++){
   let cx=32+(i%5)*48,cy=64+Math.floor(i/5)*56;
   let x=cx-22,y=cy-24;
   let a=accents[i],b=colors[i];
   frame(x,y,44,48,a);
   for(let v=0;v<42;v++)for(let u=0;u<38;u++){
     if((u===0||u===37)&&(v===0||v===41))continue;
     let weight=(v<35?.36+Math.floor(v/7)*.09:.2);
     if(((u+v)&15)<4)weight+=.13;
     if(v>35)weight+=.1;
     let c=mix(0x0a0c27,b,weight);
     if(v===36)c=mix(b,a,.22);
     if(v===34 && u%4===0)c=mix(b,a,.08);
     if(v===2&&(u<4||u>=34))c=mix(a,b,.4);
     paint(x+3+u,y+3+v,c);
   }
   chamfer(cx-13,cy+14,26,4,2,0x070a21);
   sprite(i,cx,cy);
   box(cx-7,y+46,14,1,mix(a,b,.40));
   box(cx-4,y+46,8,1,a);
 }
 save('roster');
}
function venues(){
 base(184,28);
 for(let i=0;i<4;i++){
   let cx=(i%2)?188:68,cy=i<2?64:144;
   const a=[0xffb148,0x6effed,0xff6d49,0xc680ff][i];
   const bg=magick([art+'stage'+i+'.png','-filter','Lanczos','-resize','96x60!','-unsharp','0x0.72+0.75+0.01','-depth','8','rgb:-']);
   frame(cx-51,cy-33,102,66,a);
   for(let y=0;y<60;y++)for(let x=0;x<96;x++){
      let color=bg.readUIntBE((x+y*96)*3,3);
      if(x===0||x===95||y===0||y===59)color=mix(color,0x030410,.22);
      paint(cx-48+x,cy-30+y,color);
   }
   for(let j=0;j<2;j++) {
    for(let k=0;k<4;k++){
      let x=j?cx+36-k*3:cx-37+k*3;
      box(x,cy-33,2,1,a);
      box(x,cy+31,2,1,mix(a,0x0f1734,.35));
    }
   }
 }
 save('venues');
}
function save(n){magick(['-size','256x224','-depth','8','rgb:-','-strip','PNG24:'+art+n+'.png'],data)}
roster();venues();
