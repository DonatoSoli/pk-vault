'use strict';
/* Vault: una sola app per tutte le saghe. I cataloghi stanno in dati/, gli stili in index.html, la cache offline in sw.js. */
const $=s=>document.getElementById(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=id=>`<svg class="icon"><use href="#i-${id}"/></svg>`;

/* ---------- Saghe ----------
   Per aggiungerne una: un file dati/<nome>.json, una voce qui, i suoi colori in index.html e il nome del file in sw.js. */
const SAGHE={
 pk:{n:'PK',file:'pk',sig:'PK',quanti:['episodio di PK','episodi di PK'],prima:'PKNA',volto:'PKNA-0',src:'PK Hack, Papersera e Panini',
  link:[['PK Hack','https://pkhack.altervista.org/'],['Papersera','https://www.papersera.net/wp/']],gocce:['#ffd21f','#d3202f','#2f55d4','#fff']},
 dylan:{n:'Dylan Dog',file:'dylan',sig:'DD',quanti:['albo di Dylan Dog','albi di Dylan Dog'],prima:'Serie regolare',volto:'DD-1',src:'Sergio Bonelli Editore',
  link:[['Bonelli','https://www.sergiobonelli.it/personaggi/dylan-dog/'],['ComicsBox','https://www.comicsbox.it/serie/DYLANDOG']],gocce:['#d42a2f','#8f1d21','#e8cf9a','#f6f0ea']},
 xm:{n:'X-Mickey',file:'xmickey',sig:'XM',quanti:['albo di X-Mickey','albi di X-Mickey'],prima:'X-Mickey',volto:'XM-1000',gocce:['#c3a8ff','#6b4fb8','#8ddcc0','#fff']},
 wizards:{n:'Wizards of Mickey',file:'wizards',sig:'WoM',quanti:['albo di Wizards of Mickey','albi di Wizards of Mickey'],prima:'Le origini',volto:'WL-1',gocce:['#63d6a4','#1f7d5c','#f3c26b','#fff']},
 spada:{n:'La Spada di Ghiaccio',file:'spada',sig:'SG',quanti:['puntata della Spada di Ghiaccio','puntate della Spada di Ghiaccio'],prima:'La saga di De Vita',volto:'SS-1',gocce:['#a9dcff','#4d8fc4','#fff','#ffbd94']}
};
const GS=Object.keys(SAGHE);

/* ---------- Dati ---------- */
const INC=window.INCLUSO||null;            // presente solo nella copia scaricata con «Salva l'app con i miei dati»
const KEY='pk-vault-v5',CUSTOMKEY='pk-vault-custom',IGNKEY='pk-vault-ignored';
const LS={get:(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}},txt:k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
const V=$('view');
let catalog=[],STORIES={},HOLDS={},byId=new Map,SERIES={},perSerie=new Map,pronto=false;
let entries={...(INC?.voci||{})},customItems=LS.get(CUSTOMKEY,null)||INC?.custom||[];
const okCustom=x=>x&&x.id&&x.series&&x.title;
customItems=(Array.isArray(customItems)?customItems:[]).filter(okCustom).map(c=>({saga:'pk',...c}));
for(const key of ['pk-archivio-v3','pkcatalogo-v4','pk-archivio-v2','pk-collezione-v1',KEY]){const j=LS.get(key,null);if(!j)continue;const rows=j.data&&typeof j.data==='object'&&!Array.isArray(j.data)?j.data:j;for(const [id,val] of Object.entries(rows))if(val&&typeof val==='object')entries[id]={...(entries[id]||{}),...val}}
for(const [o,n] of Object.entries({'PKNA-Speciale 1997':'PKNA-S97','PKNA-Speciale 1998':'PKNA-S98','PKNA-Speciale 1999':'PKNA-S99','PKNA-Speciale 2000':'PKNA-S00','PK²-Speciale 2001':'PK²-Speciale'}))if(entries[o]&&!entries[n])entries[n]=entries[o];
/* Dylan Vault sta sullo stesso sito: la sua collezione si legge direttamente, una volta sola e senza toccare l'originale */
let daDylan=0;
function leggiDylan(){
 const j=LS.get('dylan-vault-v1',null),c=LS.get('dylan-vault-custom',[]);if(!j||typeof j!=='object')return 0;let n=0;
 for(const [id,v] of Object.entries(j))if(v&&typeof v==='object'){if(v.owned&&!entries[id]?.owned)n++;entries[id]={...v,...(entries[id]||{})}}
 const ids=new Set(customItems.map(x=>x.id));for(const x of Array.isArray(c)?c:[])if(okCustom(x)&&!ids.has(x.id))customItems.push({...x,saga:'dylan'});
 return n}
if(!LS.txt('vault-da-dylan')&&LS.get('dylan-vault-v1',null)){daDylan=leggiDylan();if(LS.set(KEY,entries)&&LS.set(CUSTOMKEY,customItems))LS.set('vault-da-dylan',1)}
LS.del('pk-vault-auto');                   // vecchia copia del catalogo: ora la conserva la cache

const row=id=>entries[id]||{};
const saveCustom=()=>{if(!LS.set(CUSTOMKEY,customItems))toast('Spazio esaurito sul dispositivo')};
function persist(quiet){stCache=new Map;if(LS.set(KEY,entries))return true;if(!quiet)toast('Salvataggio non riuscito: esporta un backup');return false}
let selected=new Set(),selectMode=false,toastTimer=null;
function toast(msg,label,fn){const n=$('toast');document.querySelector('.swipehint')?.remove();n.textContent=msg;n.classList.toggle('act',!!fn);if(fn){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{n.classList.remove('show','act');fn()};n.appendChild(b)}n.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.classList.remove('show','act'),fn?4500:2200)}
const buzz=ms=>{try{navigator.vibrate?.(ms)}catch(e){}};

const CBX='https://www.comicsbox.it/';
function aggiungi(x,saga,extra){
 const it={...x,...extra,saga,number:String(x.number??'')};if(it.cb){it.image=CBX+'cover/'+it.cb+'.jpg';it.source=CBX+'albo/'+it.cb}
 it.label||=it.series;it.image||='';if(it.price&&!it.cost)it.cost=it.price+' €';delete it.price;
 const old=byId.get(it.id);if(old){if(old.custom&&!it.custom){customItems=customItems.filter(c=>c.id!==it.id);saveCustom()}catalog[catalog.indexOf(old)]=it}else catalog.push(it);byId.set(it.id,it);return !old}
/* Su rete mobile capita che un file salti: si riprova due volte prima di arrendersi */
async function leggi(f,fresco,prove=2){
 if(INC)return INC.dati[f]??null;
 try{const r=await fetch('dati/'+f+'.json',fresco?{cache:'no-cache'}:{});if(!r.ok)throw new Error(f+' '+r.status);return await r.json()}
 catch(e){if(!prove)throw e;await new Promise(y=>setTimeout(y,prove>1?400:1500));return leggi(f,fresco,prove-1)}}
async function carica(){
 const D=await Promise.all(GS.map(g=>leggi(SAGHE[g].file)));
 D.forEach((d,k)=>{const g=GS[k];SAGHE[g].serie=d.serie;Object.assign(STORIES,d.storie);Object.assign(HOLDS,d.contiene);for(const i of d.items)aggiungi(i,g)});
 for(const c of customItems)if(!byId.has(c.id))aggiungi(c,c.saga,{custom:true});
 reindex();pronto=true}
function serieDi(g){return SERIES[g]||[]}

/* ---------- Livelli e tasto Indietro del telefono ---------- */
const layers=[];let azzera=false;
function pushLayer(close){layers.push(close);try{history.pushState({v:layers.length},'')}catch(e){}}
function backLayer(){if(!layers.length)return;try{history.back()}catch(e){layers.pop()?.()}}
window.addEventListener('popstate',()=>{if(azzera){azzera=false;layers.length=0;setView({n:'hub',g:''});return}const c=layers.pop();if(c)c()});

/* ---------- Copertine ----------
   Poche larghezze fisse, così la stessa miniatura serve a più schermate; il service worker conserva solo le ultime. */
let nitide=LS.txt('vault-copertine')==='alta';
const DPR=Math.min(3,Math.max(1,window.devicePixelRatio||1));
const wsrv=(src,q)=>!src||!/^https?:\/\//i.test(src)||/wsrv\.nl/.test(src)?src:'https://wsrv.nl/?url='+encodeURIComponent(src)+q+'&output=webp';
const mini=(src,cssW)=>{const px=cssW*(nitide?DPR:Math.min(DPR,2)),w=[120,240,360,480,640].find(x=>x>=px*.9)||640;return wsrv(src,`&w=${w}&we&q=${nitide?82:74}`)};
function enhancedUrl(src,cssW,sharp=1){return wsrv(src,`&w=${Math.min(1800,Math.round(cssW*DPR/10)*10)}&fit=inside&sharp=${sharp}&sharpf=1&sharpj=2&q=88&il`)}
function cleanImageUrl(u){u=(u||'').trim();if(!u)return '';try{const x=new URL(u);const p=x.searchParams.get('imgurl')||x.searchParams.get('mediaurl')||x.searchParams.get('url');if(p&&/^https?:/i.test(p)&&/google\.|bing\./.test(x.hostname))return p}catch(e){}return u}
const coverSrc=i=>{const r=row(i.id);return r.customCover||r.cover||i.image||''};
const q=i=>`${i.label} ${i.number} ${i.title} copertina`;
const googleHD=i=>'https://www.google.com/search?tbm=isch&tbs=isz:l&q='+encodeURIComponent(q(i));
const bingHD=i=>'https://www.bing.com/images/search?qft=+filterui:imagesize-large&q='+encodeURIComponent(q(i));
function vintedQuery(i,broad){
 if(i.vintedQuery)return broad?i.vintedQuery.split(' ').slice(0,3).join(' '):i.vintedQuery;
 if(i.saga==='dylan'){const n=i.kind==='regular'||/^\d/.test(i.number)?i.number:'',name=i.series==='Serie regolare'||i.custom?'Dylan Dog':i.series==='Crossover'?i.label:/Dylan Dog/.test(i.series)?i.series:'Dylan Dog '+i.series.replace(' II','');return [name,n,broad||i.rist?'':i.title.replace(/ e altre storie$/,'')].filter(Boolean).join(' ')}
 if(i.saga!=='pk'){const t=i.label==='Topolino',s=SAGHE[i.saga].n;return t?`Topolino ${i.number}`:broad?`${s} ${i.label===s?i.number:''}`.trim():`${i.label===s?'':s+' '}${i.label} ${i.number}`}
 if(['PKNA','PK²','Pikappa'].includes(i.series)){const stem=i.series==='PK²'?'PK2':i.series;const n=i.kind==='special'?'Speciale '+i.year:i.number;return broad?`${stem} ${n}`:`${stem} ${n} ${i.title}`}
 return broad?`PK ${i.number}`:`PK ${i.number} ${i.title} ${i.edition||''}`;
}
const vintedUrl=(i,b)=>'https://www.vinted.it/catalog?search_text='+encodeURIComponent(vintedQuery(i,b));
function cover(i,mode,cls=''){
 const src=coverSrc(i),detail=mode==='detail',cssW=detail?320:cls?58:Math.min(260,Math.max(80,(Math.min(innerWidth,1240)-36)/(innerWidth<900?opt.cols:6)-10));
 return `<div class="cv ${cls}"><div class="cv-fb"><b>${SAGHE[i.saga].sig}</b><span>${esc(numText(i))}</span></div>${src?`<img ${detail?'fetchpriority="high"':'loading="lazy"'} decoding="async" alt="" data-orig="${esc(src)}"${i.alt&&!row(i.id).customCover?` data-alt="${esc(i.alt.join('|'))}"`:''} src="${esc(mini(src,cssW))}">`:''}</div>`;
}
/* Un solo ascolto per tutte le copertine: niente funzioni agganciate a ogni immagine */
const imgOk=m=>{m.classList.add('ok');m.parentElement?.classList.add('has')};
document.addEventListener('load',e=>{const m=e.target;if(m.tagName==='IMG'&&m.dataset.orig)imgOk(m)},true);
document.addEventListener('error',e=>{const m=e.target;if(m.tagName!=='IMG'||!m.dataset.orig)return;const o=m.dataset.orig;
 if(!m.dataset.tried&&m.getAttribute('src')!==o){m.dataset.tried='1';m.src=o;return}
 const alts=(m.dataset.alt||'').split('|').filter(Boolean);if(alts.length){m.dataset.alt=alts.slice(1).join('|');m.src=alts[0];return}m.remove()},true);
function bindImages(root){root.querySelectorAll('.cv img').forEach(m=>{if(m.complete&&m.naturalWidth)imgOk(m)})}

/* ---------- Sfondo ---------- */
const BGKEY='pk-vault-bg',BGPHOTO='pk-vault-bgphoto';
let bgp={mode:'auto',id:'',strength:'media',blur:'si',...LS.get(BGKEY,{})};const saveBg=()=>LS.set(BGKEY,bgp);
const volto=g=>{let b=null,t=-1;for(const x of catalog)if(x.saga===g&&row(x.id).owned&&coverSrc(x)&&(row(x.id).ownedAt||0)>t){b=x;t=row(x.id).ownedAt||0}return b||byId.get(SAGHE[g].volto)};
function bgSource(g){
 if(bgp.mode==='none')return {src:'',label:'Nessuno'};
 if(bgp.mode==='url'&&bgp.url)return {src:bgp.url,label:'Immagine da link'};
 if(bgp.mode==='photo'){const d=LS.txt(BGPHOTO);if(d)return {src:d,label:'La tua foto'}}
 const p=bgp.mode==='pick'&&byId.get(bgp.id),i=p&&p.saga===g?p:volto(g);if(!i)return {src:'',label:''};
 return {src:row(i.id).hdCover||coverSrc(i),label:`${nm(i)}, ${i.title}`};
}
function applyBg(){
 const el=$('appbgImg');if(!pronto||!view.g||view.n!=='saga')return;const {src}=bgSource(view.g);document.documentElement.style.setProperty('--bgop',{leggera:.16,media:.3,forte:.55}[bgp.strength]||.3);
 if(!src){el.removeAttribute('src');delete el.dataset.bgkey;el.classList.remove('ok');return}
 const soft=bgp.blur==='si',key=src+soft;if(el.dataset.bgkey===key)return;el.dataset.bgkey=key;el.classList.remove('ok');
 const tiny=im=>{const c=document.createElement('canvas');c.width=18;c.height=26;c.getContext('2d').drawImage(im,0,0,18,26);return c.toDataURL()};
 el.onload=()=>el.classList.add('ok');el.onerror=()=>el.classList.remove('ok');
 if(!soft){el.src=src.startsWith('data:')?src:mini(src,Math.min(innerWidth,640));return}
 if(src.startsWith('data:')){const im=new Image;im.onload=()=>{el.src=tiny(im)};im.src=src;return}
 el.src=wsrv(src,'&w=160&blur=9&q=70');
}

/* ---------- Logo personale, uno per saga ---------- */
const logoKey=g=>({pk:'pk-vault-logo',dylan:'dylan-vault-logo'})[g]||'vault-logo-'+g,getLogo=g=>LS.txt(logoKey(g));
function setLogo(g,v){try{if(v)localStorage.setItem(logoKey(g),v);else localStorage.removeItem(logoKey(g));return true}catch(e){toast('Immagine troppo grande');return false}}
const parseEuro=v=>{const n=parseFloat(String(v||'').replace(/[^\d,.-]/g,'').replace(/\.(?=\d{3}\b)/g,'').replace(',','.'));return isFinite(n)?n:0};

