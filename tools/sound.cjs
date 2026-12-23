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
const beat=13, backbeat=14, normalPeriod=15, echoWait=16;
const delay=17, phase=18, wave=19;
const leadNotes=new Set();
emit(0x20,0xcd,0xef,0xbd);                 // CLRP, MOV X,#$ef, MOV SP,X
dsp(0x6c,0x60);                            // mute, disable echo writes
for (const reg of [0x2c,0x3c,0x2d,0x3d,0x4d,0x5c,0x6d,0x7d]) dsp(reg,0);
dsp(0x5d,'>directory');
dsp(0x0c,118); dsp(0x1c,118);
// A 144 ms stereo echo on lead and accompaniment only. First overwrite the
// entire $8000..$c7ff delay line with feedback and return levels at zero.
dsp(0x0d,0); dsp(0x6d,0x80); dsp(0x7d,9); dsp(0x4d,5);
[88,31,8,0,0,0,0,0].forEach((value,i)=>dsp(0x0f+16*i,value));
emit(0xcd,0x00);
mark('setup');                              // table of DSP register/value pairs
emit(0xf5,...address('settings')); save(0xf2); emit(0x3d);
emit(0xf5,...address('settings')); save(0xf3); emit(0x3d,0xc8,'#settings'); branch(0xd0,'setup');
for (const d of [ticks,fxTicks,last,kon]) set(d,0);
set(normalPeriod,12); set(echoWait,21); set(delay,0);
dsp(0x6c,0);
set(0xfa,64); set(0xf1,0x31);              // one timer tick every 8 ms, clear input latches
set(0xf4,0);

mark('poll');
load(0xf4); emit(0x64,last); branch(0xd0,'command');
jump('clock');
mark('command');
save(last); save(0xf4);                    // acknowledge the command, including bit 7
emit(0x28,0x7f,0x5d);                       // mask strobe and transfer to X
// Change speed on the next step, preserving the phrase and the 16 ms SFX clock.
emit(0x68,18); branch(0xd0,'selectCue');
copy(period,normalPeriod); emit(0x8b,period); jump('clock');
mark('selectCue');
emit(0x68,25); branch(0xb0,'clock');
emit(0x68,15); branch(0xb0,'playMusic');
emit(0x68,4); branch(0xb0,'playfx');
mark('playMusic');
call('patch');
emit(0xf5,...address('tempos')); save(period); save(normalPeriod);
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
call('expression');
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

// A small vibrato develops on held lead notes after the first 120 ms.
// Read the pitch word from a 24-tick sine wave, about 5.2 Hz.
mark('expression');
load(echoWait); branch(0xf0,'vibrato');
emit(0x8b,echoWait); branch(0xd0,'vibrato');
dsp(0x0d,31); dsp(0x2c,13); dsp(0x3c,28);
mark('vibrato');
load(delay); branch(0xf0,'exprDone');
emit(0x68,1); branch(0xf0,'modulate');
emit(0x8b,delay); emit(0x6f);
mark('modulate');
emit(0xeb,phase); read(wave); dspA(0x02); read(wave); dspA(0x03);
emit(0xad,48); branch(0xd0,'savePhase');
emit(0x8d,0);
mark('savePhase'); emit(0xcb,phase);
mark('exprDone'); emit(0x6f);

