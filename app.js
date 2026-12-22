// Cart, search, booking and WhatsApp messages. Starting prices and phone numbers are in data.js; the admin panel overrides them.
{
const {CATS,JOBS,SHEET_URL,SET}=window.MRU,DEF={...SET};
// Inside claude.ai the site is a preview: no location, no Google Sheet.
const framed=!!window.claude||self!==top||/claude(usercontent)?\.(com|ai)$/.test(location.hostname);
let done=null,busy=false,locMsg='',denied=false;
const $=i=>document.getElementById(i),all=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let S={cart:{},type:{},d:{},area:'Burari',books:[],review:null,f:{},loc:null,noLoc:false,picked:false,coupon:null};
const load=()=>{try{Object.assign(S,JSON.parse(localStorage.getItem('mru-site')||'{}'))}catch{}if(S.review?.jobs.some(j=>!j.id))S.review=null};
const save=()=>{try{localStorage.setItem('mru-site',JSON.stringify(S))}catch{}};
const wa=t=>`https://wa.me/91${SET.whatsapp}?text=${encodeURIComponent(t)}`;
const typ=c=>S.type[c]||CATS[c].types[0];
const lines=()=>Object.entries(S.cart).map(([k,n])=>{const [id,t]=k.split('|');return{k,n,t,id,j:JOBS[id]}}).filter(x=>x.j&&!x.j.off&&x.n>0);
const lab=L=>L.every(x=>x)?'Total':'Starts at';
const total=()=>lines().reduce((a,x)=>a+x.n*x.j.price,0),qty=()=>lines().reduce((a,x)=>a+x.n,0);
const ctl=(k,name)=>S.cart[k]?`<span class="step"><button type="button" data-k="${esc(k)}" data-n="-1" aria-label="Remove one ${esc(name)}">−</button><span>${S.cart[k]}</span><button type="button" data-k="${esc(k)}" data-n="1" aria-label="Add one ${esc(name)}">+</button></span>`:`<button type="button" class="btn line add" data-k="${esc(k)}" data-n="1" aria-label="Add ${esc(name)}">Add</button>`;
const radios=(name,o,cur)=>`<div class="seg">${o.map((x,i)=>`<label><input type="radio" id="${name}${i}" name="${name}" value="${esc(x.v)}" ${x.v===cur?'checked':''}><span>${esc(x.t)}</span></label>`).join('')}</div>`;
const isoD=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const shut=d=>SET.closedDays.split(',').includes(isoD(d))||(SET.weeklyOff!==''&&+SET.weeklyOff===d.getDay());
const days=()=>[...Array(14)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()+i);if(shut(d))return null;const s=d.toLocaleDateString('en-IN',{day:'numeric',month:'short'});return{date:isoD(d),v:d.toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'}),t:(i==0?'Today':i==1?'Tomorrow':d.toLocaleDateString('en-IN',{weekday:'short'}))+', '+s}}).filter(Boolean).slice(0,7);
const ASAP='As soon as possible',off=b=>b.coupon?.off||0;
const when=b=>b.day+(b.slot?', '+b.slot:'');
const calls=()=>[...new Set([SET.phone1,SET.phone2])].map(p=>`<a href="tel:+91${p}">${p}</a>`).join(' or ');
const msg=b=>`${b.day===ASAP?'URGENT booking':'New booking'} ${b.ref}\n\n${b.jobs.map(x=>`${x.n} x ${x.name} (${x.t}), ${x.fix?'':'from '}₹${x.p}`).join('\n')}\n${lab(b.jobs.map(x=>x.fix))} ₹${b.total-off(b)}${b.coupon?` after coupon ${b.coupon.code} (₹${off(b)} off)`:''}\n\nVisit: ${when(b)}\nName: ${b.name}\nMobile: ${b.phone}\nArea: ${b.area}\nAddress: ${b.addr}${b.loc?'\nMap: https://www.google.com/maps?q='+b.loc:''}${b.note?'\nNotes: '+b.note:''}`;

const summary=b=>msg(b).split('\n').slice(2).join('\n');
let cpErr='',cpCode='',formErr='';const api_=framed||!!SHEET_URL;
function bookView(){
 const b=S.review;
 if(done&&!lines().length)return `<div class="prose"><h1>Booking received</h1><p>Thank you, ${esc(done.name)}. Your booking number is <b>${esc(done.ref)}</b>. We will call ${esc(done.phone)} to confirm ${done.day===ASAP?'the earliest time a technician is free':'the visit time'}.</p>${framed?'<p class="asap">This is a preview, so nothing was sent. On your own site, this booking goes to your Google Sheet.</p>':''}<div class="bk"><pre>${esc(summary(done))}</pre></div><p>Need to change something? Call ${calls()}.</p><div class="row" style="margin-top:22px"><a class="btn" href="bookings.html">My bookings</a><a class="btn line" href="index.html">Back to home</a></div></div>`;
 if(b)return `<div class="prose"><h1>Confirm your booking</h1><p>Check the details, then confirm. We will call you about the visit time.</p><div class="bk"><pre id="mt">${esc(summary(b))}</pre></div><p class="err" id="ce" role="alert" hidden></p><div class="row" style="margin-top:22px">${SHEET_URL||framed?'<button class="btn pri" type="button" id="confirm">Confirm booking</button>':`<a class="btn pri" id="send" href="${esc(wa(msg(b)))}" target="_blank" rel="noopener">Confirm on WhatsApp</a>`}<button class="btn line" type="button" id="edit">Edit</button></div></div>`;
 if(SET.open!=='Yes')return `<div class="stk"><h1>Online booking is paused</h1><p>Please call ${calls()} to book a visit.</p></div>`;
 if(!lines().length)return `<div class="stk"><h1>Your cart is empty</h1><p class="mut">Choose an appliance to add a job.</p><div class="cats" style="max-width:560px">${Object.entries(CATS).map(([c,C])=>`<a href="${c}.html">${C.name}<img src="${C.icon}.svg" alt=""></a>`).join('')}</div></div>`;
 const N=days(),D=[...(SET.urgentOn==='Yes'&&!shut(new Date())?[{v:ASAP,t:ASAP}]:[]),...N],d=S.d;if(!D.some(x=>x.v===d.day))d.day=(N[1]||N[0]||D[0]||{}).v;d.slot??='Morning';
 return `<h1>Book your visit</h1><div class="chk"><form id="bf" novalidate><fieldset><legend>When should we come?</legend>${radios('day',D,d.day)}</fieldset>${d.day===ASAP?`<p class="asap">We will send the first technician who is free and confirm the time with you. You can also call ${calls()}.</p>`:`<fieldset><legend>Preferred time</legend>${radios('slot',['Morning','Afternoon','Evening'].map(t=>({v:t,t})),d.slot)}</fieldset>`}
<div class="f2"><label>Name<input id="bname" name="name" autocomplete="name" value="${esc(d.name)}"></label><label>Mobile number<input id="bphone" name="phone" type="tel" autocomplete="tel" value="${esc(d.phone)}"></label></div>
<div id="loc" role="status"></div>
<label>House, street and landmark<textarea id="baddr" name="addr" rows="3" autocomplete="street-address">${esc(d.addr)}</textarea></label><label>Brand or notes (optional)<input id="bnote" name="note" value="${esc(d.note)}"></label><label class="hp" aria-hidden="true">Website<input id="bweb" name="web" tabindex="-1" autocomplete="off"></label><p class="err" id="be" role="alert" ${formErr?'':'hidden'}>${esc(formErr)}</p><button class="btn pri">Review booking</button></form>
<aside class="sum"><h2 style="font-size:20px">Your jobs</h2>${lines().map(x=>`<div class="it"><div>${esc(x.j.name)}<small>${esc(x.t)}, ${x.j.only?'':'from '}₹${x.j.price}</small></div>${ctl(x.k,x.j.name)}</div>`).join('')}${api_?`<div class="cp">${S.coupon?`<div class="it"><div>Coupon ${esc(S.coupon.code)}<small>₹${S.coupon.off} off</small></div><button class="lk" type="button" id="cprem">Remove</button></div>`:`<label for="ccode">Coupon code</label><div class="row" style="flex-wrap:nowrap"><input id="ccode" autocomplete="off" autocapitalize="characters" value="${esc(cpCode)}"><button class="btn line" type="button" id="cpadd">Apply</button></div>`}<p class="err" id="cpe" role="alert">${esc(cpErr)}</p></div>`:''}<div class="tot"><span>${lab(lines().map(x=>x.j.only))}</span><span>${S.coupon?`<s class="mut">₹${total()}</s> `:''}₹${total()-(S.coupon?.off||0)}</span></div><p class="mut" style="font-size:15px">${lines().every(x=>x.j.only)?'Any repair or spare part is quoted separately.':'Spare parts are not included. The technician tells you their cost before the repair.'}</p></aside></div>`}
// ---- location ----
function setArea(v){const a=$('area');if(![...a.options].some(o=>o.value===v))a.add(new Option(v,v));a.value=v;S.area=v}
function renderLoc(){const e=$('loc');if(!e)return;
 e.innerHTML=framed?'<p class="asap">On your own site, the customer\'s location is filled in here.</p>':S.noLoc?'<button class="btn line" type="button" data-loc="1">Use my current location</button>':S.loc?`<p class="asap">Current location added${S.loc.place?': '+esc(S.loc.place):''}, accurate to about ${S.loc.acc<1000?S.loc.acc+' m':Math.round(S.loc.acc/1000)+' km'}. <a target="_blank" rel="noopener" href="https://www.google.com/maps?q=${esc(S.loc.at)}">Check on map</a> or <button class="lk" type="button" data-loc="0">remove</button> if the visit is somewhere else.</p>`:locMsg?`<p class="asap">${locMsg}${denied?'':' <button class="lk" type="button" data-loc="1">Try again</button>'}</p>`:'<button class="btn line" type="button" data-loc="1">Use my current location</button>'}
function locate(){if(framed||S.noLoc)return;if(!navigator.geolocation||!isSecureContext){locMsg='Location is not available here. Please type your full address.';denied=true;renderLoc();return}
 S.loc=null;locMsg='Finding your location.';denied=true;renderLoc();
 navigator.geolocation.getCurrentPosition(async p=>{denied=false;locMsg='';const {latitude:a,longitude:o,accuracy:c}=p.coords;const L=S.loc={at:a.toFixed(6)+','+o.toFixed(6),acc:Math.max(1,Math.round(c)),place:'',t:Date.now()};save();renderLoc();
  try{const r=await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${a}&longitude=${o}&localityLanguage=en`),j=await r.json();if(S.loc!==L)return;L.place=[...new Set([j.locality,j.city||j.principalSubdivision].filter(Boolean))].join(', ').slice(0,70);
   if(L.place&&!S.picked)setArea(/sant nagar/i.test(L.place)?'Sant Nagar, Burari':/burari/i.test(L.place)?'Burari':L.place);save();renderLoc()}catch{}},
 e=>{denied=e.code===1;locMsg=denied?'Location is turned off for this site. Please type your full address, or allow location in your browser settings.':'We could not find your location. Please type your full address.';renderLoc()},{enableHighAccuracy:true,timeout:15000,maximumAge:60000})}
function autoLocate(){const old=!S.loc||Date.now()-S.loc.t>9e5;if(!old||framed)return;if($('bf')&&!locMsg)return locate();
 try{if(sessionStorage.getItem('mru-loc'))return;sessionStorage.setItem('mru-loc','1')}catch{}locate()}

// ---- send the booking to the Google Sheet ----
async function confirmBooking(){const b=S.review;if(!b||busy)return;busy=true;const B=$('confirm');B.disabled=true;B.textContent='Sending';$('edit').disabled=true;
 const r=await api({action:'book',ref:b.ref,name:b.name,phone:b.phone,area:b.area,addr:b.addr,loc:b.loc,day:b.day,date:b.date,slot:b.slot,total:b.total,coupon:b.coupon?.code||'',note:b.note,website:b.web,jobs:b.jobs.map(x=>({id:x.id,n:x.n,t:x.ty}))});
 busy=false;
 if(!r.ok){if(r.code==='ref')b.ref=newRef();
  if(r.code==='price'||r.code==='coupon'){S.review=null;if(r.code==='price')await config(true);else S.coupon=null;formErr=r.error;save();draw();$('be')?.scrollIntoView({block:'center'});return}
  save();if($('confirm')){B.disabled=false;B.textContent='Try again';$('edit').disabled=false;const e=$('ce');e.hidden=false;e.innerHTML=`${esc(r.error)} Try again, <a target="_blank" rel="noopener" href="${esc(wa(msg(b)))}">send it on WhatsApp</a>, or call ${calls()}.`}return}
 const n=new Date();b.sent=true;b.at=`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')} ${String(n.getHours()).padStart(2,'0')}:${String(n.getMinutes()).padStart(2,'0')}`;
 S.books.unshift(b);done=b;S.review=null;S.cart={};S.coupon=null;S.d.note='';S.d.web='';save();draw();scrollTo(0,0)}
// ---- live prices, settings and coupons ----
async function api(b){if(framed){if(!window.MRUDEMO)await new Promise((ok,no)=>{const x=document.createElement('script');x.src='demo.js';x.onload=ok;x.onerror=no;document.head.append(x)});return window.MRUDEMO(b)}
 const c=new AbortController(),t=setTimeout(()=>c.abort(),30000);
 try{return await(await fetch(SHEET_URL,{method:'POST',body:JSON.stringify(b),signal:c.signal})).json()}catch{return{ok:false,code:'net',error:b.action==='book'?'Your booking may not have reached us.':'Could not connect. Check your internet and try again.'}}finally{clearTimeout(t)}}
let cfgNow='';
function apply(c){const k=JSON.stringify(c);if(k===cfgNow)return false;cfgNow=k;for(const i in c.prices)if(JOBS[i]){JOBS[i].price=c.prices[i][0];JOBS[i].off=!c.prices[i][1]}Object.assign(SET,c.set);return true}
async function config(force){if(!api_)return;let o=null;try{o=JSON.parse(localStorage.getItem('mru-cfg'))}catch{}
 if(o&&!framed){if(apply(o.c))keep();if(!force&&Date.now()-o.t<3e5&&!$('book'))return}
 const c=await api({action:'config'}).catch(()=>({}));if(!c.ok)return;try{localStorage.setItem('mru-cfg',JSON.stringify({t:Date.now(),c}))}catch{}if(apply(c)){if(S.review&&!busy&&S.review.total!==total()){S.review=null;formErr='Prices have changed. Please check the new total.'}keep();if(S.coupon)await coupon(S.coupon.code)}}
async function coupon(code){const r=await api({action:'coupon',code,total:total(),phone:(S.d.phone||'').replace(/\D/g,'').slice(-10)});S.coupon=r.ok?{code:r.code,off:r.off}:null;cpErr=r.ok?'':r.error;cpCode=r.ok?'':code;save();keep()}
function paint(){const M={[DEF.phone1]:SET.phone1,[DEF.phone2]:SET.phone2};
 all('a[href^="tel:+91"],a[href^="https://wa.me/91"]').forEach(a=>{const h=a.dataset.h??=a.getAttribute('href');a.setAttribute('href',h.startsWith('tel')?h.replace(/\d{10}$/,p=>M[p]||p):h.replace(DEF.whatsapp,SET.whatsapp))});
 all('[data-ph]').forEach(e=>e.textContent=SET['phone'+e.dataset.ph]);
 const on=Object.values(JOBS).filter(j=>!j.off);all('[data-min]').forEach(e=>e.textContent='₹'+Math.min(...(on.length?on:Object.values(JOBS)).map(j=>j.price)));
 all('[data-job]').forEach(e=>e.hidden=!!JOBS[e.dataset.job].off||!!e.dataset.only&&e.dataset.only!==typ(JOBS[e.dataset.job].cat));
 $('notice').hidden=SET.noticeOn!=='Yes'||!SET.notice;$('notice').textContent=SET.notice;
 const A=$('area'),L=SET.areas.split('\n');if([...A.options].slice(0,L.length).map(o=>o.value).join('\n')!==SET.areas){A.replaceChildren(...L.map(x=>new Option(x,x)));setArea(L.includes(S.area)||S.loc?.place===S.area?S.area:L[0])}}
const newRef=()=>'MR'+Date.now().toString(36).slice(-6).toUpperCase();

function listView(){return `<div style="max-width:760px"><h1>My bookings</h1><p class="mut" style="margin-top:12px">Bookings made from this browser. We call you to confirm the visit time.</p>${S.books.map((b,i)=>`<article class="bk"><h2 style="font-size:21px">${esc(when(b))}</h2><pre>${esc(b.ref+'\n'+summary(b))}</pre><div class="row">${b.sent?'':`<a class="btn" target="_blank" rel="noopener" href="${esc(wa(msg(b)))}">Send again</a>`}<a class="btn line" target="_blank" rel="noopener" href="${esc(wa(`Hi, I want to change or cancel booking ${b.ref} (${b.day}).`))}">Change or cancel</a><button class="btn line" type="button" data-del="${i}">Remove from list</button></div></article>`).join('')||'<div class="bk"><p>No bookings yet. Your requests show here after you confirm them.</p><div><a class="btn" href="services.html">See all services</a></div></div>'}</div>`}

const top_=()=>{const h=document.querySelector('header');document.documentElement.style.setProperty('--hh',getComputedStyle(h).position==='sticky'?h.offsetHeight+'px':'0px')};
addEventListener('resize',top_);document.fonts?.ready.then(top_);
function draw(){top_();
 paint();
 if($('book')){$('book').innerHTML=bookView();renderLoc()}if($('bookings'))$('bookings').innerHTML=listView();
 all('[data-price]').forEach(e=>e.textContent='₹'+JOBS[e.dataset.price].price);
 all('[data-add]').forEach(e=>{const j=JOBS[e.dataset.add];const ty=j.only||typ(j.cat);e.innerHTML=j.off?'<span class="mut">Not available now</span>':ctl(e.dataset.add+'|'+ty,j.name)});
 all('[data-types]').forEach(e=>{const c=e.dataset.types;e.innerHTML=radios('type',CATS[c].types.map(t=>({v:t,t})),typ(c))});
 const n=qty();$('count').textContent=n;$('count').hidden=!n;$('count').parentNode.setAttribute('aria-label',`Cart, ${n} ${n===1?'job':'jobs'}`);$('bar').hidden=!n||!!$('book');$('bt').textContent=`${n} ${n===1?'job':'jobs'}, ${lab(lines().map(x=>x.j.only)).toLowerCase()} ₹${total()}`}
function keep(){const a=document.activeElement,{k,n}=a?.dataset||{},id=a?.id;draw();if(id)$(id)?.focus({preventScroll:true});else if(k){const o=all('[data-k]').filter(e=>e.dataset.k===k);(o.find(e=>e.dataset.n===n)||o[0])?.focus({preventScroll:true})}}
function page(){const p=document.querySelector('main').dataset.page;all('.nav a').forEach(a=>a.getAttribute('href')===(p+'.html')?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 all('form[data-wa] [id]').forEach(e=>{if(S.f[e.id]!=null)e.value=S.f[e.id]});
 document.body.classList.toggle('adm',p==='admin');if(p!=='book')done=null;draw();
 if(p==='admin'){if(window.adminInit)window.adminInit();else if(!document.querySelector('script[src="admin.js"]')){const x=document.createElement('script');x.src='admin.js';document.body.append(x)}}else{autoLocate();config()}}

document.addEventListener('click',e=>{const t=e.target.closest('button,a');if(!t)return;
 if(t.dataset.k){const k=t.dataset.k,y=t.getBoundingClientRect().top,n=Math.min(9,(S.cart[k]||0)+ +t.dataset.n);if(n>0)S.cart[k]=n;else delete S.cart[k];S.review=null;save();keep();
  // the cart bar opens above the list: keep the tapped button where it was
  const o=all('[data-k]').find(e=>e.dataset.k===k&&e.offsetParent);if(o&&!$('book'))scrollBy({top:o.getBoundingClientRect().top-y,behavior:'instant'});
  if(S.coupon)coupon(S.coupon.code)}
 else if(t.id==='cpadd'){const v=$('ccode').value.trim();if(v){t.disabled=true;coupon(v)}}
 else if(t.id==='cprem'){S.coupon=null;cpErr=cpCode='';save();draw()}
 else if(t.id==='confirm')confirmBooking();
 else if(t.dataset.loc){S.noLoc=t.dataset.loc==='0';if(S.noLoc)S.loc=null;save();S.noLoc?renderLoc():locate()}
 else if(t.id==='edit'){S.review=null;save();draw()}
 else if(t.id==='send'){const b=S.review;setTimeout(()=>{if(!S.books.some(x=>x.ref===b.ref))S.books.unshift(b);S.review=null;S.cart={};S.d.note='';save();go('bookings')},400)}
 else if(t.dataset.del){S.books.splice(+t.dataset.del,1);save();draw()}
 else if(t.dataset.copy)navigator.clipboard.writeText($(t.dataset.copy).textContent).then(()=>t.textContent='Copied',()=>t.textContent='Select the text to copy');
 if(t.closest('#hits')){$('hits').hidden=true;$('q').value=''}
 const m=/^([a-z-]+)\.html$/.exec(t.getAttribute('href')||'');if(m&&framed&&!e.ctrlKey&&!e.metaKey){e.preventDefault();go(m[1])}});
document.addEventListener('input',e=>{const t=e.target;
 if(t.name==='type'){S.type[t.closest('[data-types]').dataset.types]=t.value;save();keep()}
 else if(t.closest('#bf')){S.d[t.name]=t.value;done=null;formErr='';$('be').hidden=true;save();if(t.name==='day')keep()}
 else if(t.id==='area'){S.area=t.value;S.picked=true;S.review=null;save();if($('book'))draw()}
 else if(t.id==='q')find();
 else if(t.closest('form[data-wa]')){S.f[t.id]=t.value;save()}});
function find(){const q=$('q').value.trim().toLowerCase();$('hits').hidden=!q;if(!q)return;const w=q.split(/\s+/);
 const r=Object.entries(JOBS).filter(([,j])=>{if(j.off)return false;const s=(j.name+' '+CATS[j.cat].title+' '+j.words).toLowerCase();return w.every(x=>s.includes(x))}).slice(0,7);
 $('hits').innerHTML=r.map(([id,j])=>`<a href="${id}.html"><span>${esc(j.name)}</span><span class="mut">₹${j.price}</span></a>`).join('')||'<p>No match. Try AC, fridge, washing machine or microwave.</p>'}
$('q').addEventListener('keydown',e=>{if(e.key==='Enter')$('hits').querySelector('a')?.click();if(e.key==='Escape')$('hits').hidden=true});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.find'))$('hits').hidden=true});
document.addEventListener('submit',e=>{e.preventDefault();const F=e.target;
 if(F.id==='bf'){const d=S.d,p=(d.phone||'').replace(/\D/g,'').replace(/^(91|0)(?=\d{10}$)/,'');
  const [m,f]=!d.name?.trim()?['Enter your name.','bname']:!/^[6-9]\d{9}$/.test(p)?['Enter a 10-digit mobile number.','bphone']:!d.addr?.trim()?['Enter the address for the visit.','baddr']:[];
  if(m){$('be').textContent=m;$('be').hidden=false;$(f).focus();return}
  formErr='';S.review={ref:newRef(),coupon:S.coupon,date:days().find(x=>x.v===d.day)?.date||'',jobs:lines().map(x=>({id:x.id,ty:x.t,fix:!!x.j.only,n:x.n,name:x.j.name,t:CATS[x.j.cat].name===x.t.slice(-2)?x.t:CATS[x.j.cat].name+', '+x.t,p:x.j.price})),total:total(),day:d.day,slot:d.day===ASAP?'':d.slot,name:d.name.trim(),phone:p,area:S.area,addr:d.addr.trim(),loc:S.loc&&!S.noLoc?S.loc.at:'',web:d.web||'',note:(d.note||'').trim()};save();draw();scrollTo(0,0)}
 else if(F.dataset.wa){const o=F.querySelector('.out');o.innerHTML=`<a class="btn pri" target="_blank" rel="noopener" href="${esc(wa(F.dataset.wa+'\n'+all('[data-l]',F).map(x=>x.dataset.l+': '+x.value).join('\n')))}">Open WhatsApp to send</a>`}});

// On claude.ai the pages share one frame, so they are swapped in place. On your own hosting, links work as normal pages.
function go(n){if(!framed){location.href=n+'.html';return}if(location.hash==='#'+n)show();else location.hash=n}
async function show(){const n=/^#[a-z-]+$/.test(location.hash)?location.hash.slice(1):'index';if(n===document.querySelector('main').dataset.page){scrollTo(0,0);page();return}
 try{const r=await fetch(n+'.html');if(!r.ok)throw 0;const d=new DOMParser().parseFromString(await r.text(),'text/html');document.querySelector('main').replaceWith(d.querySelector('main'));document.title=d.title;scrollTo(0,0);page()}catch{if(n!=='index')location.href=n+'.html'}}
if(framed)addEventListener('hashchange',show);
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='ccode'){e.preventDefault();$('cpadd').click()}});
const hot=window.claude?.hot,start=d=>{load();if(d?.S)S=d.S;setArea(S.area);
 window.MRUAPP={esc,framed,api,config};
 if(framed){const a=document.createElement('a');a.href='admin.html';a.textContent='Admin panel (preview only link)';document.querySelector('footer nav[aria-label=Company]').append(a)}
 page();if(framed&&location.hash)show()};
hot?.snapshot?.(()=>({S}));hot?.ready?hot.ready(start):start(hot?.data);
}