/* ---------- Movimento: animazioni del browser, nessuna libreria da scaricare ---------- */
let fx=LS.txt('pk-vault-fx')||'auto';
const mqCalm=matchMedia('(prefers-reduced-motion:reduce)'),calm={get matches(){return fx==='no'||(fx!=='si'&&mqCalm.matches)}};
const G=()=>!calm.matches&&!!document.body.animate,MOLLA='cubic-bezier(.34,1.56,.64,1)',MORBIDO='cubic-bezier(.2,.8,.2,1)';
function flyCover(src,from,to,done){
 if(!G()||!src||!from.width||!to.width||from.bottom<0||from.top>innerHeight)return done();
 const f=document.createElement('div');f.className='fly';f.style.cssText=`left:${to.left}px;top:${to.top}px;width:${to.width}px;height:${to.height}px`;
 const im=new Image;im.src=src;f.appendChild(im);document.body.appendChild(f);
 f.animate([{transform:`translate(${from.left-to.left}px,${from.top-to.top}px) scale(${from.width/to.width},${from.height/to.height})`},{transform:'none'}],{duration:400,easing:MORBIDO}).onfinish=()=>{done();f.animate({opacity:[1,0]},120).onfinish=()=>f.remove()};
}
/* Le copertine salgono quando entrano nello schermo, a piccoli gruppi. Non sono mai nascoste in attesa: se l'animazione manca, si vedono comunque. */
let revIO=null;const viste=new Set;
function revealCards(fresh){
 revIO?.disconnect();if(!G())return;if(fresh)viste.clear();
 revIO=new IntersectionObserver(es=>{const l=es.filter(e=>e.isIntersecting).map(e=>e.target);l.forEach((c,k)=>{revIO.unobserve(c);viste.add(c.dataset.id);
  c.animate([{transform:`translateY(46px) scale(.9) rotate(${(k%3-1)*2.5}deg)`,opacity:0},{transform:'none',opacity:1}],{duration:480,delay:Math.min(320,k*38),easing:'cubic-bezier(.3,1.35,.5,1)',fill:'backwards'})})});
 for(const c of V.querySelectorAll('.cell'))if(!viste.has(c.dataset.id))revIO.observe(c);
}
const entra=(sel,k)=>{if(G())V.querySelectorAll(sel).forEach((n,x)=>n.animate([k,{transform:'none',opacity:1}],{duration:560,delay:x*60,easing:'cubic-bezier(.3,1.25,.5,1)',fill:'backwards'}))};
/* Schizzi nei colori della saga quando un albo entra in collezione */
function burst(el,g){
 if(!G()||!el)return;const r=el.getBoundingClientRect();if(r.width<40||r.bottom<0||r.top>innerHeight)return;const cx=r.left+r.width/2,cy=r.top+r.height/2,col=SAGHE[g].gocce;
 for(let k=0;k<18;k++){const d=document.createElement('i');d.className='drop';d.style.background=col[k%4];document.body.appendChild(d);const a=Math.PI*2*k/18+Math.random()*.4,l=Math.max(60,r.width*(.55+Math.random()*.55)),x=cx+Math.cos(a)*l,y=cy+Math.sin(a)*l*1.15,s=`rotate(${a*57+45}deg) scale(${.4+Math.random()*1.1})`;
  d.animate([{transform:`translate(${cx}px,${cy}px) ${s}`},{transform:`translate(${x}px,${y}px) ${s}`,opacity:1,offset:.45,easing:'ease-in'},{transform:`translate(${x}px,${y+130}px) ${s}`,opacity:0}],{duration:950,easing:'ease-out'}).onfinish=()=>d.remove()}
 el.animate([{transform:'scale(.93) rotate(-2.5deg)'},{transform:'scale(1.04) rotate(1deg)',offset:.4},{transform:'none'}],{duration:600,easing:'ease-out'});
}

/* ---------- Uscite: date e stato "in arrivo" ---------- */
const MESI=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const isoDay=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>isoDay(new Date());
function relDate(i){if(i.date)return i.date;const m=((i.when||'')+' '+(i.edition||'')).toLowerCase().match(new RegExp('('+MESI.join('|')+') (\\d{4})'));return m?m[2]+'-'+String(MESI.indexOf(m[1])+1).padStart(2,'0'):''}
/* In arrivo: giorno non ancora passato, mese futuro, oppure mese in corso se l'albo era stato annunciato prima. Senza data vale l'indicazione "in uscita". */
function isNext(i){const d=relDate(i),t=today(),m=t.slice(0,7);if(!d)return !!i.upcoming||i.year>+t.slice(0,4);if(d.length>7)return d>=t;return d>m||(d===m&&!!i.added&&i.added.slice(0,7)<m)}
function relText(i){
 const d=relDate(i);if(!d)return 'data da annunciare';const [y,m,g]=d.split('-').map(Number);
 if(!g)return isNext(i)&&d===today().slice(0,7)?'questo mese':(/^[ao]/.test(MESI[m-1])?'ad ':'a ')+MESI[m-1]+' '+y;
 const txt=new Date(y,m-1,g).toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric'}),n=Math.round((Date.UTC(y,m-1,g)-Date.parse(today()))/864e5);
 return txt+(n===0?', esce oggi':n===1?', domani':n>1&&n<=90?`, tra ${n} giorni`:'');
}
const giorni=i=>{const d=relDate(i);return d.length>7?Math.round((Date.parse(d)-Date.parse(today()))/864e5):null};
const quando=i=>{const n=giorni(i);if(n===null){const t=relText(i).replace(/^a(d)? /,'');return t[0].toUpperCase()+t.slice(1)}return n>1?`Tra ${n} giorni`:n===1?'Domani':n===0?'Esce oggi':n===-1?'Uscito ieri':`Uscito ${-n} giorni fa`};
const relKey=i=>i.saga+'|'+i.series+'|'+String(i.number).split(' ')[0];
function relGroups(items){const g=new Map;for(const i of items){const k=relKey(i);g.has(k)?g.get(k).push(i):g.set(k,[i])}for(const a of g.values())a.sort((x,y)=>(x.kind!=='regular')-(y.kind!=='regular'));return [...g.values()]}
const inScope=(i,g)=>!g||i.saga===g,peso=i=>i.saga==='dylan'&&i.series!=='Serie regolare'?1:0;
const nextGroups=g=>relGroups(catalog.filter(i=>inScope(i,g)&&isNext(i))).sort((a,b)=>(relDate(a[0])||'9').localeCompare(relDate(b[0])||'9')||peso(a[0])-peso(b[0]));
function pastGroups(g){const lim=new Date;lim.setFullYear(lim.getFullYear()-1);const from=isoDay(lim);return relGroups(catalog.filter(i=>inScope(i,g)&&!isNext(i)&&relDate(i)>=from)).sort((a,b)=>relDate(b[0]).localeCompare(relDate(a[0])))}
const wantBtn=i=>row(i.id).owned?'':`<button class="btn sm ghost want" data-want="${esc(i.id)}" aria-pressed="${!!row(i.id).want}">${row(i.id).want?icon('check'):''}Lo voglio</button>`;
const ownBtn=i=>`<button class="btn sm ${row(i.id).owned?'mint':''}" data-own="${esc(i.id)}" aria-pressed="${!!row(i.id).owned}">${icon(row(i.id).owned?'check':'plus')}Ce l’ho</button>`;
/* La prossima uscita in grande, come in Dylan Vault */
function heroHTML(i,altri){return `<section class="hero" data-saga="${i.saga}"><button class="h-next ${coverSrc(i)?'':'senza'}" data-open="${esc(i.id)}">${cover(i,'detail')}<span class="h-when">${esc(quando(i))}</span><b>${esc(i.title)}</b><small>${esc(nm(i))}${giorni(i)!==null?', '+esc(relText(i).split(',')[0]):''}${i.cost?', '+esc(i.cost):''}</small></button><div class="h-acts">${row(i.id).owned?ownBtn(i):wantBtn(i)+ownBtn(i)}</div>${altri?`<button class="linkbtn" data-go="uscite">${altri===1?'Un’altra':'Altre '+altri} in arrivo</button>`:''}</section>`}

/* ---------- Storie: cosa contiene ogni albo e dove altro la possiedi ----------
   storie: albo d'origine -> [titolo, rubrica o autori, pagine]. contiene: volume -> "albo#indice".
   Gli albi nuovi senza elenco usano "ristampa di…" / "storie da…" scritto nell'edizione. */
const isShort=(o,n)=>{const S=STORIES[o];return !!S&&n>0&&S[0][2]>=(byId.get(o)?.saga==='xm'?28:40)&&S[n][2]<=16};
const parseRefs=t=>{
 const out=[],m=String(t||'').match(/(?:ristampa di|storie da|contiene)\s+(.+)/i);if(!m)return out;let pre='';
 for(const w of m[1].split(/\s*[,;·]\s*|\s+e\s+/)){const x=w.trim().match(/^(PKNA|PK²|PK2|Pikappa)?\s*(?:n\.?\s*)?(\d+(?:\/\d+)?)$/i);if(!x){if(pre)break;continue}
  if(x[1])pre=/^pkna/i.test(x[1])?'PKNA-':/^pi/i.test(x[1])?'Pikappa-':'PK²-';const id=pre+(pre==='Pikappa-'?x[2].padStart(3,'0'):x[2]);if(STORIES[id])out.push(id+'#0')}
 return out};
let holdCache=new Map,holders=new Map,stCache=new Map;
function contents(i){
 let c=holdCache.get(i.id);if(c)return c;
 const own=STORIES[i.id]?STORIES[i.id].map((_,n)=>i.id+'#'+n):[];
 c=[...own,...(HOLDS[i.id]||(own.length?[]:parseRefs(i.edition)))];
 if(!c.length&&!i.rist&&i.kind!=='variant')c=[i.id+'#0'];
 holdCache.set(i.id,c);return c}
function reindex(){
 holdCache=new Map;holders=new Map;stCache=new Map;hay=new Map;byId=new Map(catalog.map(i=>[i.id,i]));perSerie=new Map;SERIES={};
 for(const i of catalog){const k=i.saga+'|'+i.series,a=perSerie.get(k);a?a.push(i):perSerie.set(k,[i]);for(const s of contents(i)){const h=holders.get(s);h?h.push(i):holders.set(s,[i])}}
 for(const g of GS){const base=SAGHE[g].serie||[];SERIES[g]=[...base,...new Set(catalog.filter(i=>i.saga===g&&!base.includes(i.series)).map(i=>i.series))]}}
const storyOf=s=>{const k=s.lastIndexOf('#'),o=s.slice(0,k),n=+s.slice(k+1),z=(STORIES[o]||[])[n];return {o,n,item:byId.get(o),t:z?z[0]:byId.get(o)?.title||'',f:z?z[1]:'',p:z?z[2]:0,short:isShort(o,n)}};
const mains=i=>{const c=contents(i),m=c.filter(s=>{const x=storyOf(s);return !x.short});return m.length?m:c};
const otherOwned=(s,id)=>(holders.get(s)||[]).filter(x=>x.id!==id&&row(x.id).owned);
/* own: possiedi l'albo; alt: hai già le storie principali in altri albi; part: solo alcune; no: niente */
function state(i){
 let s=stCache.get(i.id);if(s)return s;const m=mains(i),have=m.filter(x=>otherOwned(x,i.id).length);
 const k=row(i.id).owned?'own':m.length&&have.length===m.length?'alt':have.length?'part':'no';
 const cnt=new Map;for(const x of have)for(const v of otherOwned(x,i.id))cnt.set(v,(cnt.get(v)||0)+1);
 s={k,have:have.length,tot:m.length,vols:[...cnt].sort((a,b)=>b[1]-a[1]).map(x=>x[0])};stCache.set(i.id,s);return s}
const SHORTN={'PK Omnibus':'Omnibus','PK Ultimate Collection':'Ultimate','PK Il Mito':'Il Mito','PK Reloaded':'Reloaded','PK Giant':'Giant'};
const nm=i=>i.id==='SR-1989'||i.id==='SR-1993'||i.id==='SR-2022'?i.label:(SHORTN[i.label]||(i.series==='Pikappa'?'Pikappa':i.label))+' '+String(i.number).replace(/\s*V\d*$/,'').replace(/^0+(?=\d)/,'');
const numText=i=>{const n=String(i.number).replace(/\s*V\d*$/,'').replace(/^0+(?=\d)/,'');return /^[\d\-\/]/.test(n)?n:n};
function stateText(i,short){
 const s=state(i),v=s.vols;
 if(s.k==='own')return short?'':'Ce l’hai';
 if(s.k==='no')return short?'':row(i.id).want?'Lo vuoi':'Ti manca';
 if(i.rist||s.tot>3)return s.k==='alt'?'Hai già le storie':`Hai già ${s.have} storie su ${s.tot}`;
 return (s.k==='alt'?(short?'In ':'Ce l’hai in '):(short?'In parte in ':'Ne hai una parte in '))+nm(v[0])+(v.length>1?` e altri ${v.length-1}`:'')}

/* ---------- Conteggi ---------- */
const isStorySeries=(g,s)=>(perSerie.get(g+'|'+s)||[]).some(i=>!i.rist);
const counted=i=>!isNext(i)&&i.kind!=='variant';
function tally(items){const t={tot:0,own:0,alt:0,part:0};for(const i of items){t.tot++;const k=state(i).k;if(k in t)t[k]++}return t}
const serItems=(g,s)=>perSerie.get(g+'|'+s)||[];
const barHTML=t=>`<div class="bar" aria-hidden="true"><i class="o" style="width:${t.own/t.tot*100||0}%"></i><i class="a" style="width:${t.alt/t.tot*100||0}%"></i></div>`;
const conta=g=>{const all=catalog.filter(i=>i.saga===g),t=tally(all.filter(i=>!i.rist&&counted(i)));return {...t,albi:all.filter(i=>row(i.id).owned).length}};
const spesa=g=>{let a=0;for(const [id,r] of Object.entries(entries))if(r&&r.owned&&r.price&&(!g||byId.get(id)?.saga===g))a+=parseEuro(r.price);return a&&a.toLocaleString('it-IT',{style:'currency',currency:'EUR',maximumFractionDigits:a%1?2:0})};

