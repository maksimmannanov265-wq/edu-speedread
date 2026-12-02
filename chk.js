
(function(){
"use strict";
var TG=window.Telegram&&window.Telegram.WebApp?window.Telegram.WebApp:null;
var D=window.SR_DATA||{texts:[],lessons:[]};
var TEXTS=D.texts||[],LESSONS=D.lessons||[];
function tg(f){try{if(TG&&typeof TG[f]==="function"){return TG[f].apply(TG,Array.prototype.slice.call(arguments,1));}}catch(e){}}
function $(s){return document.querySelector(s)}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function words(s){return String(s).trim().split(/\s+/).filter(Boolean)}

/* ---------- storage ---------- */
var KEYS=["sr_state","sr_tests","sr_drills","sr_pacer"];
var S={seen:[],testIdx:0,pacerIdx:0,days:[],set:{sound:true,haptic:true,theme:"auto"},tests:[],drills:[],pacer:[]};
var Store={
 cloud:function(){try{return TG&&TG.CloudStorage&&TG.initData?TG.CloudStorage:null}catch(e){return null}},
 get:function(k,cb){var c=this.cloud(),done=false;function fin(v){if(done)return;done=true;cb(v)}
  function loc(){var v=null;try{v=localStorage.getItem(k)}catch(e){}fin(v)}
  if(!c)return loc();
  try{setTimeout(function(){if(!done)loc()},2500);c.getItem(k,function(err,v){if(err||!v)loc();else fin(v)})}catch(e){loc()}},
 set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}var c=this.cloud();if(c){try{c.setItem(k,v,function(){})}catch(e){}}}
};
function parse(v,d){try{var x=JSON.parse(v);return x==null?d:x}catch(e){return d}}
function load(cb){var n=0,r={};KEYS.forEach(function(k){Store.get(k,function(v){r[k]=v;if(++n===KEYS.length){
 var m=parse(r.sr_state,{});S.seen=m.seen||[];S.testIdx=m.testIdx||0;S.pacerIdx=m.pacerIdx||0;S.days=m.days||[];S.set=Object.assign({sound:true,haptic:true,theme:"auto"},m.set||{});
 S.tests=parse(r.sr_tests,[]);S.drills=parse(r.sr_drills,[]);S.pacer=parse(r.sr_pacer,[]);cb()}})})}
function fit(a){var s=JSON.stringify(a);while(s.length>3900&&a.length){a.shift();s=JSON.stringify(a)}return s}
function save(){S.tests=S.tests.slice(-100);S.drills=S.drills.slice(-100);S.pacer=S.pacer.slice(-100);S.days=S.days.slice(-60);
 Store.set("sr_state",JSON.stringify({seen:S.seen,testIdx:S.testIdx,pacerIdx:S.pacerIdx,days:S.days,set:S.set}));
 Store.set("sr_tests",fit(S.tests));Store.set("sr_drills",fit(S.drills));Store.set("sr_pacer",fit(S.pacer))}
function today(d){d=d||new Date();return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2)}
function touchDay(){var t=today();if(S.days.indexOf(t)<0)S.days.push(t)}
function streak(){var n=0,d=new Date();if(S.days.indexOf(today(d))<0)d.setDate(d.getDate()-1);
 while(S.days.indexOf(today(d))>=0){n++;d.setDate(d.getDate()-1)}return n}

/* ---------- feedback ---------- */
var actx=null;
function beep(f,l){if(!S.set.sound)return;try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();var o=actx.createOscillator(),g=actx.createGain();o.frequency.value=f;g.gain.value=.06;o.connect(g);g.connect(actx.destination);o.start();o.stop(actx.currentTime+l)}catch(e){}}
function hap(t){if(!S.set.haptic)return;try{var H=TG&&TG.HapticFeedback;if(!H)return;
 if(t==="ok")H.notificationOccurred("success");else if(t==="bad")H.notificationOccurred("error");else if(t==="sel")H.selectionChanged();else H.impactOccurred("light")}catch(e){}}
function good(){hap("ok");beep(880,.12)}function bad(){hap("bad");beep(180,.2)}function tap(){hap("tap")}

