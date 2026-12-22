#!/usr/bin/env node
// Original audio for Mayhem Madness. Build with node tools/sound.cjs.
// Emit a complete SPC700 RAM image at $0200. No external assembler or sample pack required.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const data = [], labels = new Map(), refs = [];
const pc = () => 0x200 + data.length;
function emit(...bytes) {
  for (const b of bytes) {
    if (typeof b === 'string') { refs.push([data.length,b]); data.push(0); }
    else if (!Number.isInteger(b) || b<0 || b>255) throw Error('Byte out of range '+b);
    else data.push(b);
  }
}
function mark(name) { if(labels.has(name)) throw Error('Duplicate '+name); labels.set(name,pc()); }
const address = name => ['<'+name, '>'+name];
const branch = (op, name) => emit(op,'~'+name);
const call = name => emit(0x3f,...address(name));
const jump = name => emit(0x5f,...address(name));
const set = (d,n) => emit(0x8f,n,d);       // MOV dp,#imm
const load = d => emit(0xe4,d);             // MOV A,dp
const save = d => emit(0xc4,d);             // MOV dp,A
const copy = (dest,src) => emit(0xfa,src,dest);
const dsp = (r,value) => { set(0xf2,r); set(0xf3,value); };
const dspA = r => { set(0xf2,r); save(0xf3); };
const read = ptr => emit(0xf7,ptr,0xfc);   // MOV A,[ptr]+Y then INC Y
const ptrPlusY = ptr => { emit(0xdd,0x60,0x84,ptr); save(ptr); branch(0x90,'nocarry'+ptr); emit(0xab,ptr+1); mark('nocarry'+ptr); };

const song=2, start=4, effect=6, ticks=8, period=9, last=10, fxTicks=11, kon=12;
emit(0x20,0xcd,0xef,0xbd);                 // CLRP, MOV X,#$ef, MOV SP,X
dsp(0x6c,0x60);                            // mute, disable echo writes
for (const reg of [0x2c,0x3c,0x2d,0x3d,0x4d,0x5c,0x6d,0x7d]) dsp(reg,0);
dsp(0x5d,'>directory');
dsp(0x0c,104); dsp(0x1c,104);
emit(0xcd,0x00);
mark('setup');                              // table of DSP register/value pairs
emit(0xf5,...address('settings')); save(0xf2); emit(0x3d);
emit(0xf5,...address('settings')); save(0xf3); emit(0x3d,0xc8,'#settings'); branch(0xd0,'setup');
for (const d of [ticks,fxTicks,last,kon]) set(d,0);
dsp(0x6c,0x20);
set(0xfa,64); set(0xf1,0x31);              // one timer tick every 8 ms, clear input latches
set(0xf4,0);

mark('poll');
load(0xf4); emit(0x64,last); branch(0xf0,'clock');
save(last); save(0xf4);                    // acknowledge the command, including bit 7
emit(0x28,0x7f,0x5d);                       // mask strobe and transfer to X
emit(0x68,18); branch(0xb0,'clock');
emit(0x68,15); branch(0xb0,'playMusic');
emit(0x68,4); branch(0xb0,'playfx');
mark('playMusic');
call('patch');
emit(0xf5,...address('tempos')); save(period);
emit(0xf5,...address('ptrLow')); save(song); save(start);
emit(0xf5,...address('ptrHigh')); save(song+1); save(start+1);
set(ticks,1); branch(0x2f,'clock');
mark('playfx');
dsp(0x5c,0);                              // lift key-off before retriggering voice 6
emit(0xf5,...address('ptrLow')); save(effect);
emit(0xf5,...address('ptrHigh')); save(effect+1);
emit(0x8d,0); read(effect); dspA(0x64);     // source
read(effect); dspA(0x60); dspA(0x61);       // level
read(effect); dspA(0x74);                   // accent source
read(effect); save(kon);                    // first strike
call('fxPitch');
mark('clock');
load(0xfd); branch(0xf0,'flush');
load(ticks); branch(0xf0,'doFx');
emit(0x8b,ticks); branch(0xd0,'doFx');
call('step');
mark('doFx');
load(fxTicks); branch(0xf0,'flush');
emit(0x8b,fxTicks); branch(0xd0,'flush');
emit(0x8d,0); call('fxPitch');
mark('flush');
load(kon); branch(0xf0,'idle');
dspA(0x4c); set(kon,0);
mark('idle'); jump('poll');