/* ---------- Condizioni ed edizione della copia ---------- */
const CONDITIONS=[['Edicola','Come appena comprato: nessun segno di lettura, dorso piatto, colori pieni.'],['Ottimo','Letto con cura: minimi segni agli angoli, dorso integro.'],['Buono','Segni di lettura visibili: pieghe leggere sul dorso, angoli smussati.'],['Discreto','Usura evidente: pieghe marcate, piccole mancanze, ingiallimento.'],['Mediocre','Strappi, scritte, pagine staccate o macchie. Copia da sostituire.']];
const EDITIONS=['Prima edizione','Prima ristampa','Seconda ristampa','Altra ristampa','Edizione da collezione','Da verificare'];
const DEFECTS=['Dorso piegato','Angoli rovinati','Pagine ingiallite','Pagine staccate','Strappi','Scritte o timbri','Macchie o umidità','Bollino o prezzo','Allegato mancante'];
const condNote=c=>c?(CONDITIONS.find(x=>x[0]===c)||[])[1]||'':'Scegli il grado che assomiglia di più alla tua copia.';
const optList=(l,v)=>'<option value="">Non indicato</option>'+[...l,...(v&&!l.includes(v)?[v]:[])].map(t=>`<option ${v===t?'selected':''}>${esc(t)}</option>`).join('');
function infoHTML(i){
 const same=i.story&&i.story===i.script,l=[[same?'Soggetto e sceneggiatura':'Soggetto',i.story],['Sceneggiatura',same?'':i.script],['Disegni',i.art],['Copertina',i.coverBy],['Pagine',i.pages],['Codice a barre',i.barcode]].filter(x=>x[1]);
 return l.length?`<section class="box"><h3>L’albo</h3><dl class="info">${l.map(([a,b])=>`<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></section>`:''}

/* ---------- Scheda albo ---------- */
let vList=[],vIndex=0,vBusy=false,vFrom=null;const vStack=[];
const viewer=$('viewer'),track=$('vTrack'),panes=[...track.children];
function verdictHTML(i){
 const s=state(i),vols=s.vols.slice(0,4).map(nm).join(', ')+(s.vols.length>4?` e altri ${s.vols.length-4}`:''),re=i.rist||s.tot>3;let t,p='';
 if(s.k==='own'){t='Ce l’hai';if(s.have)p=(s.have===s.tot?(s.tot>1?'Hai le stesse storie':'Hai la stessa storia'):`Hai ${s.have} ${s.have===1?'storia':'storie'} su ${s.tot}`)+' anche in '+vols+'.'}
 else if(s.k==='alt'){t=re?(s.tot>1?'Hai già tutte le storie principali':'Hai già questa storia'):'Hai già questa storia';p=`${s.vols.length>1?'Le trovi':'La trovi'} in ${vols}.`.replace(/^Le trovi/,s.tot>1?'Le trovi':'La trovi').replace(/^La trovi/,s.tot>1?'Le trovi':'La trovi')}
 else if(s.k==='part'){t=`Hai già ${s.have} ${s.have===1?'storia':'storie'} su ${s.tot}`;p=`In ${vols}. ${s.tot-s.have===1?'Una sarebbe nuova':`${s.tot-s.have} sarebbero nuove`} per te.`}
 else{t=isNext(i)?'In arrivo, '+relText(i):'Ti manca';if(!isNext(i)&&contents(i).length)p=i.rist?'Nessuna di queste storie è nella tua collezione.':(holders.get(contents(i)[0])||[]).length>1?'Non ce l’hai in nessuna edizione.':'';if(!contents(i).length)p=i.series==='Paperinik Cult'?'Ristampa Pikappa, ma non so quale episodio.':'Non conosco il contenuto esatto di questo volume.'}
 return `<div class="verdict ${s.k}">${icon(s.k==='own'?'check':s.k==='no'?'dash':'book')}<div>${esc(t)}${p?`<p>${esc(p)}</p>`:''}</div></div>`}
function storiesHTML(i){
 const c=contents(i).map(s=>({s,...storyOf(s)}));if(!c.length)return '';
 const where=x=>{const v=otherOwned(x.s,i.id);return v.length?`<small class="y">Ce l’hai in ${esc(nm(v[0]))}${v.length>1?` e altri ${v.length-1}`:''}</small>`:''};
 if(!i.rist&&c.every(x=>x.o===c[0].o)){if(c.length<2)return '';return `<section class="box"><h3>Le storie</h3>${c.map(x=>`<div class="story"><b>${esc(x.t)}</b><small>${esc([x.f,x.p&&x.p+' pagine'].filter(Boolean).join(', '))}</small>${where(x)}</div>`).join('')}</section>`}
 const g=new Map;for(const x of c)g.has(x.o)?g.get(x.o).push(x):g.set(x.o,[x]);
 return `<section class="box"><h3>Cosa contiene</h3>${[...g].map(([o,xs])=>{const it=byId.get(o),m=xs.filter(x=>!x.short),sh=xs.filter(x=>x.short),own=row(o).owned&&o!==i.id;
  const v=[...new Set(xs.flatMap(x=>otherOwned(x.s,i.id)))].filter(x=>x.id!==o);
  return `<button class="story" data-jump="${esc(o)}"><b>${esc(m.length?it.title:sh.map(x=>x.t).join(', '))}</b><small>${esc((m.length?'':'Storia breve da ')+nm(it))}${m.length&&sh.length?', con '+esc(sh.map(x=>(x.f?x.f+': ':'')+x.t).join('; ')):''}</small>${own?'<small class="o">Hai l’albo originale</small>':v.length?`<small class="y">Ce l’hai in ${esc(nm(v[0]))}${v.length>1?` e altri ${v.length-1}`:''}</small>`:''}</button>`}).join('')}</section>`}
function editionsHTML(i){
 const c=contents(i);if(!c.length||(i.rist&&mains(i).length>5))return '';const m=mains(i),cnt=new Map;
 for(const s of c)for(const x of holders.get(s)||[])if(x.id!==i.id)cnt.set(x,(cnt.get(x)||0)+1);
 const L=[...cnt.keys()].filter(x=>!i.rist||x.rist).sort((a,b)=>(!!row(b.id).owned-!!row(a.id).owned)||(a.year||9999)-(b.year||9999));if(!L.length)return '';
 const mini=x=>{const has=new Set(contents(x)),mm=m.filter(s=>has.has(s)).length;return `<div class="row1 ${row(x.id).owned?'own':'no'}"><button class="open" data-jump="${esc(x.id)}">${cover(x,'grid','xs')}<span><b>${esc(nm(x))}</b><small>${esc(x.title)}${x.year?', '+x.year:''}</small>${mm<m.length?`<small>${mm?`Solo ${mm} su ${m.length}`:'Solo '+esc(c.filter(s=>has.has(s)).map(s=>storyOf(s).f||storyOf(s).t).filter((v,k,a)=>a.indexOf(v)===k).join(', '))}</small>`:''}</span></button>${tick(x)}</div>`};
 return `<section class="box"><h3>${i.rist?'Altre ristampe di queste storie':'Dove altro la trovi'}</h3>${L.slice(0,6).map(mini).join('')}${L.length>6?`<details><summary class="linkbtn" style="cursor:pointer;display:flex;align-items:center">Altre ${L.length-6} edizioni</summary>${L.slice(6).map(mini).join('')}</details>`:''}</section>`}
function paneHTML(i,active){
 const r=row(i.id),tags=[i.kind==='variant'&&'Variant',i.kind==='special'&&i.saga==='pk'&&'Speciale',i.rist&&'Ristampa',isNext(i)&&'In arrivo',i.custom&&'Aggiunto da te'].filter(Boolean).map(t=>`<span class="tag">${t}</span>`).join('');
 const ed=(contents(i).length?String(i.edition||'').replace(/ · (storie da|ristampa di) .*$/,''):i.edition)||(giorni(i)!==null?relText(i).split(', tra')[0]:i.year?(i.saga==='dylan'&&i.month?MESI[i.month-1]+' '+i.year:'Prima stampa, '+i.year):'Prima stampa');
 let h=`<div class="pane-in" data-saga="${i.saga}"><div class="p-top"><div class="p-cover" ${active?'id="pCover" role="button" tabindex="0" aria-label="Ingrandisci copertina"':''}>${cover(i,'detail')}</div>
 <div><div class="p-over">${esc(nm(i))}</div><h2 class="p-title">${esc(i.title)}</h2><div class="p-sub">${esc(ed)}${i.edition&&i.year&&!i.edition.includes(i.year)?', '+i.year:''}${i.cost?', '+esc(i.cost):''}</div>${tags}</div></div>${verdictHTML(i)}`;
 if(active)h+=`${storiesHTML(i)}${editionsHTML(i)}${infoHTML(i)}
 <details class="box" id="copyBox" ${r.owned?'open':''}><summary>La mia copia ${icon('chev-r')}</summary><div class="fields">
  <label class="field"><span>Condizioni</span><select id="fCondition">${optList(CONDITIONS.map(c=>c[0]),r.condition)}</select></label>
  <label class="field"><span>Edizione</span><select id="fEdition">${optList(EDITIONS,r.copyEdition)}</select></label>
  <p class="note" id="condNote" style="grid-column:1/-1;margin:0">${esc(condNote(r.condition))}</p>
  <div class="field wide"><span>Difetti</span><div class="seg defects">${DEFECTS.map(d=>`<button type="button" class="chip ${(r.defects||[]).includes(d)?'sel':''}" aria-pressed="${(r.defects||[]).includes(d)}" data-defect="${esc(d)}">${esc(d)}</button>`).join('')}</div></div>
  <label class="field"><span>Prezzo pagato</span><input id="fPrice" inputmode="decimal" placeholder="€ 0,00" value="${esc(r.price||'')}"></label>
  <label class="field"><span>Valore stimato</span><input id="fValue" inputmode="decimal" placeholder="€ 0,00" value="${esc(r.value||'')}"></label>
  <label class="field"><span>Data acquisto</span><input id="fDate" type="date" value="${esc(r.date||'')}"></label>
  <label class="field"><span>Numero di copie</span><input id="fCopies" inputmode="numeric" placeholder="1" value="${esc(r.copies||'')}"></label>
  <label class="field wide"><span>Dove</span><input id="fStore" placeholder="Vinted, fiera…" value="${esc(r.store||'')}"></label>
  <label class="field wide"><span>Note</span><textarea id="fNotes" placeholder="Provenienza, dedica…">${esc(r.notes||'')}</textarea></label></div></details>
 <details class="box" id="coverBox"><summary>Copertina e link ${icon('chev-r')}</summary>
  <p class="note">Per una copertina migliore cerca una scansione grande, tieni premuto sull’immagine, scegli «Copia indirizzo immagine» e tocca «Incolla link».</p>
  <div class="links"><a href="${esc(googleHD(i))}" target="_blank" rel="noopener noreferrer">${icon('search')}Google</a><a href="${esc(bingHD(i))}" target="_blank" rel="noopener noreferrer">${icon('search')}Bing</a></div>
  <div class="fields"><label class="field wide"><span>Link immagine HD (usata nello zoom)</span><input id="fHD" type="url" placeholder="https://…" value="${esc(r.hdCover||'')}"></label></div>
  <div class="row"><button class="btn sm" id="pasteHD">${icon('clip')}Incolla link</button><button class="btn sm mint" id="saveHD">Salva HD</button></div>
  <div class="fields"><label class="field wide"><span>Sostituisci la copertina (link)</span><input id="fImg" type="url" placeholder="https://…" value="${esc(r.customCover?.startsWith('data:')?'':(r.customCover||''))}"></label></div>
  <div class="row"><button class="btn sm" id="saveImg">${icon('image')}Usa link</button><label class="btn sm filebtn">${icon('upload')}Foto<input type="file" accept="image/*" id="upImg"></label>${r.customCover||r.hdCover?`<button class="btn sm ghost" id="resetImg">Ripristina</button>`:''}</div>
  <div class="links"><a href="${esc(vintedUrl(i,true))}" target="_blank" rel="noopener noreferrer">${icon('bag')}Più risultati Vinted</a><a href="${esc(i.source)}" target="_blank" rel="noopener noreferrer">${icon('external')}Scheda originale</a><button type="button" id="useBg" style="grid-column:1/-1">${icon('image')}Usa come sfondo</button>${i.custom?`<button type="button" id="delCustom" style="grid-column:1/-1;color:var(--rose)">${icon('close')}Elimina questo albo aggiunto</button>`:''}</div></details>`;
 return h+'</div>';
}
function renderPanes(){
 const cur=vList[vIndex],prev=vList[vIndex-1],next=vList[vIndex+1];
 panes[0].innerHTML=prev?paneHTML(prev,false):'';panes[2].innerHTML=next?paneHTML(next,false):'';panes[1].innerHTML=paneHTML(cur,true);
 viewer.dataset.saga=cur.saga;panes.forEach(p=>{p.scrollTop=0;bindImages(p)});track.classList.remove('anim');track.style.transform='translateX(-33.3333%)';
 $('vPos').textContent=vList.length>1?`${vIndex+1} di ${vList.length}`:'';$('vPrev').disabled=!prev;$('vNext').disabled=!next;updateOwnBtn();bindActive(cur);
}
function refreshPane(){
 const p=panes[1],y=p.scrollTop,open=[...p.querySelectorAll('details')].map(d=>d.open),old=p.querySelector('.p-cover .cv');
 p.innerHTML=paneHTML(vList[vIndex],true);const nc=p.querySelector('.p-cover .cv');if(old&&nc)nc.replaceWith(old);
 [...p.querySelectorAll('details')].forEach((d,k)=>{if(open[k])d.open=true});bindImages(p);p.scrollTop=y;updateOwnBtn();bindActive(vList[vIndex]);
}
function updateOwnBtn(){const i=vList[vIndex],own=!!row(i.id).owned,b=$('vOwn');b.className='btn own '+(own?'has':'amber');b.innerHTML=own?icon('check')+'Ce l’ho':icon('plus')+'Aggiungi';b.setAttribute('aria-pressed',String(own));$('vVinted').href=vintedUrl(i)}
function bindActive(i){
 const id=i.id,save=(k,v)=>{entries[id]={...row(id),[k]:v};persist()};
 $('pCover').onclick=()=>openZoom(id);$('pCover').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openZoom(id)}};
 $('fCondition').onchange=e=>{save('condition',e.target.value);$('condNote').textContent=condNote(e.target.value)};
 $('fEdition').onchange=e=>save('copyEdition',e.target.value);$('fDate').onchange=e=>save('date',e.target.value);
 for(const [f,k] of [['fPrice','price'],['fValue','value'],['fCopies','copies'],['fStore','store'],['fNotes','notes']])$(f).oninput=e=>save(k,e.target.value);
 panes[1].querySelectorAll('[data-defect]').forEach(b=>b.onclick=()=>{const l=new Set(row(id).defects||[]),d=b.dataset.defect,on=!l.has(d);on?l.add(d):l.delete(d);save('defects',[...l]);b.classList.toggle('sel',on);b.setAttribute('aria-pressed',String(on))});
 const keepOpen=()=>{renderPanes();const d=$('coverBox');if(d)d.open=true};
 $('pasteHD').onclick=async()=>{try{const t=cleanImageUrl(await navigator.clipboard.readText());if(!/^https?:/i.test(t)){toast('Negli appunti non c’è un link immagine');return}$('fHD').value=t;$('saveHD').click()}catch(e){toast('Incolla il link nel campo');$('fHD').focus()}};
 $('saveHD').onclick=()=>{const u=cleanImageUrl($('fHD').value);if(u&&!/^https?:\/\//i.test(u)){toast('Serve un link che inizi con https://');return}save('hdCover',u);keepOpen();toast(u?'Immagine HD salvata':'Link HD rimosso')};
 $('saveImg').onclick=()=>{const u=cleanImageUrl($('fImg').value);if(u&&!/^https?:\/\//i.test(u)){toast('Serve un link che inizi con https://');return}entries[id]={...row(id),customCover:u,cover:''};persist();render();keepOpen();toast('Copertina aggiornata')};
 $('upImg').onchange=async e=>{const f=e.target.files?.[0];if(!f)return;try{const old=entries[id];entries[id]={...row(id),customCover:await resized(f),cover:''};if(!persist()){entries[id]=old||{};return}render();keepOpen();toast('Foto salvata')}catch(x){toast('Non riesco a leggere la foto')}};
 const dc=$('delCustom');if(dc)dc.onclick=()=>{if(!confirm('Eliminare questo albo dalla tua lista?'))return;customItems=customItems.filter(x=>x.id!==id);saveCustom();catalog=catalog.filter(x=>x.id!==id);delete entries[id];persist();reindex();backLayer();render();toast('Albo eliminato')};
 $('useBg').onclick=()=>{bgp={...bgp,mode:'pick',id};saveBg();applyBg();toast('Sfondo impostato: lo vedi nella pagina della saga')};
 const rs=$('resetImg');if(rs)rs.onclick=()=>{entries[id]={...row(id),customCover:'',cover:'',hdCover:''};persist();render();keepOpen();toast('Copertina originale ripristinata')};
}
function openViewer(id,cv=null,list=null){
 vFrom=cv;vList=list&&list.length?[...list]:[byId.get(id)];vIndex=vList.findIndex(x=>x.id===id);if(vIndex<0){vList=[byId.get(id)];vIndex=0}vStack.length=0;
 const im=cv?.querySelector('img.ok'),from=cv?.getBoundingClientRect();
 viewer.hidden=false;renderPanes();document.body.classList.add('locked');
 if(im){const d=$('pCover').querySelector('.cv');d.style.background=`#0b0c11 url("${im.currentSrc||im.src}") center/contain no-repeat`;d.querySelector('.cv-fb').style.visibility='hidden';
  if(G()){const pc=$('pCover'),to=d.getBoundingClientRect();pc.style.visibility='hidden';flyCover(im.currentSrc||im.src,from,to,()=>{pc.style.visibility=''})}}
 requestAnimationFrame(()=>viewer.classList.add('open'));pushLayer(closeViewerNow);$('vBack').focus({preventScroll:true});
 try{if(!localStorage.getItem('pk-vault-swipehint')&&vList.length>1){localStorage.setItem('pk-vault-swipehint','1');const h=document.createElement('div');h.className='swipehint';h.textContent='Scorri per cambiare albo';$('vViewport').appendChild(h);setTimeout(()=>h.remove(),2700)}}catch(e){}
}
/* Da una scheda a un'altra edizione: Indietro torna alla scheda di prima */
function jumpTo(id){const i=byId.get(id);if(!i)return;vStack.push({vList,vIndex,y:panes[1].scrollTop});vList=[i];vIndex=0;renderPanes();pushLayer(()=>{const p=vStack.pop();vList=p.vList;vIndex=p.vIndex;renderPanes();panes[1].scrollTop=p.y})}
function closeViewerNow(){
 const pi=$('pCover')?.querySelector('img.ok'),pr=$('pCover')?.querySelector('.cv').getBoundingClientRect(),id=vList[vIndex]?.id;
 viewer.classList.remove('open');document.body.classList.remove('locked');setTimeout(()=>{if(!viewer.classList.contains('open')){viewer.hidden=true;panes.forEach(p=>p.innerHTML='')}},200);
 const b=id&&V.querySelector(`[data-open="${CSS.escape(id)}"]`);if(!b)return;const r=b.getBoundingClientRect();if(r.top<70||r.bottom>innerHeight-70)b.scrollIntoView({block:'center'});b.focus({preventScroll:true});
 const cv=b.querySelector('.cv');if(pi&&G()&&pr.bottom>0){cv.style.visibility='hidden';flyCover(pi.currentSrc||pi.src,pr,cv.getBoundingClientRect(),()=>{cv.style.visibility=''})}
}
function go(dir){
 if(vBusy)return;if(dir===1&&vIndex>=vList.length-1)dir=0;if(dir===-1&&vIndex<=0)dir=0;
 vBusy=true;track.classList.add('anim');track.style.transform=`translateX(${dir===1?'-66.6667%':dir===-1?'0%':'-33.3333%'})`;
 let done=false;const end=()=>{if(done)return;done=true;vBusy=false;track.classList.remove('anim');if(dir){vIndex+=dir;renderPanes();buzz(8)}};
 track.addEventListener('transitionend',end,{once:true});setTimeout(end,420);
}
(function swipe(){
 let d=null,suppress=false;
 track.addEventListener('pointerdown',e=>{if(vBusy||(e.pointerType==='mouse'&&e.button!==0))return;if(e.target.closest('input,textarea,select,summary'))return;d={id:e.pointerId,x:e.clientX,y:e.clientY,mode:null,dx:0,lx:e.clientX,lt:performance.now(),v:0}});
 track.addEventListener('pointermove',e=>{
  if(!d||e.pointerId!==d.id)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;
  if(!d.mode){if(Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)*1.25){d.mode='h';try{track.setPointerCapture(e.pointerId)}catch(_){}}else if(Math.abs(dy)>10){d=null;return}else return}
  const now=performance.now();d.v=(e.clientX-d.lx)/Math.max(1,now-d.lt);d.lx=e.clientX;d.lt=now;
  let m=dx;if((m>0&&vIndex===0)||(m<0&&vIndex===vList.length-1))m*=.28;d.dx=m;
  track.style.transform=`translateX(calc(-33.3333% + ${m}px))`;
 });
 const up=e=>{if(!d||e.pointerId!==d.id)return;if(d.mode==='h'){suppress=true;setTimeout(()=>suppress=false,350);const w=track.clientWidth/3;let dir=0;if(d.dx<-w*.2||d.v<-.45)dir=1;else if(d.dx>w*.2||d.v>.45)dir=-1;go(dir)}d=null};
 track.addEventListener('pointerup',up);track.addEventListener('pointercancel',e=>{if(d&&d.mode==='h')go(0);d=null});
 track.addEventListener('click',e=>{if(suppress){e.stopPropagation();e.preventDefault();suppress=false}},true);
})();
$('vBack').onclick=backLayer;$('vPrev').onclick=()=>go(-1);$('vNext').onclick=()=>go(1);
$('vOwn').onclick=()=>{const id=vList[vIndex].id;setOwned(id,!row(id).owned)};

