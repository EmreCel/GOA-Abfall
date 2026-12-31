// Holt einmal pro Woche Supermärkte, Teilorte und das Ortsverzeichnis (OpenStreetMap, ODbL) und Ladestationen
// (Ladesäulenregister der Bundesnetzagentur, CC BY 4.0) für den Ostalbkreis.
// Läuft als GitHub Action. Kommt zu wenig an, bleibt die alte Datei stehen.
import fs from 'node:fs';
import {verzeichnis,ABFRAGE} from './verzeichnis.mjs';

export function csvZeile(l){
  const o=[];let s='',q=false;
  for(let i=0;i<l.length;i++){const c=l[i];if(q){if(c==='"'){if(l[i+1]==='"'){s+='"';i++;}else q=false;}else s+=c;}else if(c==='"')q=true;else if(c===';'){o.push(s);s='';}else s+=c;}
  o.push(s);return o;
}
const kurz=n=>n.replace(/^GEO Gesellschaft.*/,'GEO Ostalb').replace(/\s*\(Einzelunternehmen\)/,'').replace(/\s+(GmbH|GMBH|gGmbH|AG|mbH|UG|KG|OHG|SE)\b.*$/,'').trim();
// Eine Station = ein Betreiber an einem Ort, auch wenn das Register jede Säule einzeln führt.
export function ladestationen(text){
  const zahl=x=>parseFloat(String(x||'').replace(',','.')),str=x=>x.toLowerCase().replace(/stra(ß|ss)e/g,'str.').replace(/\s/g,''),orte=[];
  for(const l of text.split(/\r?\n/)){
    if(!l.includes('Landkreis Ostalbkreis'))continue;
    const f=csvZeile(l);if(f[13]!=='Landkreis Ostalbkreis'||f[3]!=='In Betrieb')continue;
    const lat=zahl(f[15]),lng=zahl(f[16]);if(!lat||!lng)continue;
    const n=kurz(f[2]||f[1]),s=(f[8]+' '+(f[9]==='0'?'':f[9])).trim(),o=f[12].trim();
    let e=orte.find(x=>x.n===n&&x.o===o&&(str(x.s)===str(s)||(Math.abs(x.lat-lat)<.0005&&Math.abs(x.lng-lng)<.0007)));
    if(!e)orte.push(e={n,s,o,lat:+lat.toFixed(5),lng:+lng.toFixed(5),p:0,kw:0,t:[],h:0});
    e.p+=parseInt(f[5],10)||0;if(f[20]==='247')e.h=1;
    let kw=0;for(let i=24;i<f.length;i+=4)for(const x of f[i].split(/[;/]/))kw=Math.max(kw,zahl(x)||0); // stärkster einzelner Ladepunkt
    e.kw=Math.max(e.kw,kw||zahl(f[6])||0);
    for(let i=23;i<f.length;i+=4)for(const x of f[i].split(';')){const t=/CCS|Combo/i.test(x)?'CCS':/CHAdeMO/i.test(x)?'CHAdeMO':/Typ ?2/i.test(x)?'Typ 2':/Schuko/i.test(x)?'Schuko':'';if(t&&!e.t.includes(t))e.t.push(t);}
  }
  return orte.sort((a,b)=>a.o.localeCompare(b.o,'de')||a.s.localeCompare(b.s,'de'));
}
const NAMEN={'aldi süd':'ALDI Süd','aldi':'ALDI Süd','edeka':'EDEKA','lidl':'Lidl','norma':'NORMA','penny':'PENNY','rewe':'REWE','netto marken-discount':'Netto','nah und gut':'nah & gut'};
// Von Nutzern gemeldet: gibt es nicht mehr, steht aber noch in OpenStreetMap (Gemeinde|Name)
const GESCHLOSSEN=new Set(['Abtsgmünd|nah & gut','Wört|nah & gut']);
// Von Nutzern gemeldet und auf der Seite des Markts geprüft: fehlt (noch) in OpenStreetMap
const MARKT_DAZU=[{name:'Netto',type:'supermarket',city:'Ellwangen (Jagst)',street:'Breiter Weg 8',lat:48.96416,lon:10.26406,hours:'Mo-Sa 07:00-21:00; PH off',phone:''}];
// Overpass liefert je Gemeinde erst die Gemeinde, danach ihre Märkte.
export function supermaerkte(elemente){
  let ort='';const da=new Set(),o=[];
  for(const e of elemente){
    const t=e.tags||{};if(t.boundary){ort=t.name;continue;}
    const c=e.center||e,id=e.type+e.id,n=(t.name||t.brand||'').trim();
    if(!n||!c.lat||da.has(id)||/^(Bertie Goods|Bäckerei|Reformhaus)/.test(n))continue;da.add(id);
    if(GESCHLOSSEN.has(ort+'|'+(NAMEN[n.toLowerCase()]||n)))continue;
    // Supermärkte haben in Baden-Württemberg an Feiertagen zu, auch wenn das im Eintrag fehlt
    let h=t.opening_hours||'';if(h&&!/PH|24\/7/.test(h))h=h.replace(/;\s*$/,'')+'; PH off';
    o.push({name:NAMEN[n.toLowerCase()]||n,type:'supermarket',city:ort,street:((t['addr:street']||'')+' '+(t['addr:housenumber']||'')).trim(),lat:+c.lat.toFixed(5),lon:+c.lon.toFixed(5),hours:h,phone:t.phone||t['contact:phone']||''});
  }
  // Steht der Markt inzwischen in OpenStreetMap (gleicher Name, näher als etwa 300 m), gilt der Eintrag von dort
  for(const x of MARKT_DAZU)if(!o.some(y=>y.name===x.name&&Math.hypot((y.lat-x.lat)*111.2,(y.lon-x.lon)*73.2)<.3))o.push({...x});
  return o.sort((a,b)=>a.city.localeCompare(b.city,'de')||a.name.localeCompare(b.name,'de'));
}
const KOPF={'User-Agent':'OstalbApp (https://ostalbapp.de, info@ec-syncora.de)'};
function schreiben(datei,items,min){
  if(items.length<min)throw new Error(`${datei}: nur ${items.length} Einträge`);
  let alt=null;try{alt=JSON.parse(fs.readFileSync(datei,'utf8'));}catch(e){}
  if(alt&&items.length<alt.items.length*.7)throw new Error(`${datei}: auffällig weniger als vorher`);
  fs.writeFileSync(datei,JSON.stringify({updated:new Date().toISOString().slice(0,10),items}));console.log(datei,items.length);
}
// Teilorte und Weiler je Gemeinde: [Gemeinde, Name, Breite, Länge, 1 = größerer Ort]
export function teilorte(elemente){
  let g='';const o=[],da=new Set();
  for(const e of elemente){
    const t=e.tags||{};if(t.boundary){g=t.name.replace(/ \(.*| an der .*| am .*/,'');continue;}
    const n=(t.name||'').replace(/ \(.*/,'').trim(),k=g+'|'+n;if(!g||!n||da.has(k))continue;da.add(k);
    o.push([g,n,+e.lat.toFixed(3),+e.lon.toFixed(3),/^(town|suburb|quarter|village)$/.test(t.place)?1:0]);
  }
  return o.sort((a,b)=>a[0].localeCompare(b[0],'de')||b[4]-a[4]||a[1].localeCompare(b[1],'de'));
}
const START=Date.now();
async function overpass(q,fertig){
  let letzter;
  // Die Server sind nachts oft kurz überlastet (504): bis zu drei Runden, solange der Lauf unter 8 Minuten ist
  for(const pause of[0,30,90]){if(pause){if(Date.now()-START>48e4)break;await new Promise(r=>setTimeout(r,pause*1e3));}
  for(const h of['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']){
    try{const r=await fetch(h,{method:'POST',signal:AbortSignal.timeout(9e4),headers:{...KOPF,'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(q)});if(!r.ok)throw new Error(h+' '+r.status);return fertig((await r.json()).elements);}catch(e){letzter=e;}
  }}
  throw letzter;
}
const KREIS='[out:json][timeout:120];area["name"="Ostalbkreis"]["admin_level"="6"]->.a;rel(area.a)["boundary"="administrative"]["admin_level"="8"];foreach->.g(.g out tags;.g map_to_area->.x;';
const orte=()=>overpass(KREIS+'node["place"~"^(town|suburb|quarter|village|hamlet|neighbourhood)$"](area.x);out;);',e=>schreiben('daten/orte.json',teilorte(e),500));
const orteVerzeichnis=()=>overpass(KREIS+ABFRAGE+');',e=>schreiben('daten/verzeichnis.json',verzeichnis(e,JSON.parse(fs.readFileSync('daten/orte.json','utf8')).items),1200));
async function maerkte(){
  return overpass(KREIS+'nwr["shop"="supermarket"](area.a)(area.x);out center tags;);',e=>schreiben('daten/maerkte.json',supermaerkte(e),60));
}
// Restaurants, Cafés, Imbisse und Kneipen. Feldnamen wie früher beim Worker ostalb-gastro.
export function gastro(elemente){
  const o=[],da=new Set();
  for(const e of elemente){
    const t=e.tags||{},c=e.center||e,id=e.type+'/'+e.id;if(!t.name||typeof c.lat!=='number'||da.has(id))continue;da.add(id);
    const x={id,name:t.name,type:t.amenity,lat:+c.lat.toFixed(6),lon:+c.lon.toFixed(6)};
    const f={cuisine:t.cuisine,hours:t.opening_hours,phone:t.phone||t['contact:phone'],website:t.website||t['contact:website'],addr:[t['addr:street'],t['addr:housenumber']].filter(Boolean).join(' '),city:t['addr:city'],zip:t['addr:postcode']};
    for(const k in f)if(f[k])x[k]=f[k];
    o.push(x);
  }
  return o;
}
const essen=()=>overpass('[out:json][timeout:120];area["name"="Ostalbkreis"]["admin_level"="6"]->.a;nwr["amenity"~"^(restaurant|cafe|fast_food|biergarten|pub|bar|ice_cream)$"](area.a);out center;',e=>schreiben('daten/gastro.json',gastro(e),400));
async function ladenEinmal(){
  const s='https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/E-Mobilitaet/start.html';
  const h=await(await fetch(s,{headers:KOPF})).text(),m=h.match(/href="([^"]*Ladesaeulenregister[^"]*\.csv[^"]*)"/);if(!m)throw new Error('CSV-Link nicht gefunden');
  const r=await fetch(new URL(m[1].replace(/&amp;/g,'&'),s),{headers:KOPF});if(!r.ok)throw new Error('CSV '+r.status);
  schreiben('daten/laden.json',ladestationen(await r.text()),100);
}
// Die Seite der Bundesnetzagentur kommt manchmal ohne Download-Link an (29.12.2026): bis zu drei Versuche
export async function dreimal(tun,pausen=[0,30,90]){
  let letzter;for(const p of pausen){if(p)await new Promise(r=>setTimeout(r,p*1e3));try{return await tun();}catch(e){letzter=e;}}
  throw letzter;
}
const laden=()=>dreimal(ladenEinmal);
if(typeof process!=='undefined'&&process.argv[1]&&process.argv[1].endsWith('holen.mjs')){
  const e=(await Promise.allSettled([maerkte().finally(()=>orte()).finally(()=>orteVerzeichnis()).finally(()=>essen()),laden()])).filter(x=>x.status==='rejected');e.forEach(x=>console.error(x.reason));if(e.length)process.exitCode=1;
}
