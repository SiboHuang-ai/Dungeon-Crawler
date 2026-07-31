(() => {
  "use strict";
  const canvas = document.getElementById("game"), ctx = canvas.getContext("2d");
  const $ = id => document.getElementById(id);
  const ui = { start:$("startScreen"),end:$("endScreen"),hud:$("hud"),spells:$("spellBar"),mobile:$("mobileControls"),help:$("desktopHelp"),modeLabel:$("modeLabel"),modeSwitch:$("modeSwitch"),upgrade:$("upgradeScreen"),campTimer:$("campTimer"),sound:$("soundButton"),health:$("healthBar"),healthText:$("healthText"),xp:$("xpBar"),xpText:$("xpText"),level:$("levelText"),enemies:$("enemyText"),objective:$("objectiveText"),bossHud:$("bossHud"),bossBar:$("bossBar"),message:$("message"),stats:$("endStats"),retry:$("retryButton"),joystick:$("joystick"),fire:$("fireButton") };
  const VIEW={w:1100,h:680}, WORLD={w:3000,h:1900}, C={acid:"#c9ff56",violet:"#9d74ff",ice:"#71ddff",red:"#ff6c68"};
  const keys={}, mouse={x:550,y:340,down:false}, stick={x:0,y:0,active:false,id:null}, camera={x:0,y:0};
  let state="title",mode="computer",player,enemies=[],shots=[],particles=[],rings=[],walls=[],decor=[],roundGates=[],bossDoor,bossStarted=false,bossDefeated=false,selected="bolt",kills=0,currentRound=1,lastCampRound=0,campInterval,last=0,lastCast=0,shake=0,msgTimer,audioOn=true,audioCtx;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), rnd=(a,b)=>Math.random()*(b-a)+a, d2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

  function tone(f,d=.06,type="sine",v=.025){if(!audioOn)return;try{audioCtx||=new(window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+d);o.connect(g).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+d)}catch(_){}}
  function message(t,ms=1500){ui.message.textContent=t;ui.message.classList.remove("hidden");clearTimeout(msgTimer);msgTimer=setTimeout(()=>ui.message.classList.add("hidden"),ms)}
  function burst(x,y,color,n=9,s=150){for(let i=0;i<n;i++){const a=rnd(0,Math.PI*2),q=rnd(s*.25,s);particles.push({x,y,vx:Math.cos(a)*q,vy:Math.sin(a)*q,life:rnd(.3,.7),max:.7,size:rnd(2,5),color})}}

  function buildDungeon(){
    walls=[];decor=[];
    const add=(x,y,w,h)=>walls.push({x,y,w,h});
    // Outer shell and room dividers; gaps are doors and corridors.
    add(0,0,3000,48);add(0,1852,3000,48);add(0,0,48,1900);add(2952,0,48,1900);
    add(700,48,42,260);add(700,430,42,430);add(700,980,42,390);add(700,1490,42,362);
    add(1420,48,42,440);add(1420,610,42,310);add(1420,1040,42,420);add(1420,1580,42,272);
    add(2160,48,42,330);add(2160,500,42,490);add(2160,1110,42,290);add(2160,1520,42,332);
    add(48,610,260,42);add(430,610,270,42);add(742,610,260,42);add(1125,610,295,42);
    add(1462,610,280,42);add(1860,610,300,42);add(2202,610,260,42);add(2580,610,372,42);
    add(48,1260,320,42);add(490,1260,210,42);add(742,1260,320,42);add(1185,1260,235,42);
    add(1462,1260,245,42);add(1830,1260,330,42);add(2202,1260,255,42);add(2580,1260,372,42);
    // Cover pieces create sightline play.
    [[250,280,170,38],[980,250,38,190],[1010,900,210,38],[1640,250,180,38],[1800,870,38,200],[2350,280,190,38],[300,930,38,170],[940,1510,200,38],[1640,1560,38,170],[2420,1550,210,38]].forEach(v=>add(...v));
    const gateOne=[{x:700,y:308,w:42,h:122,open:false},{x:700,y:860,w:42,h:120,open:false},{x:700,y:1370,w:42,h:120,open:false}];
    const gateTwo=[{x:1420,y:488,w:42,h:122,open:false},{x:1420,y:920,w:42,h:120,open:false},{x:1420,y:1460,w:42,h:120,open:false}];
    const bossGates=[{x:2160,y:378,w:42,h:122,open:false,boss:true},{x:2160,y:990,w:42,h:120,open:false,boss:true},{x:2160,y:1400,w:42,h:120,open:false,boss:true}];
    bossDoor=bossGates[2];roundGates=[gateOne,gateTwo,bossGates];walls.push(...gateOne,...gateTwo,...bossGates);
    for(let i=0;i<80;i++)decor.push({x:rnd(80,2920),y:rnd(80,1820),r:rnd(2,7),a:rnd(.03,.12)});
  }
  function circleRect(x,y,r,w){const nx=clamp(x,w.x,w.x+w.w),ny=clamp(y,w.y,w.y+w.h);return Math.hypot(x-nx,y-ny)<r}
  function blocked(x,y,r=14){return walls.some(w=>!w.open&&circleRect(x,y,r,w))}
  function moveBody(b,dx,dy){const nx=b.x+dx;if(!blocked(nx,b.y,b.r))b.x=nx;const ny=b.y+dy;if(!blocked(b.x,ny,b.r))b.y=ny;b.x=clamp(b.x,b.r,WORLD.w-b.r);b.y=clamp(b.y,b.r,WORLD.h-b.r)}
  function segRect(x1,y1,x2,y2,r){let t0=0,t1=1,dx=x2-x1,dy=y2-y1;for(const [p,q] of [[-dx,x1-r.x],[dx,r.x+r.w-x1],[-dy,y1-r.y],[dy,r.y+r.h-y1]]){if(p===0){if(q<0)return false;continue}const t=q/p;if(p<0){if(t>t1)return false;if(t>t0)t0=t}else{if(t<t0)return false;if(t<t1)t1=t}}return true}
  function hasSight(a,b){return !walls.some(w=>!w.open&&segRect(a.x,a.y,b.x,b.y,w))}

  function enemy(type,x,y,stage){const boss=type==="boss",brute=type==="brute",hp=boss?520:brute?82:42;return{type,x,y,stage,homeX:x,homeY:y,r:boss?42:brute?23:16,hp,maxHp:hp,speed:boss?88:brute?65:82,damage:boss?18:brute?15:9,awake:boss,alert:0,hit:0,slow:0,cool:rnd(.5,1.5),phase:rnd(0,9)}}
  function populate(){
    enemies=[
      enemy("wisp",430,360,1),enemy("brute",350,1030,1),enemy("wisp",530,1510,1),enemy("wisp",300,760,1),
      enemy("wisp",950,340,2),enemy("brute",1200,820,2),enemy("wisp",930,980,2),enemy("wisp",1120,1600,2),enemy("brute",1000,1450,2),
      enemy("brute",1730,320,3),enemy("wisp",1900,860,3),enemy("brute",1680,1090,3),enemy("wisp",1920,1530,3),enemy("wisp",1800,1720,3),
      enemy("boss",2580,1580,4)
    ];
  }
  function reset(){
    buildDungeon();populate();shots=[];particles=[];rings=[];kills=0;currentRound=1;lastCampRound=0;bossStarted=false;bossDefeated=false;selected="bolt";clearInterval(campInterval);ui.upgrade.classList.add("hidden");
    player={x:180,y:180,r:15,hp:100,maxHp:100,speed:225,inv:0,level:1,xp:0,next:4,power:1,arcPower:1,frostPower:1,novaPower:1,unlocked:{bolt:true,frost:false,nova:false},angle:0};
    document.querySelectorAll(".spell").forEach((b,i)=>{b.classList.toggle("active",i===0);b.classList.toggle("locked",i>0)});
    $("boltLevel").textContent="LV.1";$("frostLevel").textContent="LEARN AT CAMP";$("novaLevel").textContent="LEARN AT CAMP";
    updateHud();message("FIND AND CLEAR THE DUNGEON",1700);
  }
  function setMode(chosen){mode=chosen;ui.mobile.classList.toggle("hidden",mode!=="mobile"||state!=="playing");ui.help.classList.toggle("hidden",mode==="mobile");ui.modeLabel.textContent=mode==="mobile"?"MOBILE MODE":"COMPUTER MODE";ui.modeSwitch.textContent=mode==="mobile"?"⌨ SWITCH TO COMPUTER":"◎ SWITCH TO PHONE";stick.x=stick.y=0;mouse.down=false}
  function start(chosen){state="playing";ui.start.classList.add("hidden");ui.end.classList.add("hidden");ui.hud.classList.remove("hidden");ui.spells.classList.remove("hidden");ui.modeSwitch.classList.remove("hidden");reset();setMode(chosen);tone(360,.12,"triangle",.04)}

  function levelUp(){
    player.level++;player.power=1+(player.level-1)*.22;player.maxHp+=10;player.hp=player.maxHp;player.next+=player.level+2;
    message(`MAGE LEVEL ${player.level} · HEALTH RESTORED`,1600);
    rings.push({x:player.x,y:player.y,r:10,life:.8,color:C.acid});burst(player.x,player.y,C.acid,30,260);tone(660,.35,"sine",.05)
  }
  function gainXp(n=1){player.xp+=n;while(player.xp>=player.next){player.xp-=player.next;levelUp()}}
  function selectSpell(name){if(!player.unlocked[name]){message("LEARN THIS SPELL AT THE NEXT CAMP",1000);return}selected=name;document.querySelectorAll(".spell").forEach(b=>b.classList.toggle("active",b.dataset.spell===name));tone(name==="bolt"?500:name==="frost"?750:230,.04)}
  function aimTarget(){
    let best=null,bd=Infinity;for(const e of enemies){if(e.hp<=0||e.stage>currentRound)continue;const d=d2(player,e);if(d<bd&&d<650&&hasSight(player,e)){best=e;bd=d}}return best
  }
  function cast(tx,ty){
    if(state!=="playing")return;const now=performance.now(),cd=selected==="bolt"?190:selected==="frost"?600:1100;if(now-lastCast<cd)return;lastCast=now;
    if(mode==="mobile"&&(tx==null||ty==null)){const t=aimTarget();if(t){tx=t.x;ty=t.y}else{tx=player.x+Math.cos(player.angle)*400;ty=player.y+Math.sin(player.angle)*400}}
    tx??=camera.x+mouse.x;ty??=camera.y+mouse.y;const a=Math.atan2(ty-player.y,tx-player.x);player.angle=a;
    if(selected==="nova"){rings.push({x:player.x,y:player.y,r:10,life:.48,color:C.violet});enemies.forEach(e=>{if(e.stage<=currentRound&&d2(player,e)<175&&hasSight(player,e))hitEnemy(e,35*player.power*player.novaPower)});burst(player.x,player.y,C.violet,24,260);shake=8;tone(120,.18,"sawtooth",.04)}
    else {const frost=selected==="frost",speed=frost?380:590,mult=frost?player.frostPower:player.arcPower;shots.push({owner:"player",type:selected,x:player.x,y:player.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,r:frost?10:6,damage:(frost?23:25)*player.power*mult,life:frost?2.1:1.5,color:frost?C.ice:C.acid});burst(player.x+Math.cos(a)*18,player.y+Math.sin(a)*18,frost?C.ice:C.acid,4,70);tone(frost?800:620,.06,frost?"sine":"square",.022)}
  }
  function hitEnemy(e,n){e.hp-=n;e.hit=.12;e.awake=true;e.alert=4;burst(e.x,e.y,e.type==="boss"?C.violet:C.acid,5,90);if(e.hp<=0){kills++;gainXp(e.type==="boss"?4:e.type==="brute"?2:1);burst(e.x,e.y,e.type==="boss"?C.violet:C.red,e.type==="boss"?40:14,220);shake=e.type==="boss"?14:5;tone(e.type==="boss"?70:140,.14,"sawtooth",.04);if(e.type==="boss"){bossDefeated=true;setTimeout(win,700)}}}
  function hurt(n){if(player.inv>0)return;player.hp-=n;player.inv=.65;shake=8;burst(player.x,player.y,C.red,12,170);tone(85,.18,"square",.04);if(player.hp<=0)lose()}
  function lose(){state="ended";ui.end.classList.remove("hidden");ui.hud.classList.add("hidden");ui.spells.classList.add("hidden");ui.mobile.classList.add("hidden");ui.modeSwitch.classList.add("hidden");$("endTitle").textContent="THE VAULT CLAIMS YOU";ui.stats.textContent=`Spell level ${player.level} · ${kills} foes banished`}
  function win(){state="ended";ui.end.classList.remove("hidden");ui.hud.classList.add("hidden");ui.spells.classList.add("hidden");ui.mobile.classList.add("hidden");ui.modeSwitch.classList.add("hidden");$("endTitle").textContent="THE WARDEN FALLS";ui.stats.textContent=`Spell level ${player.level} · ${kills} foes banished · Vault conquered`;tone(440,.5,"sine",.05)}
  function openCamp(){
    if(lastCampRound===currentRound||currentRound>3)return;lastCampRound=currentRound;state="camp";ui.mobile.classList.add("hidden");ui.upgrade.classList.remove("hidden");$("clearedRound").textContent=currentRound;$("frostOffer").textContent=player.unlocked.frost?"EMPOWER FROST RUNE":"LEARN FROST RUNE";$("novaOffer").textContent=player.unlocked.nova?"EMPOWER VOID NOVA":"LEARN VOID NOVA";
    let remaining=12;ui.campTimer.textContent=remaining;clearInterval(campInterval);campInterval=setInterval(()=>{remaining--;ui.campTimer.textContent=Math.max(0,remaining);if(remaining<=0)chooseUpgrade("arc")},1000);tone(420,.25,"sine",.04)
  }
  function chooseUpgrade(kind){
    if(state!=="camp")return;clearInterval(campInterval);
    if(kind==="arc"){player.arcPower+=.25;$("boltLevel").textContent=`+${Math.round((player.arcPower-1)*100)}%`;message("ARC BOLT EMPOWERED",1200)}
    if(kind==="frost"){if(!player.unlocked.frost){player.unlocked.frost=true;document.querySelector('[data-spell="frost"]').classList.remove("locked");$("frostLevel").textContent="LEARNED"}else{player.frostPower+=.3;$("frostLevel").textContent=`+${Math.round((player.frostPower-1)*100)}%`}message(player.frostPower>1?"FROST RUNE EMPOWERED":"FROST RUNE LEARNED",1200)}
    if(kind==="nova"){if(!player.unlocked.nova){player.unlocked.nova=true;document.querySelector('[data-spell="nova"]').classList.remove("locked");$("novaLevel").textContent="LEARNED"}else{player.novaPower+=.3;$("novaLevel").textContent=`+${Math.round((player.novaPower-1)*100)}%`}message(player.novaPower>1?"VOID NOVA EMPOWERED":"VOID NOVA LEARNED",1200)}
    roundGates[currentRound-1].forEach(g=>g.open=true);currentRound++;player.hp=Math.min(player.maxHp,player.hp+35);ui.upgrade.classList.add("hidden");state="playing";setMode(mode);message(currentRound===4?"THE WARDEN'S GATE IS OPEN":`DUNGEON WING ${currentRound} OPEN`,1800)
  }
  function updateHud(){if(!player)return;ui.health.style.width=`${Math.max(0,player.hp/player.maxHp*100)}%`;ui.healthText.textContent=`${Math.ceil(Math.max(0,player.hp))} / ${player.maxHp}`;ui.xp.style.width=`${player.xp/player.next*100}%`;ui.xpText.textContent=`${player.xp} / ${player.next} ESSENCE`;ui.level.textContent=`MAGE LV. ${player.level}`;const living=enemies.filter(e=>e.type!=="boss"&&e.stage===currentRound&&e.hp>0).length;ui.enemies.textContent=living;ui.objective.textContent=currentRound<=3?(living?`ROUND ${currentRound} · CLEAR THIS WING`:`ROUND ${currentRound} CLEARED`):bossDefeated?"VAULT CONQUERED":bossStarted?"DEFEAT THE WARDEN":"ENTER THE BOSS CHAMBER";const boss=enemies.find(e=>e.type==="boss"&&e.hp>0);ui.bossHud.classList.toggle("hidden",!bossStarted||!boss);if(boss)ui.bossBar.style.width=`${Math.max(0,boss.hp/boss.maxHp*100)}%`}

  function update(dt){
    if(state!=="playing")return;player.inv-=dt;
    let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0),dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);if(mode==="mobile"){dx=stick.x;dy=stick.y}
    const l=Math.hypot(dx,dy)||1;moveBody(player,dx/l*player.speed*dt,dy/l*player.speed*dt);
    if(mode==="computer"){player.angle=Math.atan2(camera.y+mouse.y-player.y,camera.x+mouse.x-player.x);if(mouse.down)cast()}
    const roundFoes=enemies.filter(e=>e.type!=="boss"&&e.stage===currentRound&&e.hp>0);if(currentRound<=3&&!roundFoes.length)openCamp();
    if(bossDoor.open&&!bossStarted&&player.x>2200&&player.y>1300){bossStarted=true;enemies.find(e=>e.type==="boss").awake=true;message("THE VAULT WARDEN",1800)}
    enemies.forEach(e=>{
      if(e.hp<=0||e.stage>currentRound)return;e.hit-=dt;e.slow-=dt;e.cool-=dt;e.phase+=dt;
      if(e.type==="boss"&&!bossStarted)return;
      const distance=d2(e,player),visible=distance<(e.type==="boss"?800:460)&&hasSight(e,player);
      if(visible){e.awake=true;e.alert=3.5}else e.alert-=dt;
      if(!e.awake||e.alert<=0){if(d2(e,{x:e.homeX,y:e.homeY})>8){const a=Math.atan2(e.homeY-e.y,e.homeX-e.x);moveBody(e,Math.cos(a)*e.speed*.45*dt,Math.sin(a)*e.speed*.45*dt)}return}
      const a=Math.atan2(player.y-e.y,player.x-e.x);if(distance>e.r+player.r+7)moveBody(e,Math.cos(a)*e.speed*(e.slow>0?.45:1)*dt,Math.sin(a)*e.speed*(e.slow>0?.45:1)*dt);else hurt(e.damage);
      if((e.type==="boss"||e.type==="wisp")&&visible&&e.cool<=0){e.cool=e.type==="boss"?1.25:2.1;const count=e.type==="boss"?7:1;for(let i=0;i<count;i++){const q=count===1?a:a+(i-(count-1)/2)*.2;shots.push({owner:"enemy",x:e.x,y:e.y,vx:Math.cos(q)*190,vy:Math.sin(q)*190,r:7,damage:e.type==="boss"?12:8,life:4,color:e.type==="boss"?C.violet:C.red})}}
    });
    shots.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(blocked(p.x,p.y,p.r)){p.life=0;burst(p.x,p.y,p.color,3,55);return}if(p.owner==="player"){for(const e of enemies){if(e.hp>0&&e.stage<=currentRound&&d2(p,e)<p.r+e.r){hitEnemy(e,p.damage);if(p.type==="frost")e.slow=2.6;p.life=0;break}}}else if(d2(p,player)<p.r+player.r){hurt(p.damage);p.life=0}});
    shots=shots.filter(p=>p.life>0);enemies=enemies.filter(e=>e.hp>0);
    rings.forEach(r=>{r.life-=dt;r.r+=350*dt});rings=rings.filter(r=>r.life>0);particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.94;p.vy*=.94;p.life-=dt});particles=particles.filter(p=>p.life>0);
    camera.x+=(clamp(player.x-VIEW.w/2,0,WORLD.w-VIEW.w)-camera.x)*Math.min(1,dt*7);camera.y+=(clamp(player.y-VIEW.h/2,0,WORLD.h-VIEW.h)-camera.y)*Math.min(1,dt*7);updateHud()
  }

  function poly(x,y,r,sides,rot=0){ctx.beginPath();for(let i=0;i<sides;i++){const a=rot+i*Math.PI*2/sides;ctx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r)}ctx.closePath()}
  function draw(){
    ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle="#0d1017";ctx.fillRect(0,0,VIEW.w,VIEW.h);ctx.save();
    if(shake>.2){ctx.translate(rnd(-shake,shake),rnd(-shake,shake));shake*=.82}ctx.translate(-camera.x,-camera.y);
    ctx.fillStyle="#171b24";ctx.fillRect(0,0,WORLD.w,WORLD.h);
    const tile=64,sx=Math.floor(camera.x/tile)*tile,sy=Math.floor(camera.y/tile)*tile;for(let y=sy;y<camera.y+VIEW.h+tile;y+=tile)for(let x=sx;x<camera.x+VIEW.w+tile;x+=tile){ctx.strokeStyle="rgba(125,137,156,.06)";ctx.strokeRect(x,y,tile,tile);if(((x+y)/tile)%4===0){ctx.fillStyle="rgba(255,255,255,.012)";ctx.fillRect(x+3,y+3,tile-6,tile-6)}}
    decor.forEach(q=>{if(q.x>camera.x-20&&q.x<camera.x+VIEW.w+20&&q.y>camera.y-20&&q.y<camera.y+VIEW.h+20){ctx.fillStyle=`rgba(157,116,255,${q.a})`;ctx.fillRect(q.x,q.y,q.r,q.r)}});
    walls.forEach(w=>{if(w.open)return;ctx.fillStyle="rgba(0,0,0,.5)";ctx.fillRect(w.x+10,w.y+12,w.w,w.h);ctx.fillStyle=w.boss?"#4b3261":"#3a424f";ctx.fillRect(w.x,w.y,w.w,w.h);ctx.fillStyle=w.boss?"#6d4d87":"#596473";ctx.fillRect(w.x,w.y,w.w,7);ctx.fillStyle="rgba(10,12,17,.35)";for(let y=w.y+17;y<w.y+w.h;y+=22)for(let x=w.x+4;x<w.x+w.w;x+=30){ctx.fillRect(x+(Math.floor((y-w.y)/22)%2)*10,y,22,3)}ctx.strokeStyle=w.boss?C.violet:"#697586";ctx.lineWidth=2;ctx.strokeRect(w.x+1,w.y+1,w.w-2,w.h-2)});
    if(bossDoor?.open&&!bossDefeated){ctx.strokeStyle=C.violet;ctx.lineWidth=4;ctx.strokeRect(2170,1410,22,100)}
    rings.forEach(r=>{ctx.globalAlpha=Math.max(0,r.life*2);ctx.strokeStyle=r.color;ctx.lineWidth=8;ctx.beginPath();ctx.arc(r.x,r.y,r.r,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1});
    enemies.forEach(e=>{if(e.stage>currentRound)return;ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.phase*.25);const col=e.hit>0?"#fff":e.type==="boss"?C.violet:e.type==="brute"?C.red:"#dce2ea";ctx.shadowColor=col;ctx.shadowBlur=e.awake?18:5;ctx.fillStyle=col;poly(0,0,e.r,e.type==="wisp"?4:e.type==="brute"?6:8,Math.PI/4);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle="#151922";poly(0,0,e.r*.55,e.type==="wisp"?4:6);ctx.fill();if(!e.awake){ctx.fillStyle="#7c8592";ctx.font="12px DM Mono";ctx.fillText("Z",e.r*.7,-e.r*.7)}if(e.slow>0){ctx.strokeStyle=C.ice;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,e.r+5,0,Math.PI*2);ctx.stroke()}ctx.restore();if(e.type!=="boss"&&e.hp<e.maxHp){ctx.fillStyle="#292e38";ctx.fillRect(e.x-18,e.y-e.r-10,36,3);ctx.fillStyle=C.red;ctx.fillRect(e.x-18,e.y-e.r-10,36*e.hp/e.maxHp,3)}});
    shots.forEach(p=>{ctx.shadowColor=p.color;ctx.shadowBlur=15;ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0});
    if(player){ctx.save();ctx.translate(player.x,player.y);ctx.rotate(player.angle);ctx.globalAlpha=player.inv>0&&Math.floor(player.inv*18)%2?.35:1;ctx.shadowColor=C.acid;ctx.shadowBlur=20;ctx.fillStyle="#edf5dc";poly(0,0,player.r,4,Math.PI/4);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle=C.acid;ctx.fillRect(5,-3,20,6);ctx.fillStyle="#151922";poly(0,0,7,4,Math.PI/4);ctx.fill();ctx.restore()}
    particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size)});ctx.globalAlpha=1;ctx.restore();
    // Mini-map: explored structure overview and player position.
    if(state==="playing"){const mw=118,mh=74,mx=VIEW.w-mw-16,my=75;ctx.fillStyle="rgba(8,10,15,.78)";ctx.fillRect(mx,my,mw,mh);ctx.strokeStyle="#3a424f";ctx.strokeRect(mx,my,mw,mh);ctx.fillStyle="rgba(145,155,170,.24)";walls.forEach(w=>{if(!w.open)ctx.fillRect(mx+w.x/WORLD.w*mw,my+w.y/WORLD.h*mh,Math.max(1,w.w/WORLD.w*mw),Math.max(1,w.h/WORLD.h*mh))});ctx.fillStyle=C.acid;ctx.beginPath();ctx.arc(mx+player.x/WORLD.w*mw,my+player.y/WORLD.h*mh,2.5,0,Math.PI*2);ctx.fill();ctx.fillStyle=C.violet;ctx.fillRect(mx+2580/WORLD.w*mw-2,my+1580/WORLD.h*mh-2,4,4)}
  }
  function loop(t){const dt=Math.min((t-last)/1000||0,.033);last=t;update(dt);draw();requestAnimationFrame(loop)}

  document.querySelectorAll(".mode-card").forEach(b=>b.addEventListener("click",()=>start(b.dataset.mode)));
  ui.modeSwitch.addEventListener("click",()=>setMode(mode==="mobile"?"computer":"mobile"));
  document.querySelectorAll(".upgrade-card").forEach(b=>b.addEventListener("click",()=>chooseUpgrade(b.dataset.upgrade)));
  document.querySelectorAll(".spell").forEach(b=>b.addEventListener("pointerdown",e=>{e.stopPropagation();selectSpell(b.dataset.spell)}));
  addEventListener("keydown",e=>{keys[e.key.toLowerCase()]=true;if(["1","2","3"].includes(e.key))selectSpell(["bolt","frost","nova"][+e.key-1]);if(e.code==="Space"){e.preventDefault();cast()}});
  addEventListener("keyup",e=>keys[e.key.toLowerCase()]=false);
  canvas.addEventListener("pointermove",e=>{const r=canvas.getBoundingClientRect();mouse.x=(e.clientX-r.left)*VIEW.w/r.width;mouse.y=(e.clientY-r.top)*VIEW.h/r.height});
  canvas.addEventListener("pointerdown",e=>{if(state!=="playing")return;const r=canvas.getBoundingClientRect();mouse.x=(e.clientX-r.left)*VIEW.w/r.width;mouse.y=(e.clientY-r.top)*VIEW.h/r.height;if(mode==="computer"){mouse.down=true;cast()}else cast(camera.x+mouse.x,camera.y+mouse.y)});
  addEventListener("pointerup",()=>mouse.down=false);canvas.addEventListener("contextmenu",e=>e.preventDefault());
  function stickMove(e){if(e.pointerId!==stick.id)return;const r=ui.joystick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,d=Math.hypot(dx,dy),max=r.width*.3,a=Math.atan2(dy,dx),m=Math.min(1,d/max);stick.x=Math.cos(a)*m;stick.y=Math.sin(a)*m;ui.joystick.querySelector("i").style.transform=`translate(${Math.cos(a)*Math.min(d,max)}px,${Math.sin(a)*Math.min(d,max)}px)`}
  ui.joystick.addEventListener("pointerdown",e=>{stick.id=e.pointerId;stick.active=true;ui.joystick.setPointerCapture(e.pointerId);stickMove(e)});ui.joystick.addEventListener("pointermove",stickMove);ui.joystick.addEventListener("pointerup",()=>{stick.id=null;stick.x=stick.y=0;ui.joystick.querySelector("i").style.transform=""});
  let fireTimer;const fireStart=e=>{e.preventDefault();ui.fire.classList.add("firing");cast();fireTimer=setInterval(()=>cast(),80)},fireEnd=()=>{ui.fire.classList.remove("firing");clearInterval(fireTimer)};ui.fire.addEventListener("pointerdown",fireStart);ui.fire.addEventListener("pointerup",fireEnd);ui.fire.addEventListener("pointercancel",fireEnd);
  ui.sound.addEventListener("click",()=>{audioOn=!audioOn;ui.sound.textContent=audioOn?"♪":"×";ui.sound.setAttribute("aria-label",audioOn?"Mute sound":"Enable sound");if(audioOn)tone(500)});
  function resizeView(){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;VIEW.h=680;VIEW.w=clamp(Math.round(VIEW.h*r.width/r.height),380,1100);canvas.width=VIEW.w;canvas.height=VIEW.h}
  addEventListener("resize",resizeView);resizeView();
  ui.retry.addEventListener("click",()=>start(mode));requestAnimationFrame(loop);
})();
