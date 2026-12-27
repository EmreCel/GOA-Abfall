// Holt mehrmals täglich Baustellen und Sperrungen auf Bundes-, Landes- und
// Kreisstraßen (BEMaS, Land Baden-Württemberg) und auf der A7 (Autobahn GmbH)
// über MobiData BW, Datenlizenz Deutschland Namensnennung 2.0.
// Läuft als GitHub Action. Klappt der Abruf nicht, bleibt die alte Datei stehen.
import fs from 'node:fs';

const km=(a,b,c,d)=>Math.hypot((a-c)*111.2,(b-d)*73.2);
const TUNNEL=[[48.832,10.068,'Rombachtunnel'],[48.802,9.79,'Einhorn-Tunnel']];
function punkte(g){const o=[];(function lauf(a){Array.isArray(a[0])?a.forEach(lauf):o.push([a[1],a[0]]);})(g.coordinates);return o;}
// Die GeoJSON-Datei nennt oft nur "Bauphase". Was gebaut wird, steht in der ausführlichen Fassung.
export function arten(xml){
  const o={};
  for(const t of xml.split(/<(?:\w+:)?situation /).slice(1)){
    const id=(t.match(/^[^>]*id="(\d+)/)||[])[1],a=t.match(/<(?:\w+:)?value\b[^>]*>([^<]+)<(?:(?!generalPublicComment)[\s\S])*?roadworksType/);
    if(id&&a)o[id]=a[1].trim().replace('gefaehrdung','gefährdung');
  }
  return o;
}
export function baustellen(features,art,orte,jetzt){
  const gross=orte.filter(o=>o[4]),tag=864e5,roh=[];
  for(const f of features){
    if(!f.geometry)continue;
    const p=f.properties,nr=t=>(String(t).match(/\b([ABLK]) ?(\d+)/)||[]).slice(1).join(''),s=nr(p.description)||nr(p.street);if(!s)continue;
    const l=punkte(f.geometry),m=l[l.length>>1],nah=(liste)=>{let b=null,d=1e9;for(const o of liste)for(const x of l){const k=km(x[0],x[1],o[2],o[3]);if(k<d){d=k;b=o;}}return[b,d];};
    if(nah(orte)[1]>(s[0]==='A'?5:1.8))continue; // außerhalb des Ostalbkreises
    const von=Date.parse(p.starttime),bis=Date.parse(p.endtime);if(!(bis>jetzt)||!(von<bis))continue;
    const text=String(p.description||''),id=String(p.id).split('-')[0],tunnel=/tunnel/i.test(text)&&/wartung/i.test(text)?(TUNNEL.find(t=>km(t[0],t[1],m[0],m[1])<2)||[0,0,'Tunnel'])[2]:'';
    const a=tunnel?'Tunnelwartung':art[id]||text.replace(/^\s*[ABLK] ?\d+\s*/,'').replace(/ [\w-]*brücke.*| - .*/,'').replace(/^(Bauphase.*|-|null)$/,'').trim();
    // Hin- und Gegenrichtung stehen als getrennte Einträge in den Daten
    const r=p.direction==='BOTH_DIRECTIONS'?3:/-gegen/.test(p.id)?2:1;
    roh.push({s,o:nah(gross)[0],a,tunnel,zu:p.type==='ROAD_CLOSED'?r:0,von,bis,m});
  }
  const o=[];
  for(const x of roh.sort((a,b)=>a.von-b.von||a.bis-b.bis)){
    if(x.tunnel&&!x.zu)continue;
    const g=o.find(y=>y.s===x.s&&(x.tunnel?y.tunnel===x.tunnel:!y.tunnel&&y.o===x.o&&y.a===x.a&&x.von<=y.bis+2*tag));
    if(!g){o.push({...x,n:[[x.von,x.bis]]});continue;}
    g.zu|=x.zu;g.bis=Math.max(g.bis,x.bis);
    const z=g.n[g.n.length-1];if(x.von<=z[1]+6e4)z[1]=Math.max(z[1],x.bis);else g.n.push([x.von,x.bis]);
  }
  const iso=t=>new Date(t).toISOString().slice(0,16)+'Z';
  return o.map(x=>({s:x.s,o:x.tunnel?x.o[0]:x.o[1],g:x.o[0],a:x.tunnel?'':x.a,...(x.tunnel?{t:x.tunnel,n:x.n.map(z=>z.map(iso))}:{}),zu:x.zu===3||x.tunnel?2:x.zu?1:0,von:iso(x.von),bis:iso(x.bis),lat:+x.m[0].toFixed(4),lng:+x.m[1].toFixed(4)}));
}
async function los(){
  const B='https://api.mobidata-bw.de/',KOPF={'User-Agent':'OstalbApp (https://ostalbapp.de, info@ec-syncora.de)'};
  const hol=async u=>{const r=await fetch(B+u,{headers:KOPF});if(!r.ok)throw new Error(u.slice(0,60)+' '+r.status);return r;};
  const W='geoserver/MobiData-BW/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=MobiData-BW%3Aroadworks&maxFeatures=5000&outputFormat=application%2Fjson&CQL_FILTER='+encodeURIComponent("street='A7'");
  const[land,xml,a7]=await Promise.all([hol('datasets/traffic/roadworks/roadworks_geojson.json').then(r=>r.json()),hol('datasets/traffic/roadworks/roadworks_svzbw.datex2.xml').then(r=>r.text()),hol(W).then(r=>r.json())]);
  if(land.features.length<100)throw new Error('zu wenige Einträge: '+land.features.length);
  const orte=JSON.parse(fs.readFileSync('daten/orte.json','utf8')).items,D='daten/verkehr.json';
  const items=baustellen([...land.features,...a7.features],arten(xml),orte,Date.now());
  const heute=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
  let alt=null;try{alt=JSON.parse(fs.readFileSync(D,'utf8'));}catch(e){}
  if(alt&&alt.updated===heute&&JSON.stringify(alt.items)===JSON.stringify(items))return console.log('unverändert',items.length);
  fs.writeFileSync(D,JSON.stringify({updated:heute,items}));console.log(D,items.length);
}
if(typeof process!=='undefined'&&process.argv[1]&&process.argv[1].endsWith('verkehr.mjs'))los().catch(e=>{console.error(e);process.exitCode=1;});