// Changing the score also changes lead, envelope, bass, counterpoint and percussion.
// Effects always use their own two voices, including during a music transition.
const patches = {
  default: [ 0,0xae,0x75, 1, 2,  3,  4,  5, 4, 5, 8],
  frost:   [ 8,0xbf,0x74, 1,11,  3,  4, 13, 4, 6, 8],
  ember:   [ 9,0x9f,0x55,12, 0, 14,  4,  5, 5, 4, 7],
  grove:   [10,0x9d,0x93, 1,11,  3, 15,  5, 5, 5, 6]
};
mark('patch');
[0x04,0x05,0x06,0x14,0x24,0x34,0x44,0x54,0x33,0x43,0x53].forEach((reg,i)=>{
  emit(0xf5,...address('patch'+i)); dspA(reg);
});
emit(0x6f);

mark('fxPitch');
read(effect); emit(0x68,0); branch(0xf0,'finishFX');
emit(0x5d); call('pitch6'); ptrPlusY(effect);
set(fxTicks,2); emit(0x6f);
mark('finishFX'); dsp(0x5c,0x40); emit(0x6f);

mark('step');
copy(ticks,period); emit(0x8d,0);
read(song); emit(0x68,0xff); branch(0xd0,'notLoop');
copy(song,start); copy(song+1,start+1);
emit(0x8d,0); read(song);
mark('notLoop');
emit(0x68,0xfe); branch(0xd0,'melody');
set(ticks,0); emit(0x6f);
mark('melody');
for (let v=0;v<3;v++) {
  if(v) read(song);
  emit(0x68,0); branch(0xf0,'skip'+v);
  emit(0x5d); call('pitch'+v);
  emit(0x18,1<<v,kon);                     // OR dp,#bit for key-on
  mark('skip'+v);
}
read(song); emit(0x04,kon); save(kon);
ptrPlusY(song); emit(0x6f);
for(const v of [0,1,2,6]){
  mark('pitch'+v);
  emit(0xf5,...address('pitchLow')); dspA(v*16+2);
  emit(0xf5,...address('pitchHigh')); dspA(v*16+3);
  emit(0x6f);
}

// Eight independent voices, light stereo spread. Pitch units are 1/4096 of sample rate.
// Lead, bass, chime, kick, snare, hi-hat, pitch-bending effects, impact accent.
mark('settings');
[
  [36,31,0,0xae,0x75,0], [34,34,1,0x9f,0x54,0], [19,26,2,0xdf,0x37,0],
  [52,52,3,0x8f,0xe0,1024], [35,38,4,0x8f,0xe0,1320], [18,13,5,0x8f,0xe0,2048],
  [44,44,6,0x9f,0x57,0], [47,48,3,0x8f,0xe0,1200]
].forEach(([l,r,src,ad,sr,p],v)=>{
  [l,r,p&255,p>>8,src,ad,sr].forEach((value,i)=>emit(v*16+i,value));
});
mark('endSettings');
while(pc()%256) emit(0);
mark('directory');
for(let i=0;i<16;i++)emit(...address('sample'+i),...address('sample'+i));
const pitches = Array.from({length:97},(_,i)=>Math.min(16383,Math.round(4096*440/1000*2**((i+23-69)/12))));
mark('pitchLow'); emit(...pitches.map(p=>p&255));
mark('pitchHigh'); emit(...pitches.map(p=>p>>8));
mark('tempos'); emit(0,16,13,12,...Array(11).fill(0),15,11,14);
const cues = ['mute','menu','battle','victory','cursor','accept','jump','punch','heavy','special','hit','launch','shield','beep','fight','frost','ember','grove'];
patches.default.forEach((v,i)=>{
  mark('patch'+i);
  emit(...cues.map(c=>(patches[c]||patches.default)[i]));
});
mark('ptrLow'); emit(...cues.map(c=>'<'+c));
mark('ptrHigh'); emit(...cues.map(c=>'>'+c));
mark('mute'); emit(0xfe);