// Changing the score also changes lead, envelope, bass, counterpoint and percussion.
// Effects always use their own two voices, including during a music transition.
const patches = {
  // Lead, ADSR, bass, harmony, kick, snare, cymbal and three pitch MSBs.
  default: [22,0xbf,0x76,23,11,16,17,18,4,5,8],
  menu:    [28,0xaf,0x53,23,24,16,17,18,4,5,8],
  battle:  [22,0xaf,0x77,23,24,16,17,18,4,5,8],
  frost:   [25,0xcf,0x95,12,11,16,17,18,4,5,8],
  ember:   [26,0xbf,0x76,23,24,16,21,18,4,5,8],
  grove:   [27,0xaf,0x77,12, 8,16,17,18,4,5,8],
  invict:  [22,0xbf,0x8f,24,25,16,17,18,4,5,8],
  neon:    [29,0xcf,0x55,23, 9,16,21,18,4,5,8],
  tide:    [30,0xaf,0x93,12,25,16,17,18,4,5,8],
  dune:    [31,0xbf,0x75,23,27,16,17,18,4,5,8],
  gear:    [32,0xdf,0x55,23,24,16,21,18,4,5,8],
  star:    [33,0xaf,0x78,12,11,16,17,18,4,5,8]
};
mark('patch');
[0x04,0x05,0x06,0x14,0x24,0x34,0x44,0x54,0x33,0x43,0x53].forEach((reg,i)=>{
  emit(0xf5,...address('patch'+i)); dspA(reg);
  if(reg===0x44) save(backbeat);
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
// Bits 3..5 trigger drums. Bits 0..1 choose the snare or two tom
// tunings. Bit 2 opens the cymbal. Avoid disturbing ringing hits on rests.
read(song); save(beat);
emit(0x28,16); branch(0xf0,'cymbal');
load(beat); emit(0x28,3,0x5d); branch(0xf0,'snare');
dsp(0x44,20); branch(0x2f,'drumPitch');
mark('snare'); load(backbeat); dspA(0x44);
mark('drumPitch'); emit(0xf5,...address('drumPitchTable')); dspA(0x43);
mark('cymbal'); load(beat); emit(0x28,32); branch(0xf0,'trigger');
load(beat); emit(0x28,4); branch(0xf0,'closed');
dsp(0x54,19); branch(0x2f,'trigger');
mark('closed'); dsp(0x54,18);
mark('trigger'); load(beat); emit(0x28,0x38,0x04,kon); save(kon);
ptrPlusY(song); emit(0x6f);
for(const v of [0,1,2,6]){
  mark('pitch'+v);
  if(v===0){
    emit(0xf5,...address('waveLow')); save(wave);
    emit(0xf5,...address('waveHigh')); save(wave+1);
    set(phase,0); set(delay,15);
  }
  emit(0xf5,...address('pitchLow')); dspA(v*16+2);
  emit(0xf5,...address('pitchHigh')); dspA(v*16+3);
  emit(0x6f);
}

// Eight independent voices, light stereo spread. Pitch units are 1/4096 of sample rate.
// Lead, bass, chime, kick, snare, hi-hat, pitch-bending effects, impact accent.
mark('settings');
[
  [27,20,22,0xbf,0x76,0], [25,25,23,0xcf,0x55,0], [12,20,11,0xdf,0x37,0],
  [32,32,16,0x8f,0xe0,1049], [25,28,17,0x8f,0xe0,1311], [13,10,18,0x8f,0xe0,2097],
  [36,36,6,0x9f,0x57,0], [33,34,3,0x8f,0xe0,1200]
].forEach(([l,r,src,ad,sr,p],v)=>{
  [l,r,p&255,p>>8,src,ad,sr].forEach((value,i)=>emit(v*16+i,value));
});
mark('endSettings');
while(pc()%256) emit(0);
mark('directory');
for(let i=0;i<34;i++)emit(...address('sample'+i),...address('sample'+i));
const pitches = Array.from({length:97},(_,i)=>Math.min(16383,Math.round(4096*440/1000*2**((i+23-69)/12))));
mark('pitchLow'); emit(...pitches.map(p=>p&255));
mark('pitchHigh'); emit(...pitches.map(p=>p>>8));
mark('drumPitchTable'); emit(5,7,5,4);
mark('tempos'); emit(0,11,12,11,...Array(11).fill(0),13,10,12,0,10,11,11,13,12,12);
// Command 18 adjusts the current tempo before cue lookup. Its unused slot aliases mute.
const cues = ['mute','menu','battle','victory','cursor','accept','jump','punch','heavy','special','hit','launch','shield','beep','fight','frost','ember','grove','mute','invict',
  'neon','tide','dune','gear','star'];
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
  Bm:['B1',3,7], Fsm:['f2',3,7], Fs:['f2',4,7], E:['E2',4,7], Gm:['G2',3,7],
  Cs:['c2',4,7], Cm:['C2',3,7], Ab:['g1',4,7], Eb:['d2',4,7], Fm:['F2',3,7] };
// The fourth byte of each step packs percussion triggers and kit choices.
// x = kick + crash, C = crash, H/t/T = high/middle/low tom, S = snare + hat.
const hits={'.':0,k:8,K:40,h:32,s:16,S:48,x:44,C:36,H:17,t:18,T:19};
const parseBeat=s=>[...s.replaceAll(' ','')].map(c=>hits[c]);
const grooves={
  // Bass, accompaniment, drums. Each pair alternates with the bar.
  battle:[
    ['R.RR .FO. R..R O.F.','R..R ..F. O.R. ..F.','K.hk S.K. K.hK S.h.'],
    ['R..O R.RF .O.R R.FO','R..O ..R. .F.R ..O.','K.hK S.h. kKh. S.Kh']
  ],
  frost:[
    ['R.O. R..F O.R. .FO.','.TF.O.F. .TH.O.F.','K.hh S.hK K.hh S.kh'],
    ['R..O .R.F O..R ..FO','.FO.H.O. .FT.F.O.','K.h. S.Kh h.kh S.K.']
  ],
  ember:[
    ['R.RR R.RR O.RF R.FF','R.RR ..R. O.RR ..F.','K.kk S.hk K.kk S.hh'],
    ['R.RR O.R. R..F RR.O','R.RR ..F. R..R .O.F','K.kk S.K. K.hk Sk.h']
  ],
  grove:[
    ['R.. FR. O.R F.T','.TF .OF .TH .FO','K.h k.h S.h khh'],
    ['R.F OR. R.. .FO','.FT .OH .FO .TF','Khk h.h S.h .Kh']
  ],
  neon:[
    ['R.O. R.FO R.O. R.F.','.T.F .O.H .O.F .O.H','K.h. Skh. K.h. Skh.'],
    ['R.O. R.OF .O.R R..O','.F.H .O.F .P.H .O.F','K.hK S.h. K.kh S.Kh']
  ],
  tide:[
    ['R.. O.F R.. .FO','.TF O.H .FO H.F','K.. hhK S.h .kH'],
    ['R.. F.R O.R F.O','.HF T.F .TO P.O','K.h .H. Skh k.h']
  ],
  dune:[
    ['R..R .F.. OR.. F.R.','R.F. ..O. T..F .O.T','K.k. s.H. Kh.t S..T'],
    ['R.F. .OR. R.F. O..F','O..F .T.F ..O. F.T.','K.Hk S..t .K.h S.T.']
  ],
  gear:[
    ['R.RF R.RO R.FR .O','R..F .R.F O..R .F','K.hk S.h. K.hK S.'],
    ['R..R O..F R.R. FO','O.F. R.FR R..O .F','K.K. S.kh K.kh SH']
  ],
  star:[
    ['R..F O..R .FO. R..F','R.TF O.H. P.HO F.T.','K.h. S.K. k.Kh S.hk'],
    ['R.O. F.R. O..F .R.O','O..H .O.F T.F. O.HP','K.kh S.h. K.hk S.K.']
  ]
};
const lowBreak=['R... ..O. R..F ....','R... T... F... .OT.','K... h.k. S... h.k.'];
const buildUp=['R.R. O..F R.RO R.FO','R..F .T.O .H.F .O.P','K.h. S.kh K.hk S.hh'];
const finale=['R.RO .FR. R.RO .FRF','O..F .T.F O.F. .THF','K.hk S.Kh K.hk S.Kh'];
const nightBreak=['R.. ... F.. .TO','R.. .TF O.. .FT','K.. t.. S.. .hT'];
const nightRun=['R.R ORF R.R OFO','O.T .FO H.O .TF','Khk hkh Shk hkh'];
const fills=['sHtt','s.ss HHtT','H.tT','ssHHTT.k'];
const nightFills=['Htt','ssHtT.','htT','sHHttT'];
function score(name,lines){
  mark(name);
  const six=name==='grove'||name==='tide', width=six?12:name==='gear'?14:16;
  const bars=name==='victory'?2:32;
  if(lines.length!==bars) throw Error('Bar count '+name);
  lines.forEach(([harmony,melody],bar)=>{
    const [base,third,fifth]=chord[harmony], root=note(base);
    const interval={R:0,T:third,F:fifth,O:12,H:12+third,P:12+fifth};
    const part=(s,offset)=>[...s.replaceAll(' ','')].map(n=>n==='.'?0:root+offset+interval[n]);
    const lead=melody.trim().split(/\s+/).map(note);
    for(const n of lead) if(n) leadNotes.add(n);
    let groove=grooves[name]?.[bar%2];
    // Pull back to half-time, then bring back the full kit in four-bar stages.
    if(name==='gear'){
      if(bar>=16 && bar<20) groove=['R... F... O..R ..','T... .O.. F..T ..','K..H ..t. S..H T.'];
      if(bar>=20 && bar%2===0) groove=['R.RR R.RO R.FR FO','R.R. F.T. O.FO .H','K.kh S.hk K.kh Sk'];
    } else {
      if(bar>=16 && bar<20) groove=six?nightBreak:lowBreak;
      if(bar>=20 && bar<24) groove=six?nightRun:buildUp;
      if(bar>=24 && bar%2===0) groove=six?nightRun:finale;
    }
    if(name==='victory') groove=bar===0?
      ['R.R. F.O. R..O ..F.','R.T. F.O. ..H. F.T.','x.H. t.T. K.h. ssHt']:
      ['R... ..O. .... ....','T... ..H. .... ....','K... ..x. .... ....'];
    const [bass,counter,beat]=groove;
    const low=part(bass,0), high=part(counter,['battle','ember','gear'].includes(name)?12:24);
    const drums=parseBeat(beat);
    if([lead,low,high,drums].some(row=>row.length!==width||row.some(n=>!Number.isInteger(n))))
      throw Error('Bad pattern '+name+' bar '+(bar+1));
    if(bar%4===0) drums[0]=hits.x;
    if(bar%4===3){
      const fill=parseBeat((six?nightFills:fills)[(bar>>2)%4]);
      drums.splice(width-fill.length,fill.length,...fill);
    }
    // Let the last fill speak before the main riff returns.
    if(bar===31) for(let i=width-3;i<width;i++) low[i]=high[i]=0;
    for(let i=0;i<width;i++) emit(lead[i],low[i],high[i],drums[i]);
  });
  emit(name==='victory'?0xfe:0xff);
}

// Title. Riot Engine in G minor, 24 bars at 170 BPM. The studio G becomes a
// low G5 power chord. The opening 3+3+2 call returns an octave up at the end.
mark('menu');
{
  const parse=s=>s.trim().split(/\s+/);
  const titleHits={...hits,X:hits.x|hits.T,b:hits.k|hits.s,B:hits.K|hits.s};
  let bars=0;
  // The riff is shared by the picked bass and the guitar a register above.
  // A dash mutes the guitar on a passing bass note. A plus raises the guitar.
  function bar(lead,riff,kit){
    const top=parse(lead).map(note), bottom=parse(riff);
    const drums=[...kit.replaceAll(' ','')].map(c=>titleHits[c]);
    if([top,bottom,drums].some(row=>row.length!==16))throw Error('Title meter at bar '+(bars+1));
    for(let i=0;i<16;i++){
      const token=bottom[i], root=note(token.slice(0,2));
      const guitar=(!root||token.endsWith('-'))?0:root+(token.endsWith('+')?24:12);
      if(top[i])leadNotes.add(top[i]);
      emit(top[i],root,guitar,drums[i]);
    }
    bars++;
  }

  // Hard downbeats and muted answers. G, F, Eb, D.
  const motor='G1 . G1 G1   . G1 G1 .   G1+ . G1 G1   . F2 . D2';
  const pistons='X.kk S.K. K.kk S.kh';
  const call='G4 . . G4   . . a4 .   D5 . . C5   . a4 . G4';
  bar(call,motor,pistons);
  bar('F4 . . F4   . . A4 .   C5 . . A4   . . . .',
      'F1 . F1 F1   . F1 F1 .   F1+ . F1 .   F1 C2- F1 F1','K.kk S.Kh K.k. S.kk');
  bar('G4 . . G4   . . a4 .   d5 . . D5   . a4 . G4',
      'd2 . d2 d2   . d2 d2 .   d2 . d2 d2   . a1 . C2','x.kk S.K. K.kk S.kh');
  bar('A4 . . .   f4 . D4 .   A4 . C5 .   . . . .',
      'D2 . D2 .   D2 . D2 D2   D2+ . C2 .   D2 . . .','K.kh S.kk K.h. sHtT');

  bar(call,motor,pistons);
  bar('F4 . . F4   . . A4 .   C5 . D5 .   F5 . . .',
      'F1 . F1 F1   . F1 F1 .   F1+ . C2 .   F2 . F1 F1','K.kk S.Kh K.h. B.kk');
  bar('d5 . D5 C5   . G4 . .   d5 . . D5   C5 . a4 .',
      'C2 . C2 C2   . G1- C2 .   d2 . d2 d2   . C2 . a1','x.kk S.K. x.kk S.kh');
  bar('A4 . . f4   . A4 . D5   . . . .   . . . .',
      'D2 . . D2   . A1 . D2+   . . . .   . . . .','K.hK Sh.x ssHH ttTT');

  // Wider sustained chorus, climbing into a descending tom fill.
  bar('G5 . . .   . F5 . d5   . . D5 .   a4 . . .',
      'd2 . . a1-   d2 . d2 .   d2+ . . a1-   d2 . a1 .','x.h. S.kk K.h. S.kh');
  bar('F5 . . .   . D5 . a4   . . C5 .   D5 . . .',
      'a1 . . F2-   a1 . a1 .   a1+ . . F2-   a1 F2- a1 .','K.hk S.h. x.hk S.k.');
  bar('C5 . . F5   . . A5 .   . . G5 F5   . C5 . .',
      'F1 . F1 F1   . C2- F1 .   F1+ . F1 .   F1 . F2 F2','x.kk S.K. K.hk S.kk');
  bar('D5 . . .   a4 . . G4   . . . .   . . . .',
      'G1 . G1 .   G1 . . G1+   . G1- . G1-   . . . .','K.kh S.hx .k.k HttT');

  // Half-time breakdown. A low G pedal against Ab, then a staggered build.
  bar('G4 . . .   . . . .   . . . .   G4 . . .',
      'G1 . . .   . G1 G1 .   . . . .   G1 . G1 .','X... .kk. S.h. K.k.');
  bar('g4 . . .   . . G4 .   . . . .   . . . .',
      'g1 . . .   . . G1 .   . . G1 G1   . . F1 .','x... ..K. S.kk ..K.');
  bar('C4 . . .   d4 . . .   G4 . . .   a4 . . .',
      'C2 . C2 .   . C2 . C2   d2 . d2 .   . d2 . d2','K.k. hk.k S.k. hk.k');
  bar('D5 . . C5   . A4 . f4   D4 . . .   . . . .',
      'D2 . D2 D2   . D2 . D2   D2 . . .   . . . .','K.kk sKsk B.HH ttT.');

  // Full kit reprise. The upper guitar answers the lead before the turnaround.
  bar(call,motor,pistons);
  bar('F4 . . F4   . . A4 .   C5 . . D5   . F5 . .',
      'F1 . F1 F1   . F1 F1 .   F1+ . F1 F1   . F1+ . C2','K.kk S.K. x.kk S.Kh');
  bar('G5 . . d5   . . C5 .   G4 . C5 .   d5 . . .',
      'C2 . C2 C2   . C2 C2 .   C2+ . C2 .   C2 . C2 C2','x.kk S.K. K.kh S.kk');
  bar('F5 . . d5   . D5 . C5   D5 . . .   . . . .',
      'd2 . d2 .   d2 . d2 d2   D2 . . A1-   D2 . . .','K.kh S.kk x..k sHtT');
  bar('G5 . . G5   . . a5 .   D5 . . C5   . a4 . G4',motor,pistons);
  bar('G5 . . F5   . . d5 .   D5 . . C5   . a4 . G4',
      'd2 . d2 d2   . d2 d2 .   d2+ . d2 d2   . d2 . a1','x.kk S.K. K.kk S.Kh');
  bar('A4 . C5 .   F5 . . A5   . G5 . F5   C5 . D5 .',
      'F1 . F1 .   F1 . F1 F1   F1+ . F1 F1   . F1+ F1 F1','K.kh S.kk x.kk S.Kk');
  bar('D5 . . A4   . D5 . f5   . . . .   . . . .',
      'D2 . . D2   . A1 . D2+   D2 . . .   . . . .','K.hK S.kh BssH ttT.');
  if(bars!==24)throw Error('Riot Engine needs 24 bars');
  emit(0xff);
}

// Sky Dock. Full Throttle, D minor.
score('battle',[
  ['Dm',  'D5 . . A4 . D5 . F5 E5 . D5 . . A4 C5 .'],
  ['Dm',  'D5 . . A4 . D5 . F5 G5 . . F5 E5 . C5 .'],
  ['Bb',  'D5 . . F4 . a4 . D5 C5 . a4 . A4 . F4 .'],
  ['C',   'G4 . G4 C5 . . E5 . G5 . . E5 D5 C5 . .'],
  ['Dm',  'D5 . . A4 . D5 . F5 E5 . D5 . . A4 C5 .'],
  ['F',   'F5 . . C5 . F5 . A5 G5 . . F5 . C5 A4 .'],
  ['Gm',  'a4 . . D5 G5 . . D5 a4 . C5 . D5 . F5 .'],
  ['A',   'E5 . . . c5 . A4 . . E4 A4 c5 E5 . . .'],

  ['Dm',  'D4 . D5 . . A4 . F4 . . G4 A4 . . F4 .'],
  ['Bb',  'D4 . D5 . . a4 . A4 . . F4 . . D4 F4 .'],
  ['F',   'C5 . . A4 . C5 . . F5 . . C5 . A4 C5 .'],
  ['C',   'E5 . . D5 C5 . . G4 . . E4 . G4 . A4 .'],
  ['Dm',  'D4 . D5 . . A4 . F4 . . G4 A4 . . D5 .'],
  ['Bb',  'F5 . . D5 . a4 . F4 . . D5 . . F5 . .'],
  ['G',   'G5 . . D5 . B4 . D5 . . G4 . A4 . B4 .'],
  ['A',   'E5 . . c5 . A4 . E4 A4 . . c5 . . E5 .'],

  ['Gm',  'G4 . . . . . A4 . a4 . . . . A4 G4 .'],
  ['Dm',  'F4 . . . . . E4 . D4 . . . . . A3 .'],
  ['Bb',  'D4 . . . . F4 . . a4 . . . . A4 . .'],
  ['A',   'E4 . . . . . A4 . c5 . . . A4 . E4 .'],
  ['Bb',  'F4 . a4 . D5 . . F5 . D5 . . C5 . a4 .'],
  ['C',   'G4 . C5 . E5 . . G5 . E5 . . D5 . C5 .'],
  ['Dm',  'A4 . D5 . F5 . G5 . A5 . . G5 F5 . E5 .'],
  ['A',   'E5 . E5 . c5 . A4 . c5 E5 . . . . . .'],

  ['Bb',  'F5 . . . D5 . F5 . . . a5 . A5 . G5 .'],
  ['C',   'E5 . . . G5 . E5 . . . C5 . . G4 E4 .'],
  ['Dm',  'A4 . D5 . F5 . . D5 . . A4 . D5 . F5 .'],
  ['Dm',  'A5 . . . A5 . G5 . . F5 . E5 . D5 C5 .'],
  ['Bb',  'D5 . . F4 . . a4 . . . D5 . . F5 . .'],
  ['F',   'A5 . . F5 . . C5 . . A4 . . C5 . A4 .'],
  ['C',   'G4 . G5 . E5 . . C5 . G4 . E4 G4 . C5 .'],
  ['A',   'c5 . . A4 . . E4 . A4 . c5 . E5 . A5 .'],
]);

// Frost Peak. Avalanche, B minor.
score('frost',[
  ['Bm',  'B4 . f5 . . E5 D5 . B4 . . f4 . B4 D5 .'],
  ['Bm',  'f5 . . E5 D5 . B4 . c5 . D5 . . . . .'],
  ['G',   'B4 . G5 . . f5 D5 . B4 . . G4 . B4 D5 .'],
  ['A',   'E5 . . D5 c5 . A4 . . c5 D5 E5 . . . .'],
  ['Bm',  'B4 . f5 . . E5 D5 . B4 . . f4 . B4 D5 .'],
  ['G',   'G5 . . f5 D5 . B4 . G4 . B4 . D5 . G5 .'],
  ['Em',  'E5 . B4 . . G4 . B4 E5 . G5 . . f5 . E5'],
  ['Fs',  'c5 . . a4 . f4 . . . f4 a4 c5 f5 . . .'],

  ['Bm',  'f5 . . D5 . . B4 . A4 . . B4 . . . .'],
  ['G',   'G4 . B4 . . D5 . . G5 . . f5 . D5 . .'],
  ['D',   'A4 . . D5 . . f5 . E5 . . D5 . . . .'],
  ['A',   'c5 . E5 . . A4 . . B4 . . c5 D5 . E5 .'],
  ['Bm',  'f5 . . D5 . . B4 . A4 . . B4 . . D5 .'],
  ['G',   'G5 . . . f5 . . E5 . D5 . . B4 . D5 .'],
  ['Em',  'B4 . . G4 . . E4 . G4 . B4 . E5 . . .'],
  ['Fs',  'f5 . . . c5 . . . a4 . . c5 . E5 . .'],

  ['Em',  'E4 . . . B4 . . . . G4 . . . . . .'],
  ['Bm',  'D4 . . . f4 . . . . B4 . . . . . .'],
  ['G',   'D5 . . . . . . . . B4 . . A4 . G4 .'],
  ['Fs',  'f4 . . . . . . . . a4 . . c5 . E5 .'],
  ['Bm',  'D5 . B4 . . D5 . f5 . E5 . . D5 . B4 .'],
  ['A',   'c5 . A4 . . c5 . E5 . D5 . . c5 . A4 .'],
  ['G',   'B4 . G4 . . B4 . D5 . E5 . . f5 . G5 .'],
  ['Fs',  'f5 . . . f5 . E5 . c5 . a4 . . . . .'],

  ['D',   'D5 . f5 . . A5 . . f5 . E5 . . D5 . .'],
  ['A',   'E5 . . . . c5 . A4 . . E4 . A4 . c5 .'],
  ['Bm',  'D5 . f5 . . B5 . . A5 . . f5 . E5 D5 .'],
  ['Fsm', 'c5 . . . A4 . . f4 . . A4 . . c5 . .'],
  ['G',   'B4 . D5 . . G5 . . . . . D5 . . B4 .'],
  ['Em',  'E5 . . . D5 . . B4 . G4 . . E4 . . .'],
  ['A',   'A4 . . B4 . c5 . . E5 . . f5 . E5 . .'],
  ['Fs',  'c5 . . . a4 . . c5 . . f5 . . E5 D5 .'],
]);

// Ember Core. Redline, E Phrygian with a major dominant.
score('ember',[
  ['Em',  'E4 . E4 E4 G4 . E4 . B4 . E5 . D5 B4 . G4'],
  ['Em',  'E4 . E4 E4 G4 . E4 . F4 . . E4 . D4 . .'],
  ['F',   'F4 . F4 F4 A4 . F4 . C5 . F5 . E5 C5 . A4'],
  ['Em',  'E4 . E4 E4 G4 . B4 . E5 . D5 . . B4 G4 .'],
  ['Em',  'E4 . E4 E4 G4 . E4 . B4 . E5 . D5 B4 . G4'],
  ['C',   'C5 . . G4 . E4 . G4 C5 . E5 . G5 . . .'],
  ['D',   'D5 . . A4 . f4 . A4 D5 . f5 . A5 . G5 .'],
  ['B',   'f5 . . d5 . B4 . . B4 . . . . . . .'],

  ['Em',  'E4 . E4 G4 . . B4 . . E5 . . D5 B4 . .'],
  ['F',   'F4 . F4 A4 . . C5 . . F5 . . E5 C5 . .'],
  ['Em',  'E4 . E4 G4 . . B4 . . E5 . . G5 E5 . .'],
  ['D',   'f5 . . D5 . . A4 . D5 . . A4 . G4 f4 .'],
  ['Em',  'E4 . E4 G4 . . B4 . . E5 . . D5 B4 . .'],
  ['F',   'F4 . F4 A4 . . C5 . . F5 . . A5 F5 . .'],
  ['C',   'G5 . . E5 . . C5 . G4 . C5 . . E5 . .'],
  ['B',   'd5 . . . B4 . . f4 B4 . B4 . d5 . f5 .'],

  ['Em',  'E3 . . E4 . . . . E3 . . D4 . . . .'],
  ['F',   'F3 . . F4 . . . . F3 . . C4 . . . .'],
  ['Em',  'E3 . . E4 . . G4 . B4 . . G4 . . . .'],
  ['B',   'B3 . . f4 . . . . B3 . . d4 . . . .'],
  ['C',   'E4 G4 C5 . . G4 C5 . E5 . . D5 C5 . G4 .'],
  ['D',   'f4 A4 D5 . . A4 D5 . f5 . . E5 D5 . A4 .'],
  ['F',   'A4 C5 F5 . . C5 F5 . A5 . . G5 F5 . C5 .'],
  ['B',   'B4 . d5 . f5 . B5 . . . . . . . . .'],

  ['Am',  'E5 . . . C5 . . A4 . . C5 D5 E5 . . .'],
  ['C',   'G5 . . E5 . C5 . . . G4 . . B4 C5 . .'],
  ['D',   'A4 . A4 D5 . . f5 . . A5 . . f5 . D5 .'],
  ['Em',  'B4 . . . E5 . . G5 . E5 . . D5 B4 . .'],
  ['C',   'C5 . C5 E5 . . G5 . . E5 . . D5 C5 . .'],
  ['D',   'D5 . D5 f5 . . A5 . . f5 . . E5 D5 . .'],
  ['F',   'A5 . . F5 . . C5 . A4 . . F4 . . F5 .'],
  ['B',   'f5 . . d5 . . B4 . f4 . B4 . d5 . f5 .'],
]);

// Moon Grove. Night Hunt, A minor in 6/8.
score('grove',[
  ['Am',  'A4 . E5 C5 . A4 . B4 C5 E5 . .'],
  ['Am',  'E5 . D5 C5 . B4 A4 . . E4 G4 A4'],
  ['F',   'C5 . F5 A5 . G5 F5 . C5 A4 . .'],
  ['E',   'B4 . E5 . D5 B4 g4 . . E4 g4 B4'],
  ['Am',  'A4 . E5 C5 . A4 . B4 C5 E5 . .'],
  ['C',   'G5 . E5 C5 . G4 E4 . G4 C5 . .'],
  ['Dm',  'D5 . A4 F4 . A4 D5 E5 F5 A5 . .'],
  ['E',   'g5 . E5 B4 . g4 E4 . . . . .'],

  ['Am',  'A4 . C5 E5 . . D5 . C5 B4 . .'],
  ['G',   'G4 . B4 D5 . . B4 . . G4 A4 B4'],
  ['F',   'C5 . . A4 . F4 A4 . . C5 . .'],
  ['E',   'B4 . . g4 . . E4 . . E4 g4 B4'],
  ['Am',  'A4 . C5 E5 . . D5 . C5 B4 . .'],
  ['G',   'G4 . B4 D5 . . G5 . . D5 . .'],
  ['Dm',  'F5 . E5 D5 . . A4 . C5 D5 . .'],
  ['E',   'E5 . . . . . B4 . . g4 B4 E5'],

  ['C',   'G5 . . E5 . C5 G4 . . E5 . .'],
  ['G',   'D5 . . B4 . G4 D4 . . G4 A4 B4'],
  ['Am',  'C5 . . E5 . A5 G5 . E5 C5 . .'],
  ['Em',  'B4 . . G4 . . E4 . G4 B4 . .'],
  ['F',   'A4 . . C5 . F5 E5 . . C5 . .'],
  ['C',   'G4 . C5 E5 . . G5 . . E5 . .'],
  ['G',   'D5 . G5 B5 . . A5 . G5 D5 . .'],
  ['E',   'E5 . . . . . E5 . D5 B4 . .'],

  ['Am',  'A4 . C5 E5 . . A5 . E5 C5 . .'],
  ['C',   'G4 . C5 E5 . . G5 . E5 C5 . .'],
  ['Dm',  'F4 . A4 D5 . . F5 . E5 D5 . .'],
  ['Am',  'C5 . . A4 . . E4 . . C5 B4 A4'],
  ['F',   'A4 . . F5 . . C5 . . A4 . .'],
  ['G',   'B4 . . G5 . . D5 . . B4 . .'],
  ['E',   'g4 . B4 E5 . . B4 . E5 g5 . .'],
  ['E',   'B5 . . g5 . . E5 . D5 B4 g4 E4'],
]);

// Neon Rush. Slipstream in F sharp minor. The offbeat synth answers the
// three-note train whistle. Eight-bar sections climb before the tunnel break.
score('neon',[
  ['Fsm','f4 . A4 .   . c5 . E5   . . c5 .   . B4 A4 .'],
  ['D',  'f4 . A4 .   . D5 . E5   . . f5 .   E5 D5 . .'],
  ['A',  'E4 . A4 .   . c5 . E5   . . c5 .   . B4 A4 .'],
  ['E',  'g4 . . B4   . . E5 .   B4 . g4 .   . E4 g4 .'],
  ['Fsm','f4 . A4 .   . c5 . E5   . . c5 .   . B4 A4 .'],
  ['D',  'A4 . . f5   . E5 D5 .   A4 . D5 .   . f5 . .'],
  ['Bm', 'B4 . D5 .   . f5 . A5   . . f5 .   . E5 D5 .'],
  ['Cs', 'c5 . . .   g4 . f4 .   F4 . g4 .   c5 . . .'],

  ['D',  'f5 . . .   . D5 . A4   . D5 E5 .   f5 . E5 .'],
  ['E',  'g5 . . .   . E5 . B4   . E5 f5 .   g5 . E5 .'],
  ['Fsm','A5 . . .   . . g5 .   f5 . . E5   . . c5 .'],
  ['A',  'E5 . c5 .   . A4 . E4   . . . .   . E4 A4 .'],
  ['D',  'D5 . f5 .   . A5 . .   . f5 E5 .   . D5 . .'],
  ['E',  'B4 . E5 .   . g5 . .   . E5 D5 .   . B4 . .'],
  ['Bm', 'D5 B4 . D5   f5 . A5 .   f5 E5 . D5   . B4 . .'],
  ['Cs', 'g4 . c5 .   F5 . . .   . . . .   . . . .'],

  ['Fsm','f4 . . .   . . . .   . c4 . .   . . E4 .'],
  ['E',  'g4 . . .   . . . .   . B4 . .   . . . .'],
  ['D',  'A4 . . .   . . f4 .   . D4 . .   . A3 . .'],
  ['Cs', 'c4 . . .   . . F4 .   g4 . . .   . . . .'],
  ['Bm', 'B3 . . D4   . . f4 .   B4 . . D5   . . B4 .'],
  ['D',  'D4 . . f4   . . A4 .   D5 . . f5   . . D5 .'],
  ['E',  'E4 . . g4   . . B4 .   E5 . . g5   . . E5 .'],
  ['Cs', 'c5 . g4 .   c5 . F5 .   g5 . . .   . . . .'],

  ['Fsm','f5 . A5 .   . g5 . E5   . . c5 .   . B4 A4 .'],
  ['D',  'f4 . A4 .   . D5 . E5   . . f5 .   E5 D5 . .'],
  ['A',  'A4 . c5 .   . E5 . A5   . . E5 .   . c5 B4 .'],
  ['E',  'g4 . . B4   . . E5 .   B4 . g4 .   . E4 g4 .'],
  ['Bm', 'f5 . . .   D5 . . B4   . f4 . .   B4 . D5 .'],
  ['D',  'A5 . . .   f5 . . D5   . A4 . .   D5 . f5 .'],
  ['E',  'g5 . f5 E5   . B4 . E5   . B4 g4 .   B4 . . .'],
  ['Cs', 'c5 . . g4   . . F4 .   c4 . . .   . . . .']
]);

// Tide Ruins. Undertow, D Dorian. Two waves of six pulses rise on the flute
// and break over a bell ostinato. A major turns the phrase back to D minor.
score('tide',[
  ['Dm','D4 . A4   . C5 D5   F5 . E5   D5 . .'],
  ['G', 'B4 . G4   . D4 .   G4 A4 B4   . . .'],
  ['C', 'C5 . G4   . E4 G4   C5 . E5   D5 C5 .'],
  ['Am','A4 . .   . E4 .   G4 . A4   C5 . A4'],
  ['Dm','D4 . A4   . C5 D5   F5 . E5   D5 . .'],
  ['G', 'G5 . .   F5 E5 D5   B4 . G4   . . .'],
  ['Em','E4 . B4   . D5 E5   G5 . E5   D5 B4 .'],
  ['A', 'c5 . .   E5 . .   A4 . .   . . .'],

  ['F', 'A4 . C5   F5 . .   . E5 D5   C5 . A4'],
  ['C', 'G4 . C5   E5 . .   . D5 C5   G4 . E4'],
  ['G', 'D4 . G4   B4 . .   . C5 D5   G5 . D5'],
  ['Dm','F5 . .   . E5 .   D5 . .   . . .'],
  ['F', 'A4 . C5   F5 . .   . E5 D5   C5 . A4'],
  ['G', 'B4 . D5   G5 . .   . F5 E5   D5 . B4'],
  ['Em','G4 . B4   E5 . G5   E5 . D5   B4 . G4'],
  ['A', 'A4 . .   c5 . .   E5 . .   . . .'],

  ['Dm','D4 . .   . . .   A4 . .   . . .'],
  ['C', 'G4 . .   . E4 .   . . .   C4 . .'],
  ['G', 'B3 . .   . . .   B4 . .   . A4 .'],
  ['Dm','F4 . .   E4 . .   D4 . .   . . .'],
  ['F', 'C4 F4 A4   C5 . .   F4 A4 C5   F5 . .'],
  ['G', 'D4 G4 B4   D5 . .   G4 B4 D5   G5 . .'],
  ['Em','E4 G4 B4   E5 . .   B4 D5 E5   G5 . E5'],
  ['A', 'A5 . .   E5 c5 A4   . . .   . . .'],

  ['Dm','D5 . A4   . C5 D5   F5 . E5   D5 . .'],
  ['G', 'B4 . G4   . D4 .   G4 A4 B4   . . .'],
  ['C', 'C5 . G4   . E4 G4   C5 . E5   G5 E5 .'],
  ['Am','A5 . .   . G5 .   E5 . .   C5 . .'],
  ['Dm','F5 . D5   . C5 D5   A4 . C5   D5 . F5'],
  ['G', 'G5 . D5   . B4 D5   G4 . B4   D5 . G5'],
  ['Em','E5 D5 B4   G4 . .   E4 . G4   B4 . E5'],
  ['A', 'c5 . .   A4 . .   E4 . .   . . .']
]);
// Dune Vault. Jackal Oath, A Phrygian dominant. The Bb to C# leap cuts
// through the toms, with a much lower call in the central four bars.
score('dune',[
  ['A',  'A4 . a4 c5   . . A4 .   E5 . D5 .   c5 a4 A4 .'],
  ['Bb', 'a4 . . F4   . . a4 .   D5 . . C5   a4 . . .'],
  ['A',  'A4 . a4 c5   . . A4 .   G5 . F5 .   E5 D5 c5 .'],
  ['Dm', 'D5 . . A4   D5 . F5 .   . . E5 .   D5 . . .'],
  ['A',  'A4 . a4 c5   . . A4 .   E5 . D5 .   c5 a4 A4 .'],
  ['Bb', 'a4 . D5 .   . F5 . .   D5 . . a4   F4 . . .'],
  ['Gm', 'G4 . a4 D5   . . G5 .   F5 . D5 .   a4 . . .'],
  ['A',  'c5 . . .   a4 A4 . .   E4 . . .   . . . .'],

  ['Dm', 'F5 . . .   E5 D5 . A4   . . D5 .   . F5 E5 .'],
  ['C',  'G5 . . .   E5 C5 . G4   . . C5 .   . E5 D5 .'],
  ['Bb', 'F5 . . .   D5 a4 . F4   . . a4 .   D5 F5 D5 .'],
  ['A',  'E5 . c5 .   . a4 A4 .   . . . .   G4 A4 a4 .'],
  ['Dm', 'A5 . . .   G5 F5 . D5   . . F5 .   . A5 G5 .'],
  ['C',  'E5 . . .   G5 E5 . C5   . . E5 .   . G5 F5 .'],
  ['Bb', 'D5 . . F5   D5 . a4 .   . F4 a4 .   D5 . . .'],
  ['A',  'c5 . a4 A4   . . E4 .   A4 . . .   . . . .'],

  ['A',  'A3 . . .   . . a3 .   c4 . . .   . . A3 .'],
  ['Bb', 'a3 . . .   . . . .   F4 . . .   D4 . . .'],
  ['Dm', 'A4 . . .   . . D4 .   F4 . . .   . . E4 .'],
  ['A',  'c4 . . .   E4 . . .   A4 . . .   . . . .'],
  ['Gm', 'G4 . D4 G4   . a4 . D5   G5 . F5 .   D5 . a4 .'],
  ['Dm', 'A4 . F4 A4   . D5 . F5   A5 . G5 .   F5 . D5 .'],
  ['Bb', 'a4 . F4 a4   . D5 . F5   a5 . A5 .   F5 . D5 .'],
  ['A',  'E5 D5 c5 .   a4 . A4 .   . . . .   . . . .'],

  ['A',  'A5 . a5 A5   . . E5 .   c5 . D5 .   E5 D5 c5 .'],
  ['Bb', 'a4 . . F4   . . a4 .   D5 . . F5   a5 . . .'],
  ['A',  'A5 . G5 F5   . . E5 .   G5 . F5 .   E5 D5 c5 .'],
  ['Dm', 'D5 . . A4   D5 . F5 .   . . E5 .   D5 . . .'],
  ['Gm', 'G4 . a4 D5   . . G5 .   F5 . D5 .   a4 . D5 .'],
  ['F',  'A4 . C5 F5   . . A5 .   G5 . F5 .   C5 . F5 .'],
  ['Bb', 'D5 . F5 a5   . A5 G5 .   F5 . D5 .   a4 . . .'],
  ['A',  'c5 . . a4   A4 . . E4   A3 . . .   . . . .']
]);

// Gear Keep. Escapement, C minor. Seven eighths grouped 2+2+3.
// The short final backbeat tips each measure into the next.
score('gear',[
  ['Cm','C5 . G4 C5  . d5 . G4  C5 . D5 d5 . .'],
  ['Ab','g4 . d4 g4  . C5 . d4  g4 . a4 C5 . .'],
  ['Eb','d5 . a4 d5  . G5 . a4  d5 . F5 G5 . .'],
  ['G', 'B4 . D5 .   G5 . F5 .  D5 . B4 . . .'],
  ['Cm','C5 . G4 C5  . d5 . G4  C5 . D5 d5 . .'],
  ['Fm','F5 . C5 F5  . g5 . C5  F5 . d5 C5 . .'],
  ['Ab','g4 . C5 .   . d5 G5 .  g5 . G5 F5 d5 .'],
  ['G', 'D5 . . B4   . G4 . .   . . . G4 B4 .'],

  ['Eb','G5 . . .   . d5 F5 .  G5 . . F5 d5 .'],
  ['Bb','F5 . . .   . D5 d5 .  F5 . . d5 D5 .'],
  ['Fm','g4 . C5 .  . F5 . .   g5 . G5 F5 C5 .'],
  ['Cm','d5 . . .   . D5 . .   C5 . G4 . . .'],
  ['Ab','C5 . . .   . d5 F5 .  g5 . . G5 F5 .'],
  ['Eb','G5 . . .   . d5 F5 .  G5 . . F5 d5 .'],
  ['Fm','F4 g4 C5 .  F5 . . C5  F5 . g5 G5 F5 .'],
  ['G', 'D5 . B4 .  G4 . D4 .  . . . . . .'],

  ['Cm','C4 . . .  . . . .  G4 . . . . .'],
  ['Ab','g4 . . .  . . . .  d4 . . . . .'],
  ['Fm','F4 . . .  . . . .  g4 . . . . .'],
  ['G', 'G4 . . .  B4 . . .  D5 . . . . .'],
  ['Cm','C4 . G4 .  d4 . C5 .  G4 . d5 . C5 .'],
  ['Fm','F4 . C5 .  g4 . F5 .  C5 . g5 . F5 .'],
  ['Ab','g4 . d5 .  C5 . g5 .  d5 . a5 . g5 .'],
  ['G', 'G5 . D5 .  B4 . G4 .  . . . . . .'],

  ['Cm','C5 . G4 C5  . d5 . G4  C5 . D5 d5 . .'],
  ['Ab','g4 . d4 g4  . C5 . d4  g4 . a4 C5 . .'],
  ['Eb','d5 . a4 d5  . G5 . a4  d5 . F5 G5 . .'],
  ['G', 'B4 . D5 .   G5 . F5 .  D5 . B4 . . .'],
  ['Fm','F5 g5 F5 .  C5 . g4 .  F4 . g4 C5 F5 .'],
  ['Ab','g5 . d5 .   C5 . g4 .  C5 . d5 F5 g5 .'],
  ['Bb','a5 . F5 .   D5 . a4 .  D5 . F5 g5 F5 .'],
  ['G', 'G5 . . D5   . . B4 .  G4 . . . . .']
]);

// Star Fall. Nova Cascade in E flat major. A wide, rising fanfare, then
// a freefall in thirds and a final long flight over the walking bass.
score('star',[
  ['Eb','d4 . a4 .   . G5 . .   . F5 . d5   . . a4 .'],
  ['Bb','D5 . . .   . F5 . a5   . . A5 .   F5 . . .'],
  ['Cm','G5 . . d5   . . C5 .   . G4 C5 .   D5 . d5 .'],
  ['Ab','C5 . . .   . g4 . .   d5 . . F5   . . G5 .'],
  ['Eb','d4 . a4 .   . G5 . .   . F5 . d5   . . a4 .'],
  ['Gm','D5 . . .   . G5 . a5   . . A5 .   G5 . . .'],
  ['Ab','g5 . G5 .   d5 . C5 .   g4 . C5 .   d5 . g5 .'],
  ['Bb','F5 . . .   D5 . . .   a4 . . .   . . . .'],

  ['Cm','C5 . d5 G5   . . . d5   . C5 . G4   . a4 C5 .'],
  ['Gm','D5 . a4 .   . G4 . .   D4 . G4 .   . a4 . .'],
  ['Ab','C5 . d5 g5   . . . d5   . C5 . g4   . a4 C5 .'],
  ['Eb','G4 . a4 .   . d5 . .   G5 . . .   . F5 d5 .'],
  ['Fm','F5 . . g5   . . C5 .   F5 . . g4   . C5 . .'],
  ['Cm','G5 . . d5   . . C5 .   G4 . C5 .   d5 . G5 .'],
  ['Ab','g5 . d5 .   C5 . g4 .   C5 . d5 .   . F5 G5 .'],
  ['Bb','a5 . . .   . . F5 .   . . . .   . . . .'],

  ['Ab','g4 . . .   . . d5 .   . . . .   C5 . . .'],
  ['Bb','a4 . . .   . . F5 .   . . . .   D5 . . .'],
  ['Gm','G4 . . .   . . D5 .   . . . .   a4 . . .'],
  ['Cm','C5 . . .   . . . .   . . G4 .   . . . .'],
  ['Fm','F4 . g4 .   C5 . d5 .   F5 . . .   . C5 . .'],
  ['Gm','G4 . a4 .   D5 . F5 .   G5 . . .   . D5 . .'],
  ['Ab','g4 . C5 .   d5 . G5 .   g5 . . .   . d5 . .'],
  ['Bb','F5 . D5 .   F5 . a5 .   . . . .   . . . .'],

  ['Eb','d4 . a4 .   . G5 . .   . F5 . d5   . . a4 .'],
  ['Bb','D5 . . .   . F5 . a5   . . A5 .   F5 . . .'],
  ['Cm','G5 . . d5   . . C5 .   . G4 C5 .   D5 . d5 .'],
  ['Ab','C5 . . .   . g4 . .   d5 . . F5   . . G5 .'],
  ['Fm','g5 . F5 .   . C5 g4 .   . C5 . F5   G5 . g5 .'],
  ['Gm','a5 . G5 .   . D5 a4 .   . D5 . G5   A5 . a5 .'],
  ['Ab','g5 . G5 F5   d5 . C5 .   g4 . d4 .   C4 . g3 .'],
  ['Bb','D4 . F4 .   a4 . . .   . . . .   . . . .']
]);

// Victory fanfare.
score('victory',[
  ['D',   'D4 . f4 . A4 . D5 . . . f5 . E5 . D5 .'],
  ['G',   'B4 . . D5 . . G5 . . . . . . . . .'],
]);

// Invict Game Studio. The glass pickup leaves a breath before the logo hits
// at step 10 (800 ms). A brass call resolves to G under the last cascade.
// The one-shot marker stops the score. Envelopes and echo ring out independently.
mark('invict');
{
  const notes=s=>s.split(' ').map(note);
  const brass=notes('. . . . . . . . . . G4 . . D5 . . E5 . . D5 . . G5 . . . . .');
  const bass=notes('. . . . . . . . . . G2 . . D3 . . C3 . . D3 . . G2 . . . . .');
  const glass=notes('D5 G5 B5 D6 . A5 D6 G6 . . B5 . . A5 . . G5 . . f5 . . B4 D5 G5 B5 D6 G6');
  for(let i=0;i<glass.length;i++){
    if(brass[i]) leadNotes.add(brass[i]);
    const accent=({10:hits.x|hits.T,13:hits.H,16:hits.t,19:hits.T,22:hits.x})[i]||0;
    emit(brass[i],bass[i],glass[i],accent);
  }
  emit(0xfe);
}

// Only allocate waves for pitches used by the lead. Depth = +/- 11 cents.
mark('waveLow'); emit(...pitches.map((p,n)=>leadNotes.has(n)?'<wave'+n:0));
mark('waveHigh'); emit(...pitches.map((p,n)=>leadNotes.has(n)?'>wave'+n:0));
for(const n of leadNotes){
  mark('wave'+n);
  for(let i=0;i<24;i++){
    const pitch=Math.min(16383,Math.round(pitches[n]*2**(11*Math.sin(i*Math.PI/12)/1200)));
    emit(pitch&255,pitch>>8);
  }
}

// Sound effects. Each pitch lasts 16 ms. Optional one-shot impact runs on voice seven.
function fx(name,src,level,accent,notes){
  mark(name);
  emit(src,Math.round(level*.81),accent||3,accent?192:64,...notes.map(n=>typeof n==='number'?n:note(n)),0);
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
function sample(index,blocks,fn,loop=blocks===2){
  mark('sample'+index);
  for(let b=0;b<blocks;b++){
    const s=Array.from({length:16},(_,i)=>fn(b*16+i));
    const shift=Math.max(0,Math.min(12,Math.ceil(Math.log2(Math.max(...s.map(Math.abs))*4096))));
    const nib=s.map(v=>Math.max(-8,Math.min(7,Math.round(v*28672/(1<<shift))))&15);
    emit(shift*16+(b===blocks-1?(loop?3:1):0));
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

// Arena drum kit. 500 BRR blocks = 4500 bytes.
// Times in seconds. A smooth release at each block-aligned end prevents clicks.
{
  const tone=(t,hz,cycles=0)=>sin(t*hz+cycles,32);
  const fall=(t,seconds)=>Math.exp(-t/seconds);
  function drum(index,blocks,rate,voice){
    let last=0;
    sample(index,blocks,i=>{
      const t=i/rate, n=noise(), air=n-.67*last;
      last=n;
      const release=Math.min(1,(blocks*16-1-i)/(.012*rate));
      return Math.tanh(voice(t,n,air))*release*release*(3-2*release);
    });
  }

  // Kick. A descending head transient settles into a saturated 54 Hz thump.
  drum(16,76,8192,(t,n,air)=>{
    const bend=1.56*(1-fall(t,.010))+.72*(1-fall(t,.028));
    const skin=tone(t,54,bend)+.17*fall(t,.042)*tone(t,108,2*bend);
    const beater=(.78*air+.62*tone(t,1770))*fall(t,.0027);
    return 2.25*skin*fall(t,.051)+beater+.39*n*fall(t,.008);
  });

  // Rock snare. Two modes of the drum head, a short stick tap and loose wires.
  drum(17,74,10240,(t,n,air)=>{
    const head=tone(t,191,.48*(1-fall(t,.008)))+.45*tone(t,332);
    const wires=(1.34*air+.42*n)*(.87+.13*tone(t,87));
    return 1.33*head*fall(t,.034)+wires*fall(t,.053)+1.08*tone(t,1460)*fall(t,.002);
  });

  // Short and open cymbals share inharmonic partials. The open one blooms
  // after the stick transient and sustains a lower, wider band of shimmer.
  const metal=t=>tone(t,3781)+tone(t,4681)+tone(t,5167)+tone(t,6103);
  drum(18,34,16384,(t,n,air)=>
    (1.95*air+.27*metal(t)+.38*tone(t,2685))*fall(t,.0125));
  drum(19,162,16384,(t,n,air)=>{
    const wash=1.42*air+.33*n+.19*metal(t)+.22*tone(t,2357,.19*tone(t,521));
    return wash*(1.3-.70*fall(t,.010))*fall(t,.072)+1.12*air*fall(t,.004);
  });

  // Tom. Resonating skin and shell, with a much gentler pitch drop than the kick.
  drum(20,84,10240,(t,n,air)=>{
    const bend=.98*(1-fall(t,.022));
    const head=tone(t,121,bend)+.34*tone(t,192,1.58*bend)+.14*tone(t,274,bend);
    return 1.67*head*fall(t,.049)+(.69*air+.48*n)*fall(t,.005);
  });

  // Industrial snare. Clanging FM sidebands under a gated wire rattle.
  drum(21,70,10240,(t,n,air)=>{
    const clang=tone(t,687,.32*tone(t,483)*fall(t,.049))+.61*tone(t,1051);
    const wire=air*(1.24+.52*tone(t,197));
    return 1.10*tone(t,216)*fall(t,.029)+.77*clang*fall(t,.048)+wire*fall(t,.066);
  });
}

// Brass, picked bass, double-stop guitar, ice chime, driven lead and reed.
// The 64-sample guitar loop contains two cycles of the root and three of the fifth.
sample(22,2,i=>.79*Math.tanh(1.38*sin(i)+.69*sin(i,2)+.32*sin(i,3)+.19*sin(i,5)));
sample(23,2,i=>.83*Math.tanh(1.78*sin(i)+.50*sin(i,2)+.28*sin(i,4)+.19*sin(i,7)));
sample(24,4,i=>.75*Math.tanh(1.65*sin(i)+1.05*sin(i,1.5)+.46*sin(i,3)),true);
sample(25,2,i=>.68*sin(i)+.18*sin(i,2)-.16*sin(i,3)+.14*sin(i,5)+.08*sin(i,8));
sample(26,2,i=>.73*Math.tanh(2.2*sin(i)+.66*sin(i,3)-.32*sin(i,4)+.44*sin(i,7)));
sample(27,2,i=>.74*sin(i)+.27*sin(i,2)+.20*sin(i,3)-.105*sin(i,5));

// Title lead. A saturated pulse with a brighter pick edge over the power chords.
sample(28,2,i=>.78*Math.tanh(2.42*sin(i)+.9*sin(i,2)+.55*sin(i,4)+.43*sin(i,5)+.22*sin(i,7)));

// The moving stages have their own BRR leads. Each wave is a whole 32-sample cycle.
// Neon pulse, hollow flute, double reed, struck tine and a sustained string stack.
sample(29,2,i=>.78*Math.tanh(1.38*sin(i)-.61*sin(i,2)+.32*sin(i,4)+.24*sin(i,7)));
sample(30,2,i=>.81*sin(i)+.23*sin(i,3)-.08*sin(i,4)+.07*sin(i,7));
sample(31,2,i=>.73*Math.tanh(1.29*sin(i)+.67*sin(i,2)+.57*sin(i,3)+.21*sin(i,6)));
sample(32,2,i=>.71*sin(i)+.14*sin(i,2)-.18*sin(i,4)+.14*sin(i,7)+.09*sin(i,9));
sample(33,2,i=>.79*Math.tanh(1.34*sin(i)+.46*sin(i,2)+.28*sin(i,3)+.26*sin(i,4)+.19*sin(i,5)));

for(const [offset,key] of refs){
  const name=key.slice(1),value=labels.get(name);
  if(value===undefined)throw Error('Label missing '+key);
  const delta=value-(offset+0x201);
  if(key[0]==='~' && (delta< -128 || delta>127))throw Error('Short branch overflow '+name);
  data[offset]=({'<':value,'>':value>>8,'~':delta,'#':labels.get('endSettings')-value})[key[0]]&255;
}
// Keep a 512-byte guard below the $8000 echo line after loading at $0200.
if(data.length>0x7c00)throw Error('Audio budget exceeded: '+data.length);
fs.writeFileSync(path.resolve(__dirname,'../assets/audio.bin'),Buffer.from(data));
console.log('SPC700 image: '+data.length+' bytes');
