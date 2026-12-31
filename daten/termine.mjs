// Holt einmal pro Woche die Veranstaltungen aus den öffentlichen Kalendern der
// Städte und Gemeinden. Hält die Wartezeiten aus deren robots.txt ein.
// Schwäbisch Gmünd lehnt automatische Abrufe ab und fehlt deshalb, bis die Stadt zustimmt.
// Antwortet eine Seite nicht, bleiben deren bisherige Einträge stehen.
import fs from 'node:fs';
import{parseHTML}from'linkedom';
import rrule from'rrule';
import{liesHw,weiterHw,liesZm,weiterZm,uhrzeit,aufraeumen}from'./termine-lesen.mjs';
const HW=[
  ['Abtsgmünd','https://www.abtsgmuend.de/erholung-kultur/veranstaltungen-veranstaltungsorte/veranstaltungskalender/seite-1/suche-none'],
  ['Böbingen an der Rems','https://www.boebingen.de/gemeinde/freizeit-kultur/veranstaltungskalender/seite-1/suche-none'],
  ['Durlangen','https://www.durlangen.de/freizeit-gaeste/veranstaltungskalender/seite-1/suche-none'],
  ['Ellwangen','https://www.ellwangen.de/buerger/leben-gesellschaft/veranstaltungen/seite-1/suche-none'],
  ['Göggingen','https://www.gemeinde-goeggingen.de/freizeit-kultur/veranstaltungen'],
  ['Iggingen','https://www.iggingen.de/freizeit-kultur/veranstaltungskalender'],
  ['Jagstzell','https://www.jagstzell.de/freizeit-gaeste/veranstaltungen/veranstaltungskalender'],
  ['Kirchheim am Ries','https://www.kirchheim-am-ries.de/freizeit-erlebnis/veranstaltungen/seite-1/suche-none'],
  ['Mögglingen','https://www.moegglingen.de/freizeit-kultur/veranstaltungen/seite-1/suche-none'],
  ['Neuler','https://www.neuler.de/freizeit-kultur/veranstaltungen'],
  ['Rainau','https://www.rainau.de/leben-in-rainau/veranstaltungen/veranstaltungskalender'],
  ['Tannhausen','https://www.tannhausen.de/besucher-in-tannhausen/veranstaltungen/seite-1/suche-none'],
  ['Waldstetten','https://www.waldstetten.de/freizeit-tourismus/veranstaltungen'],
  ['Westhausen','https://www.westhausen.de/freizeit-erlebnis/wo-ist-was-los-events-termine/seite-1/suche-none'],
  ['Wört','https://www.gemeinde-woert.de/freizeit-erlebnis/veranstaltungskalender/seite-1/suche-none']];
const ZM=[
  ['Bopfingen','https://www.bopfingen.de/site/Bopfingen-2021/node/18819435'],
  ['Heubach','https://www.heubach.de/start/freizeit_tourismus/veranstaltungen.html'],
  ['Lorch','https://www.stadt-lorch.de/site/Lorch-Stadt-2022/node/19601341']];
export const GEMELDET=[
  {t:'Rock Night mit Button Rouge und Neozoon, Eintritt frei',von:'2027-01-16',bis:'2027-01-16',z:'20:30',o:'180er, Braitestraße 1',g:'Aalen',k:'Musik',u:'https://www.instagram.com/das_180er/'}];