// Pattern language. Uppercase natural notes, lowercase sharps. Dot leaves the envelope ringing.
function note(n){
  if(n==='.')return 0;
  const name='CcDdEFfGgAaB'.indexOf(n[0]), v=1+name+12*(Number(n[1])-1);
  if(name<0 || !Number.isInteger(v) || v<1 || v>96) throw Error('Bad note '+n);
  return v;
}
const chord = { Em:['E2',3,7], C:['C2',4,7], G:['G2',4,7], D:['D2',4,7], B:['B1',4,7],
  Am:['A1',3,7], F:['F2',4,7], Dm:['D2',3,7], A:['A1',4,7], Bb:['a1',4,7],
  Bm:['B1',3,7], Fsm:['f2',3,7], Fs:['f2',4,7], E:['E2',4,7], Gm:['G2',3,7] };
const kick=8,snare=16,hat=32;
function bar(harmony,line,style,fill=false){
  const [base,third,fifth]=chord[harmony], root=note(base);
  const melody=line.split(' ').map(note);
  if(melody.length!==16)throw Error('Bad pattern '+line);
  const bass=style===1?[0,-1,-1,12,-1,-1,7,-1,0,-1,12,-1,-1,7,-1,12]:
    [0,-1,0,12,-1,7,0,-1,0,-1,12,0,-1,7,0,-1];
  const upper=[0,third,fifth,12,fifth,third,12,fifth];
  for(let i=0;i<16;i++){
    const arp= (style===1 ? (i%2===1 || i===14) : (i%4!==0)) ? root+24+upper[i%8]:0;
    const drums=(i%2===0 || (fill && i>11) ? hat:0) |
      ((style===1?[0,6,8,11]:[0,3,6,8,10,14]).includes(i)?kick:0) |
      (i===4 || i===12 || (fill && i>=13)?snare:0);
    emit(melody[i],bass[i]<0?0:root+bass[i],arp,drums);
  }
}
mark('menu');
bar('Em','B4 . . G4 . . E5 . . . D5 . B4 . G4 .',1);
bar('C', 'C5 . . . G4 . . E4 G4 . . . . . A4 .',1);
bar('G', 'B4 . . G4 . . D5 . . . B4 . G4 . A4 .',1);
bar('D', 'A4 . . . f4 . D4 . . . . . D4 E4 f4 .',1,true);
bar('Em','G4 . B4 . . . E5 . . . D5 B4 . . G4 .',1);
bar('C', 'C5 . . E5 . . G5 . . . E5 . . D5 C5 .',1);
bar('Am','E5 . . C5 . . A4 . C5 . . A4 . . E4 .',1);
bar('B', 'f4 . . . B4 . . . d5 . . . B4 . A4 .',1,true);
bar('C', 'G4 . . C5 . . E5 . . . . D5 E5 . G5 .',1);
bar('D', 'f5 . . . A4 . . D5 . . . . A4 . B4 .',1);
bar('Em','G4 . . B4 . . E5 . G5 . . f5 . . D5 .',1);
bar('Em','E5 . . . . . B4 . . . . . E4 G4 A4 B4',1,true);
bar('C', 'C5 . . G4 . E4 . G4 . . C5 . . . E5 .',1);
bar('G', 'D5 . . . B4 . . G4 . . . . G4 . B4 .',1);
bar('Am','C5 . . E5 . . A5 . . . G5 . . E5 C5 .',1);
bar('B', 'B4 . . f4 . . B4 . d5 . . . f5 . d5 .',1,true);
emit(0xff);
mark('battle');
bar('Dm','D4 . D5 . . A4 . F4 . . G4 A4 . . F4 .',2);
bar('Bb','D4 . D5 . . a4 . A4 . . F4 . . D4 F4 .',2);
bar('F', 'C5 . . A4 . C5 . . F5 . . C5 . A4 C5 .',2);
bar('C', 'E5 . . D5 C5 . . G4 . . E4 . G4 . A4 .',2,true);
bar('Dm','D4 . D5 . . A4 . F4 . . G4 A4 . . D5 .',2);
bar('Bb','F5 . . D5 . a4 . F4 . . D5 . . F5 . .',2);
bar('G', 'G5 . . D5 . B4 . D5 . . G4 . A4 . B4 .',2);
bar('A', 'E5 . . c5 . A4 . E4 A4 . . c5 . . E5 .',2,true);
bar('Bb','F5 . . . D5 . F5 . . . a5 . A5 . G5 .',2);
bar('C', 'E5 . . . G5 . E5 . . . C5 . . G4 E4 .',2);
bar('Dm','A4 . D5 . F5 . . D5 . . A4 . D5 . F5 .',2);
bar('Dm','A5 . . . A5 . G5 . . F5 . E5 . D5 C5 .',2,true);
bar('Bb','D5 . . F4 . . a4 . . . D5 . . F5 . .',2);
bar('F', 'A5 . . F5 . . C5 . . A4 . . C5 . A4 .',2);
bar('C', 'G4 . G5 . E5 . . C5 . G4 . E4 G4 . C5 .',2);
bar('A', 'c5 . . A4 . . E4 . A4 . c5 . E5 . A5 .',2,true);
emit(0xff);
mark('victory');
bar('D', 'D4 . f4 . A4 . D5 . . . f5 . E5 . D5 .',2);
bar('G', 'B4 . . D5 . . G5 . . . . . . . . .',1);
emit(0xfe);