/* ---------- theme ---------- */
function applyTheme(){var t=S.set.theme,dark;
 if(t==="auto"){dark=TG&&TG.colorScheme?TG.colorScheme==="dark":(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches)}else dark=t==="dark";
 document.documentElement.setAttribute("data-theme",dark?"dark":"light");
 var c=dark?"#0f1226":"#f4f6ff";tg("setHeaderColor",c);tg("setBackgroundColor",c);tg("setBottomBarColor",c)}

/* ---------- nav ---------- */
var TABS=[["home","🏠","Главная"],["lessons","📚","Уроки"],["train","⚡","Тренинг"],["stats","📊","Успехи"],["settings","⚙️","Ещё"]];
var PARENT={lesson:"lessons",schulte:"train",pacer:"train",test:"train"};
var cur="home",cleanup=null,ready=false;
function go(name,arg){if(typeof cleanup==="function"){try{cleanup()}catch(e){}}cleanup=null;cur=name;
 var v=$("#view");v.innerHTML="";v.scrollTop=0;var el=document.createElement("div");el.className="screen";v.appendChild(el);
 var base=PARENT[name]||name;
 Array.prototype.forEach.call($("#tabs").children,function(b){b.classList.toggle("on",b.getAttribute("data-t")===base)});
 var sub=!!PARENT[name];
 try{var bb=TG&&TG.BackButton;if(bb){if(sub)bb.show();else bb.hide()}}catch(e){}
 $("#tabs").classList.toggle("hide",name==="test"&&arg&&arg.running);
 (R[name]||R.home)(el,arg)}
function back(){var p=PARENT[cur];go(p||"home")}
function mkTabs(){var t=$("#tabs");TABS.forEach(function(x){var b=document.createElement("button");b.setAttribute("data-t",x[0]);b.innerHTML="<i>"+x[1]+"</i>"+x[2];
 b.onclick=function(){tap();go(x[0])};t.appendChild(b)})}
function btn(txt,cls,fn){var b=document.createElement("button");b.className="btn "+(cls||"");b.textContent=txt;b.onclick=function(){tap();fn()};return b}

/* ---------- derived ---------- */
function bestEff(){return S.tests.reduce(function(m,t){return Math.max(m,t[4])},0)}
function bestWpm(){return S.tests.reduce(function(m,t){return Math.max(m,t[2])},0)}
function bestSch(size){var m=null;S.drills.forEach(function(d){if(d[1]===size&&(m===null||d[2]<m))m=d[2]});return m}
function level(){var e=bestEff();return e>=500?"Мастер":e>=300?"Скорочтец":e>=150?"Читатель":"Новичок"}
function fmt(x){return (x/10).toFixed(1)+" с"}
var BADGES=[
 ["🎯","Первый тест",function(){return S.tests.length>=1}],
 ["🔥","Серия 7 дней",function(){return streak()>=7}],
 ["🚀","400 эфф. сл/мин",function(){return bestEff()>=400}],
 ["📖","Все уроки прочитаны",function(){return LESSONS.length>0&&S.seen.length>=LESSONS.length}],
 ["🧩","Шульте 5×5 быстрее 30 с",function(){var b=bestSch(5);return b!==null&&b<300}],
 ["⏱️","10 тестов",function(){return S.tests.length>=10}],
 ["🧠","Понимание 100%",function(){return S.tests.some(function(t){return t[3]>=100})}],
 ["🏁","Шульте 3×3 быстрее 8 с",function(){var b=bestSch(3);return b!==null&&b<80}],
 ["⚡","Режим RSVP 600+",function(){return S.pacer.some(function(p){return p[1]>=600&&p[2]>=67})}]
];