/* ---------- Zoom ---------- */
function openZoom(id){
 if($('lightbox'))return;const i=byId.get(id),r=row(id);
 const src=r.hdCover||coverSrc(i);
 const lb=document.createElement('div');lb.id='lightbox';lb.className='lightbox';lb.setAttribute('role','dialog');lb.setAttribute('aria-modal','true');lb.setAttribute('aria-label','Copertina ingrandita');
 lb.innerHTML=`<button class="lb-close" aria-label="Chiudi">${icon('close')}</button><div class="lb-frame" id="lbFrame"><img class="lb-img" alt="Copertina di ${esc(i.title)}" draggable="false"><div class="lb-fb">Copertina non disponibile</div></div><div class="lb-report" id="lbReport">Caricamento…</div><div class="lb-row"><button class="btn sm" id="lbCmp" hidden>Mostra originale</button><a class="btn sm ghost" href="${esc(googleHD(i))}" target="_blank" rel="noopener noreferrer">Cerca versione HD</a></div>`;
 document.body.appendChild(lb);
 const frame=lb.querySelector('#lbFrame'),img=lb.querySelector('.lb-img'),rep=lb.querySelector('#lbReport'),cmp=lb.querySelector('#lbCmp');
 let closed=false,oW=0,oH=0,enh='',showEnh=false;
 const fit=()=>{const w=img.naturalWidth,h=img.naturalHeight;if(!w||!h)return;const ra=w/h;if(ra>.3&&ra<1.8){frame.style.aspectRatio=String(ra);frame.style.width=`min(94vw, 680px, ${Math.round(74*ra)}dvh)`}img.classList.add('ok')};
 const describe=()=>{if(closed)return;const base=`Originale ${oW} × ${oH} px`;if(showEnh){rep.textContent=`${base} · migliorata a ${img.naturalWidth} px`;rep.classList.toggle('low',oW<450)}else{rep.textContent=`${base} · qualità ${oW>=950?'buona':oW>=650?'discreta':'bassa'}`;rep.classList.toggle('low',oW<650)}};
 img.addEventListener('load',()=>{oW=img.naturalWidth;oH=img.naturalHeight;fit();describe();
  const target=Math.min(1800,Math.round(Math.min(innerWidth*.94,680)*DPR));
  if(oW&&oW<target*.85&&/^https?:/i.test(src)){enh=enhancedUrl(src,target/DPR,Math.min(2.2,.8+target/oW*.35).toFixed(2));rep.textContent=`Originale ${oW} × ${oH} px · miglioramento in corso…`;const pre=new Image();pre.onload=()=>{if(closed||pre.naturalWidth<=oW){describe();return}img.onload=describe;img.src=enh;showEnh=true;cmp.hidden=false};pre.onerror=describe;pre.src=enh}
 },{once:true});
 img.addEventListener('error',()=>{img.style.display='none';lb.querySelector('.lb-fb').style.display='block';rep.textContent='Immagine non disponibile: cercane una in HD.'},{once:true});
 cmp.onclick=()=>{showEnh=!showEnh;img.onload=describe;img.src=showEnh?enh:src;cmp.textContent=showEnh?'Mostra originale':'Mostra migliorata'};
 if(src)img.src=src;else{img.style.display='none';lb.querySelector('.lb-fb').style.display='block';rep.textContent='Copertina non disponibile'}
 let g=null,raf=0,rx=0,ry=0;const paint=()=>{raf=0;img.style.setProperty('--rx',rx.toFixed(2)+'deg');img.style.setProperty('--ry',ry.toFixed(2)+'deg')};const sch=()=>{if(!raf)raf=requestAnimationFrame(paint)};
 const reset=()=>{g=null;frame.classList.remove('dragging');rx=ry=0;sch()};
 frame.addEventListener('pointerdown',e=>{g={id:e.pointerId,x:e.clientX,y:e.clientY};try{frame.setPointerCapture(e.pointerId)}catch(_){}});
 frame.addEventListener('pointermove',e=>{if(!g||e.pointerId!==g.id)return;frame.classList.add('dragging');ry=Math.max(-14,Math.min(14,(e.clientX-g.x)*.11));rx=Math.max(-9,Math.min(9,-(e.clientY-g.y)*.08));sch()});
 frame.addEventListener('pointerup',reset);frame.addEventListener('pointercancel',reset);frame.addEventListener('contextmenu',e=>e.preventDefault());
 const closeNow=()=>{closed=true;if(raf)cancelAnimationFrame(raf);lb.remove();$('pCover')?.focus({preventScroll:true})};
 lb.querySelector('.lb-close').onclick=backLayer;lb.addEventListener('click',e=>{if(e.target===lb)backLayer()});
 pushLayer(closeNow);lb.querySelector('.lb-close').focus();
}

/* ---------- Fogli ---------- */
function openSheet(html){const was=$('overlay').classList.contains('open');$('sheetBody').innerHTML=html;$('overlay').classList.add('open');document.body.classList.add('locked');if(!was){$('sheet').scrollTop=0;pushLayer(closeSheetNow)}}
function closeSheetNow(){$('overlay').classList.remove('open');if(!viewer.classList.contains('open'))document.body.classList.remove('locked')}
const head=t=>`<div class="sh-head"><h2>${t}</h2><button class="iconbtn" data-close aria-label="Chiudi">${icon('close')}</button></div>`;
const bgSeg=(key,opts)=>`<div class="seg">${opts.map(([v,t])=>`<button class="chip ${bgp[key]===v?'sel':''}" data-bg="${key}" data-value="${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
$('overlay').addEventListener('click',e=>{if(e.target===$('overlay')||e.target.closest('[data-close]'))backLayer()});

/* ---------- Schermate ---------- */
let opt={cols:3,dim:true,sort:'serie',...LS.get('pk-vault-opt',{})};
let view={n:'hub',g:''},flt='tutti',find={q:'',st:'tutti',kind:'tutto'};
const cvBtn=(i,cls='')=>cover(i,'grid',cls);
const tick=i=>{const o=!!row(i.id).owned;return `<button class="tick" data-tick="${esc(i.id)}" aria-pressed="${o}" aria-label="Ce l’ho: ${esc(nm(i))}, ${esc(i.title)}"><span>${icon('check')}</span></button>`};
const flag=i=>isNext(i)?'In arrivo':i.kind==='variant'?'Variant':i.kind==='special'?'Speciale':'';
const cell=i=>`<article class="cell ${state(i).k}" data-id="${esc(i.id)}"><button class="open" data-open="${esc(i.id)}" aria-label="Apri ${esc(nm(i))}, ${esc(i.title)}. ${esc(stateText(i))}">${cvBtn(i)}${isNext(i)?'<span class="flag">In arrivo</span>':i.kind==='variant'?'<span class="flag">Variant</span>':''}</button><div class="cm"><b>${esc(numText(i))}</b>${tick(i)}</div><p class="ct">${esc(i.title)}</p><p class="cw">${esc(isNext(i)?relText(i):stateText(i,true))}</p></article>`;
const line=(i,extra='')=>`<div class="row1 ${state(i).k}" data-id="${esc(i.id)}"><button class="open" data-open="${esc(i.id)}">${cvBtn(i,'xs')}<span><b>${esc(i.title)}</b><small>${esc(nm(i))}${i.year?', '+i.year:''}${flag(i)&&!isNext(i)?', '+flag(i).toLowerCase():''}</small>${extra?`<small class="hit">${extra}</small>`:''}<small class="st">${esc(isNext(i)?'In arrivo, '+relText(i):stateText(i))}</small></span></button>${tick(i)}</div>`;

function setView(v,keep){if(selectMode)endSelect();view=v;if(!keep)flt='tutti';render(true);if(!keep)scrollTo(0,0)}
const TAB=['cerca','uscite','altro'];
/* Hub, saga, serie: ogni livello è un passo Indietro. Le voci del menu in basso si sostituiscono fra loro. */
function goTo(v){
 if(v.n==='hub'){if(view.n==='hub')scrollTo({top:0,behavior:calm.matches?'auto':'smooth'});else if(layers.length){azzera=true;history.go(-layers.length)}else setView(v);return}
 v={g:view.g,...v};if(v.n===view.n&&v.g===view.g&&v.s===view.s){scrollTo(0,0);if(v.n==='cerca')$('q')?.focus();return}
 if(!(TAB.includes(v.n)&&TAB.includes(view.n))){const da=view,y=scrollY;pushLayer(()=>{const f=flt;setView(da,true);if(da.n!=='series')flt='tutti';else if(f!==flt)flt=f;scrollTo(0,y)})}
 setView(v);
}
function render(nuova){
 const b=document.body;b.dataset.v=view.n;b.dataset.saga=view.g||'';
 for(const x of $('navbar').children)x.toggleAttribute('aria-current',false),x.dataset.go===(TAB.includes(view.n)?view.n:'hub')&&x.setAttribute('aria-current','page');
 if(!pronto&&view.n!=='hub')return;
 ({hub:hubView,saga:sagaView,series:seriesView,cerca:searchView,uscite:releasesView,altro:settingsView})[view.n](nuova);applyBg();
}
const page=h=>{V.innerHTML=h;bindImages(V)};
const cl=(n,uno,tanti)=>n+' '+(n===1?uno:tanti);

/* Schermata principale: scegli la saga */
function hubView(nuova){
 const C=pronto?Object.fromEntries(GS.map(g=>[g,conta(g)])):null,albi=C?GS.reduce((a,g)=>a+C[g].albi,0):0,sp=C&&spesa(),ng=C?nextGroups():[];
 const tile=g=>{const s=SAGHE[g],c=C&&C[g],i=C&&volto(g),src=i&&coverSrc(i);
  return `<button class="saga" data-saga="${g}" data-apri="${g}">${src?`<img class="s-img" alt="" decoding="async" data-orig="${esc(src)}" src="${esc(mini(src,170))}">`:''}<span class="s-tx"><b>${s.n}</b><small>${c?(c.own+c.alt?`${c.own+c.alt} su ${c.tot}`:`${c.tot} albi da scoprire`):'&nbsp;'}</small>${barHTML(c||{own:0,alt:0,tot:1})}</span></button>`};
 page(`<div class="hubhead"><h1>Le tue saghe</h1><p>${!C?'&nbsp;':albi?`${cl(albi,'albo','albi')} in collezione${sp?`, ${sp} spesi`:''}`:'Scegli da dove cominciare'}</p></div><div class="saghe">${GS.map(tile).join('')}</div>
 ${ng.length?`<h2 class="h2">Prossima uscita</h2>${heroHTML(ng[0][0],ng.length-1)}`:''}`);
 if(nuova)entra('.saga',{transform:'translateY(28px)',opacity:0});shownList=ng.map(x=>x[0]);
}
/* Pagina di una saga */
function sagaView(nuova){
 const g=view.g,s=SAGHE[g],t=conta(g),sp=spesa(g),ng=nextGroups(g),logo=getLogo(g);
 const ser=(n,re)=>{const it=serItems(g,n).filter(counted);if(!it.length)return '';const u=tally(it),miss=u.tot-u.own-u.alt;
  const txt=re?(u.own?`${cl(u.own,'volume','volumi')} su ${u.tot}`:cl(u.tot,'volume','volumi')):u.own+u.alt===0?'Ancora nessuno':[u.own&&cl(u.own,'originale','originali'),u.alt&&`${u.alt} in ristampa`,miss?`${miss} da trovare`:'completa'].filter(Boolean).join(', ');
  return `<button class="ser" data-serie="${esc(n)}">${cvBtn(it.find(i=>coverSrc(i))||it[0],'xs')}<span><b>${esc(n)}</b><span class="n">${re?u.own:u.own+u.alt}/${u.tot}</span>${barHTML(re?{...u,alt:0}:u)}<small>${esc(txt)}</small></span>${icon('chev-r')}</button>`};
 const A=serieDi(g).filter(n=>isStorySeries(g,n)),B=serieDi(g).filter(n=>!A.includes(n)),da=t.tot-t.own-t.alt;
 page(`<div class="phead"><button class="iconbtn" data-back aria-label="Torna alle saghe">${icon('chev-l')}</button><h1>${logo?`<img class="herologo" alt="${s.n}" src="${esc(logo)}">`:s.n}</h1></div>
 <div class="homegrid"><section class="sum"><h2>${t.albi?`Hai <b>${t.own+t.alt}</b> ${s.quanti[t.own+t.alt===1?0:1]} su ${t.tot}`:'Questa collezione parte da qui'}</h2>
 ${t.albi?`<div class="${g==='pk'?'flight':''}">${g==='pk'?'<button class="pkfly" id="pkFly" aria-label="Fai volare PK"></button>':''}${barHTML(t).replace('aria-hidden="true"',`role="img" aria-label="${t.own} originali, ${t.alt} in ristampa, ${da} da trovare"`)}</div><div class="key"><span style="--c:var(--own)">${t.own} in prima stampa</span><span style="--c:var(--alt)">${t.alt} solo in ristampa</span><span style="--c:var(--bar)">${da} da trovare</span></div>
 ${t.albi!==t.own||sp?`<p>${cl(t.albi,'albo','albi')} in tutto${sp?`, ${sp} spesi`:''}.</p>`:''}<button class="btn" data-missing>Cosa mi manca</button>`:`<p>Apri una serie e tocca il cerchio accanto agli albi che hai. Se segni una ristampa, l’app ti dice da sola quali storie possiedi già.</p><button class="btn amber" data-serie="${esc(s.prima)}">Comincia da ${esc(s.prima)}</button>`}</section>
 ${ng.length?heroHTML(ng[0][0],ng.length-1):''}</div>
 <h2 class="h2">Prime stampe</h2><div class="serlist">${A.map(n=>ser(n,false)).join('')}</div>
 ${B.length?`<h2 class="h2">Ristampe e volumi</h2><div class="serlist">${B.map(n=>ser(n,true)).join('')}</div>`:''}`);
 shownList=ng.map(x=>x[0]);if(nuova)entra('.hero .cv',{transform:'translateY(60px) scale(.86) rotate(-5deg)',opacity:0});
 if(g==='pk'){if(nuova)capeIntro();if(t.albi)pkHome((t.own+t.alt)/t.tot*100)}
}

const FL=[['tutti','Tutti',()=>true],['mancano','Da trovare',i=>['no','part'].includes(state(i).k)],['ristampa','In ristampa',i=>state(i).k==='alt'],['ho','Ce l’ho',i=>state(i).k==='own']];
const FLR=[['tutti','Tutti',()=>true],['mancano','Non ce l’ho',i=>state(i).k!=='own'],['ho','Ce l’ho',i=>state(i).k==='own'],['nuove','Con storie che mi mancano',i=>['no','part'].includes(state(i).k)]];
const seriesFilters=()=>isStorySeries(view.g,view.s)?FL:FLR;
function seriesHead(){
 const all=serItems(view.g,view.s),t=tally(all.filter(counted)),story=isStorySeries(view.g,view.s),F=seriesFilters();
 return {sub:story?`${view.g==='pk'?cl(t.own+t.alt,'episodio','episodi'):cl(t.own+t.alt,'albo','albi')} su ${t.tot}${t.alt?`, ${t.alt} dei quali in ristampa`:''}`:`${cl(t.own,'volume','volumi')} su ${t.tot}`,chips:F.map(([k,l,f])=>`<button class="chip ${flt===k?'sel':''}" data-flt="${k}">${l}<small>${all.filter(f).length}</small></button>`).join('')}}
