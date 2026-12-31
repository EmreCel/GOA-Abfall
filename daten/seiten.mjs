// Baut aus daten/termine.json die Seiten unter /veranstaltungen/ und trägt sie in die sitemap.xml ein.
// Läuft täglich über .github/workflows/seiten.yml, damit "heute" und "Wochenende" stimmen.
import fs from 'node:fs';
const W=new URL('../',import.meta.url),lies=p=>fs.readFileSync(new URL(p,W),'utf8');
const D=JSON.parse(lies('daten/termine.json')),X='https://ostalbapp.de';
const heute=process.env.HEUTE||new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
const e=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const T=k=>new Date(k+'T12:00:00Z'),plus=(k,n)=>{const d=T(k);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const f=(k,o)=>T(k).toLocaleDateString('de-DE',{timeZone:'UTC',...o}),lang=k=>f(k,{weekday:'long',day:'numeric',month:'long'}),kurz=k=>f(k,{day:'numeric',month:'long'});
const ORTE={'Aalen':['aalen','Stadt',48.838,10.093],'Abtsgmünd':['abtsgmuend','',48.895,10.002],'Böbingen an der Rems':['boebingen','',48.82,9.921],'Bopfingen':['bopfingen','Stadt',48.858,10.354],'Durlangen':['durlangen','',48.856,9.797],'Ellwangen':['ellwangen','Stadt',48.962,10.132],'Göggingen':['goeggingen','',48.861,9.884],'Heubach':['heubach','Stadt',48.793,9.934],'Iggingen':['iggingen','',48.832,9.879],'Jagstzell':['jagstzell','',49.031,10.098],'Kirchheim am Ries':['kirchheim','',48.879,10.4],'Lorch':['lorch','Stadt',48.798,9.691],'Mögglingen':['moegglingen','',48.825,9.959],'Neuler':['neuler','',48.928,10.069],'Rainau':['rainau','',48.917,10.14],'Schwäbisch Gmünd':['schwaebisch-gmuend','Stadt',48.799,9.798],'Tannhausen':['tannhausen','',48.979,10.361],'Waldstetten':['waldstetten','',48.766,9.821],'Westhausen':['westhausen','',48.883,10.183],'Wört':['woert','',49.03,10.272]};
const ART={musik:'Musik',kultur:'Bühne und Führung',fest:'Fest',familie:'Familie',sport:'Sport',markt:'Markt',ausstellung:'Ausstellung',essen:'Essen und Treffen',kirche:'Kirche'};
const dauer=x=>x.bis?(T(x.bis)-T(x.von))/864e5+1:1,istLang=x=>dauer(x)>7;
const A=D.items.filter(x=>ORTE[x.g]&&(x.bis||x.von)>=heute&&/^https?:\/\//.test(x.u)),orte=Object.keys(ORTE).filter(o=>A.some(x=>x.g===o));
// Wochenende: Freitag bis Sonntag, ab Montag das nächste
const wt=T(heute).getUTCDay(),so=plus(heute,wt?7-wt:0),fr=[plus(so,-2),heute].sort().at(-1);
const und=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' und '+l.at(-1);
const zeile=(x,mitOrt,l)=>`<li data-bis="${x.bis||x.von}"><a href="${e(x.u)}" rel="noopener"><span class="z">${l?'bis '+f(x.bis,{day:'numeric',month:'numeric'}):x.z?x.z.replace(/^0/,''):''}</span><span><b>${e(x.t)}</b><small>${[x.o&&x.o!==x.g?e(x.o):'',mitOrt&&!(x.o||'').includes(x.g)?e(x.g):'',ART[x.k]||''].filter(Boolean).join(', ')}</small></span></a></li>`;
function liste(items,mitOrt,ab=heute,max=60,h='h2'){
  const k=items.filter(x=>!istLang(x)).map(x=>({...x,tag:x.von<ab?ab:x.von})).sort((a,b)=>a.tag.localeCompare(b.tag)||(a.z||'99').localeCompare(b.z||'99')),l=items.filter(istLang).sort((a,b)=>a.bis.localeCompare(b.bis));
  const tage={};k.slice(0,max).forEach(x=>(tage[x.tag]??=[]).push(x));
  return Object.keys(tage).map(t=>`<section class="tag"><${h}><time datetime="${t}">${lang(t)}</time></${h}><ul>${tage[t].map(x=>zeile(x,mitOrt)).join('')}</ul></section>`).join('\n')
    +(l.length?`\n<section class="tag"><${h}>Über längere Zeit</${h}><ul>${l.slice(0,12).map(x=>zeile(x,mitOrt,1)).join('')}</ul></section>`:'')
    +(k.length>max?`\n<p class="klein">Dazu kommen ${k.length-max} spätere Termine. Du findest sie in der <a href="/">OstalbApp</a> unter Events.</p>`:'');
}
const kopf=(titel,text,pfad,weg)=>`<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(titel)}</title>
<meta name="description" content="${e(text)}">
<link rel="canonical" href="${X+pfad}">
<meta property="og:type" content="website"><meta property="og:locale" content="de_DE"><meta property="og:site_name" content="OstalbApp"><meta property="og:title" content="${e(titel)}"><meta property="og:description" content="${e(text)}"><meta property="og:url" content="${X+pfad}"><meta property="og:image" content="${X}/vorschau-ostalb.jpg">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icon-192.png"><meta name="theme-color" content="#F3F4F6">
<link rel="preload" href="/fonts/host-grotesk.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/fonts.css"><link rel="stylesheet" href="/muellabfuhr/seite.css?v=1"><link rel="stylesheet" href="/veranstaltungen/liste.css?v=1">
<script>try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme:dark)').matches))document.documentElement.dataset.theme='dark'}catch(e){}</script>
<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[['OstalbApp','/'],['Veranstaltungen im Ostalbkreis','/veranstaltungen/'],...(weg?[[weg,pfad]]:[])].map(([name,p],i)=>({'@type':'ListItem',position:i+1,name,item:X+p}))}).replace(/</g,'\\u003c')}</script>
</head>
<body>
<a class="skip" href="#inhalt">Zum Inhalt</a>
<header class="kopf"><a class="marke" href="/">OstalbApp</a><a class="knopf klein leise" href="/">App öffnen</a></header>
<main id="inhalt">
${weg?'<p class="weg"><a href="/veranstaltungen/">Veranstaltungen im Ostalbkreis</a></p>\n':''}`;
const wahl=(p)=>`<nav class="wann" aria-label="Zeitraum">${[['heute','Heute'],['wochenende','Wochenende'],['','Alle']].map(([u,n])=>`<a href="/veranstaltungen/${u}"${u===p?' aria-current="page"':''}>${n}</a>`).join('')}</nav>`;
const ortsliste=(o,t)=>`<section><h2>${t}</h2><ul class="orte">${o.map(x=>`<li><a href="/veranstaltungen/${ORTE[x][0]}">${x}</a></li>`).join('')}</ul></section>`;
const app=`<section class="app"><h2>Alles, was auf der Ostalb ansteht</h2><p>Die OstalbApp zeigt dir Veranstaltungen, Mülltermine, Spritpreise und Abfahrten für deinen Ort. Kostenlos, ohne Anmeldung, ohne App-Store.</p><a class="knopf" href="/">OstalbApp öffnen</a></section>`;
const fuss=`</main>
<footer><p>Die Termine stammen aus den öffentlichen Kalendern der Städte und Gemeinden, einzelne von Veranstaltern, Stand ${kurz(D.updated)}. Antippen öffnet die Seite mit allen Angaben. Dort stehen auch kurzfristige Änderungen und Absagen.</p><a href="/veranstaltungen/">Veranstaltungen</a><a href="/orte/">Ärzte und Läden</a><a href="/muellabfuhr/">Müllabfuhr</a><a href="/">OstalbApp</a><a href="/impressum.html">Impressum</a><a href="/datenschutz.html">Datenschutz</a></footer>
<script>(function(){var h=new Date().toLocaleDateString('sv-SE');document.querySelectorAll('[data-bis]').forEach(function(x){if(x.dataset.bis<h)x.hidden=true});document.querySelectorAll('.tag').forEach(function(s){if(!s.querySelector('li:not([hidden])'))s.hidden=true})})()</script>
<script src="/zaehler.js" defer></script>
</body>
</html>
`;
const aus={},setz=(p,h)=>{aus[p]=h;};
// je Ort
for(const o of orte){
  const [u,stadt,la,ln]=ORTE[o],I=A.filter(x=>x.g===o),n=I.length,nah=orte.filter(x=>x!==o).map(x=>[x,Math.hypot((ORTE[x][2]-la)*111,(ORTE[x][3]-ln)*73)]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
  const naechst=I.filter(x=>!istLang(x)&&!['kirche','mehr','essen'].includes(x.k)).sort((a,b)=>a.von.localeCompare(b.von)).filter((x,i,l)=>l.findIndex(y=>y.t===x.t)===i&&x.t.length<48).slice(0,2);
  const bsp=naechst.length?` Als Nächstes: ${und(naechst.map(x=>`${x.t} am ${kurz(x.von<heute?heute:x.von)}`))}.`:'';
  const dort=A.filter(x=>nah.slice(0,3).includes(x.g)&&!istLang(x)&&x.von<=plus(heute,14)&&!['kirche','mehr','essen'].includes(x.k));
  setz(u,kopf(`Veranstaltungen in ${o}: heute, am Wochenende und später`,`${n===1?'Ein Termin':n+' Termine'} in ${o} auf einen Blick.${bsp} Mit Uhrzeit, Ort und Link.`.slice(0,300),'/veranstaltungen/'+u,o)
    +`<h1>Veranstaltungen in ${o}</h1><p class="vor">Im Kalender der ${stadt||'Gemeinde'} ${n===1?'steht gerade ein Termin':`stehen gerade ${n} Termine`}. Hier siehst du, was als Nächstes ansteht.</p>
<div class="tage">${liste(I)}</div>
${n<12&&dort.length?`<section><h2>In der Nähe von ${o}</h2><div class="tage" style="margin-top:0">${liste(dort,true,heute,12,'h3')}</div></section>`:''}
${ortsliste(nah.slice(0,8),'Veranstaltungen in der Nachbarschaft')}
<p class="klein"><a href="/muellabfuhr/${u}">Müllabfuhr in ${o}</a>: Termine für deine Straße, mit Erinnerung.</p>
${app}
`+fuss);
}
// heute, Wochenende, alle
const inZeit=(a,b)=>A.filter(x=>(x.bis||x.von)>=a&&x.von<=b),H=inZeit(heute,heute),WE=inZeit(fr,so),weText=fr===so?`Sonntag, ${kurz(so)}`:`${f(fr,{day:'numeric'})}. bis ${kurz(so)}`.replace('..','.');
const leer='<p class="vor" style="margin-top:32px">Dafür steht gerade nichts in den Kalendern.</p>';
setz('heute',kopf('Was ist heute los im Ostalbkreis?',`Veranstaltungen heute in Aalen, Ellwangen, Heubach, Lorch und ${orte.length-4} weiteren Orten auf der Ostalb. Mit Uhrzeit, Ort und Link, jeden Tag aktuell.`,'/veranstaltungen/heute','Heute')
  +`<h1>Heute auf der Ostalb</h1><p class="vor">${lang(heute)}: Das steht in den Kalendern von ${orte.length} Städten und Gemeinden.</p>${wahl('heute')}
<div class="tage">${H.length?liste(H,true):leer}</div>
<section><h2>Morgen</h2><div class="tage" style="margin-top:0">${liste(inZeit(plus(heute,1),plus(heute,1)).filter(x=>!istLang(x)),true,plus(heute,1),30,'h3')||leer}</div></section>
${ortsliste(orte,'Nach Ort')}
${app}
`+fuss);
setz('wochenende',kopf('Veranstaltungen am Wochenende im Ostalbkreis',`Was ist am Wochenende los auf der Ostalb? Alle Termine ${fr===so?'am':'vom'} ${weText.replace('Sonntag, ','')} aus ${orte.length} Orten, von Aalen bis Lorch. Mit Uhrzeit, Ort und Link.`,'/veranstaltungen/wochenende','Wochenende')
  +`<h1>Am Wochenende auf der Ostalb</h1><p class="vor">${weText}: Das steht in den Kalendern von ${orte.length} Städten und Gemeinden.</p>${wahl('wochenende')}
<div class="tage">${WE.length?liste(WE,true,fr,90):leer}</div>
${wt===0||wt===6?`<section><h2>Nächstes Wochenende</h2><div class="tage" style="margin-top:0">${liste(inZeit(plus(so,5),plus(so,7)).filter(x=>!istLang(x)),true,plus(so,5),60,'h3')||leer}</div></section>`:''}
${ortsliste(orte,'Nach Ort')}
${app}
`+fuss);
setz('index',kopf('Veranstaltungen im Ostalbkreis: alle Termine nach Ort',`${A.length} Veranstaltungen aus ${orte.length} Städten und Gemeinden im Ostalbkreis: Feste, Konzerte, Märkte, Theater, Führungen. Heute, am Wochenende oder nach Ort.`,'/veranstaltungen/')
  +`<h1>Veranstaltungen im Ostalbkreis</h1><p class="vor">${A.length} Termine aus den Kalendern von ${orte.length} Städten und Gemeinden. Wähle deinen Ort oder sieh, was in den nächsten Tagen los ist.</p>${wahl('')}
${ortsliste(orte,'Nach Ort')}
<section><h2>Die nächsten Tage</h2><div class="tage" style="margin-top:0">${liste(inZeit(heute,plus(heute,10)).filter(x=>!istLang(x)),true,heute,70,'h3')}</div></section>
${app}
`+fuss);
if(orte.length<8||A.length<80){console.error(`Zu wenig Termine (${A.length} aus ${orte.length} Orten), Seiten bleiben unverändert`);process.exit(0);}
fs.mkdirSync(new URL('veranstaltungen/',W),{recursive:true});
// Ort ohne Termine: Seite bleibt erreichbar, statt ins Leere zu führen
for(const o of Object.keys(ORTE)){const u=ORTE[o][0];if(!aus[u]&&fs.existsSync(new URL(`veranstaltungen/${u}.html`,W)))setz(u,kopf(`Veranstaltungen in ${o}`,`Veranstaltungen in ${o} und Umgebung.`,'/veranstaltungen/'+u,o)+`<h1>Veranstaltungen in ${o}</h1><p class="vor">Im Kalender steht gerade nichts. Neue Termine erscheinen hier von selbst.</p>${ortsliste(orte,'Veranstaltungen in anderen Orten')}${app}`+fuss);}
for(const[p,h]of Object.entries(aus))fs.writeFileSync(new URL(`veranstaltungen/${p}.html`,W),h);
const alt=lies('sitemap.xml').split('\n').filter(l=>!l.includes('/veranstaltungen/')),neu=['',...Object.keys(aus).filter(p=>p!=='index').sort()].map(p=>`<url><loc>${X}/veranstaltungen/${p}</loc><lastmod>${ORTE[Object.keys(ORTE).find(o=>ORTE[o][0]===p)]?D.updated:heute}</lastmod></url>`);
alt.splice(alt.findIndex(l=>l.includes('</urlset>')),0,...neu);fs.writeFileSync(new URL('sitemap.xml',W),alt.join('\n'));
console.log(heute,Object.keys(aus).length+' Seiten',A.length+' Termine','heute '+H.length,'Wochenende '+fr+' bis '+so+' '+WE.length);