/* ---------- screens ---------- */
var R={};
R.home=function(el){
 var u=TG&&TG.initDataUnsafe&&TG.initDataUnsafe.user,name=u&&u.first_name?u.first_name:"друг";
 var t=today(),hasTest=S.tests.some(function(x){return x[0]===t}),hasSch=S.drills.some(function(x){return x[0]===t}),
 nextL=-1;for(var i=0;i<LESSONS.length;i++){if(S.seen.indexOf(i)<0){nextL=i;break}}
 var rec;
 if(nextL>=0&&!hasTest&&S.seen.length<1)rec=["📚","Урок: "+LESSONS[nextL].title,function(){go("lesson",nextL)}];
 else if(!hasTest)rec=["⏱️","Тест скорости чтения",function(){go("test")}];
 else if(!hasSch)rec=["🧩","Таблица Шульте",function(){go("schulte")}];
 else if(nextL>=0)rec=["📚","Урок: "+LESSONS[nextL].title,function(){go("lesson",nextL)}];
 else rec=["🎬","Тренажёр RSVP",function(){go("pacer")}];
 el.innerHTML="<h1>Привет, "+esc(name)+"! 👋</h1><div class='mut'>Уровень: <b>"+level()+"</b></div>"+
 "<div class='card item' id='rec'><div class='n' style='font-size:22px'>"+rec[0]+"</div><div><div class='mut'>Рекомендуем сегодня</div><b>"+esc(rec[1])+"</b></div></div>"+
 "<div class='grid2'><div class='stat'><b>🔥 "+streak()+"</b><span>дней подряд</span></div><div class='stat'><b>"+(bestWpm()||"—")+"</b><span>лучший сл/мин</span></div>"+
 "<div class='stat'><b>"+(bestEff()||"—")+"</b><span>лучший эфф. сл/мин</span></div><div class='stat'><b>"+S.seen.length+"/"+LESSONS.length+"</b><span>уроков прочитано</span></div>"+
 "<div class='stat'><b>"+(bestSch(5)!==null?fmt(bestSch(5)):"—")+"</b><span>Шульте 5×5</span></div><div class='stat'><b>"+S.tests.length+"</b><span>тестов</span></div></div>";
 $("#rec").onclick=function(){tap();rec[2]()};
};
R.lessons=function(el){
 el.innerHTML="<h1>Уроки</h1><div class='mut'>Прочитано "+S.seen.length+" из "+LESSONS.length+"</div>";
 LESSONS.forEach(function(l,i){var d=S.seen.indexOf(i)>=0,c=document.createElement("div");c.className="card item"+(d?" done":"");
  c.innerHTML="<div class='n'>"+(d?"✓":i+1)+"</div><div><b>"+esc(l.title)+"</b>"+(l.drill?"<div class='mut'>+ упражнение</div>":"")+"</div>";
  c.onclick=function(){tap();go("lesson",i)};el.appendChild(c)});
};
R.lesson=function(el,i){
 var l=LESSONS[i];if(!l)return go("lessons");
 var h="<h1>"+esc(l.title)+"</h1><div class='card text'>";
 String(l.text).split(/\n\s*\n|\n/).forEach(function(p){if(p.trim())h+="<p>"+esc(p.trim())+"</p>"});
 el.innerHTML=h+"</div>";
 var seen=S.seen.indexOf(i)>=0;
 var b=btn(seen?"✓ Прочитано":"Отметить прочитанным",seen?"sec":"",function(){if(S.seen.indexOf(i)<0){S.seen.push(i);touchDay();save();good()}b.textContent="✓ Прочитано";b.className="btn sec"});
 el.appendChild(b);
 if(l.drill){var names={schulte:"Открыть таблицу Шульте",pacer:"Открыть тренажёр",test:"Пройти тест скорости"};
  el.appendChild(btn("▶ "+(names[l.drill]||"Упражнение"),"",function(){if(S.seen.indexOf(i)<0){S.seen.push(i);touchDay();save()}go(l.drill)}))}
 if(i+1<LESSONS.length)el.appendChild(btn("Следующий урок →","sec",function(){go("lesson",i+1)}));
};
R.train=function(el){
 el.innerHTML="<h1>Тренинг</h1>";
 [["🧩","Таблица Шульте","Периферийное зрение и скорость поиска","schulte"],["🎬","Тренажёр: темп и RSVP","Задайте скорость и читайте в темпе","pacer"],["⏱️","Тест скорости","60 секунд, вопросы на понимание","test"]].forEach(function(x){
  var c=document.createElement("div");c.className="card item";c.innerHTML="<div class='n' style='font-size:22px'>"+x[0]+"</div><div><b>"+x[1]+"</b><div class='mut'>"+x[2]+"</div></div>";
  c.onclick=function(){tap();go(x[3])};el.appendChild(c)});
};