function sorted(a){return opt.sort==='anno'?[...a].sort((x,y)=>(x.year||9999)-(y.year||9999)):opt.sort==='titolo'?[...a].sort((x,y)=>x.title.localeCompare(y.title,'it')):a}
let shownList=[];
const NOTE={'pk|Paperinik Cult':'Questi 26 numeri ristampano tutto Pikappa in ordine, ma non ho trovato quale episodio stia in ciascuno: segnarli non aggiorna le storie di Pikappa.','wizards|Omnibus':'Non ho trovato l’elenco esatto degli episodi di questi volumi: segnarli non aggiorna le storie originali.','wizards|Supplementi a Topolino':'Raccolgono episodi scelti delle prime due serie: segnarli non aggiorna le storie originali.'};
function seriesView(nuova){
 const h=seriesHead(),f=seriesFilters().find(x=>x[0]===flt)||FL[0],nota=NOTE[view.g+'|'+view.s];shownList=sorted(serItems(view.g,view.s)).filter(f[2]);
 page(`<div class="phead"><button class="iconbtn" data-back aria-label="Torna a ${SAGHE[view.g].n}">${icon('chev-l')}</button><h1>${esc(view.s)}</h1><button class="iconbtn" data-optsheet aria-label="Vista e selezione">${icon('sliders')}</button></div><p class="psub" id="serSub">${h.sub}</p>
 ${nota?`<p class="note" style="margin:0 0 12px">${nota}</p>`:''}
 <div class="sticky"><div class="chips" id="serChips">${h.chips}</div></div>
 ${shownList.length?`<div class="grid ${opt.dim?'':'dimoff'}" style="--cols:${opt.cols};--dcols:${{2:4,3:6,4:8}[opt.cols]}">${shownList.map(cell).join('')}</div>`:`<div class="empty"><h3>${flt==='mancano'?'Non ti manca niente':'Nessun albo qui'}</h3><p>${flt==='ristampa'?'Nessuna di queste storie ti arriva da una ristampa.':flt==='mancano'?'Hai tutti gli episodi di questa serie.':'Tocca il cerchio accanto a un albo per segnarlo.'}</p><button class="btn" data-flt="tutti">Mostra tutti</button></div>`}`);
 revealCards(nuova);
}

/* ---------- Ricerca ---------- */
let hay=new Map;
const nrm=t=>String(t||'').toLowerCase().replace(/²/g,'2').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9\/\-]+/g,' ').trim();
function hayOf(i){let h=hay.get(i.id);if(!h){const a=nrm(`${i.label} ${i.series} ${i.number} ${i.title} ${i.kind==='special'?'speciale':''} ${i.kind==='variant'?'variant':''} ${i.script||''} ${i.art||''}`),st=contents(i).map(storyOf);h={a,ac:a.replace(/ /g,''),num:nrm(i.number).split(' ').map(x=>x.replace(/^0+(?=\d)/,'')),year:String(i.year||''),tw:nrm(i.title).split(' '),st:st.map(x=>({x,h:nrm(x.t+' '+x.f+' '+(x.item?x.item.label:'')),n:nrm(x.item?.number).replace(/^0+(?=\d)/,'')}))};hay.set(i.id,h)}return h}
/* 0 = numero e testata, 1 = titolo, 2 = storia contenuta nel volume */
function score(i,T){
 const h=hayOf(i);let num=false;
 const direct=T.every(t=>/^-?\d+(\/\d+)?$/.test(t)?(h.num.includes(t)&&(num=true))||h.year===t||h.tw.includes(t):h.a.includes(t)||h.ac.includes(t));
 if(direct)return {r:num?0:1};
 const s=h.st.find(s=>s.x.o!==i.id||s.x.n?T.every(t=>/^-?\d+(\/\d+)?$/.test(t)?s.n===t:s.h.includes(t)||s.h.replace(/ /g,'').includes(t)):false);
 return s?{r:2,s:s.x}:null}
function results(){
 const T=nrm(find.q).split(' ').filter(Boolean),out=[];
 for(const i of catalog){if(!inScope(i,view.g))continue;const k=state(i).k;
  if(find.st==='mancano'&&!['no','part'].includes(k)||find.st==='ho'&&k!=='own'||find.st==='ristampa'&&k!=='alt'||find.st==='voglio'&&!(row(i.id).want&&k!=='own'))continue;
  if(find.kind==='prime'&&(i.rist||i.kind==='variant')||find.kind==='ristampe'&&!i.rist||find.kind==='variant'&&i.kind!=='variant'||find.kind==='speciali'&&i.kind!=='special')continue;
  if(find.st==='mancano'&&isNext(i))continue;
  const s=T.length?score(i,T):{r:0};if(s)out.push({i,...s})}
 const ix=new Map;for(const g of GS)for(const v of serieDi(g))ix.set(g+'|'+v,ix.size);const o=x=>ix.get(x.i.saga+'|'+x.i.series);return out.map((x,n)=>({...x,n})).sort((a,b)=>a.r-b.r||o(a)-o(b)||a.n-b.n)}
const ST=[['tutti','Tutti'],['mancano','Da trovare'],['ho','Ce l’ho'],['ristampa','Ho la storia in ristampa'],['voglio','Li voglio']],KD=[['tutto','Tutto'],['prime','Prime stampe'],['ristampe','Ristampe'],['variant','Variant'],['speciali','Speciali']];
const chipset=(L,cur,at)=>L.map(([k,l])=>`<button class="chip ${cur===k?'sel':''}" data-${at}="${k}">${l}</button>`).join('');
let moreObs=null;
const scopeHTML=()=>`<div class="chips scope" role="group" aria-label="Saga">${[['','Tutte'],...GS.map(g=>[g,SAGHE[g].n])].map(([g,n])=>`<button class="chip ${view.g===g?'sel':''}" data-scope="${g}">${n}</button>`).join('')}</div>`;
const mostraScope=()=>{const s=V.querySelector('.scope .sel'),b=s?.parentElement;if(b)b.scrollLeft=s.offsetLeft-b.offsetLeft-18};
function searchView(){
 page(`<div class="phead" style="margin-left:0"><h1>Cerca</h1></div><div class="sticky"><div class="searchbox">${icon('search')}<input id="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="Numero, titolo, storia o autore" aria-label="Cerca" value="${esc(find.q)}"><button class="iconbtn" id="qx" aria-label="Cancella" ${find.q?'':'hidden'}>${icon('close')}</button></div>${scopeHTML()}</div><div class="chips" id="stChips"></div><div class="chips" id="kdChips" style="margin-top:8px"></div><p class="psub" id="qn" role="status" style="margin:14px 0 0"></p><div class="rows" id="rows"></div><div class="more" id="more"></div>`);
 $('q').oninput=e=>{find.q=e.target.value;$('qx').hidden=!find.q;clearTimeout(searchView.t);searchView.t=setTimeout(fillRows,90)};
 $('q').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
 $('qx').onclick=()=>{find.q='';$('q').value='';$('qx').hidden=true;fillRows();$('q').focus()};fillRows();
 mostraScope();
}
function fillRows(){
 if(!$('rows'))return;$('stChips').innerHTML=chipset(ST,find.st,'fst');$('kdChips').innerHTML=chipset(KD,find.kind,'fkd');
 const R=results();shownList=R.map(x=>x.i);let n=0;const box=$('rows');box.innerHTML='';moreObs?.disconnect();
 $('qn').textContent=R.length?R.length+(R.length===1?' albo':' albi'):'';
 if(!R.length){box.innerHTML=`<div class="empty"><h3>Nessun risultato</h3><p>${find.q?`Non trovo «${esc(find.q)}»${find.st!=='tutti'||find.kind!=='tutto'?' con questi filtri':''}.`:'Nessun albo con questi filtri.'}</p><button class="btn" data-clearfind>Azzera la ricerca</button></div>`;return}
 const add=()=>{if(n>=R.length)return;const w=document.createElement('div');w.style.display='contents';w.innerHTML=R.slice(n,n+=24).map(x=>line(x.i,x.s?`Contiene «${esc(x.s.t)}»${x.s.item&&x.s.item!==x.i?', da '+esc(nm(x.s.item)):''}`:'')).join('');box.appendChild(w);bindImages(w)};add();
 moreObs=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)){add();if(n<R.length){moreObs.unobserve($('more'));moreObs.observe($('more'))}}},{rootMargin:'900px'});moreObs.observe($('more'));
}

/* ---------- Uscite e notizie ---------- */
function relLine(i){return `<div class="relrow"><button class="open" data-open="${esc(i.id)}" aria-label="Apri ${esc(nm(i))}">${cvBtn(i,'xs')}</button><div><b>${esc(i.title)}</b><p>${esc(nm(i))}${i.cost?', '+esc(i.cost):''}</p><p class="${isNext(i)?'when':''}">${esc(relText(i).replace(/^a(d)? /,''))}</p>${!row(i.id).owned&&state(i).k==='alt'?`<p class="when">${esc(stateText(i))}</p>`:''}<div class="acts">${wantBtn(i)}${ownBtn(i)}</div></div></div>`}
function releasesView(nuova){
 const g=view.g,n=nextGroups(g).flat(),p=pastGroups(g).flat(),w=usc.pk&&usc.pk.next,news=notizie(g),visto=LS.get(NEWSKEY,'')||LS.txt(NEWSKEY),lk=GS.filter(x=>inScope({saga:x},g)&&SAGHE[x].link).flatMap(x=>SAGHE[x].link);shownList=[...n,...p];
 page(`<div class="phead" style="margin-left:0"><h1>Uscite</h1></div><div class="sticky">${scopeHTML()}</div>${n.length?heroHTML(n[0],0):`<div class="empty"><h3>Niente in arrivo</h3><p>${g&&!SAGHE[g].src?`Le novità di ${SAGHE[g].n} non si aggiornano da sole: se esce una ristampa, aggiungila qui sotto.`:'Appena viene annunciato un albo, compare qui da solo.'}</p></div>`}
 ${n.length>1?`<h2 class="h2">Anche in arrivo</h2><div class="rows">${n.slice(1).map(relLine).join('')}</div>`:''}
 <div class="row"><button class="btn sm" id="relAdd">${icon('plus')}Aggiungi un’uscita</button>${inScope({saga:'pk'},g)&&w&&/^https:/.test(w.link||'')?`<a class="btn sm ghost" href="${esc(w.link)}" target="_blank" rel="noopener noreferrer">Annunci su PK Hack</a>`:''}</div><div id="cand">${candidatesHTML()}</div>
 ${p.length?`<h2 class="h2">Ultimi dodici mesi</h2><div class="rows">${p.slice(0,12).map(relLine).join('')}</div>${p.length>12?`<details class="altri"><summary class="btn sm">Mostra altri ${p.length-12}</summary><div class="rows">${p.slice(12).map(relLine).join('')}</div></details>`:''}`:''}
 ${news.length?`<h2 class="h2">Notizie</h2><div class="rows">${news.slice(0,12).map(x=>`<a class="newsitem" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer"><b>${esc(x.title)}</b><small>${visto&&x.date>visto?'<em>Nuovo</em>':''}${esc(x.src)}, ${new Date(x.date).toLocaleDateString('it-IT',{day:'numeric',month:'long'})}</small></a>`).join('')}</div>`:''}
 ${lk.length?`<div class="links" style="max-width:680px">${lk.map(([t,u])=>`<a href="${u}" target="_blank" rel="noopener noreferrer">${icon('external')}${t}</a>`).join('')}</div>`:''}`);
 mostraScope();$('relAdd').onclick=()=>addSheet({upcoming:true});bindCandidates();if(nuova)entra('.hero .cv',{transform:'translateY(60px) scale(.86) rotate(-5deg)',opacity:0});
 const ult=notizie('')[0];if(ult)LS.set(NEWSKEY,ult.date);LS.set('vault-visti',idUscite());$('menuDot').hidden=true;
}

/* ---------- Segnare un albo ---------- */
const cheer=was=>{const n=[...complete()].filter(s=>!was.has(s));if(!n.length)return '';const [g,s]=n[0].split('|');if(g==='pk')pkCross();else burst(document.querySelector('.phead h1')||$('navbar'),g);return ` ${s} completa!`};
const covered=()=>new Set(catalog.filter(i=>!i.rist&&counted(i)&&['own','alt'].includes(state(i).k)).map(i=>i.id));
function changeOwned(ids,own){const before=covered(),now=Date.now();for(const id of ids)entries[id]={...row(id),owned:own,...(own?{ownedAt:now}:{})};persist();stCache=new Map;const after=covered();return [...after].filter(x=>!before.has(x)&&!ids.includes(x)).map(x=>byId.get(x))}
function gainText(g){if(!g.length)return '';if(g.length===1)return ` Ora hai anche la storia di ${nm(g[0])}.`;const s=new Set(g.map(i=>i.series));return ` Ora hai anche ${g.length} episodi${s.size===1?' di '+[...s][0]:''}.`}
function setOwned(id,own,quiet){
 const g=byId.get(id).saga,was=own?complete():null,gain=changeOwned([id],own);buzz(own?[10,40,14]:10);paint();if(viewer.classList.contains('open'))refreshPane();
 if(own){if(g==='pk')capeCover(id);else burst(viewer.classList.contains('open')?$('pCover')?.querySelector('.cv'):V.querySelector(`[data-id="${CSS.escape(id)}"] .cv,.hero [data-open="${CSS.escape(id)}"] .cv`),g);
  if(G())document.querySelectorAll(`[data-tick="${CSS.escape(id)}"] span`).forEach(x=>x.animate({transform:['scale(.5)','scale(1)']},{duration:320,easing:MOLLA}))}
 const won=own?cheer(was):'';if(bgp.mode==='auto')applyBg();
 if(!quiet)toast((own?'Aggiunto.':'Tolto dalla collezione.')+(own?won+gainText(gain):''),'Annulla',()=>setOwned(id,!own,true));
}
/* Aggiorna sul posto stato e conteggi, senza ricostruire la schermata */
function paint(){
 if(['hub','saga','uscite'].includes(view.n)){const y=scrollY;render();scrollTo(0,y);return}
 for(const c of V.querySelectorAll('[data-id]')){const i=byId.get(c.dataset.id);if(!i)continue;const k=state(i).k;c.className=c.className.replace(/\b(own|alt|part|no)\b/,k);c.querySelector('.tick')?.setAttribute('aria-pressed',String(k==='own'));const w=c.querySelector('.cw'),s=c.querySelector('.st');if(!isNext(i)){if(w)w.textContent=stateText(i,true);if(s)s.textContent=stateText(i)}}
 if(view.n==='series'){const h=seriesHead(),x=$('serChips').scrollLeft;$('serSub').textContent=h.sub;$('serChips').innerHTML=h.chips;$('serChips').scrollLeft=x}
}

