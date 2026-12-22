'use strict';
const fs=require('node:fs'), cp=require('node:child_process'), assert=require('node:assert/strict');
const test=process.argv.includes('--test');
const file=test?'build/test.sfc':'MayhemMadness.sfc';
const name=test?'test':'game';
fs.mkdirSync('build',{recursive:true});
cp.execFileSync(process.env.TASS||'64tass',['--m65816','-a','-B','-C','-b','-D','TEST='+(test?1:0),'-l','build/'+name+'.lbl','-o','build/code.bin','src/main.asm'],{stdio:'inherit'});
const data=Buffer.alloc(512*1024,255);
for(let i=0;i<=(test?0:11);i++){
 const b=fs.readFileSync(i===0?'build/code.bin':'build/bg'+i+'.bin');
 assert.equal(b.length,32768); b.copy(data,i*32768);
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
 // 512 KiB LoROM, no SRAM. The SFC payload is identical in both formats.
 assert.equal(data.length,524288);
 const header=Buffer.alloc(512);
 header.writeUInt16LE(data.length/8192,0);
 header[2]=0x0c;
 header.set([0xaa,0xbb,0x04],8);
 const smc=Buffer.concat([header,data]);
 fs.writeFileSync('MayhemMadness.smc',smc);
 console.log('MayhemMadness.smc',smc.length,'bytes, including 512-byte copier header');
}