// Each stage has its own time feel. Dots in the bass/arp patterns are rests.
// Letters R, T, F, O, H and P are the root, third, fifth, octave, high third and high fifth.
function stageBar(harmony,melody,bass,counter,beat,fill=false){
  const [base,third,fifth]=chord[harmony], root=note(base);
  const intervals={R:0,T:third,F:fifth,O:12,H:12+third,P:12+fifth};
  const part=(s,octave)=>[...s.replaceAll(' ','')].map(n=>n==='.'?0:root+octave+intervals[n]);
  const lead=melody.trim().split(/\s+/).map(note), low=part(bass,0), high=part(counter,24);
  const drums=[...beat.replaceAll(' ','')].map(n=>({K:kick|hat,k:kick,S:snare|hat,s:snare,h:hat,'.':0})[n]);
  if([low,high,drums].some(row=>row.length!==lead.length))throw Error('Meter mismatch '+melody);
  for(let i=0;i<lead.length;i++){
    const accent=fill && i>=lead.length-3 ? snare:0;
    emit(lead[i],low[i],high[i],drums[i]|accent);
  }
}

// Frost Peak. A bell call over a rolling octave pulse, B minor, 125 bpm.
mark('frost');
function ice(c,m,turn=false){
  stageBar(c,m,'R... O.F. R..O ..F.','.F.O .H.F .T.O .F.T','K.hh S.h. K.kh S.h.',turn);
}
ice('Bm','f5 . . D5 . . B4 . A4 . . B4 . . . .');
ice('G', 'G4 . B4 . . D5 . . G5 . . f5 . D5 . .');
ice('D', 'A4 . . D5 . . f5 . E5 . . D5 . . . .');
ice('A', 'c5 . E5 . . A4 . . B4 . . c5 D5 . E5 .',true);
ice('Bm','f5 . . D5 . . B4 . A4 . . B4 . . D5 .');
ice('G', 'G5 . . . f5 . . E5 . D5 . . B4 . D5 .');
ice('Em','B4 . . G4 . . E4 . G4 . B4 . E5 . . .');
ice('Fs','f5 . . . c5 . . . a4 . . c5 . E5 . .',true);
ice('D', 'D5 . f5 . . A5 . . f5 . E5 . . D5 . .');
ice('A', 'E5 . . . . c5 . A4 . . E4 . A4 . c5 .');
ice('Bm','D5 . f5 . . B5 . . A5 . . f5 . E5 D5 .');
ice('Fsm','c5 . . . A4 . . f4 . . A4 . . c5 . .',true);
ice('G', 'B4 . D5 . . G5 . . . . . D5 . . B4 .');
ice('Em','E5 . . . D5 . . B4 . G4 . . E4 . . .');
ice('A', 'A4 . . B4 . c5 . . E5 . . f5 . E5 . .');
ice('Fs','c5 . . . a4 . . c5 . . f5 . . E5 D5 .',true);
emit(0xff);