const KOPF={'User-Agent':'OstalbApp (https://ostalbapp.de, info@ec-syncora.de)','Accept-Language':'de'};
const warte=s=>new Promise(r=>setTimeout(r,s*1000)),tag=n=>new Date(Date.now()+n*864e5).toLocaleDateString('sv',{timeZone:'Europe/Berlin'});
const heute=tag(0),ende=tag(100),bald=tag(16);
async function hole(u,mehr={}){const r=await fetch(u,{headers:{...KOPF,...mehr},signal:AbortSignal.timeout(30000)});if(!r.ok)throw new Error(r.status+' '+u);return r;}
async function seite(u){return parseHTML(await(await hole(u)).text()).document;}
async function blaettern(u,lies,weiter,pause,max){
  const o=[],kekse={};let n=1,gesehen='',nochmal=0,vorher='';
  while(u&&n<=max){
    // Sitzung beibehalten, sonst zeigen manche Kalender beim Blättern wieder Seite 1
    const r=await hole(u,Object.keys(kekse).length?{Cookie:Object.entries(kekse).map(k=>k.join('=')).join('; '),Referer:vorher}:{});
    for(const c of r.headers.getSetCookie?.()||[]){const m=c.match(/^([^=;]+)=([^;]*)/);if(m)kekse[m[1]]=m[2];}
    const D=parseHTML(await r.text()).document,a=lies(D,u),s=JSON.stringify(a.map(x=>[x.t,x.von]));
    if(s===gesehen){if(nochmal++)break;await warte(pause);continue;}
    gesehen=s;o.push(...a);n++;if(!a.length||a[a.length-1].von>ende)break;
    const w=weiter(D,u,n);if(!w||w===u)break;vorher=u;u=w;await warte(pause);
  }
  if(!o.length)throw new Error('keine Einträge gefunden: '+u);
  console.log('  ',new URL(u).hostname,n-1,'Seiten bis',o[o.length-1].von);return o;
}
async function aalen(){
  const b='https://www.aalen.de/assets/mandator/aalen/js/events.json',d=Object.values(await(await hole(b)).json()),o=[];
  for(const e of d){
    if(e.status!=='published'||!e.title)continue;const u=String(e.url||'').startsWith('https://www.aalen')?e.url:'https://www.aalen.de/kalender.124011.25.htm',z=e.timeValid?e.timeStart:'';
    const basis={t:e.title.replace(/\u00ad/g,''),z,o:e.location||'',k:e.category?.title||'',u},m=String(e.rule).match(/DTSTART[^:]*:(\d{4})(\d\d)(\d\d)/);if(!m)continue;
    const start=`${m[1]}-${m[2]}-${m[3]}`,bis=String(e.rule).match(/UNTIL=(\d{4})(\d\d)(\d\d)/);
    if(/FREQ=DAILY/.test(e.rule)&&/INTERVAL=1(;|$)/.test(e.rule)&&bis){o.push({...basis,von:start,bis:`${bis[1]}-${bis[2]}-${bis[3]}`});continue;}
    try{for(const x of rrule.rrulestr(e.rule).between(new Date(heute+'T00:00:00Z'),new Date(ende+'T23:59:59Z'),true).slice(0,14)){const k=x.toISOString().slice(0,10);if(!(e.exdates||[]).some(y=>String(y).replace(/-/g,'').includes(k.replace(/-/g,''))))o.push({...basis,von:k,bis:k});}}catch(x){o.push({...basis,von:start,bis:start});}
  }
  return o;
}
const DATEI='daten/termine.json';let alt={items:[]};try{alt=JSON.parse(fs.readFileSync(DATEI,'utf8'));}catch(e){}
const zeiten=new Map(alt.items.filter(x=>x.z).map(x=>[x.u+x.von,x.z]));
async function mitZeiten(liste){ // die neue Kalenderfassung nennt die Uhrzeit nur auf der Einzelseite
  for(const x of liste){
    if(x.z||x.von<heute||x.von>bald||!/termin-\d+$/.test(x.u))continue;
    if(zeiten.has(x.u+x.von)){x.z=zeiten.get(x.u+x.von);continue;}
    await warte(2);try{const D=await seite(x.u),t=(D.querySelector('.hw_fe__record,.hwveranstaltung__record,main')||D.body).textContent.replace(/\s+/g,' '),m=t.match(/Uhrzeit\s*(\d{1,2}[:.]\d{2})/);if(m)x.z=uhrzeit(' '+m[1]+' Uhr');}catch(e){}
  }
  return liste;
}
const auftraege=[['Aalen',aalen],...HW.map(([g,u])=>[g,async()=>mitZeiten(await blaettern(u,liesHw,weiterHw,3,12))]),...ZM.map(([g,u])=>[g,()=>blaettern(u,liesZm,weiterZm,30,8)])];
const erg=await Promise.all(auftraege.map(async([g,f])=>{
  try{const a=await f();console.log(g,a.length);return a.map(x=>({...x,g}));}
  catch(e){console.error('Übernommen vom letzten Mal:',g,e.message);return alt.items.filter(x=>x.g===g).map(x=>({bis:x.von,z:'',o:'',...x}));}
}));
// Von Veranstaltern per E-Mail gemeldet. Vergangene Termine fallen von selbst heraus.
const items=aufraeumen([...erg.flat(),...GEMELDET],heute,ende);
if(items.length<40||items.length<alt.items.length*.4)throw new Error('auffällig wenige Veranstaltungen: '+items.length);
fs.writeFileSync(DATEI,JSON.stringify({updated:heute,orte:[...new Set(items.map(x=>x.g))].sort((a,b)=>a.localeCompare(b,'de')),items}));
console.log('gesamt',items.length);
