'use strict';
// Hand-drawn platforms at cartridge resolution. The upper pair shares a
// 12-colour ink set. The large deck is baked into the landscape below it.
// Row zero always spans the complete collision surface.
const inks = [
  '080921 171341 292764 534999 8d94dc ffdffc 84137c f31e96 ff89ce 1750af 10c6f7 83ffff',
  '04152f 0a3153 0a5371 367e91 8cc4ba e2fff4 945039 e8a453 ffe497 048f94 05d6bb 83fff0 bd3264 ff6474 ffb097',
  '1b0924 271534 433153 764055 b35b38 fff1a8 a45624 f69c27 ffda51 075868 03bda4 85ffe2 ff4126 ff8252 ffd454',
  '130f22 322231 632f34 9c4a2d d88039 fffbbf ae611d f8b94f ffe68a 09525a 0cbd8f 74ffbb',
  '09092c 1a1757 392484 7344ca b586ff ffefff a419ac ff55db ffa9fc 246fc8 46d5ff bfffff',
].map(row=>row.split(' ').map(code=>parseInt(code,16)));

function draw(stage, small) {
  const w=small?56:200, h=small?16:32, m=w/2, palette=inks[stage-4];
  const art=Array.from({length:h},()=>Array(w).fill(null));
  // Mirror the architecture about the centre. Negative ink hollows out a gap.
  function p(x,y,c) {
    if(x>=0 && x<m && y>=0 && y<h) art[y][w-1-x]=art[y][x]=c<0?null:palette[c];
  }
  function bar(x,y,n,c) { for(let i=0;i<n;i++)p(x+i,y,c); }
  function bands(start,offset,colors) {
    [...colors].forEach((col,i)=>bar(offset[i],start+i,m,parseInt(col,16)));
  }
  function stamp(x,y,rows) {
    rows.forEach((s,j)=>[...s].forEach((col,i)=>{
      if(col!=='.')p(x+i,y+j,col==='-'?-1:parseInt(col,16));
    }));
  }
  if(stage===4) {
    // Maglev. Glowing vanes, speed chevrons, air intakes and a live rail.
    bands(1,small?[0,1,1,2,4,7,9,10]:[0,0,1,1,2,4,7,9,13,16,19,24,28],
      small?'a9217301':'a921117632010');
    for(let x=3;x<m-7;x+=6) stamp(x,3,['762...','8762..','7762..','62....']);
    if(small) {
      stamp(8,6,['333321','399932','0aba01','.9a90.','..99..']);
      stamp(m-9,3,['000000023','437777701','238888870','011118876','730001779','.73000349','..077012a','...0099ab','.....001a','.......09']);
    } else {
      for(let x=9;x<88;x+=22) {
        stamp(x,2,['4333333333334','0321122121220','0034324131410','.01320302021.','..1233333333.']);
        bar(x+4,4,6,0);
        bar(x+5,4,4,10);
      }
      for(let x=18;x<87;x+=9) stamp(x,8,['4342533','3032142','1221220','0011100']);
      for(const x of [25,61]){
        stamp(x,8,['.43466666666666434.','0307777777777777030','2441222222222221442','0124aaaaaaaaaaa4210',
          '.019bbbbbbbbbbb910.','..099aaaaaaaaa990..','...0019999999100...','.....002222200.....','.......16661.......','........777........']);
      }
      for(let i=0;i<3;i++) stamp(75+i*5,9,['4421','0342','.087','..77','..17','..76','.073','.701','700.']);
      stamp(m-15,2,['333334444444444','111002779999999','24426009abbbbbb','012440029990000','001333001990000',
        '770444201090000','177023320090000','.17702222000000','..1770111100000','...177021110000','....17700322000',
        '.....1770743200','......177018720','.......17701761','........1770100','.........176001','..........17701','...........1770',
        '............177','.............16','..............0']);
      // A deliberately asymmetric bolt over the symmetric housing.
      ['.....b555','....b555.','...b55b..','..b55b...', '.b55b....','b5555555b','....b55b.','...b55b..','...55b...','..55b....','..5b.....','.b.......'].forEach((s,j)=>
        [...s].forEach((v,i)=>{if(v!=='.')art[5+j][m+i-4]=palette[parseInt(v,16)];}));
    }
  } else if(stage===5) {
    // Sunken marble. Broken flutes, gold meander, seaweed and a pearl shell.
    bands(1,small?[0,1,2,2,3,5,7]:[0,1,1,2,2,3,4,6,6,8,11,15,19],
      small?'4386721':'4431866621431');
    for(let i=7;i<m;i+=15) stamp(i,1,['13','2.','04']);
    if(!small) {
      for(let i=5;i<m-14;i+=9)stamp(i,5,['688888886','682222822','682882888','222222222']);
      for(const x of [13,54,76]) stamp(x,8,['344444444443','167777777761','028888888820','.012443420..',
        '..03343420..','..03242420..','..03242420..','..03242320..','..01242310..','..01122100..','...0101.....']);
      for(const x of [4,34,65]) stamp(x,8,['..2233..','01494a3.','..919a12','.99129a.','..a2.19.','..92..a.','.a2...9.','192....2','.a2....','..a....','..91...','..29...','...91..']);
      for(const x of [20,58]) stamp(x,10,['12322233024112','21de1c321c1d.','..cd.cc.1d.d.','...d1.d..edd.','...cddc.1dc..',
          '..d..d..cd...','..d..cddd....','..ed..1d.....','......c......']);
      stamp(m-17,4,['.....332222222233','..24334aaa3abbb54','..34b429a4b433349','.24ba42a43099abbb',
        '234a4323409bb5555','1242a349109b55555','0243a224209b55555','.134932a309ba5555','..024932a109abba4',
        '...014a32a1199299','....014b419100001','.....012488677888','......01334778866','........0134977aa','..........0124b99','............01224','..............012']);
    } else {
      for(let i=2;i<m-5;i+=8)stamp(i,3,['7888766','7222722','8772788','2222222']);
      stamp(6,6,['444432.','3a4921.','.9a22..','.a21...','..9....','..a....']);
      stamp(m-8,3,['.2bb339a','249219b5','24aa19bb','12439199','.044a218','..037887','...02344','.....029','......09']);
    }
  } else if(stage===6) {
    // A winged scarab with a copper sun above its lapis-and-jade body.
    bands(1,small?[0,1,2,3,4,6,9,12]:[0,0,1,2,3,5,7,9,11,13,16,20,25],
      small?'76117910':'7611111116160');
    for(let x=3;x<m-5;x+=8)stamp(x,3,['87778877','70667222','87068088','17068066','06118068','08888888']);
    if(!small) {
      for(const x of [13,33,53])stamp(x,7,['0788870','671a176','077a770','.61a16.','.07970.','..787..','..676..','..171..','...6...']);
      for(let x=20;x<64;x+=20)stamp(x,11,['.877777778.','16111111161','.788878887.','..689a986..','...68986...','....787....','.....6.....']);
      for(let x=0;x<34;x++) {
        const y=4+Math.floor(Math.sqrt(x)*1.25), feather=Math.min(8,Math.floor(x/2)+1);
        p(57+x,y-2,0);p(57+x,y-1,8);p(57+x,y,7);p(57+x,y+1,6);
        for(let j=0;j<feather;j++)p(57+x+j,y+j+2,[8,7,3,9,10,9,2,0][x%8]);
        p(57+x+feather,y+feather+2,0);
      }
      stamp(m-11,1,['........177','..861..78ee','..087.18edd','...17.7eddc','...17.7eddc','...1716dcc4',
        '....7886777','.....160000','.....19abb5','...67099aaa','.0781677666','781.079bbbb','1..179b5bba',
        '..8709baaab','.78109aa999','.1..179a999','..078079a91','..86.177991','..1....7766','........07a','.........07']);
    } else {
      stamp(4,5,['877661','767770','.67960','..670.','...6..']);
      stamp(m-10,2,['8800.86.78','1788707887','.167770766','..6a9609bb','...6a67abb','....1679aa','.....61799','.......077','........16','.........7']);
    }
  } else if(stage===7) {
    // Smoked brass and recessed pistons around an enamel clock face.
    bands(1,small?[0,0,1,2,2,5,6,8]:[0,0,1,2,4,4,5,7,8,10,15,22,26],
      small?'74211161':'7312220116310');
    for(let x=1;x<m;x+=16) stamp(x,1,['881686','361476','210660']);
    function cog(cx,cy,r,clock) {
      for(let j=-r-1;j<=r+1;j++)for(let i=-r-1;i<=r+1;i++) {
        const dist=Math.hypot(i,j), angle=Math.atan2(j,i);
        const tooth=Math.cos(angle*(r>7?12:8))>-.08;
        if(dist>r+(tooth?1:-1))continue;
        let c=dist>r-2?(i+j<0?7:3):dist>r-3?8:dist>r-4?6:1;
        if(dist<r-4) c=clock?Math.cos(angle*12)>.65 && dist>r-6 ?2:5:dist<r-5?9:10;
        if(dist<1.6)c=clock?3:11;
        p(cx+i,cy+j,c);
      }
    }
    if(!small){
      for(let i=9;i<87;i+=21)stamp(i,4,['.38888388888388883.','2712222222222222172','671a9a9a9a9a9a9a176','271babababababab172',
        '0619999999999999160','.13333333333333331.','..111111111111111..']);
      for(const x of [18,43,76]) {
        stamp(x-2,11,['67677','73336','16061','17771','.626.','.727.','.161.','..7..','.161.','.727.','.626.','.767.','..3..']);
        cog(x,11,5,false);
      }
      stamp(39,23,['...33..','..3673.','.360063','16abba6','17abba7','.36aa6.','..377..']);
      cog(32,13,6,false);cog(63,13,6,false);cog(89,15,7,false);
      cog(m-1,12,11,true);
      stamp(m-4,9,['1...','.1..','..1.','...1']);
      for(let i=0;i<6;i++)art[12-i][m-1+Math.floor(i/2)]=palette[1];
      stamp(m-4,22,['3788','.367','..78','..36','.179','.7ab','.679','..36']);
    }else{
      for(let x=4;x<26;x+=9)stamp(x,4,['8833333','619aaa9','6199999','6666666']);
      cog(10,8,4,false);cog(m-1,7,5,false);
      stamp(m-2,12,['67','36','.7']);
    }
  } else if(stage===8) {
    // A floating diadem of mineral spires and a four-point star.
    bands(1,small?[0,1,2,2,4,5,9]:[0,1,1,3,4,7,12,17,20,24,29,39],
      small?'b439231':'ba3921332191');
    function shard(cx,y,r,hue) {
      const lit=hue===9?[11,10,9]:hue===6?[8,7,6]:[5,4,3];
      for(let j=0;j<r*3;j++) {
        const dx=Math.round((r-1)*(1-j/(r*3)));
        for(let k=-dx;k<=dx;k++) {
          const gleam=r>2 && j+k===r+1;
          p(cx+k+Math.floor(j/9),y+j,gleam||k===-dx?lit[0]:k<=0?lit[1]:k===dx?2:lit[2]);
        }
      }
    }
    if(!small) {
      for(let i=0;i<5;i++){
        const x=12+i*16, y=4+Math.floor(i*1.7);
        shard(x+3,y,3,9);shard(x+9,y-1,4+i%2,3);shard(x+14,y+1,2,6);
      }
      for(let x=3;x<=79;x++){
        const y=3+Math.round(4*Math.sin((x-3)*Math.PI/76));
        p(x,y,8);p(x,y+1,6);p(x,y+2,2);
      }
      for(const x of [8,37,69])stamp(x,3,['.4b4.','ab5ba','.4b4.','..4..']);
      shard(86,7,6,9);shard(93,7,7,3);
      stamp(m-13,2,['...43.......b','...342.....ab','....343...9ab','....243339ab5','.....2449ab55',
        '......239ab55','.....139ab555','....139ab5555','..139abb55555','99aabb5555555','..139abb55555',
        '....139ab5555','.....139ab555','......239ab55','.....2449ab55','....243339ab5','....343...9ab','...342.....ab','...43.......b']);
    } else {
      shard(8,4,2,6);shard(12,4,3,3);shard(19,5,2,9);
      stamp(m-8,2,['..3...ab','...3.9ab','...39ab5','..39ab55','9aabb555','..39ab55','...39ab5','...3.9ab','..3...ab']);
    }
  } else throw RangeError('No moving platform for stage '+stage);
  bar(0,0,m,5);
  return art;
}

module.exports=function(stage){return {floor:draw(stage,false),ledge:draw(stage,true)};};