/* Schulte */
var schSize=5;
R.schulte=function(el){
 var raf=0,t0=0,next=1,running=false,N;
 el.innerHTML="<h1>Таблица Шульте</h1><div class='mut'>Нажимайте числа по порядку от 1</div><div class='row' id='sz' style='margin:12px 0'></div><div class='big' id='tm'>0.0</div><div class='mut' id='best' style='text-align:center'></div><div class='sg nosel' id='g' style='margin-top:12px'></div><div id='res'></div>";
 [3,4,5,6].forEach(function(s){var b=document.createElement("button");b.className="chip"+(s===schSize?" on":"");b.textContent=s+"×"+s;b.onclick=function(){tap();schSize=s;if(raf)cancelAnimationFrame(raf);R.schulte(el)};$("#sz").appendChild(b)});
 var bb=bestSch(schSize);$("#best").textContent=bb!==null?"Рекорд: "+fmt(bb):"Рекорда пока нет";
 function build(){N=schSize*schSize;next=1;running=false;$("#res").innerHTML="";$("#tm").textContent="0.0";
  var a=[];for(var i=1;i<=N;i++)a.push(i);for(i=N-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}
  var g=$("#g");g.innerHTML="";g.style.gridTemplateColumns="repeat("+schSize+",1fr)";
  a.forEach(function(n){var c=document.createElement("div");c.className="cell";c.textContent=n;c.style.fontSize=(schSize>5?18:22)+"px";
   c.onclick=function(){press(n,c)};g.appendChild(c)})}
 function tick(){$("#tm").textContent=((performance.now()-t0)/1000).toFixed(1);raf=requestAnimationFrame(tick)}
 function press(n,c){
  if(n!==next){bad();c.classList.remove("bad");void c.offsetWidth;c.classList.add("bad");setTimeout(function(){c.classList.remove("bad")},350);return}
  if(!running){running=true;t0=performance.now();tick()}
  tap();beep(520+n*8,.05);c.classList.add("ok");c.onclick=null;next++;
  if(next>N){cancelAnimationFrame(raf);var tm=Math.round((performance.now()-t0)/100);$("#tm").textContent=(tm/10).toFixed(1);
   var prev=bestSch(schSize),rec=prev===null||tm<prev;S.drills.push([Date.now(),schSize,tm]);touchDay();save();good();
   $("#best").textContent="Рекорд: "+fmt(Math.min(tm,prev===null?tm:prev));
   $("#res").innerHTML="<div class='card' style='text-align:center'><h2 style='margin:0'>"+(rec?"🏆 Новый рекорд!":"Готово!")+"</h2><p>Время: <b>"+fmt(tm)+"</b></p></div>";
   $("#res").appendChild(btn("Ещё раз","",build))}}
 build();cleanup=function(){cancelAnimationFrame(raf)};
};

/* quiz */
function quiz(el,tx,onDone){
 var qs=(tx.questions||[]).slice(0,3),ans=0,right=0;
 function show(i){
  if(i>=qs.length)return onDone(right,qs.length);
  var q=qs[i];el.innerHTML="<div class='mut'>Вопрос "+(i+1)+" из "+qs.length+"</div><div class='bar'><div style='width:"+(i/qs.length*100)+"%'></div></div><h2>"+esc(q.q)+"</h2>";
  var lock=false;q.opts.forEach(function(o,k){var b=document.createElement("button");b.className="opt";b.textContent=o;
   b.onclick=function(){if(lock)return;lock=true;var ok=k===q.a;if(ok){right++;good()}else bad();b.classList.add(ok?"ok":"bad");
    if(!ok)el.querySelectorAll(".opt")[q.a].classList.add("ok");setTimeout(function(){show(i+1)},850)};el.appendChild(b)})}
 show(0);
}