/* ---------- Tocchi ---------- */
let skipClick=false;
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-open],[data-tick],[data-own],[data-want],[data-go],[data-apri],[data-scope],[data-serie],[data-flt],[data-fst],[data-fkd],[data-back],[data-missing],[data-optsheet],[data-clearfind],[data-jump],#pkFly');if(!b||!pronto)return;const d=b.dataset;
 if(skipClick){skipClick=false;return}
 if(selectMode&&d.open&&V.contains(b)){selected.has(d.open)?selected.delete(d.open):selected.add(d.open);syncSelection();return}
 if(b.id==='pkFly')return pkLoop();
 if(d.open)return openViewer(d.open,b.querySelector('.cv'),shownList);
 if(d.jump)return jumpTo(d.jump);
 if(d.tick||d.own){const id=d.tick||d.own;return setOwned(id,!row(id).owned)}
 if(d.want){const w=!row(d.want).want;entries[d.want]={...row(d.want),want:w};persist();if(viewer.classList.contains('open'))refreshPane();paint();toast(w?'Segnato tra quelli che vuoi':'Tolto da quelli che vuoi');return}
 if(d.go)return goTo(d.go==='hub'?{n:'hub',g:''}:{n:d.go});
 if(d.apri)return goTo({n:'saga',g:d.apri});
 if('scope' in d){view={...view,g:d.scope};const f=document.activeElement?.id==='q';render();if(f)$('q').focus();return}
 if(d.serie)return goTo({n:'series',s:d.serie});
 if(d.flt){flt=d.flt;const y=scrollY;render();scrollTo(0,Math.min(y,V.querySelector('.sticky').offsetTop));return}
 if(d.fst){find.st=d.fst;const x=$('stChips').scrollLeft;fillRows();$('stChips').scrollLeft=x;scrollTo(0,0);return}
 if(d.fkd){find.kind=d.fkd;const x=$('kdChips').scrollLeft;fillRows();$('kdChips').scrollLeft=x;return}
 if('missing' in d){find={q:'',st:'mancano',kind:'prime'};return goTo({n:'cerca'})}
 if('clearfind' in d){find={q:'',st:'tutti',kind:'tutto'};return render()}
 if('back' in d)return backLayer();
});
/* Selezione multipla: dal menu della serie o tenendo premuta una copertina */
function syncSelection(){for(const c of V.querySelectorAll('.cell'))c.classList.toggle('chosen',selected.has(c.dataset.id));document.body.classList.toggle('selecting',selectMode);$('bulkBar').classList.toggle('open',selectMode);$('bulkCount').textContent=selected.size;$('bulkOwn').disabled=$('bulkMiss').disabled=!selected.size}
function endSelect(){selected.clear();selectMode=false;syncSelection()}
let lp=null,lpT=0;const stopLP=()=>{clearTimeout(lpT);lp=null};
V.addEventListener('pointerdown',e=>{skipClick=false;const c=e.target.closest('.cell .open');if(!c||e.button>0||selectMode)return;stopLP();lp={x:e.clientX,y:e.clientY};lpT=setTimeout(()=>{selectMode=true;selected.add(c.dataset.open);skipClick=true;buzz(18);syncSelection()},500)},{passive:true});
V.addEventListener('pointermove',e=>{if(lp&&Math.hypot(e.clientX-lp.x,e.clientY-lp.y)>10)stopLP()},{passive:true});
for(const ev of ['pointerup','pointercancel'])V.addEventListener(ev,stopLP,{passive:true});
V.addEventListener('contextmenu',e=>{if(e.target.closest('.cell .open'))e.preventDefault()});
function bulk(own){const ids=[...selected];if(!ids.length)return;const was=complete(),g=changeOwned(ids,own);endSelect();paint();const won=own?cheer(was):'';toast(`${ids.length} ${ids.length===1?'albo segnato':'albi segnati'} come ${own?'posseduti':'mancanti'}.${won}${own?gainText(g):''}`)}
$('bulkOwn').onclick=()=>bulk(true);$('bulkMiss').onclick=()=>bulk(false);$('bulkCancel').onclick=endSelect;
function optSheet(){
 const seg=(k,L)=>`<div class="seg">${L.map(([v,t])=>`<button class="chip ${String(opt[k])===String(v)?'sel':''}" data-opt="${k}" data-v="${v}">${t}</button>`).join('')}</div>`;
 openSheet(head('Vista')+`<div class="grouplabel">Copertine</div>${seg('cols',[[2,'Grandi'],[3,'Medie'],[4,'Piccole']])}<div class="grouplabel">Ordine</div>${seg('sort',[['serie','Numero'],['anno','Anno'],['titolo','Titolo']])}<div class="grouplabel">Albi che non ho</div>${seg('dim',[[true,'Attenuati'],[false,'Normali']])}<hr class="sep"><button class="btn full" id="oSel">${icon('check')}Seleziona più albi</button>`);
 $('sheetBody').querySelectorAll('[data-opt]').forEach(b=>b.onclick=()=>{const v=b.dataset.v;opt[b.dataset.opt]=v==='true'?true:v==='false'?false:isNaN(v)?v:+v;LS.set('pk-vault-opt',opt);render();optSheet()});
 $('oSel').onclick=()=>{backLayer();selectMode=true;selected.clear();syncSelection();toast('Tocca le copertine da selezionare')};
}

/* ---------- PK in volo: disegno originale, il mantello è calcolato a ogni fotogramma ---------- */
const PKSVG=`<svg viewBox="0 0 160 92" aria-hidden="true"><path class="c1" fill="#d3202f"/><path class="c2" fill="#2f55d4"/>
<path d="M63 63 L46 67 L38 61 L33 64 L38 71 L48 74 L66 70Z M64 55 L49 54 L44 47 L38 49 L42 57 L50 61 L65 61Z" fill="#ff9a1f"/>
<path d="M52 50 Q46 46 41 41 Q43 52 50 62 Q56 66 64 66 L64 50Z" fill="#f7f5ee"/>
<path d="M58 51 Q70 42 90 43 L103 52 Q100 63 87 67 Q70 72 60 66 Q53 58 58 51Z" fill="#3f4b85"/>
<path d="M73 45.500 L77 69.500 L83 68.500 L79 44Z" fill="#ffd21f"/>
<path d="M94 53 Q110 59 128 54 L129 61 Q109 68 91 62Z" fill="#5564ad"/><path d="M126 52 Q135 49 140 54 Q141 60 134 62.500 L127 62Z" fill="#f7f5ee"/>
<path d="M92 43 Q87 30 99 24 Q117 18 123 32 Q125 45 113 50 Q98 53 92 43Z" fill="#f7f5ee"/>
<path d="M117 37 Q129 31 142 36.500 Q147 39 141 41 L134 42 Q139 45 134 47.500 Q124 50 114 46Z" fill="#ffb21f"/><path d="M118 42 Q128 43 136 41.800" fill="none" stroke="#c96f00" stroke-width="1.500"/>
<path d="M91 36 Q100 25 122 27 L124 35 Q114 41 104 38.500 Q95 38 80 45 Q84 39 91 36Z" fill="#12141f"/>
<path d="M103 31.500 L111 34.500 L104.500 36.500Z M114 33.800 L120.500 30.500 L120 35.500Z" fill="#fff"/>
<path d="M90 33 Q78 32 73 22 Q82 23 88 16 Q99 7 112 13 Q121 18 122 27 Q104 23 90 33Z" fill="#2f55d4"/><path d="M89.500 34.500 Q104 23.500 122.500 26 L122.500 30 Q105 27 91 37Z" fill="#12141f"/><path d="M75 23 Q70 15 62 16 Q66 20 66 25 Q71 27 76 26Z" fill="#12141f"/></svg>`;
/* t in secondi, f = forza del vento 0..1 */
function capePaths(t,f=1){
 const top=[],bot=[],n=9;for(let k=0;k<=n;k++){const u=k/n,x=96-u*92,w=Math.sin(t*9-u*6)*u*9*f+Math.sin(t*5.3-u*3)*u*4*f;top.push([x,42-u*20+w]);bot.push([x+u*5,52+u*17+w*1.15+Math.sin(t*11-u*8)*u*3*f])}
 const L=a=>a.map((p,k)=>{if(!k)return '';const q=a[k-1];return `Q${q[0].toFixed(1)} ${q[1].toFixed(1)} ${((q[0]+p[0])/2).toFixed(1)} ${((q[1]+p[1])/2).toFixed(1)}`}).join('')+`L${a[n][0].toFixed(1)} ${a[n][1].toFixed(1)}`;
 const mid=top.map((p,k)=>[p[0],p[1]+(bot[k][1]-p[1])*(.62+.2*Math.sin(t*7-k))]),rev=a=>[...a].reverse(),pt=p=>p[0].toFixed(1)+' '+p[1].toFixed(1);
 return ['M'+pt(top[0])+L(top)+'L'+pt(bot[n])+L(rev(bot))+'Z','M'+pt(top[0])+L(top)+'L'+pt(mid[n])+L(rev(mid))+'Z'];
}
const drawCape=(el,t,f)=>{const p=capePaths(t,f);el.querySelector('.c1').setAttribute('d',p[0]);el.querySelector('.c2').setAttribute('d',p[1])};
const tween=(ms,step,done)=>{const t0=performance.now();const f=now=>{const k=Math.max(0,Math.min(1,(now-t0)/ms));step(k);k<1?requestAnimationFrame(f):done&&done()};requestAnimationFrame(f)};
const easeIO=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;

/* In home PK vola lungo la barra e si ferma dove sei arrivato. Il mantello si calma e poi resta fermo, per non consumare batteria. */
let pkLast=null,pkRun=0,pkFlight=null,introEnd=0;
function pkHome(pct){
 const el=$('pkFly'),bar=el?.parentElement.querySelector('.bar');if(!el)return;el.innerHTML=PKSVG;const run=++pkRun,W=bar.clientWidth,w=el.clientWidth;
 const X=p=>Math.max(0,Math.min(W-w,W*p/100-w*.62)),to=X(pct),place=(x,y=0,r=0)=>{el.style.transform=`translate(${x}px,${y}px) rotate(${r}deg)`};
 const old=pkLast;pkLast=pct;if(calm.matches){place(to);drawCape(el,.4,.45);return}
 const now0=performance.now();let from=old===null?-w-30:X(old),t0=Math.max(now0,introEnd-250);
 if(pkFlight&&pkFlight.pct===pct&&now0<pkFlight.t0+pkFlight.ms)({from,t0}=pkFlight);  // schermata ridisegnata a metà volo: continua da lì
 const dist=Math.abs(to-from),ms=dist<2?0:Math.min(1700,650+dist*2.600);pkFlight={pct,from,t0,ms};
 const f=now=>{if(run!==pkRun||!el.isConnected)return;const t=Math.max(0,now-t0)/1000,k=ms?Math.min(1,Math.max(0,now-t0)/ms):1,e=easeIO(k),fly=k<1,rest=Math.max(0,t-ms/1000),wind=fly?1:Math.max(.3,1-rest*.35);
  place(from+(to-from)*e,fly?-Math.sin(k*Math.PI)*16:Math.sin(t*2.200)*2*Math.max(0,1-rest/6),fly?-Math.sin(k*Math.PI*2)*7:0);drawCape(el,t*(fly?1.150:.55+.45*wind),wind);
  if(rest<6)requestAnimationFrame(f)};requestAnimationFrame(f);
}
/* Tocco su PK: un giro fuori dallo schermo e ritorno */
function pkLoop(){if(calm.matches)return;const p=pkLast;pkCross(()=>{pkLast=null;pkHome(p)});$('pkFly').style.transform='translateX(-400px)'}
/* PK attraversa lo schermo: serie completata */
function pkCross(done){
 if(calm.matches){done&&done();return}document.querySelector('.pkcross')?.remove();const d=document.createElement('div');d.className='pkcross';d.innerHTML=PKSVG;document.body.appendChild(d);const w=d.clientWidth,y0=innerHeight*.62,y1=innerHeight*.2;
 tween(1500,k=>{const x=-w+(innerWidth+w*2)*k,y=y0+(y1-y0)*k-Math.sin(k*Math.PI)*46;d.style.transform=`translate(${x}px,${y}px) rotate(${-14+k*8}deg)`;drawCape(d,k*2,1.150)},()=>{d.remove();done&&done()});
}
/* Il mantello passa sulla copertina appena aggiunta */
function edge(k,H,W,amp,ph){const x=k*(W*1.700)-W*.35,p=[];for(let n=0;n<=8;n++){const v=n/8;p.push([x+Math.sin(v*5+ph)*amp-v*W*.12,v*H])}return p}
function capeSweep(host,ms,W,H,done){
 const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('class','sweep');s.setAttribute('viewBox',`0 0 ${W} ${H}`);s.setAttribute('preserveAspectRatio','none');s.innerHTML='<path fill="#d3202f"/><path fill="#2f55d4"/><path fill="#2443ab"/>';host.appendChild(s);
 const P=s.children,poly=(a,b)=>'M'+a.map(p=>p.map(v=>v.toFixed(1)).join(' ')).join('L')+'L'+[...b].reverse().map(p=>p.map(v=>v.toFixed(1)).join(' ')).join('L')+'Z',sh=(a,d)=>a.map(p=>[p[0]+d,p[1]]);
 tween(ms,k=>{const e=(.12+k*(1.500-.5*k))*1.120,a=edge(e,H,W,W*.05,k*9),b=edge(e,H,W,W*.07,k*9+1.400);P[0].setAttribute('d',poly(sh(b,-W*.62),a));P[1].setAttribute('d',poly(sh(b,-W*.5),sh(a,-W*.09)));P[2].setAttribute('d',poly(sh(b,-W*.36),sh(a,-W*.27)))},()=>{s.remove();done&&done()});
}
function capeCover(id){if(calm.matches)return;for(const c of document.querySelectorAll(`[data-id="${CSS.escape(id)}"] .cv,.viewer.open #pCover .cv`)){if(c.closest('.viewer')&&vList[vIndex]?.id!==id)continue;capeSweep(c,620,100,147)}}
/* Apertura: il mantello si scosta e mostra la collezione, una volta per avvio */
function capeIntro(){if(calm.matches)return;try{if(sessionStorage.getItem('pk-intro'))return;sessionStorage.setItem('pk-intro','1')}catch(e){}
 const d=document.createElement('div');d.className='intro';document.body.appendChild(d);
 const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 100 100');s.setAttribute('preserveAspectRatio','none');s.innerHTML='<path fill="#d3202f"/><path fill="#2f55d4"/><path fill="#2443ab"/><path fill="#2443ab"/>';d.appendChild(s);const P=s.children;introEnd=performance.now()+900;
 tween(900,k=>{const e=Math.pow(k,2.200),w=(n,o)=>{let q='';for(let i=0;i<=10;i++){const v=i/10;q+=`L${(100-(100+22*(1-v))*e*1.250+o+Math.sin(v*6+k*8+n)*(2+7*k)).toFixed(1)} ${(v*100).toFixed(1)}`}return 'M-60 0'+q+'L-60 100Z'};
  P[0].setAttribute('d',w(0,9));P[1].setAttribute('d',w(.5,2));P[2].setAttribute('d',w(.9,-26));P[2].style.opacity=.55;P[3].setAttribute('d',w(1.500,-58));P[3].style.opacity=.7},()=>d.remove());
}
/* Serie appena completate */
const complete=()=>{const r=new Set;for(const [k,l] of perSerie){let n=0,ok=true;for(const i of l){if(!counted(i))continue;n++;const s=state(i).k;if(s!=='own'&&(i.rist||s!=='alt')){ok=false;break}}if(ok&&n>1)r.add(k)}return r};

