// Baut aus daten/verzeichnis.json und daten/maerkte.json die Seiten unter /orte/ und trägt sie in die sitemap.xml ein.
// Seiten je Rubrik und Gemeinde gibt es nur ab vier Einträgen, sonst steht alles auf der Seite der Gemeinde.
import fs from 'node:fs';import{createRequire}from'node:module';
process.env.TZ='Europe/Berlin';globalThis.window=globalThis;createRequire(import.meta.url)('../opening_hours.min.js');
const W=new URL('../',import.meta.url),lies=p=>fs.readFileSync(new URL(p,W),'utf8'),X='https://ostalbapp.de';
const V=JSON.parse(lies('daten/verzeichnis.json')),M=JSON.parse(lies('daten/maerkte.json')),T=JSON.parse(lies('daten/orte.json')).items;
const e=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const slug=s=>s.toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').replace(/[^a-z0-9]+/g,'-');
const kurz=g=>g.replace(/ \(.*| an der .*| am .*/,''),und=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' und '+l.at(-1);
const MIN=4,GR={g:'Gesundheit',e:'Einkaufen',a:'Alltag'};
// Rubrik: [Adresse, Überschrift, Gruppe, Einzahl, Mehrzahl]
const K={
  arzt:['aerzte','Ärzte','g','Arztpraxis','Arztpraxen'],zahnarzt:['zahnaerzte','Zahnärzte','g','Zahnarztpraxis','Zahnarztpraxen'],apotheke:['apotheken','Apotheken','g','Apotheke','Apotheken'],therapie:['therapie','Physiotherapie und andere Therapien','g','Therapiepraxis','Therapiepraxen'],optik:['optiker-hoergeraete','Optiker und Hörgeräte','g','Fachgeschäft','Fachgeschäfte'],klinik:['krankenhaeuser','Krankenhäuser','g','Krankenhaus','Krankenhäuser'],tierarzt:['tieraerzte','Tierärzte','g','Tierarztpraxis','Tierarztpraxen'],
  baecker:['baecker','Bäcker','e','Bäckerei','Bäckereien'],metzger:['metzger','Metzger','e','Metzgerei','Metzgereien'],markt:['supermaerkte','Supermärkte','e','Supermarkt','Supermärkte'],hofladen:['hoflaeden','Hofläden und Automaten','e','Hofladen oder Automat','Hofläden und Automaten'],getraenke:['getraenkemaerkte','Getränkemärkte','e','Getränkemarkt','Getränkemärkte'],drogerie:['drogerien','Drogerien','e','Drogerie','Drogerien'],baumarkt:['baumaerkte-gaertnereien','Baumärkte und Gärtnereien','e','Markt','Märkte'],blumen:['blumen','Blumenläden','e','Blumenladen','Blumenläden'],
  geld:['banken-geldautomaten','Banken und Geldautomaten','a','Standort','Standorte'],post:['post-paketshops','Post, Paketshops und Packstationen','a','Standort','Standorte'],rathaus:['rathaeuser','Rathäuser und Bezirksämter','a','Amt','Ämter'],polizei:['polizei','Polizei','a','Dienststelle','Dienststellen'],friseur:['friseure','Friseure','a','Friseur','Friseure'],werkstatt:['autowerkstaetten','Autowerkstätten','a','Werkstatt','Werkstätten'],fahrrad:['fahrradlaeden','Fahrradläden','a','Fahrradladen','Fahrradläden'],buecherei:['buechereien','Büchereien','a','Bücherei','Büchereien'],bad:['schwimmbaeder','Schwimmbäder','a','Bad','Bäder']
};
// Fachrichtungen mit eigener Seite: [Fach, Adresse, Überschrift, Rubrik]
const FACH=[['Hausarzt','hausaerzte','Hausärzte','arzt'],['Kinderarzt','kinderaerzte','Kinderärzte','arzt'],['Frauenarzt','frauenaerzte','Frauenärzte','arzt'],['Augenarzt','augenaerzte','Augenärzte','arzt'],['HNO','hno-aerzte','HNO-Ärzte','arzt'],['Physiotherapie','physiotherapie','Physiotherapie','therapie'],['Psychotherapie','psychotherapie','Psychotherapie','therapie'],['Hörgeräte','hoergeraete','Hörgeräte','optik']];
// Öffnungszeiten einer gewöhnlichen Woche ohne Feiertag, Mo = 0
const MO=new Date(2027,5,14),TAG=['Mo','Di','Mi','Do','Fr','Sa','So'],uhr=m=>Math.floor(m/60)+(m%60?':'+String(m%60).padStart(2,'0'):'');
function woche(h){
  if(!h||/24\/7/.test(h))return h?'immer':null;
  if(/Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|SH|week|\[|sunrise|sunset/.test(h))return null; // Saison und Sonderregeln: lieber weglassen
  try{
    const o=new window.opening_hours(h,{lat:48.84,lon:10.09,address:{country_code:'de',state:'Baden-Württemberg'}}),bis=new Date(+MO);bis.setDate(bis.getDate()+7);
    const iv=o.getOpenIntervals(new Date(+MO),bis);if(!iv.length||iv.some(v=>v[2]||(v[1]-v[0])>864e5))return null;
    return iv.map(([a,b])=>{const d=(a.getDay()+6)%7,s=a.getHours()*60+a.getMinutes();return[d,s,s+Math.round((b-a)/6e4)];});
  }catch(x){return null;}
}
const zeitText=z=>{
  const t=TAG.map((_,d)=>z.filter(x=>x[0]===d).map(x=>uhr(x[1])+' bis '+uhr(x[2]>1440?x[2]-1440:x[2])).join(', ')),r=[];
  t.forEach((s,d)=>{const l=r.at(-1);if(l&&l[2]===s)l[1]=d;else r.push([d,d,s]);});
  return r.filter(x=>x[2]).map(([a,b,s])=>`<span><i>${a===b?TAG[a]:TAG[a]+(b-a===1?', ':' bis ')+TAG[b]}</i> ${s}</span>`).join('');
};
const tel=p=>String(p||'').split(/[;,]/)[0].replace(/^\+49[\s/-]*(\(0\))?/,'0').replace(/[^\d\s/-]/g,'').trim();
const alle=[...V.items,...M.items.filter(x=>x.name).map(x=>({k:'markt',n:x.name,g:kurz(x.city||''),s:x.street,lat:x.lat,lng:x.lon,h:x.hours,p:tel(x.phone)}))].map(x=>({...x,wo:woche(x.h)}));
const A=alle.filter(x=>K[x.k]),G=[...new Set(T.map(o=>o[0]))].filter(g=>alle.some(x=>x.g===g)).sort((a,b)=>a.localeCompare(b,'de'));
const mitte={};for(const g of G){const o=T.find(o=>o[0]===g&&kurz(o[1])===g);const l=alle.filter(x=>x.g===g&&!x.o);const q=l.length?l:alle.filter(x=>x.g===g);mitte[g]=o?[o[2],o[3]]:[q.reduce((s,x)=>s+x.lat,0)/q.length,q.reduce((s,x)=>s+x.lng,0)/q.length];}
const km=(a,b)=>Math.hypot((a[0]-b[0])*111.2,(a[1]-b[1])*73.2),nachbarn=g=>G.filter(x=>x!==g).sort((a,b)=>km(mitte[a],mitte[g])-km(mitte[b],mitte[g]));
const von=(k,g)=>A.filter(x=>x.k===k&&(!g||x.g===g)).sort((a,b)=>(a.o?1:0)-(b.o?1:0)||(a.o||'').localeCompare(b.o||'','de')||a.n.localeCompare(b.n,'de'));
const hat=(k,g)=>von(k,g).length>=MIN&&!/^(rathaus|polizei|klinik)$/.test(k),pfad=(k,g)=>K[k][0]+(g?'-'+slug(g):'');
const zahl=(n,k)=>`${n} ${n===1?K[k][3]:K[k][4]}`;
function zeile(x,mitG){
  const ort=x.o?(mitG?`${x.o} (${x.g})`:x.o):mitG?x.g:'',f=(x.f||[]).filter(f=>f!=='Bank').join(', ');
  return`<li${Array.isArray(x.wo)&&!x.nurText?` data-z="${x.wo.map(z=>z.join('-')).join(' ')}"`:''}><div><b>${e(x.n)}</b><small>${[f,x.s,ort].filter(Boolean).map(e).join(', ')}</small>${x.i?`<small>${e(x.i)}</small>`:''}${x.wo==='immer'?'<small>Rund um die Uhr</small>':Array.isArray(x.wo)?`<small class="zeit">${zeitText(x.wo)}</small>`:''}</div>${x.p||x.w?`<div class="tun">${x.p?`<a href="tel:${x.p.replace(/\D/g,'')}">${e(x.p)}</a>`:''}${x.w?`<a href="${e(x.w)}" rel="noopener nofollow">Website</a>`:''}</div>`:''}</li>`;
}
const liste=(l,mitG)=>`<ul class="eintraege">${l.map(x=>zeile(x,mitG)).join('')}</ul>`;
// Was sich aus den Zeiten sicher ablesen lässt
const name=x=>x.n+(x.o?' in '+x.o:'');
function fakten(l,k){
  const z=l.filter(x=>Array.isArray(x.wo)),s=[];if(!z.length||/^(geld|post)$/.test(k))return'';
  const am=d=>[...new Set(z.filter(x=>x.wo.some(w=>w[0]===d)).map(name))],sa=am(5),so=am(6);
  if(so.length&&so.length<6)s.push(`Sonntags ${so.length===1?'hat':'haben'} ${und(so)} offen.`);else if(so.length)s.push(`Sonntags haben ${so.length} davon offen.`);
  if(!so.length&&sa.length&&sa.length<5&&z.length>1)s.push(`Samstags ${sa.length===1?'hat':'haben'} ${und(sa)} offen.`);
  const ab=z.map(x=>[Math.max(...x.wo.filter(w=>w[0]<5).map(w=>w[2]),0),x]).sort((a,b)=>b[0]-a[0]);
  if(z.length>2&&ab[0][0]>ab[1][0]&&ab[0][0]<1440)s.push(`Unter der Woche hat ${name(ab[0][1])} am längsten offen, bis ${uhr(ab[0][0])} Uhr.`);
  return s.join(' ');
}
const luecke=l=>{const o=l.filter(x=>!x.wo).length;return o?` Bei ${o===l.length?'diesen Einträgen':o===1?'einem Eintrag':o+' Einträgen'} fehlen uns die Zeiten, ruf dort vorher kurz an.`:'';};
const NOT={arzt:'<b>Praxis zu?</b> Der ärztliche Bereitschaftsdienst hat die <a href="tel:116117">116 117</a>. Bei Lebensgefahr <a href="tel:112">112</a>.',zahnarzt:'<b>Zahnschmerzen am Wochenende?</b> Zahnärztlicher Notdienst: <a href="tel:076112012000">0761 120 120 00</a>.',klinik:'<b>Lebensgefahr?</b> Ruf die <a href="tel:112">112</a>. Bei anderen Beschwerden hilft die <a href="tel:116117">116 117</a>.'};
const notdienst=(k,l)=>{const z=(l.find(x=>x.z)||{}).z,t=k==='apotheke'?`<b>Apotheke zu?</b> Welche gerade Notdienst hat, steht auf <a href="https://www.aponet.de/notdienstsuche/${z||73430}" rel="noopener">aponet.de</a>.`:NOT[k];return t?`<p class="notdienst">${t}</p>`:'';};
const kopf=(titel,text,p,weg=[],mager)=>`<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(titel)}</title>
<meta name="description" content="${e(text)}">
${mager?'<meta name="robots" content="noindex,follow">':`<link rel="canonical" href="${X+p}">`}
<meta property="og:type" content="website"><meta property="og:locale" content="de_DE"><meta property="og:site_name" content="OstalbApp"><meta property="og:title" content="${e(titel)}"><meta property="og:description" content="${e(text)}"><meta property="og:url" content="${X+p}"><meta property="og:image" content="${X}/vorschau-ostalb.jpg">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icon-192.png"><meta name="theme-color" content="#F3F4F6">
<link rel="preload" href="/fonts/host-grotesk.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/fonts.css"><link rel="stylesheet" href="/muellabfuhr/seite.css?v=1"><link rel="stylesheet" href="/orte/orte.css?v=1">
<script>try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme:dark)').matches))document.documentElement.dataset.theme='dark'}catch(e){}</script>
<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[['OstalbApp','/'],...(p==='/orte/'?[]:[['Orte im Ostalbkreis','/orte/']]),...weg].map(([name,q],i)=>({'@type':'ListItem',position:i+1,name,item:X+q}))}).replace(/</g,'\\u003c')}</script>
</head>
<body>
<a class="skip" href="#inhalt">Zum Inhalt</a>
<header class="kopf"><a class="marke" href="/">OstalbApp</a><a class="knopf klein leise" href="/">App öffnen</a></header>
<main id="inhalt">
${p==='/orte/'?'':`<p class="weg"><a href="/orte/">Orte im Ostalbkreis</a>${weg.slice(0,-1).map(([n,q])=>` / <a href="${q}">${n}</a>`).join('')}</p>\n`}`;
const links=(t,l)=>l.length?`<section><h2>${t}</h2><ul class="orte">${l.map(([n,p])=>`<li><a href="/orte/${p}">${n}</a></li>`).join('')}</ul></section>`:'';
const app=k=>`<section class="app"><h2>Was ist bei dir am nächsten?</h2><p>Die OstalbApp sortiert Ärzte, Apotheken und Läden nach Entfernung und zeigt, was gerade offen hat. Dazu Mülltermine, Spritpreise und Busse. Kostenlos und ohne Anmeldung.</p><a class="knopf" href="/${k?'#orte='+k:'#orte='}">In der OstalbApp öffnen</a></section>`;
const datum=new Date(V.updated+'T12:00:00').toLocaleDateString('de-DE',{day:'numeric',month:'long',year:'numeric'});
const fuss=`</main>
<footer><p>Daten: © <a href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap-Mitwirkende</a> (ODbL), aufbereitet, Stand ${datum}. Die Liste ist nicht vollständig, und einzelne Angaben können veraltet sein. Fehlt etwas oder stimmt etwas nicht? Schreib an <a href="mailto:info@ec-syncora.de?subject=Ortsverzeichnis">info@ec-syncora.de</a>.</p><a href="/orte/">Orte</a><a href="/veranstaltungen/">Veranstaltungen</a><a href="/muellabfuhr/">Müllabfuhr</a><a href="/">OstalbApp</a><a href="/impressum.html">Impressum</a><a href="/datenschutz.html">Datenschutz</a></footer>
<script src="/orte/orte.js?v=1" defer></script>
<script src="/zaehler.js" defer></script>
</body>
</html>
`;
const aus={},setz=(p,h)=>{if(aus[p])throw Error('doppelt '+p);aus[p]=h+fuss;};
const was=l=>{const z=l.filter(x=>x.wo).length/l.length,p=l.filter(x=>x.p).length/l.length;return z>=.5?'Öffnungszeiten, Adresse, Telefon':p>=.4?'Adresse und Telefon':'Adressen';};
const rubriken=Object.keys(K).filter(k=>von(k).length);
// Rubrik in einer Gemeinde
for(const k of rubriken)for(const g of G)if(hat(k,g)){
  const l=von(k,g),na=nachbarn(g),dort=l.length<8?A.filter(x=>x.k===k&&x.g!==g&&km([x.lat,x.lng],mitte[g])<9).sort((a,b)=>km([a.lat,a.lng],mitte[g])-km([b.lat,b.lng],mitte[g])).slice(0,5):[];
  setz(pfad(k,g),kopf(`${K[k][1]} in ${g}: ${was(l)}`,`${zahl(l.length,k)} in ${g} auf einen Blick. ${fakten(l,k)||'Mit Adresse und, wo bekannt, Telefon und Öffnungszeiten.'}`.slice(0,300),'/orte/'+pfad(k,g),[[K[k][1],'/orte/'+pfad(k)],[g,'/orte/'+pfad(k,g)]])
    +`<h1>${K[k][1]} in ${g}</h1><p class="vor">${zahl(l.length,k)} ${l.length===1?'ist':'sind'} hier eingetragen. ${e(fakten(l,k))}${luecke(l)}</p>
${notdienst(k,l)}${liste(l)}
${dort.length?`<section><h2>In der Nähe von ${g}</h2>${liste(dort,true)}</section>`:''}
${links(`Mehr in ${g}`,[['Alles in '+g,slug(g)],...rubriken.filter(q=>q!==k&&hat(q,g)).map(q=>[K[q][1],pfad(q,g)])])}
${links(`${K[k][1]} in anderen Orten`,[['Ganzer Ostalbkreis',pfad(k)],...na.filter(x=>hat(k,x)).slice(0,8).map(x=>[x,pfad(k,x)])])}
${app(k)}
`);
}
// Rubrik und Fachrichtung im ganzen Kreis
const nachG=(l,k)=>G.filter(g=>l.some(x=>x.g===g)).map(g=>{const m=l.filter(x=>x.g===g),v=k&&hat(k,g)&&m.length>8;return`<section class="gemeinde"><h2 id="${slug(g)}">${g}</h2>${liste(v?m.slice(0,4):m)}${v?`<p class="klein"><a href="/orte/${pfad(k,g)}">Alle ${zahl(m.length,k)} in ${g}</a></p>`:''}</section>`;}).join('\n');
for(const k of rubriken){
  const l=von(k),n=G.filter(g=>l.some(x=>x.g===g)).length,fach=FACH.filter(f=>f[3]===k);
  setz(pfad(k),kopf(`${K[k][1]} im Ostalbkreis: ${was(l)}`,`${zahl(l.length,k)} in ${n} Städten und Gemeinden im Ostalbkreis, von Aalen bis Schwäbisch Gmünd. Nach Ort sortiert, mit Adresse und, wo bekannt, Telefon und Öffnungszeiten.`,'/orte/'+pfad(k),[[K[k][1],'/orte/'+pfad(k)]])
    +`<h1>${K[k][1]} im Ostalbkreis</h1><p class="vor">${zahl(l.length,k)} in ${n} Städten und Gemeinden, nach Ort sortiert.</p>
${notdienst(k,[])}${links('Nach Fachrichtung',fach.map(f=>[f[2],f[1]]))}${k==='baecker'?links('Schnell gefunden',[['Bäcker, die sonntags offen haben','baecker-sonntags']]):''}${links('Eigene Listen',G.filter(g=>hat(k,g)).map(g=>[g,pfad(k,g)]))}
${nachG(l,k)}
${app(k)}
`);
}
for(const[f,p,t,k]of FACH){
  const l=von(k).filter(x=>(x.f||[]).includes(f)),n=G.filter(g=>l.some(x=>x.g===g)),ohne=von(k).filter(x=>!x.f).length;
  if(l.length<MIN){console.error('zu wenig für',p);continue;}
  setz(p,kopf(`${t} im Ostalbkreis: ${was(l)}`,`${t} in ${und(n.slice(0,3))}${n.length>3?` und ${n.length-3} weiteren Orten`:''} im Ostalbkreis. Mit Adresse und, wo bekannt, Telefon und Öffnungszeiten.`,'/orte/'+p,[[K[k][1],'/orte/'+pfad(k)],[t,'/orte/'+p]])
    +`<h1>${t} im Ostalbkreis</h1><p class="vor">${l.length} Einträge in ${n.length} Städten und Gemeinden, nach Ort sortiert.${ohne?` Bei ${ohne} weiteren ${K[k][4]} fehlt uns die Fachrichtung. Du findest sie unter <a href="/orte/${pfad(k)}">${K[k][1]}</a>.`:''}</p>
${notdienst(k,[])}${nachG(l)}
${links('Andere Fachrichtungen',FACH.filter(x=>x[3]===k&&x[0]!==f).map(x=>[x[2],x[1]]))}
${app(k)}
`);
}
{const l=von('baecker').filter(x=>Array.isArray(x.wo)&&x.wo.some(w=>w[0]===6)),n=G.filter(g=>l.some(x=>x.g===g));
if(l.length>=8)setz('baecker-sonntags',kopf('Bäcker im Ostalbkreis, die sonntags offen haben',`${l.length} Bäckereien im Ostalbkreis mit Sonntagsöffnung, zum Beispiel in ${und(n.slice(0,3))}. Mit Uhrzeiten und Adresse, nach Ort sortiert.`,'/orte/baecker-sonntags',[['Bäcker','/orte/baecker'],['Sonntags offen','/orte/baecker-sonntags']])
  +`<h1>Frische Brötchen am Sonntag</h1><p class="vor">Diese ${l.length} Bäckereien im Ostalbkreis haben laut Eintrag sonntags offen. An Feiertagen gelten oft andere Zeiten.</p>
${n.map(g=>`<section class="gemeinde"><h2>${g}</h2>${liste(l.filter(x=>x.g===g).map(x=>({...x,wo:x.wo.filter(w=>w[0]===6),nurText:1})))}</section>`).join('\n')}
${links('Mehr Bäcker',[['Alle Bäcker im Ostalbkreis','baecker'],...G.filter(g=>hat('baecker',g)).map(g=>['Bäcker in '+g,pfad('baecker',g)])])}
${app('baecker')}
`);}
// Alles in einer Gemeinde
const EXTRA={spielplatz:['Spielplatz','Spielplätze'],wc:['öffentliche Toilette','öffentliche Toiletten'],aed:['Defibrillator','Defibrillatoren']};
for(const g of G){
  const da=rubriken.filter(k=>von(k,g).length),anz=da.reduce((s,k)=>s+von(k,g).length,0),ex=Object.entries(EXTRA).map(([k,[a,b]])=>{const n=alle.filter(x=>x.k===k&&x.g===g).length;return n?`${n} ${n===1?a:b}`:'';}).filter(Boolean),fehlt=['apotheke','arzt','baecker','markt'].filter(k=>!von(k,g).length);
  const top=da.filter(k=>/^(arzt|apotheke|baecker|markt|geld)$/.test(k)).map(k=>K[k][1].split(' ')[0]).slice(0,3);
  // Was es im Ort nicht gibt: das Nächste daneben
  const naechst=fehlt.map(k=>[k,A.filter(x=>x.k===k).sort((a,b)=>km([a.lat,a.lng],mitte[g])-km([b.lat,b.lng],mitte[g]))[0]]).filter(x=>x[1]);
  setz(slug(g),kopf(top.length?`${und(top)} in ${g}: Adressen und Zeiten`:`Läden und Ämter in ${g}: Adressen und Zeiten`,`${anz===1?'Ein Eintrag':anz+' Einträge'} aus ${g}: ${und(da.slice(0,5).map(k=>K[k][1]))}. Mit Adresse und, wo bekannt, Telefon und Öffnungszeiten.`,'/orte/'+slug(g),[[g,'/orte/'+slug(g)]],anz<5)
    +`<h1>Was gibt es in ${g}?</h1><p class="vor">${anz===1?'Ein Eintrag':anz+' Einträge'} aus dem Ort, mit Adresse und, wo bekannt, Telefon und Öffnungszeiten.${ex.length?` In der App findest du außerdem ${und(ex)}.`:''}</p>
${Object.entries(GR).map(([gr,t])=>{const r=da.filter(k=>K[k][2]===gr);return r.length?`<section class="gruppe"><h2>${t}</h2>${r.map(k=>{const l=von(k,g),v=hat(k,g)&&l.length>5;return`<h3>${v||hat(k,g)?`<a href="/orte/${pfad(k,g)}">${K[k][1]}</a>`:K[k][1]}</h3>${liste(v?l.slice(0,3):l)}${v?`<p class="klein"><a href="/orte/${pfad(k,g)}">Alle ${zahl(l.length,k)} in ${g}</a></p>`:''}`;}).join('')}</section>`:'';}).join('\n')}
${naechst.length?`<section class="gruppe"><h2>Am nächsten zu ${g}</h2>${naechst.map(([k,x])=>`<h3>${K[k][3]}, etwa ${Math.max(1,Math.round(km([x.lat,x.lng],mitte[g])))} km Luftlinie</h3>${liste([x],true)}`).join('')}</section>`:''}
${links('Nachbarorte',nachbarn(g).slice(0,8).map(x=>[x,slug(x)]))}
<p class="klein">Auch in der OstalbApp: <a href="/muellabfuhr/${slug(g)}">Müllabfuhr in ${g}</a>${fs.existsSync(new URL(`veranstaltungen/${slug(g)}.html`,W))?` und <a href="/veranstaltungen/${slug(g)}">Veranstaltungen in ${g}</a>`:''}.</p>
${app('')}
`);
}
setz('index',kopf('Ortsverzeichnis Ostalbkreis: Ärzte, Apotheken, Läden, Ämter',`${A.length} Adressen aus ${G.length} Städten und Gemeinden im Ostalbkreis: Ärzte, Apotheken, Bäcker, Supermärkte, Banken und mehr. Nach Ort oder Rubrik.`,'/orte/')
  +`<h1>Orte im Ostalbkreis</h1><p class="vor">${A.length.toLocaleString('de-DE')} Adressen aus ${G.length} Städten und Gemeinden. Wähle deinen Ort oder such nach Rubrik.</p>
${links('Nach Stadt und Gemeinde',G.map(g=>[g,slug(g)]))}
${Object.entries(GR).map(([gr,t])=>links(t,[...rubriken.filter(k=>K[k][2]===gr).map(k=>[K[k][1],pfad(k)]),...(gr==='g'?FACH.filter(f=>aus[f[1]]).map(f=>[f[2],f[1]]):gr==='e'&&aus['baecker-sonntags']?[['Bäcker, sonntags offen','baecker-sonntags']]:[])])).join('\n')}
${app('')}
`);
if(A.length<1000||G.length<38){console.error(`Zu wenig Einträge (${A.length} aus ${G.length} Orten), Seiten bleiben unverändert`);process.exit(0);}
fs.mkdirSync(new URL('orte/',W),{recursive:true});
// Fällt eine Liste unter die Grenze, führt ihre Adresse zur Seite der Gemeinde statt ins Leere
for(const d of fs.readdirSync(new URL('orte/',W)).filter(d=>d.endsWith('.html')&&!aus[d.slice(0,-5)])){
  const p=d.slice(0,-5),z=G.map(slug).filter(s=>p.endsWith('-'+s)).sort((a,b)=>b.length-a.length)[0]||'';
  fs.writeFileSync(new URL('orte/'+d,W),`<!DOCTYPE html><html lang="de"><meta charset="UTF-8"><title>OstalbApp</title><meta http-equiv="refresh" content="0;url=/orte/${z}"><link rel="canonical" href="${X}/orte/${z}"><a href="/orte/${z}">Weiter</a></html>\n`);
}
for(const[p,h]of Object.entries(aus))fs.writeFileSync(new URL(`orte/${p}.html`,W),h);
const alt=lies('sitemap.xml').split('\n').filter(l=>!l.includes('/orte/')),neu=['',...Object.keys(aus).filter(p=>p!=='index'&&!aus[p].includes('content="noindex')).sort()].map(p=>`<url><loc>${X}/orte/${p}</loc><lastmod>${V.updated}</lastmod></url>`);
alt.splice(alt.findIndex(l=>l.includes('</urlset>')),0,...neu);fs.writeFileSync(new URL('sitemap.xml',W),alt.join('\n'));
console.log(Object.keys(aus).length+' Seiten',A.length+' Einträge',G.length+' Orte');