/* Pacer / RSVP */
var pMode="line",pWpm=300,pChunk=1;
R.pacer=function(el){
 var N=TEXTS.length;if(!N){el.innerHTML="<p>Нет текстов</p>";return}
 var idx=N-1-(S.pacerIdx%N),tx=TEXTS[idx],ws=words(tx.sentences.join(" ")),timer=0,raf=0;
 var pos=0,paused=false,acc=0,last=0;
 el.innerHTML="<h1>Тренажёр</h1><div class='mut'>Текст №"+(S.pacerIdx+1)+": "+esc(tx.title||"")+" · "+ws.length+" слов</div>"+
 "<div class='row' style='margin:12px 0'><button class='chip' data-m='line'>Подсветка</button><button class='chip' data-m='rsvp'>RSVP</button></div>"+
 "<div class='card'><b id='wl'></b> сл/мин<input type='range' id='sp' min='150' max='1000' step='10'><div id='cw' class='row hide'><button class='chip' data-c='1'>1 слово</button><button class='chip' data-c='2'>2</button><button class='chip' data-c='3'>3</button></div></div><div id='stage'></div>";
 function sync(){$("#wl").textContent=pWpm;$("#sp").value=pWpm;
  el.querySelectorAll("[data-m]").forEach(function(b){b.classList.toggle("on",b.dataset.m===pMode)});
  el.querySelectorAll("[data-c]").forEach(function(b){b.classList.toggle("on",+b.dataset.c===pChunk)});$("#cw").classList.toggle("hide",pMode!=="rsvp")}
 $("#sp").oninput=function(){pWpm=+this.value;$("#wl").textContent=pWpm;hap("sel")};
 el.querySelectorAll("[data-m]").forEach(function(b){b.onclick=function(){tap();pMode=b.dataset.m;sync()}});
 el.querySelectorAll("[data-c]").forEach(function(b){b.onclick=function(){tap();pChunk=+b.dataset.c;sync()}});
 sync();
 var st=$("#stage");st.appendChild(btn("▶ Начать","",start));
 function stop(){cancelAnimationFrame(raf);clearTimeout(timer)}
 function orp(w){var m=w.match(/^([^\p{L}\p{N}]*)(.*)$/u),pre=m[1],r=m[2],n=r.length,k=n<=1?0:n<=5?1:n<=9?2:3;
  return esc(pre+r.slice(0,k))+"<span class='o'>"+esc(r.charAt(k))+"</span>"+esc(r.slice(k+1))}
 function finish(){stop();var wpm=pWpm;
  $("#sp").disabled=true;
  quiz(st,tx,function(r,t){var comp=t?Math.round(r/t*100):0;S.pacer.push([Date.now(),wpm,comp,pMode==="rsvp"?1:0]);S.pacerIdx++;touchDay();save();good();
   st.innerHTML="<div class='card' style='text-align:center'><h2 style='margin:0'>Готово 🎉</h2><p>Скорость: <b>"+wpm+"</b> сл/мин<br>Понимание: <b>"+comp+"%</b></p></div>";
   st.appendChild(btn("Следующий текст","",function(){R.pacer(el)}));
   st.appendChild(btn("Назад","sec",function(){go("train")}))})}
 function start(){
  $("#sp").disabled=false;pos=0;paused=false;acc=0;last=performance.now();
  st.innerHTML="";var disp=document.createElement("div");
  var pb=btn("⏸ Пауза","sec",function(){paused=!paused;pb.textContent=paused?"▶ Продолжить":"⏸ Пауза";last=performance.now()});
  if(pMode==="line"){
   disp.className="card text nosel";var sp=[];var h="<p>";ws.forEach(function(w,i){h+="<span class='w' data-i='"+i+"'>"+esc(w)+"</span> "});disp.innerHTML=h+"</p>";
   sp=disp.querySelectorAll(".w");st.appendChild(disp);st.appendChild(pb);
   var ch=3,hi=-1;
   var loop=function(now){raf=requestAnimationFrame(loop);if(paused){last=now;return}
    acc+=now-last;last=now;var per=ch*60000/pWpm;
    while(acc>=per){acc-=per;pos+=ch}
    if(pos>=ws.length){return finish()}
    if(pos!==hi){for(var k=0;k<sp.length;k++){var on=k>=pos&&k<pos+ch;if(on!==sp[k].classList.contains("hl"))sp[k].classList.toggle("hl",on)}
     hi=pos;var r=sp[pos].getBoundingClientRect(),vr=$("#view").getBoundingClientRect();if(r.bottom>vr.bottom-60||r.top<vr.top)$("#view").scrollTop+=r.top-vr.top-120}};
   for(var k=0;k<ch;k++)sp[k]&&sp[k].classList.add("hl");raf=requestAnimationFrame(loop);
  }else{
   disp.className="card rsvp nosel";st.appendChild(disp);st.appendChild(pb);
   var step=function(){if(pos>=ws.length)return finish();
    var c=ws.slice(pos,pos+pChunk),mid=Math.floor((c.length-1)/2),h="";
    c.forEach(function(w,i){h+=(i?" ":"")+(i===mid?orp(w):esc(w))});disp.innerHTML=h;
    var len=c.join(" ").length,dur=c.length*60000/pWpm*(1+Math.min(len/c.length,12)/60);pos+=pChunk;
    var wait=function(){if(paused){timer=setTimeout(wait,100);return}timer=setTimeout(step,dur)};wait()};
   step();
  }}
 cleanup=stop;
};

