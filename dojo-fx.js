/* Dojo-FX: gemeinsames Sound-, Vibrations- und Fortschrittsmodul fuer alle Dojo-Spiele.
   Keine Dateien, keine Bibliotheken: alle Klaenge werden mit WebAudio erzeugt.
   Nutzung:  DojoFX.sfx('ok')  DojoFX.music.start('zen')  DojoFX.prog.record('math',{score:8,max:10})
   Einstellungen (localStorage 'dojo-settings'): {sound:true, music:true, haptic:true}  */
(function(){
  'use strict';
  const KEY_SET='dojo-settings', KEY_PROG='dojo-progress';
  const load=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v&&typeof v==='object'?Object.assign({},d,v):Object.assign({},d);}catch(e){return Object.assign({},d);}};
  const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
  const settings=load(KEY_SET,{sound:true,music:true,haptic:true});
  const listeners=[];
  const reduceMotion=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- Audio-Grundlage ---------- */
  let ctx=null, master=null, sfxBus=null, musicBus=null;
  function ac(){
    if(ctx) return ctx;
    const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return null;
    try{
      ctx=new AC();
      master=ctx.createGain(); master.gain.value=.9;
      const comp=ctx.createDynamicsCompressor(); comp.threshold.value=-14; comp.ratio.value=4;
      master.connect(comp).connect(ctx.destination);
      sfxBus=ctx.createGain(); sfxBus.gain.value=settings.sound?.55:0; sfxBus.connect(master);
      musicBus=ctx.createGain(); musicBus.gain.value=settings.music?.22:0; musicBus.connect(master);
    }catch(e){ctx=null;}
    return ctx;
  }
  // Browser erlauben Audio erst nach einer Beruehrung: beim ersten Tippen entsperren
  function unlock(){const c=ac(); if(c&&c.state==='suspended') c.resume().catch(()=>{});}
  ['pointerdown','keydown','touchend'].forEach(ev=>window.addEventListener(ev,unlock,{passive:true,capture:true}));
  document.addEventListener('visibilitychange',()=>{if(!ctx)return; if(document.hidden) ctx.suspend().catch(()=>{}); else if(music.playing) ctx.resume().catch(()=>{});});

  let noiseBuf=null;
  function noise(){ if(noiseBuf) return noiseBuf; const c=ctx; noiseBuf=c.createBuffer(1,c.sampleRate*.6,c.sampleRate); const d=noiseBuf.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; return noiseBuf; }

  // Ein Ton: freq (Hz oder [von,bis]), Dauer, Wellenform, Lautstaerke, Startverzoegerung
  function tone(o){
    const c=ac(); if(!c||c.state!=='running') return;
    const t=c.currentTime+(o.at||0), d=o.d||.15, g=c.createGain(), v=o.v==null?.5:o.v;
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(v,t+(o.a||.008)); g.gain.exponentialRampToValueAtTime(0.0001,t+d);
    let src;
    if(o.type==='noise'){ src=c.createBufferSource(); src.buffer=noise(); const f=c.createBiquadFilter(); f.type=o.filter||'bandpass'; f.frequency.value=o.f||1200; f.Q.value=o.q||1; src.connect(f).connect(g); }
    else { src=c.createOscillator(); src.type=o.type||'triangle'; const f=Array.isArray(o.f)?o.f:[o.f,o.f]; src.frequency.setValueAtTime(f[0],t); if(f[1]!==f[0]) src.frequency.exponentialRampToValueAtTime(Math.max(20,f[1]),t+d); if(o.det) src.detune.value=o.det; src.connect(g); }
    g.connect(o.bus||sfxBus); src.start(t); src.stop(t+d+.05);
  }
  const N=(n)=>440*Math.pow(2,(n-69)/12); // MIDI-Note -> Hz

  /* ---------- Klangbibliothek ---------- */
  const SFX={
    tap:   ()=>tone({f:[900,700],d:.06,type:'sine',v:.25}),
    select:()=>tone({f:[520,780],d:.09,type:'triangle',v:.3}),
    ok:    ()=>{[72,76,79].forEach((n,i)=>tone({f:N(n),d:.22,type:'triangle',v:.35,at:i*.07}));tone({f:N(84),d:.4,type:'sine',v:.2,at:.21});},
    bad:   ()=>{tone({f:[260,170],d:.28,type:'square',v:.16});tone({f:[250,160],d:.28,type:'sawtooth',v:.08,det:12});},
    win:   ()=>{[60,64,67,72,76,79,84].forEach((n,i)=>tone({f:N(n),d:.35,type:'triangle',v:.3,at:i*.09}));tone({f:N(72),d:1.1,type:'sine',v:.22,at:.63});tone({f:N(76),d:1.1,type:'sine',v:.18,at:.63});},
    lose:  ()=>{[67,63,60,55].forEach((n,i)=>tone({f:N(n),d:.38,type:'triangle',v:.28,at:i*.16}));},
    flip:  ()=>{tone({type:'noise',f:2400,q:.8,d:.07,v:.25});tone({f:[400,620],d:.07,type:'sine',v:.12});},
    move:  ()=>tone({f:220,d:.035,type:'square',v:.08}),
    rotate:()=>tone({f:[480,640],d:.06,type:'triangle',v:.16}),
    drop:  ()=>{tone({f:[180,60],d:.16,type:'sine',v:.5});tone({type:'noise',f:500,q:.7,d:.1,v:.25});},
    lock:  ()=>tone({f:[140,90],d:.09,type:'sine',v:.35}),
    hold:  ()=>{tone({f:[600,900],d:.08,type:'sine',v:.2});tone({f:[900,600],d:.08,type:'sine',v:.15,at:.07});},
    line:  (n)=>{n=n||1;const base=[72,74,76,79][Math.min(3,n-1)];[0,4,7,12].slice(0,n+1).forEach((s,i)=>tone({f:N(base+s),d:.25,type:'triangle',v:.3,at:i*.055}));tone({type:'noise',f:5000,filter:'highpass',d:.25,v:.12});},
    gong:  ()=>{[0,7.02,12,19].forEach((s,i)=>tone({f:N(45+s),d:2.2-i*.3,type:'sine',v:.35/(i+1),a:.005}));tone({type:'noise',f:300,q:.5,d:.3,v:.2});},
    jump:  ()=>tone({f:[300,720],d:.14,type:'square',v:.1}),
    land:  ()=>tone({type:'noise',f:700,q:.7,d:.06,v:.18}),
    smash: ()=>{tone({type:'noise',f:1800,q:.6,d:.18,v:.35});tone({f:[900,300],d:.12,type:'triangle',v:.15});},
    coin:  ()=>{tone({f:N(88),d:.08,type:'square',v:.12});tone({f:N(93),d:.25,type:'square',v:.12,at:.07});},
    hurt:  ()=>{tone({f:[500,120],d:.3,type:'sawtooth',v:.18});tone({type:'noise',f:400,d:.2,v:.2});},
    levelup:()=>{[67,71,74,79,83,86].forEach((n,i)=>tone({f:N(n),d:.18,type:'square',v:.1,at:i*.06}));},
    streak:(n)=>{n=Math.min(8,n||1);tone({f:N(72+n*2),d:.16,type:'sine',v:.22});tone({f:N(79+n*2),d:.2,type:'sine',v:.15,at:.06});},
    whoosh:()=>tone({type:'noise',f:900,filter:'bandpass',q:.6,d:.25,v:.18}),
  };
  function sfx(name,arg){ if(!settings.sound) return; const fn=SFX[name]; if(fn){ try{fn(arg);}catch(e){} } }

  /* ---------- Hintergrundmusik: ruhige pentatonische Generativ-Musik ---------- */
  const STYLES={
    zen:  {bpm:72, scale:[0,2,4,7,9], root:57, lead:'triangle', pad:true},   // A-Moll-Pentatonik, ruhig (Lernspiele)
    temple:{bpm:104,scale:[0,3,5,7,10],root:52, lead:'square',   pad:true},   // E-Moll-Pentatonik, treibend (Klotzfall)
    ice:  {bpm:96, scale:[0,2,3,7,8], root:55, lead:'triangle', pad:true},   // japanische Hirajoshi-Leiter (Gipfelsprung)
  };
  const music={playing:false,style:'zen',timer:null,step:0,next:0,intensity:0,
    start(style){ this.style=STYLES[style]?style:'zen'; this.playing=true; if(!settings.music) return; const c=ac(); if(!c) return; if(c.state==='suspended') c.resume().catch(()=>{}); if(this.timer) return; this.step=0; this.next=c.currentTime+.1; this.timer=setInterval(()=>this.tick(),60); },
    stop(){ this.playing=false; if(this.timer){clearInterval(this.timer);this.timer=null;} },
    setIntensity(x){ this.intensity=Math.max(0,Math.min(1,x)); },
    tick(){
      const c=ctx; if(!c||c.state!=='running') { if(c) this.next=c.currentTime+.1; return; }
      const S=STYLES[this.style], spb=60/(S.bpm*(1+this.intensity*.35))/2; // Achtel
      while(this.next<c.currentTime+.25){
        const s=this.step, t=this.next-c.currentTime, bar=Math.floor(s/16)%4, chordRoot=[0,-4,-2,-5][bar]; // i - VI - VII - v
        if(s%16===0&&S.pad){ [0,7,12].forEach(iv=>tone({f:N(S.root-12+chordRoot+iv),d:spb*16,type:'sine',v:.18,a:.4,at:t,bus:musicBus})); }
        if(s%4===0) tone({f:N(S.root-24+chordRoot),d:spb*3,type:'triangle',v:.35,at:t,bus:musicBus});
        if(this.style!=='zen'&&s%2===0) tone({type:'noise',f:s%8===4?1800:7000,filter:s%8===4?'bandpass':'highpass',d:s%8===4?.12:.03,v:s%8===4?.25:.08,at:t,bus:musicBus});
        const density=this.style==='zen'?.35:.5+this.intensity*.3;
        if(Math.random()<density){ const deg=S.scale[Math.floor(Math.random()*S.scale.length)], oct=Math.random()<.3?12:0; tone({f:N(S.root+deg+oct),d:spb*(Math.random()<.3?3:1.6),type:S.lead,v:S.lead==='square'?.09:.2,at:t,bus:musicBus}); }
        this.step++; this.next+=spb;
      }
    }
  };

  /* ---------- Vibration ---------- */
  function haptic(p){ if(!settings.haptic||reduceMotion) return; try{ if(navigator.vibrate) navigator.vibrate(p||12); }catch(e){} }

  /* ---------- Einstellungen ---------- */
  function set(k,v){
    settings[k]=!!v; save(KEY_SET,settings);
    if(ctx){ if(k==='sound') sfxBus.gain.setTargetAtTime(v?.55:0,ctx.currentTime,.05); if(k==='music') musicBus.gain.setTargetAtTime(v?.22:0,ctx.currentTime,.05); }
    if(k==='music'){ if(v&&music.playing&&!music.timer) music.start(music.style); }
    listeners.forEach(fn=>{try{fn(settings);}catch(e){}});
  }

  /* Fertiger Knopf (Lautsprecher + Musik) fuer jede Seite: DojoFX.mountToggles(element) */
  function mountToggles(host){
    if(!host) return;
    const wrap=document.createElement('div'); wrap.className='dfx-toggles';
    wrap.innerHTML='<button type="button" class="dfx-btn" data-k="sound"></button><button type="button" class="dfx-btn" data-k="music"></button>';
    const paint=()=>wrap.querySelectorAll('.dfx-btn').forEach(b=>{const k=b.dataset.k,on=settings[k];b.textContent=k==='sound'?(on?'🔊':'🔇'):(on?'🎵':'🎵');b.classList.toggle('off',!on);b.setAttribute('aria-pressed',on?'true':'false');b.setAttribute('aria-label',(k==='sound'?'Geräusche ':'Musik ')+(on?'aus':'an')+'schalten');b.title=(k==='sound'?'Geräusche':'Musik')+(on?' an':' aus');});
    wrap.addEventListener('click',e=>{const b=e.target.closest('.dfx-btn'); if(!b) return; unlock(); set(b.dataset.k,!settings[b.dataset.k]); sfx('tap');});
    listeners.push(paint); paint(); host.appendChild(wrap);
    if(!document.getElementById('dfx-style')){ const st=document.createElement('style'); st.id='dfx-style'; st.textContent='.dfx-toggles{display:inline-flex;gap:6px}.dfx-btn{min-width:44px;min-height:44px;border-radius:999px;border:1.5px solid rgba(255,201,74,.35);background:rgba(11,15,34,.7);color:#F4F1EA;font-size:18px;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0 10px;transition:transform .12s,border-color .2s}.dfx-btn:hover{border-color:#FFC94A}.dfx-btn:active{transform:scale(.92)}.dfx-btn.off{opacity:.45;filter:grayscale(1)}.dfx-btn.off[data-k=music]{text-decoration:line-through}.dfx-btn:focus-visible{outline:3px solid #FFC94A;outline-offset:2px}'; document.head.appendChild(st); }
  }

  /* ---------- Fortschritt (Sterne, Rekorde, Spielzaehler) ---------- */
  const prog={
    all(){ return load(KEY_PROG,{}); },
    get(id){ return this.all()[id]||{plays:0,best:0,stars:0}; },
    // result: {score, max} fuer Lernspiele (Sterne aus Prozent) oder {score} fuer Arcade (Rekord)
    record(id,result){
      const all=this.all(), p=all[id]||{plays:0,best:0,stars:0}; p.plays++; let isBest=false;
      if(result&&typeof result.score==='number'){ if(result.score>p.best){p.best=result.score; isBest=true;} }
      if(result&&result.max){ const pct=result.score/result.max, st=pct>=.9?3:pct>=.7?2:pct>=.5?1:0; if(st>p.stars) p.stars=st; p.last=st; }
      if(result&&typeof result.stars==='number'&&result.stars>p.stars) p.stars=result.stars;
      p.at=Date.now(); all[id]=p; save(KEY_PROG,all);
      return {isBest, stars:p.stars, last:p.last, plays:p.plays};
    },
    set(id,patch){ const all=this.all(); all[id]=Object.assign(all[id]||{plays:0,best:0,stars:0},patch); save(KEY_PROG,all); },
    totalStars(){ const a=this.all(); return Object.keys(a).reduce((s,k)=>s+(a[k].stars||0),0); }
  };

  window.DojoFX={sfx,tone,N,music,haptic,settings,set,mountToggles,prog,reduceMotion,unlock,onChange:fn=>listeners.push(fn)};
})();
