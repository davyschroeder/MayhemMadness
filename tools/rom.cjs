'use strict';
const fs=require('node:fs'), cp=require('node:child_process'), assert=require('node:assert/strict');
const test=process.argv.includes('--test');
const file=test?'build/test.sfc':'MayhemMadness.sfc';
const name=test?'test':'game';
fs.mkdirSync('build',{recursive:true});
// Leave space for engine code in bank zero. Continue the IPL transfer
// at $1F:B000 after the five motion tables. The test game needs those too.
const split=0x3800, tail=0x1fb000;
const defines=['TEST='+(test?1:0),'AUDIO_FIRST='+split,'AUDIO_TAIL='+tail];
cp.execFileSync(process.env.TASS||'64tass',['--m65816','-a','-B','-C','-b',...defines.flatMap(d=>['-D',d]),'-l','build/'+name+'.lbl','-o','build/code.bin','src/main.asm'],{stdio:'inherit'});
const data=Buffer.alloc(1024*1024,255);
if(test)require('./arenas.cjs').motion();
for(let i=0;i<32;i++){
 if(test && i!==0 && i!==31) continue;
 const b=fs.readFileSync(i===0?'build/code.bin':'build/bg'+i+'.bin');
 assert.equal(b.length,32768); b.copy(data,i*32768);
}
if(!test){
 const audio=fs.readFileSync('assets/audio.bin');
 const offset=(tail>>>16)*32768+(tail&0x7fff);
 assert(audio.length>split && (tail&0x7fff)+audio.length-split<=32768,'Audio tail outside bank 31');
 assert(data.subarray(offset,offset+audio.length-split).every(b=>b===0),'Audio overlaps graphics');
 audio.copy(data,offset,split);
}
const checksum=b=>b.reduce((a,v)=>(a+v)&65535,0);
const sum=checksum(data);
data.writeUInt16LE(sum^65535,0x7fdc);
data.writeUInt16LE(sum,0x7fde);
assert.equal(checksum(data),sum);
assert.equal(data.readUInt16LE(0x7ffc),0x8000);
fs.writeFileSync(file,data);
console.log(file, data.length, 'bytes, LoROM checksum',sum.toString(16));
if(!test){
 // 1 MiB LoROM, no SRAM. The SFC payload is identical in both formats.
 assert.equal(data.length,1024*1024);
 assert.equal(data[0x7fd7],10);
 const header=Buffer.alloc(512);
 header.writeUInt16LE(data.length/8192,0);
 header[2]=0x0c;
 header.set([0xaa,0xbb,0x04],8);
 const smc=Buffer.concat([header,data]);
 fs.writeFileSync('MayhemMadness.smc',smc);
 console.log('MayhemMadness.smc',smc.length,'bytes, including 512-byte copier header');
}