/* Speed test */
var BLOCK=/./;
function blockCopy(e){e.preventDefault()}
R.test=function(el,arg){
 var N=TEXTS.length;
 if(S.testIdx>=N){el.innerHTML="<h1>Тесты пройдены 🏆</h1><p>Вы прошли все "+N+" текстов. Отличная работа!</p>";el.appendChild(btn("К статистике","",function(){go("stats")}));return}
 el.innerHTML="<h1>Тест скорости</h1><div class='card'><p>Вы получите новый текст и <b>60 секунд</b> на чтение. Читайте в своём обычном темпе — затем отметьте последнее прочитанное предложение и ответьте на 3 вопроса.</p><p class='mut'>Текст "+(S.testIdx+1)+" из "+N+". Текст нельзя перечитать.</p></div>";
 el.appendChild(btn("Начать","",begin));
 var raf=0;cleanup=function(){cancelAnimationFrame(raf);document.removeEventListener("contextmenu",blockCopy,true);document.removeEventListener("copy",blockCopy,true)};
 function begin(){
  var idx=S.testIdx,tx=TEXTS[idx];S.testIdx++;touchDay();save();
  tg("disableVerticalSwipes");
  document.addEventListener("contextmenu",blockCopy,true);document.addEventListener("copy",blockCopy,true);
  $("#tabs").classList.add("hide");
  var C=2*Math.PI*38;
  el.innerHTML="<div class='ring'><svg width='84' height='84'><circle cx='42' cy='42' r='38' fill='none' stroke='rgba(128,128,128,.25)' stroke-width='6'/><circle id='rc' cx='42' cy='42' r='38' fill='none' stroke='var(--acc)' stroke-width='6' stroke-linecap='round' stroke-dasharray='"+C+"' stroke-dashoffset='0'/></svg><b id='rt'>60</b></div><div class='card nosel' id='tx'></div>";
  var box=$("#tx");tx.sentences.forEach(function(s,i){var p=document.createElement("div");p.className="sent";p.innerHTML="<i>"+(i+1)+"</i>";p.appendChild(document.createTextNode(s));box.appendChild(p)});
  var fb=btn("Дочитал(а)","",function(){end()});fb.id="fin";el.appendChild(fb);
  var t0=performance.now(),over=false;
  function tick(now){if(over)return;var e=(now-t0)/1000;if(e>=60)return end();
   $("#rc").style.strokeDashoffset=C*(e/60);$("#rt").textContent=Math.ceil(60-e);raf=requestAnimationFrame(tick)}
  raf=requestAnimationFrame(tick);
  function end(){if(over)return;over=true;cancelAnimationFrame(raf);var el_=Math.min(60,Math.max(1,(performance.now()-t0)/1000));
   el.innerHTML="";hap("tap");beep(660,.15);pick(el_)}
  function pick(elapsed){
   var n=tx.sentences.length;el.innerHTML="<h1>Где вы остановились?</h1><p class='mut'>Выберите номер последнего прочитанного предложения.</p><div class='sg' id='pg'></div>";
   $("#pg").style.gridTemplateColumns="repeat(5,1fr)";
   for(var i=1;i<=n;i++)(function(i){var c=document.createElement("button");c.className="cell";c.textContent=i;c.onclick=function(){hap("sel");c.classList.add("ok");setTimeout(function(){after(i)},150)};$("#pg").appendChild(c)})(i)
   function after(last){
    var wc=0;for(var k=0;k<last;k++)wc+=words(tx.sentences[k]).length;
    var wpm=Math.round(wc/elapsed*60);
    var holder=document.createElement("div");el.innerHTML="";el.appendChild(holder);
    quiz(holder,tx,function(r,t){var comp=t?r/t:0,eff=Math.round(wpm*comp);
     S.tests.push([Date.now(),idx,wpm,Math.round(comp*100),eff]);touchDay();save();good();
     tg("enableVerticalSwipes");document.removeEventListener("contextmenu",blockCopy,true);document.removeEventListener("copy",blockCopy,true);
     $("#tabs").classList.remove("hide");
     holder.innerHTML="<h1>Результат</h1><div class='grid2'><div class='stat'><b>"+wpm+"</b><span>слов/мин</span></div><div class='stat'><b>"+Math.round(comp*100)+"%</b><span>понимание ("+r+"/"+t+")</span></div></div><div class='card' style='text-align:center'><span class='mut'>Эффективная скорость</span><div class='big'>"+eff+"</div><span class='mut'>слов/мин · уровень: "+level()+"</span></div>";
     holder.appendChild(btn("Статистика","",function(){go("stats")}));holder.appendChild(btn("Ещё один тест","sec",function(){go("test")}))})}
  }
 }
};