// Ember Core. Galloping picked bass, overdriven pulse, E with a Phrygian flat second.
mark('ember');
function fire(c,m,turn=false){
  stageBar(c,m,'R.RR R.RR O.FF R.RF','..F. .O.. ..F. .T.O','Khkk S.hk Khkk S.hh',turn);
}
fire('Em','E4 . E4 G4 . . B4 . . E5 . . D5 B4 . .');
fire('F', 'F4 . F4 A4 . . C5 . . F5 . . E5 C5 . .');
fire('Em','E4 . E4 G4 . . B4 . . E5 . . G5 E5 . .');
fire('D', 'f5 . . D5 . . A4 . D5 . . A4 . G4 f4 .',true);
fire('Em','E4 . E4 G4 . . B4 . . E5 . . D5 B4 . .');
fire('F', 'F4 . F4 A4 . . C5 . . F5 . . A5 F5 . .');
fire('C', 'G5 . . E5 . . C5 . G4 . C5 . . E5 . .');
fire('B', 'd5 . . . B4 . . f4 B4 . B4 . d5 . f5 .',true);
fire('Am','E5 . . . C5 . . A4 . . C5 D5 E5 . . .');
fire('C', 'G5 . . E5 . C5 . . . G4 . . B4 C5 . .');
fire('D', 'A4 . A4 D5 . . f5 . . A5 . . f5 . D5 .');
fire('Em','B4 . . . E5 . . G5 . E5 . . D5 B4 . .',true);
fire('C', 'C5 . C5 E5 . . G5 . . E5 . . D5 C5 . .');
fire('D', 'D5 . D5 f5 . . A5 . . f5 . . E5 D5 . .');
fire('F', 'A5 . . F5 . . C5 . A4 . . F4 . . F5 .');
fire('B', 'f5 . . d5 . . B4 . f4 . B4 . d5 . f5 .',true);
emit(0xff);

// Moon Grove. A pipe dances against a glass pluck and a wooden rim in 6/8.
mark('grove');
function wood(c,m,turn=false){
  stageBar(c,m,'R.. F.. O.. F.T','.TF .OF .TH .FO','K.h k.h S.h k.h',turn);
}
wood('Am','A4 . C5 E5 . . D5 . C5 B4 . .');
wood('G', 'G4 . B4 D5 . . B4 . . G4 A4 B4');
wood('F', 'C5 . . A4 . F4 A4 . . C5 . .');
wood('E', 'B4 . . g4 . . E4 . . E4 g4 B4',true);
wood('Am','A4 . C5 E5 . . D5 . C5 B4 . .');
wood('G', 'G4 . B4 D5 . . G5 . . D5 . .');
wood('Dm','F5 . E5 D5 . . A4 . C5 D5 . .');
wood('E', 'E5 . . . . . B4 . . g4 B4 E5',true);
wood('C', 'G5 . . E5 . C5 G4 . . E5 . .');
wood('G', 'D5 . . B4 . G4 D4 . . G4 A4 B4');
wood('Am','C5 . . E5 . A5 G5 . E5 C5 . .');
wood('Em','B4 . . G4 . . E4 . G4 B4 . .',true);
wood('F', 'A4 . . C5 . F5 E5 . . C5 . .');
wood('C', 'G4 . C5 E5 . . G5 . . E5 . .');
wood('G', 'D5 . G5 B5 . . A5 . G5 D5 . .');
wood('E', 'E5 . . . . . E5 . D5 B4 . .',true);
wood('Am','A4 . C5 E5 . . A5 . E5 C5 . .');
wood('C', 'G4 . C5 E5 . . G5 . E5 C5 . .');
wood('Dm','F4 . A4 D5 . . F5 . E5 D5 . .');
wood('Am','C5 . . A4 . . E4 . . C5 B4 A4',true);
wood('F', 'A4 . . F5 . . C5 . . A4 . .');
wood('G', 'B4 . . G5 . . D5 . . B4 . .');
wood('E', 'g4 . B4 E5 . . B4 . E5 g5 . .');
wood('E', 'B5 . . g5 . . E5 . D5 B4 g4 E4',true);
emit(0xff);

// Sound effects. Each pitch lasts 16 ms. Optional one-shot impact runs on voice seven.
function fx(name,src,level,accent,notes){
  mark(name);
  emit(src,level,accent||3,accent?192:64,...notes.map(n=>typeof n==='number'?n:note(n)),0);
}
fx('cursor',2,45,0,['E5','E5','B5','B5']);
fx('accept',0,48,0,['G4','G4','B4','B4','D5','D5','G5','G5']);
fx('jump',6,35,0,[31,35,39,42,45,48,50,52,54,55,56,57]);
fx('punch',7,41,0,[63,53,43,33,23,14]);
fx('heavy',7,51,3,[47,48,40,35,31,26,23,19,15,12]);
fx('special',6,47,0,[30,33,40,45,51,56,63,46,54,59,65,57,51,47,42,37]);
fx('hit',7,52,4,[53,43,30,17,14,9]);
fx('launch',0,53,3,[56,58,60,61,60,59,57,54,51,48,45,42,38,34,30,26,22,18,14,10]);
fx('shield',2,53,0,[68,67,65,61,68,67,65,61]);
fx('beep',6,50,0,['E5','E5','E5','E5','E5']);
fx('fight',0,56,4,['E4','G4','B4','E5','G5','B5','B5','B5']);