/* ---------- Altro: backup, spazio, aspetto ---------- */
const mb=n=>n<1e5?Math.round(n/1024)+' KB':(n/1048576).toFixed(1).replace('.',',')+' MB';
async function misura(){
 const el=$('spazio');if(!el)return;let dati=0,cop=0,peso=0;try{for(let k=0;k<localStorage.length;k++){const n=localStorage.key(k);if(MIE.test(n))dati+=(n.length+localStorage.getItem(n).length)*2}}catch(e){}
 try{if(window.caches&&await caches.has('vault-copertine')){const c=await caches.open('vault-copertine'),l=await c.keys();cop=l.length;const camp=l.slice(-20);for(const r of camp)peso+=(await (await c.match(r)).blob()).size;peso=camp.length?peso/camp.length*cop:0}}catch(e){}
 if(!$('spazio'))return;$('spazio').innerHTML=`<div><dt>La tua collezione</dt><dd>${mb(dati)}</dd></div><div><dt>Copertine salvate</dt><dd>${cop?`${cop}, circa ${mb(peso)}`:'nessuna'}</dd></div>`;$('sVuota').disabled=!cop;
}
const MIE=/^(pk-|pkcatalogo|dylan-vault|vault-)/;
async function cancellaTutto(){
 try{for(const k of Object.keys(localStorage))if(MIE.test(k))localStorage.removeItem(k);sessionStorage.clear()}catch(e){}
 try{for(const k of await caches.keys())if(k.startsWith('vault-'))await caches.delete(k)}catch(e){}
 try{const qui=new URL('./',location).href;for(const r of await navigator.serviceWorker.getRegistrations())if(r.scope===qui)await r.unregister()}catch(e){}
 document.body.className='';document.body.innerHTML='<main class="fine"><h1>Tutto cancellato</h1><p>Su questo telefono non resta più niente di Vault. Ora puoi togliere l’icona dalla schermata Home.</p></main>';
}
function wipeSheet(){
 const n=catalog.filter(i=>row(i.id).owned).length;
 openSheet(head('Cancella tutto')+`<p class="note" style="margin-top:0">Vengono cancellati da questo telefono: la collezione (${cl(n,'albo','albi')}), le note, le foto e le copertine salvate, compresi i dati del vecchio Dylan Vault. Non si può annullare.</p><div class="stack" style="margin-top:16px"><button class="btn amber full" id="wB">${icon('download')}Prima scarica un backup</button><button class="btn full pericolo" id="wOk">Cancella tutto da questo telefono</button><button class="btn ghost full" data-close>Annulla</button></div>`);
 $('wB').onclick=downloadBackup;$('wOk').onclick=()=>{if(confirm('Cancellare davvero tutto?'))cancellaTutto()};
}
function settingsView(){
 const lg=view.g||'pk',bs=backupStatus();
 page(`<div class="narrow"><div class="phead" style="margin-left:0"><h1>Altro</h1></div>
 <h2 class="h2" style="margin-top:14px">Backup</h2><p class="note" style="margin:0 0 14px">La collezione è salvata solo su questo telefono. ${bs.old?`<b style="color:var(--rose)">${bs.text}</b>`:bs.text}</p>
 <div class="stack"><button class="btn amber full" id="sShare">${icon('upload')}Invia il backup fuori dal telefono</button><button class="btn full" id="sBackup">${icon('download')}Scarica backup completo</button><button class="btn full" id="sImport">${icon('upload')}Ripristina un backup</button>${LS.txt(UNDOKEY)?'<button class="btn ghost full" id="sUndo">Annulla l’ultimo ripristino</button>':''}</div>
 <p class="note">Si possono ripristinare anche i backup di PK Vault e di Dylan Vault.</p>
 <details class="fold"><summary>Altri formati ${icon('chev-r')}</summary><div class="stack"><button class="btn full" id="sCsv">${icon('list')}Scarica la lista per Excel (CSV)</button><button class="btn full" id="sHtml">${icon('download')}Salva l’app con i miei dati</button>${LS.get('dylan-vault-v1',null)?'<button class="btn full" id="sDylan">Riprendi la collezione da Dylan Vault</button>':''}</div></details>
 <h2 class="h2">Spazio sul telefono</h2><dl class="info" id="spazio" style="margin:12px 0 0"><div><dt>Calcolo…</dt><dd></dd></div></dl>
 <p class="note">Restano salvate al massimo le ultime 400 copertine, così l’app è veloce e si apre anche senza rete.</p>
 <div class="stack" style="margin-top:14px"><button class="btn full" id="sVuota">Libera spazio: togli le copertine</button><button class="btn ghost full" id="sWipe" style="color:var(--rose)">Cancella tutto da questo telefono</button></div>
 <p class="note">Vuoi togliere l’app? Tocca prima «Cancella tutto», poi elimina l’icona: su Android l’icona da sola non cancella i dati.</p>
 <h2 class="h2">Catalogo</h2><button class="btn full" id="sAdd" style="margin-top:8px">${icon('plus')}Aggiungi un albo a mano</button>
 <h2 class="h2">Aspetto</h2><div class="grouplabel" style="margin-top:12px">Animazioni</div><div class="seg">${[['auto','Come il telefono'],['si','Sempre'],['no','Mai']].map(([v,t])=>`<button class="chip ${fx===v?'sel':''}" data-fx="${v}">${t}</button>`).join('')}</div>
 <div class="grouplabel">Copertine</div><div class="seg">${[['','Leggere'],['alta','Nitide']].map(([v,t])=>`<button class="chip ${nitide===!!v?'sel':''}" data-nit="${v}">${t}</button>`).join('')}</div><p class="note">«Leggere» consuma meno dati e spazio. Lo zoom usa sempre la qualità migliore.</p>
 <details class="fold" id="fBg"><summary>Sfondo ${icon('chev-r')}</summary><div><div class="bgprev" id="bgPrev"></div>
 <div class="grouplabel">Immagine</div>${bgSeg('mode',[['auto','Ultimo albo preso'],['pick','Albo scelto'],['url','Link immagine'],['photo','Foto mia'],['none','Nessuno']])}
 <div class="inline-url"><input id="bgUrl" type="url" aria-label="Link immagine di sfondo" placeholder="Incolla il link di un’immagine" value="${esc(bgp.url||'')}"><button class="btn sm mint" id="bgUrlSave">Usa</button></div>
 <div class="grouplabel">Intensità</div>${bgSeg('strength',[['leggera','Leggera'],['media','Media'],['forte','Forte']])}<div class="grouplabel">Effetto</div>${bgSeg('blur',[['si','Sfumato'],['no','Nitido']])}
 <div class="row"><label class="btn sm filebtn">${icon('upload')}Carica una foto<input type="file" accept="image/*" id="bgUpload"></label></div></div></details>
 <details class="fold" id="fLogo"><summary>Logo di ${SAGHE[lg].n} ${icon('chev-r')}</summary><div><div class="logoprev" id="logoPrev"></div><div class="inline-url"><input id="logoUrl" type="url" aria-label="Link del logo" placeholder="Link del logo (png o svg)" value="${esc(getLogo(lg).startsWith('data:')?'':getLogo(lg))}"><button class="btn sm mint" id="logoSave">Usa</button></div>
 <div class="row"><button class="btn sm" id="logoPaste">${icon('clip')}Incolla link</button><label class="btn sm filebtn">${icon('upload')}Carica immagine<input type="file" accept="image/*" id="logoUp"></label>${getLogo(lg)?'<button class="btn sm ghost" id="logoDel">Rimuovi</button>':''}</div><p class="note">Prende il posto del titolo nella pagina della saga. Per cambiare quello di un’altra saga, aprila e torna qui.</p></div></details>
 <p class="note" style="margin-top:26px">${catalog.length} albi in catalogo. Dati: ComicsBox, PK Hack, Sergio Bonelli Editore e Wikipedia (CC BY-SA 4.0). App personale, non ufficiale.</p></div>`);
 const again=id=>{const y=scrollY;settingsView();if(id)$(id).open=true;scrollTo(0,y)};misura();
 V.querySelectorAll('[data-fx]').forEach(b=>b.onclick=()=>{fx=b.dataset.fx;try{localStorage.setItem('pk-vault-fx',fx)}catch(e){}again();if(lg==='pk')pkCross();else burst(V.querySelector('.phead h1'),lg)});
 V.querySelectorAll('[data-nit]').forEach(b=>b.onclick=()=>{nitide=!!b.dataset.nit;try{localStorage.setItem('vault-copertine',b.dataset.nit)}catch(e){}again()});
 const prevBg=()=>{const {src,label}=bgSource(lg);$('bgPrev').innerHTML=src?`<img alt="" src="${esc(src.startsWith('data:')?src:mini(src,320))}"><span>${esc(label)}</span>`:`<span>${esc(label)}</span>`};prevBg();
 V.querySelectorAll('[data-bg]').forEach(b=>b.onclick=()=>{const k=b.dataset.bg,v=b.dataset.value;if(k==='mode'&&v==='photo'){let has='';try{has=localStorage.getItem(BGPHOTO)||''}catch(e){}if(!has){$('bgUpload').click();return}}if(k==='mode'&&v==='url'&&!bgp.url){$('bgUrl').focus();toast('Incolla il link e tocca «Usa»');return}if(k==='mode'&&v==='pick'&&!byId.get(bgp.id)){toast('Apri un albo e tocca «Usa come sfondo»');return}bgp[k]=v;saveBg();applyBg();V.querySelectorAll(`[data-bg="${k}"]`).forEach(x=>x.classList.toggle('sel',x.dataset.value===bgp[k]));prevBg()});
 $('bgUpload').onchange=async e=>{const f=e.target.files?.[0];if(!f)return;try{const d=await resized(f,1000,.78);localStorage.setItem(BGPHOTO,d);bgp.mode='photo';saveBg();applyBg();again('fBg');toast('Foto impostata come sfondo')}catch(x){toast('Foto troppo grande o non leggibile')}};
 const lp=()=>{const l=getLogo(lg);$('logoPrev').innerHTML=l?`<img alt="Logo" src="${esc(l)}">`:'<span>Nessun logo personale</span>'};lp();
 const useLogo=u=>{u=cleanImageUrl(u);if(!/^https?:\/\//i.test(u)){toast('Serve un link che inizi con https://');return}const t=new Image();t.onload=()=>{if(setLogo(lg,u)){again('fLogo');toast('Logo aggiornato')}};t.onerror=()=>toast('Il link non porta a un’immagine');t.src=u};
 $('logoSave').onclick=()=>useLogo($('logoUrl').value);
 $('logoPaste').onclick=async()=>{try{const t=await navigator.clipboard.readText();$('logoUrl').value=cleanImageUrl(t);useLogo(t)}catch(e){toast('Incolla il link nel campo');$('logoUrl').focus()}};
 $('logoUp').onchange=async e=>{const f=e.target.files?.[0];if(!f)return;try{const d=f.type==='image/svg+xml'?await leggiFile(f):await resized(f,700,.85,'image/webp');if(setLogo(lg,d)){again('fLogo');toast('Logo aggiornato')}}catch(x){toast('Immagine non leggibile')}};
 const ld=$('logoDel');if(ld)ld.onclick=()=>{setLogo(lg,'');again('fLogo')};
 $('bgUrlSave').onclick=()=>{const u=cleanImageUrl($('bgUrl').value);if(!/^https?:\/\//i.test(u)){toast('Serve un link che inizi con https://');return}bgp={...bgp,mode:'url',url:u};saveBg();delete $('appbgImg').dataset.bgkey;applyBg();again('fBg');toast('Sfondo aggiornato')};
 $('sAdd').onclick=()=>addSheet();$('sShare').onclick=shareBackup;$('sBackup').onclick=downloadBackup;$('sImport').onclick=()=>$('importFile').click();$('sCsv').onclick=downloadCSV;$('sHtml').onclick=downloadHTML;$('sWipe').onclick=wipeSheet;
 if($('sUndo'))$('sUndo').onclick=undoRestore;
 if($('sDylan'))$('sDylan').onclick=()=>{const n=leggiDylan();saveCustom();for(const c of customItems)if(!byId.has(c.id))aggiungi(c,c.saga,{custom:true});reindex();persist();again();toast(n?`Ripresi ${cl(n,'albo','albi')} di Dylan Dog`:'Era già tutto qui')};
 $('sVuota').onclick=async()=>{try{await caches.delete('vault-copertine')}catch(e){}misura();toast('Spazio liberato')};
}

/* ---------- Novità automatiche: file scritti da GitHub in dati/ ---------- */
const NEWSKEY='pk-vault-news-seen',usc={pk:null,dylan:null};
const ignored=()=>LS.get(IGNKEY,[]);
const norm=t=>nrm(t).replace(/[\/\-]+/g,' ').trim();
const ignora=id=>LS.set(IGNKEY,[...ignored(),id]);
const notizie=g=>['pk','dylan'].filter(x=>inScope({saga:x},g)).flatMap(x=>usc[x]?.news||[]).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
const idUscite=()=>[...(usc.dylan?.items||[]),...(usc.dylan?.extra||[]),...(usc.pk?.items||[])].map(x=>x.id);
function candidates(){
 const ign=new Set([...ignored(),...LS.get('dylan-vault-ignored',[])]),g=view.g,known=new Set(catalog.map(i=>norm(i.title)+'|'+norm(i.number))),lim=isoDay(new Date(Date.now()-120*864e5));
 return [...(inScope({saga:'pk'},g)&&usc.pk?.items||[]).map(x=>({...x,saga:'pk'})),...(inScope({saga:'dylan'},g)&&usc.dylan?.extra||[]).filter(x=>(x.date||'9')>=lim).map(x=>({...x,saga:'dylan'}))].filter(c=>c.id&&c.title&&!ign.has(c.id)&&!byId.has(c.id)&&!known.has(norm(c.title)+'|'+norm(c.number)))}
async function loadRemote(){
 const [auto,pk,dy]=await Promise.all(['pk-auto','pk-uscite','dylan-uscite'].map(f=>leggi(f,true).catch(()=>null)));let n=0,mosso=false;
 for(const x of auto?.items||[])if(x&&x.id&&x.series&&x.title){n+=aggiungi(x,'pk');mosso=true}
 for(const x of [...(dy?.items||[])].reverse()){const old=byId.get(x.id);mosso=true;
  if(old&&!old.custom){if(x.date)old.date=x.date;if(x.price)old.cost=x.price+' €';for(const k of ['image','pages','barcode','story','script','art','coverBy'])if(!old[k]&&x[k])old[k]=x[k];if(x.source)old.source=x.source}
  else if(x.series&&x.title)n+=aggiungi(x,'dylan')}
 usc.pk=pk;usc.dylan=dy;if(!mosso&&!pk&&!dy)return;reindex();
 const v=LS.get('vault-visti',null);if(!v)LS.set('vault-visti',idUscite());else{const s=new Set(v);if(idUscite().some(x=>!s.has(x))||(LS.get(NEWSKEY,'')||LS.txt(NEWSKEY))<(notizie('')[0]?.date||''))$('menuDot').hidden=false}
 if(!viewer.classList.contains('open')&&!$('overlay').classList.contains('open')&&['hub','saga','uscite'].includes(view.n)){const y=scrollY;render();scrollTo(0,y)}
}
function candidatesHTML(){
 const c=candidates();if(!c.length)return '';
 return `<h2 class="h2">Variant, volumi e altre proposte</h2><p class="note">Trovate in automatico: aggiungi quelle che ti interessano.</p><div class="rows">${c.slice(0,20).map(x=>`<div class="relrow" data-cand="${esc(x.id)}"><div class="cv xs"><div class="cv-fb"><b>${SAGHE[x.saga].sig}</b></div>${x.image?`<img loading="lazy" decoding="async" alt="" data-orig="${esc(x.image)}" src="${esc(mini(x.image,58))}">`:''}</div><div><b>${esc(x.title)}</b><p>${esc(x.where||x.label||x.series||'')}${x.date?', '+esc(new Date(x.date).toLocaleDateString('it-IT',{day:'numeric',month:'long',year:'numeric'})):''}</p><div class="acts"><button class="btn sm mint" data-cadd="${esc(x.id)}">Aggiungi</button><button class="btn sm ghost" data-cign="${esc(x.id)}">Ignora</button>${x.source?`<a class="btn sm ghost" href="${esc(x.source)}" target="_blank" rel="noopener noreferrer">Apri</a>`:''}</div></div></div>`).join('')}</div>`;
}
function bindCandidates(){
 V.querySelectorAll('[data-cadd]').forEach(b=>b.onclick=()=>{const x=candidates().find(c=>c.id===b.dataset.cadd);if(x)addSheet({...x,remoteId:x.id})});
 V.querySelectorAll('[data-cign]').forEach(b=>b.onclick=()=>{ignora(b.dataset.cign);b.closest('.relrow').remove();toast('Ignorata')});
}

/* ---------- Aggiungi un albo ---------- */
function addSheet(pre={}){
 let g=pre.saga||view.g||'pk';const opts=()=>serieDi(g).map(v=>`<option ${(pre.series||view.s)===v?'selected':''}>${esc(v)}</option>`).join('')+'<option value="__new">Nuova serie…</option>';
 openSheet(head('Aggiungi albo')+`<p class="note" style="margin-top:0">Per gli albi che non sono in catalogo. Resta solo sul tuo telefono ed entra nel backup.</p>
 <div class="fields" style="margin-top:14px">
  <label class="field wide"><span>Saga</span><select id="aSaga">${GS.map(x=>`<option value="${x}" ${x===g?'selected':''}>${SAGHE[x].n}</option>`).join('')}</select></label>
  <label class="field wide"><span>Serie</span><select id="aSeries">${opts()}</select></label>
  <label class="field wide" id="aNewWrap" hidden><span>Nome nuova serie</span><input id="aNew" placeholder="Es. Edizioni 2027"></label>
  <label class="field"><span>Numero</span><input id="aNum" placeholder="Es. 121"></label>
  <label class="field"><span>Anno</span><input id="aYear" inputmode="numeric" value="${new Date().getFullYear()}"></label>
  <label class="field wide"><span>Titolo</span><input id="aTitle" placeholder="Titolo della storia"></label>
  <label class="field"><span>Tipo</span><select id="aKind"><option value="regular">Regolare</option><option value="variant">Variant</option><option value="special">Speciale</option></select></label>
  <label class="field"><span>Testata o editore</span><input id="aEd" placeholder="Topolino, Bonelli…"></label>
  <label class="field wide" id="aRefW"><span>Ristampa di (facoltativo)</span><input id="aRef" placeholder="Es. PKNA 10, PKNA 22"></label>
  <label class="field wide" style="display:flex;align-items:center;gap:10px" id="aRiW"><input id="aRi" type="checkbox" class="spunta"><span style="margin:0">È una ristampa</span></label>
  <label class="field wide"><span>Link copertina (facoltativo)</span><input id="aImg" type="url" placeholder="https://…"></label>
  <label class="field"><span>Data di uscita (facoltativa)</span><input id="aDate" type="date"></label>
  <label class="field"><span>Prezzo di copertina</span><input id="aCost" placeholder="Es. 5,90 €"></label>
  <label class="field wide" style="display:flex;align-items:center;gap:10px"><input id="aUp" type="checkbox" class="spunta"><span style="margin:0">In uscita, data non ancora nota</span></label>
 </div>
 <div class="row" style="margin-top:18px"><button class="btn ghost" data-close>Annulla</button><button class="btn amber" style="flex:2" id="aSave">Aggiungi</button></div>`);
 const nuova=()=>{$('aNewWrap').hidden=$('aSeries').value!=='__new'},perSaga=()=>{$('aRefW').hidden=g!=='pk';$('aRiW').hidden=g==='pk'};perSaga();
 $('aSeries').onchange=nuova;$('aSaga').onchange=e=>{g=e.target.value;$('aSeries').innerHTML=opts();nuova();perSaga()};$('aUp').checked=!!pre.upcoming;
 if(pre.title){if(pre.series&&!serieDi(g).includes(pre.series)){$('aSeries').value='__new';nuova();$('aNew').value=pre.series}
  $('aNum').value=pre.number||'';$('aTitle').value=pre.title||'';$('aYear').value=pre.year||new Date().getFullYear();$('aKind').value=['regular','variant','special'].includes(pre.kind)?pre.kind:'regular';$('aEd').value=pre.edition||pre.where||'';$('aImg').value=pre.image||'';if(pre.saga==='dylan'&&pre.date)$('aDate').value=pre.date;if(pre.price)$('aCost').value=pre.price+' €'}
 $('aSave').onclick=()=>{
  const series=$('aSeries').value==='__new'?$('aNew').value.trim():$('aSeries').value,title=$('aTitle').value.trim(),number=$('aNum').value.trim();
  if(!series||!title||!number){toast('Servono serie, numero e titolo');return}
  const ref=g==='pk'?$('aRef').value.trim():'';if(ref&&!parseRefs('ristampa di '+ref).length){toast('Scrivi la testata e il numero, per esempio PKNA 10');return}
  const img=cleanImageUrl($('aImg').value);if(img&&!/^https?:\/\//i.test(img)){toast('Il link copertina deve iniziare con https://');return}
  const base=pre.saga==='dylan'&&pre.remoteId;      // stesso id di Dylan Vault, così le due app restano d'accordo
  const item={id:base||'CUSTOM-'+Date.now().toString(36),saga:g,series,number,title,year:parseInt($('aYear').value,10)||new Date().getFullYear(),kind:$('aKind').value,image:img,source:pre.source||'https://www.google.com/search?q='+encodeURIComponent(SAGHE[g].n+' '+number+' '+title),label:series,edition:($('aEd').value.trim()||'Aggiunto da te')+(ref?' · ristampa di '+ref:''),...(ref||(g!=='pk'&&$('aRi').checked)?{rist:true}:{}),...($('aUp').checked?{upcoming:true}:{}),...($('aDate').value?{date:$('aDate').value}:{}),...($('aCost').value.trim()?{cost:$('aCost').value.trim()}:{})};
  if(pre.remoteId)ignora(pre.remoteId);
  customItems.push(item);saveCustom();aggiungi(item,g,{custom:true});reindex();backLayer();paint();toast('Albo aggiunto');setTimeout(()=>openViewer(item.id),350);
 };
}

/* ---------- Backup: JSON completo e CSV, con ripristino annullabile ---------- */
const BACKKEY='vault-ultimo-backup',UNDOKEY='vault-prima-del-ripristino';
const CSV_COLS=['ID','Saga','Serie','Numero','Titolo','Anno','Posseduto','Condizioni','Edizione','Difetti','Copie','Prezzo pagato','Valore stimato','Data acquisto','Dove','Note','Aggiunto il','Copertina personale','Copertina HD','Personale','Tipo','Testata','Scheda','Copertina catalogo'];
const FIELD_COLS={Condizioni:'condition',Edizione:'copyEdition',Copie:'copies','Prezzo pagato':'price','Valore stimato':'value','Data acquisto':'date',Dove:'store',Note:'notes','Copertina HD':'hdCover'};
/* L'apostrofo impedisce a Excel di eseguire come formula una nota che inizia con = + - @; viene tolto rileggendo */
const csvCell=x=>{let s=String(x??'');if(/^'*[=+\-@\t]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
const csvUncell=s=>/^'+[=+\-@\t]/.test(s)?s.slice(1):s;
const isPhoto=u=>String(u||'').startsWith('data:');
function buildCSV(){
 const lines=[CSV_COLS];
 for(const i of catalog){const r=row(i.id),cc=r.customCover||r.cover||'';
  lines.push([i.id,SAGHE[i.saga].n,i.series,i.number,i.title,i.year,r.owned?'Sì':'No',r.condition,r.copyEdition,(r.defects||[]).join(' | '),r.copies,r.price,r.value,r.date,r.store,r.notes,r.ownedAt?new Date(r.ownedAt).toISOString():'',isPhoto(cc)?'':cc,r.hdCover,i.custom?'Sì':'No',i.kind,i.edition||i.label,i.custom?i.source:'',i.custom&&!isPhoto(i.image)?i.image:''])}
 return '\ufeff'+lines.map(l=>l.map(csvCell).join(';')).join('\r\n')+'\r\n';
}
function parseCSV(t){
 t=t.replace(/^\ufeff/,'').replace(/^sep=.\r?\n/i,'');
 const first=t.split(/\r?\n/,1)[0],sep=[';',',','\t'].map(s=>[first.split(s).length,s]).sort((a,b)=>b[0]-a[0])[0][1];
 const rows=[];let r=[],c='',q=false;
 for(let k=0;k<t.length;k++){const ch=t[k];
  if(q){if(ch==='"'){if(t[k+1]==='"'){c+='"';k++}else q=false}else c+=ch}
  else if(ch==='"'&&c==='')q=true;
  else if(ch===sep){r.push(c);c=''}
  else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[k+1]==='\n')k++;r.push(c);c='';if(r.some(x=>x!==''))rows.push(r);r=[]}
  else c+=ch}
 if(q)throw new Error('file incompleto (virgolette non chiuse)');
 r.push(c);if(r.some(x=>x!==''))rows.push(r);
 return rows;
}
/* Excel riscrive le date come 24/12/2026: si riportano al formato interno */
const isoDate=s=>{s=s.trim();const m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:/^\d{4}-\d{2}-\d{2}$/.test(s)?s:''};
function csvToBackup(text){
 const rows=parseCSV(text),h=(rows.shift()||[]).map(x=>x.trim());
 const miss=['Serie','Numero','Titolo','Posseduto'].filter(x=>!h.includes(x));if(miss.length)throw new Error('mancano le colonne '+miss.join(', '));
 const solo=h.includes('Saga')?'':h.includes('ID')?'dylan':'pk',data={},custom=[],K=norm,lookup=new Map(catalog.map(i=>[K(i.saga+i.series)+'|'+K(i.number)+'|'+K(i.title),i.id]));let unknown=0;
 for(const l of rows){
  const f=n=>{const k=h.indexOf(n);return k<0?'':csvUncell(l[k]??'')};if(!f('Serie')||!f('Titolo'))continue;
  const g=solo||GS.find(x=>SAGHE[x].n===f('Saga'))||'pk',mine=/^s/i.test(f('Personale'));
  let id=f('ID').trim()||lookup.get(K(g+f('Serie'))+'|'+K(f('Numero'))+'|'+K(f('Titolo')))||'';
  const e={};if(/^(s|x|1|true|y)/i.test(f('Posseduto').trim()))e.owned=true;
  for(const [c,k] of Object.entries(FIELD_COLS)){const v=k==='date'?isoDate(f(c)):f(c);if(v)e[k]=v}
  const df=f('Difetti').split('|').map(x=>x.trim()).filter(Boolean);if(df.length)e.defects=df;if(f('Copertina personale'))e.customCover=f('Copertina personale');
  const at=Date.parse(f('Aggiunto il'));if(at)e.ownedAt=at;const full=Object.keys(e).length>0;
  if(mine||!id||!byId.has(id)){if(!mine&&!full)continue;if(!id)id='CSV-'+norm(g+' '+f('Serie')+' '+f('Numero')+' '+f('Titolo')).replace(/ /g,'-');if(!mine)unknown++;
   custom.push({id,saga:g,series:f('Serie'),number:f('Numero'),title:f('Titolo'),year:parseInt(f('Anno'),10)||new Date().getFullYear(),kind:['regular','variant','special'].includes(f('Tipo'))?f('Tipo'):'regular',image:f('Copertina catalogo'),source:f('Scheda')||'https://www.google.com/search?q='+encodeURIComponent(f('Serie')+' '+f('Numero')+' '+f('Titolo')),label:f('Serie'),edition:f('Testata')||'Aggiunto da te'})}
  if(full)data[id]=e}
 return {data,custom,unknown,solo};
}
async function readBackup(file){
 const buf=await file.arrayBuffer();let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch(e){text=new TextDecoder('windows-1252').decode(buf)}
 if(!/^\s*\ufeff?\s*[{[]/.test(text))return csvToBackup(text);
 const j=JSON.parse(text.replace(/^\ufeff/,'')),solo=j.app==='Vault'?'':j.app==='Dylan Vault'?'dylan':'pk',data=j.data||j;
 if(!data||typeof data!=='object'||Array.isArray(data)||!Object.values(data).every(v=>v&&typeof v==='object'))throw new Error('formato non riconosciuto');
 return {data,custom:(Array.isArray(j.custom)?j.custom:[]).filter(okCustom).map(c=>({saga:solo||'pk',...c})),unknown:0,solo};
}
function setCustom(list){catalog=catalog.filter(i=>!i.custom);byId=new Map(catalog.map(i=>[i.id,i]));customItems=list.filter(c=>!byId.has(c.id));for(const c of customItems)aggiungi(c,c.saga,{custom:true});saveCustom();reindex()}
function applyBackup(b,mode){
 if(!LS.set(UNDOKEY,{data:entries,custom:customItems})&&!confirm('Non c’è spazio per la copia di sicurezza dello stato attuale. Continuare senza poter annullare?'))return false;
 const ids=new Set(b.custom.map(c=>c.id));
 if(mode==='replace'){const resta=b.solo?Object.fromEntries(Object.entries(entries).filter(([id])=>byId.get(id)&&byId.get(id).saga!==b.solo)):{};entries={...resta,...b.data};setCustom([...(b.solo?customItems.filter(c=>c.saga!==b.solo&&!ids.has(c.id)):[]),...b.custom])}
 else{for(const [id,r] of Object.entries(b.data))entries[id]={...row(id),...r};setCustom([...customItems.filter(c=>!ids.has(c.id)),...b.custom])}
 if(selectMode)endSelect();return persist();
}
function restoreSheet(b,name){
 const own=Object.values(b.data).filter(r=>r&&r.owned).length,now=catalog.filter(i=>(!b.solo||i.saga===b.solo)&&row(i.id).owned).length,dove=b.solo?` di ${SAGHE[b.solo].n}`:'';
 openSheet(head('Ripristina')+`<p class="note" style="margin-top:0"><b>${esc(name)}</b> contiene <b>${cl(own,'albo','albi')}</b>${dove}${b.custom.length?`, più ${b.custom.length} aggiunti da te`:''}. Ora nell’app ne hai ${now}.</p>${b.unknown?`<p class="note">${b.unknown} non sono in catalogo: verranno aggiunti come personali, così non si perde niente.</p>`:''}
 <div class="stack" style="margin-top:16px"><button class="btn amber full" id="rMerge">Unisci alla collezione attuale</button><button class="btn full" id="rReplace">Sostituisci ${b.solo?'solo '+SAGHE[b.solo].n:'tutto'}</button><button class="btn ghost full" data-close>Annulla</button></div><p class="note">«Unisci» aggiorna solo gli albi presenti nel file. In entrambi i casi puoi annullare da «Altro».</p>`);
 const run=m=>{if(applyBackup(b,m)){render();backLayer();toast(`Ripristinati ${cl(own,'albo','albi')}`)}};$('rMerge').onclick=()=>run('merge');$('rReplace').onclick=()=>run('replace');
}
function undoRestore(){const u=LS.get(UNDOKEY,null);if(!u)return;entries=u.data;setCustom(u.custom||[]);if(persist()){LS.del(UNDOKEY);render();toast('Ripristino annullato')}}
const backupDone=()=>{LS.set(BACKKEY,Date.now());if(view.n==='altro'){const y=scrollY;render();scrollTo(0,y)}};
function backupStatus(){const t=LS.get(BACKKEY,0);if(!t)return {old:Object.values(entries).some(r=>r&&r.owned),text:'Non hai ancora fatto un backup.'};const g=Math.floor((Date.now()-t)/864e5);return {old:g>30,text:`Ultimo backup: ${g===0?'oggi':g===1?'ieri':g+' giorni fa'}.`}}
function download(name,blob){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500)}
const backupFile=()=>new File([JSON.stringify({app:'Vault',version:1,exportedAt:new Date().toISOString(),data:entries,custom:customItems})],'vault-backup-'+today()+'.json',{type:'application/json'});
function downloadBackup(){const f=backupFile();download(f.name,f);backupDone();toast('Backup pronto')}
/* Android non lascia condividere i .json: si invia come .txt, il ripristino guarda il contenuto e non l'estensione */
async function shareBackup(){const f=backupFile(),t=new File([f],f.name.replace('.json','.txt'),{type:'text/plain'});if(!navigator.canShare?.({files:[t]}))return downloadBackup();try{await navigator.share({files:[t],title:'Backup di Vault'});backupDone()}catch(e){if(e.name!=='AbortError')downloadBackup()}}
function downloadCSV(){download('vault-'+today()+'.csv',new Blob([buildCSV()],{type:'text/csv;charset=utf-8'}));toast('Lista pronta')}
/* Una copia dell'app in un solo file, con cataloghi e collezione dentro */
async function downloadHTML(){
 try{const t=u=>fetch(u).then(r=>{if(!r.ok)throw 0;return r.text()}),nomi=[...GS.map(g=>SAGHE[g].file),'pk-auto','pk-uscite','dylan-uscite'],[h,js,...d]=await Promise.all([t('./'),t('app.js'),...nomi.map(f=>t('dati/'+f+'.json'))]);
  const inc=`{"voci":${JSON.stringify(entries)},"custom":${JSON.stringify(customItems)},"dati":{${nomi.map((f,k)=>`"${f}":${d[k]}`).join(',')}}}`.replace(/<\//g,'<\\/');
  download('Vault_mia_collezione.html',new Blob([h.replace(/<script src="app\.js"[^>]*><\/script>/,'').replace(/<link rel="(preload|manifest)"[^>]*>/g,'').replace(/url\(font\//g,'url('+new URL('font/',location.href)).replace(/<link rel="(icon|apple-touch-icon)"[^>]*>/g,'').replace('</body>',()=>`<script>window.INCLUSO=${inc}</script><script>${js.replace(/<\/script/g,'<\\/script')}</script></body>`)],{type:'text/html;charset=utf-8'}));toast('File pronto')}catch(e){toast('Serve la rete per preparare il file')}
}
$('importFile').addEventListener('change',async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;try{restoreSheet(await readBackup(f),f.name)}catch(err){toast('Backup non valido: '+err.message)}});
const leggiFile=f=>new Promise((y,n)=>{const r=new FileReader;r.onload=()=>y(r.result);r.onerror=n;r.readAsDataURL(f)});
/* Le foto tue si rimpiccioliscono prima di salvarle: a 900 px pesano un quarto e sullo schermo non cambia niente */
async function resized(file,maxW=900,qual=.82,tipo='image/jpeg'){const im=await new Promise((y,n)=>{const el=new Image,u=URL.createObjectURL(file);el.onload=()=>{URL.revokeObjectURL(u);y(el)};el.onerror=n;el.src=u});const c=document.createElement('canvas'),s=Math.min(1,maxW/im.naturalWidth);c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c.toDataURL(tipo,qual)}

/* Trascina la maniglia verso il basso per chiudere il foglio */
{const grab=document.querySelector('.grab'),sh=$('sheet');let y0=null;
 grab.addEventListener('pointerdown',e=>{y0=e.clientY;grab.setPointerCapture(e.pointerId);sh.style.transition='none'});
 grab.addEventListener('pointermove',e=>{if(y0!==null)sh.style.transform=`translateY(${Math.max(0,e.clientY-y0)}px)`});
 const end=e=>{if(y0===null)return;const dy=e.clientY-y0;y0=null;sh.style.transition='';if(dy>90){backLayer();setTimeout(()=>{sh.style.transform=''},260)}else sh.style.transform=''};
 grab.addEventListener('pointerup',end);grab.addEventListener('pointercancel',end)}

window.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if($('lightbox')||layers.length)backLayer();else if(selectMode)endSelect();return}
 if(e.target.matches?.('input,textarea,select'))return;
 if(viewer.classList.contains('open')&&!$('lightbox')){if(e.key==='ArrowRight')go(1);if(e.key==='ArrowLeft')go(-1)}
 else if(e.key==='/'){e.preventDefault();goTo({n:'cerca'});$('q')?.focus()}
});
if('scrollRestoration' in history)history.scrollRestoration='manual';

/* ---------- Avvio ---------- */
render(true);
carica().then(()=>{render();if(daDylan)toast(`Ho portato qui ${cl(daDylan,'albo','albi')} da Dylan Vault`);return loadRemote()}).catch(e=>{console.error(e);V.innerHTML='<div class="empty"><h3>Catalogo non disponibile</h3><p>Controlla la connessione e riprova. La tua collezione è al sicuro.</p><button class="btn" onclick="location.reload()">Riprova</button></div>'});
if(!INC&&'serviceWorker' in navigator&&/^https?:/.test(location.protocol))addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