/* Stats */
function chart(series,opts){
 var W=320,H=140,p=26,all=[];series.forEach(function(s){all=all.concat(s.d)});
 if(!all.length)return "<div class='mut' style='padding:20px 0;text-align:center'>Пока нет данных</div>";
 var mx=Math.max.apply(null,all),mn=opts.zero===false?Math.min.apply(null,all):0;if(mx===mn)mx=mn+1;
 var n=Math.max.apply(null,series.map(function(s){return s.d.length})),sv="<svg viewBox='0 0 "+W+" "+H+"' width='100%'>";
 for(var g=0;g<=2;g++){var y=p/2+(H-p-p/2)*g/2,v=Math.round(mx-(mx-mn)*g/2);sv+="<line x1='"+p+"' x2='"+(W-6)+"' y1='"+y+"' y2='"+y+"' stroke='rgba(128,128,128,.25)'/><text x='2' y='"+(y+3)+"'>"+v+"</text>"}
 series.forEach(function(s){var pts=s.d.map(function(v,i){var x=p+(n>1?i*(W-p-10)/(n-1):(W-p-10)/2),y=p/2+(H-p-p/2)*(1-(v-mn)/(mx-mn));return [x,y]});
  sv+="<polyline fill='none' stroke='"+s.c+"' stroke-width='2.5' stroke-linejoin='round' points='"+pts.map(function(q){return q[0].toFixed(1)+","+q[1].toFixed(1)}).join(" ")+"'/>";
  pts.forEach(function(q){sv+="<circle cx='"+q[0].toFixed(1)+"' cy='"+q[1].toFixed(1)+"' r='3' fill='"+s.c+"'/>"})});
 return sv+"</svg>";
}
R.stats=function(el){
 var tt=S.tests.slice(-20),eff=bestEff(),h="<h1>Успехи</h1><div class='card' style='text-align:center'><div class='mut'>Уровень</div><div class='big'>"+level()+"</div><div class='mut'>🔥 серия: "+streak()+" дн. · активных дней: "+S.days.length+"</div></div>"+
 "<div class='grid2'><div class='stat'><b>"+S.tests.length+"</b><span>тестов</span></div><div class='stat'><b>"+S.drills.length+"</b><span>таблиц Шульте</span></div><div class='stat'><b>"+S.pacer.length+"</b><span>тренажёр</span></div><div class='stat'><b>"+S.seen.length+"/"+LESSONS.length+"</b><span>уроков</span></div></div>";
 h+="<h2>Скорость чтения</h2><div class='card'>"+chart([{d:tt.map(function(t){return t[2]}),c:"#7c6cff"},{d:tt.map(function(t){return t[4]}),c:"#2ecc71"}],{})+"<div class='mut'><span style='color:#7c6cff'>●</span> сл/мин &nbsp; <span style='color:#2ecc71'>●</span> эффективные</div></div>";
 h+="<h2>Понимание, %</h2><div class='card'>"+chart([{d:tt.map(function(t){return t[3]}),c:"#ffb84d"}],{})+"</div>";
 h+="<h2>Шульте: лучшее время, с</h2><div class='card'>";
 [3,4,5,6].forEach(function(s){var b=bestSch(s);h+="<div class='tog'><span>"+s+"×"+s+"</span><b>"+(b!==null?fmt(b):"—")+"</b></div>"});
 var sd=S.drills.filter(function(d){return d[1]===schSize}).slice(-20);
 h+="<div class='mut'>Динамика "+schSize+"×"+schSize+"</div>"+chart([{d:sd.map(function(d){return d[2]/10}),c:"#ff5470"}],{zero:false})+"</div>";
 h+="<h2>Достижения</h2><div class='card'>";
 BADGES.forEach(function(b){var on=false;try{on=b[2]()}catch(e){}h+="<div class='badge"+(on?" on":"")+"'><span>"+b[0]+"</span><b>"+b[1]+"</b></div>"});
 el.innerHTML=h+"</div>";
};