// Filter-zero BRR, 16 samples/block. Synthesized percussion uses a fixed random seed.
let seed=1217;
function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;}
function sample(index,blocks,fn){
  mark('sample'+index);
  for(let b=0;b<blocks;b++){
    const s=Array.from({length:16},(_,i)=>fn(b*16+i));
    const shift=Math.max(0,Math.min(12,Math.ceil(Math.log2(Math.max(...s.map(Math.abs))*4096))));
    const nib=s.map(v=>Math.max(-8,Math.min(7,Math.round(v*28672/(1<<shift))))&15);
    emit(shift*16+(b===blocks-1?(blocks===2?3:1):0));
    for(let i=0;i<16;i+=2)emit(nib[i]*16+nib[i+1]);
  }
}
const sin=(i,h=1)=>Math.sin(Math.PI*i*h/16);
sample(0,2,i=>.62*sin(i)+.29*sin(i,2)+.18*sin(i,3)+.12*sin(i,5));
sample(1,2,i=>.87*sin(i)+.19*sin(i,3)+.11*sin(i,5));
sample(2,2,i=>.73*sin(i)+.20*sin(i,3)-.12*sin(i,6));
sample(3,68,i=>Math.exp(-i/280)*Math.sin(i*.040+13*(1-Math.exp(-i/80)))+.19*noise()*Math.exp(-i/20));
sample(4,55,i=>Math.exp(-i/255)*.88*noise()+.41*Math.exp(-i/180)*Math.sin(.118*i));
let prev=0;
sample(5,35,i=>{const n=noise(),r=n-prev;prev=n;return .58*r*Math.exp(-i/115);});
sample(6,2,i=>.65*sin(i)+.2*sin(i,3)+.11*sin(i,5));
sample(7,2,i=>noise());
// Frost bell, overdriven pulse, pipe, glass pluck, picked bass.
sample(8,2,i=>.72*sin(i)+.14*sin(i,2)+.18*sin(i,5)+.07*sin(i,8));
sample(9,2,i=>Math.tanh(2.2*sin(i)+.9*sin(i,2)+.6*sin(i,3))*.75);
sample(10,2,i=>.86*sin(i)+.18*sin(i,2)-.08*sin(i,4));
sample(11,2,i=>.61*sin(i)-.23*sin(i,2)+.13*sin(i,4)+.09*sin(i,7));
sample(12,2,i=>.68*sin(i)+.32*sin(i,2)+.23*sin(i,3)+.17*sin(i,4));
// Three one-shot variants. All percussion is synthesized here, including noise.
sample(13,50,i=>Math.exp(-i/145)*(.42*Math.sin(1.43*i)+.23*Math.sin(2.28*i)+.34*noise()));
sample(14,60,i=>Math.exp(-i/265)*Math.tanh(1.5*Math.sin(.033*i+19*(1-Math.exp(-i/70))))+.28*noise()*Math.exp(-i/25));
sample(15,48,i=>Math.exp(-i/171)*(.59*Math.sin(.308*i)+.35*Math.sin(.706*i))+.6*noise()*Math.exp(-i/90));

for(const [offset,key] of refs){
  const name=key.slice(1),value=labels.get(name);
  if(value===undefined)throw Error('Label missing '+key);
  const delta=value-(offset+0x201);
  if(key[0]==='~' && (delta< -128 || delta>127))throw Error('Short branch overflow '+name);
  data[offset]=({'<':value,'>':value>>8,'~':delta,'#':labels.get('endSettings')-value})[key[0]]&255;
}
if(data.length>10350)throw Error('Audio budget exceeded');
fs.writeFileSync(path.resolve(__dirname,'../assets/audio.bin'),Buffer.from(data));
console.log('SPC700 image: '+data.length+' bytes');