/* Settings */
R.settings=function(el){
 el.innerHTML="<h1>Настройки</h1><div class='card'><div class='tog'><span>Звук</span><button class='chip' id='s1'></button></div><div class='tog'><span>Вибрация</span><button class='chip' id='s2'></button></div><div class='mut' style='margin-top:8px'>Тема</div><div class='row' id='th' style='margin-top:6px'></div></div>";
 function ref(){$("#s1").textContent=S.set.sound?"Вкл":"Выкл";$("#s1").classList.toggle("on",S.set.sound);$("#s2").textContent=S.set.haptic?"Вкл":"Выкл";$("#s2").classList.toggle("on",S.set.haptic)}
 $("#s1").onclick=function(){S.set.sound=!S.set.sound;save();ref();tap();beep(600,.08)};
 $("#s2").onclick=function(){S.set.haptic=!S.set.haptic;save();ref();hap("tap")};
 [["auto","Авто"],["dark","Тёмная"],["light","Светлая"]].forEach(function(x){var b=document.createElement("button");b.className="chip"+(S.set.theme===x[0]?" on":"");b.textContent=x[1];
  b.onclick=function(){tap();S.set.theme=x[0];save();applyTheme();R.settings(el)};$("#th").appendChild(b)});
 ref();
 el.appendChild(btn("Сбросить прогресс","danger",function(){
  var run=function(){S.seen=[];S.testIdx=0;S.pacerIdx=0;S.days=[];S.tests=[];S.drills=[];S.pacer=[];save();good();go("home")};
  try{if(TG&&TG.showConfirm){TG.showConfirm("Удалить весь прогресс? Это действие нельзя отменить.",function(ok){if(ok)run()});return}}catch(e){}
  if(window.confirm("Удалить весь прогресс?"))run()}));
};

/* ---------- init ---------- */
function init(){
 tg("ready");tg("expand");
 try{if(TG&&TG.BackButton)TG.BackButton.onClick(function(){back()})}catch(e){}
 try{if(TG&&TG.onEvent)TG.onEvent("themeChanged",applyTheme)}catch(e){}
 document.addEventListener("contextmenu",function(e){if(cur==="test")e.preventDefault()});
 mkTabs();applyTheme();
 load(function(){applyTheme();go("home")});
}
init();
})();

