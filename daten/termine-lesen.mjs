// Lesefunktionen für die Veranstaltungskalender der Städte und Gemeinden.
// Übernommen werden nur Titel, Datum, Uhrzeit, Ort, Rubrik und der Link zum Original.
const txt=e=>e?(e.textContent||'').replace(/\u00ad/g,'').replace(/\s+/g,' ').trim():'';
const MON={jan:1,feb:2,'mär':3,mar:3,apr:4,mai:5,jun:6,jul:7,aug:8,sep:9,okt:10,nov:11,dez:12};
const p2=n=>String(n).padStart(2,'0');
export function datum(s){
  const o=[];
  for(const m of s.matchAll(/(\d{1,2})\.\s*(?:(\d{1,2})\.|([A-Za-zä]{3})[a-zä]*\.?)\s*(\d{4})/g)){const mo=m[2]?+m[2]:MON[m[3].toLowerCase()];if(mo)o.push(`${m[4]}-${p2(mo)}-${p2(m[1])}`);}
  return o;
}
export function uhrzeit(s){const m=s.match(/(?:^|[^\d.])(\d{1,2})[:.](\d{2})(?!\s*\.?\d{4})(?:\s*(?:Uhr|h)|\b)/);return m&&+m[1]<24&&+m[2]<60?`${p2(m[1])}:${m[2]}`:'';}
const eintrag=(t,d,z,o,k,u)=>({t,von:d[0],bis:d[1]&&d[1]>d[0]?d[1]:d[0],z:z==='00:00'||z==='00:01'?'':z,o,k,u});
// TYPO3-Kalender in zwei Fassungen (Mögglingen, Ellwangen, Westhausen … und Waldstetten, Neuler …)
export function liesHw(D,basis){
  const o=[];
  for(const e of D.querySelectorAll('.hw_fe__record')){
    const wert=c=>txt([...e.querySelectorAll('.hw_record__value')].find(x=>x.querySelector(c))?.querySelector('.hw_record__value__text')),a=e.querySelector('a.hw_record__more__show')||e.querySelector('a[href]'),d=datum(txt(e.querySelector('.hw_record__date')));
    if(d.length)o.push(eintrag(txt(e.querySelector('.hw_record__title')||e.querySelector('h3')),d,uhrzeit(wert('.fa-clock')),wert('.fa-location-dot'),[...e.querySelectorAll('.hw_tag')].map(txt).join(' '),a?new URL(a.getAttribute('href'),basis).href:basis));
  }
  for(const e of D.querySelectorAll('.record.record_list')){
    const mit=c=>[...e.querySelectorAll('.list_with_icon')].find(x=>x.querySelector(c))?.querySelector('.icon_text'),ersatz={calendar:'.fa-calendar-alt',clock:'.fa-clock',map_marker:'.fa-map-marker'},w=c=>txt(e.querySelector('.list_icon_'+c)||mit(ersatz[c])).replace(/^(Datum|Uhrzeit|Veranstalter|Ort|Veranstaltungsort)\s*/,''),d=datum(w('calendar'));
    if(d.length)o.push(eintrag(txt(e.querySelector('.titel')||e.querySelector('h3')),d,uhrzeit(w('clock')),w('map_marker'),[...e.querySelectorAll('.category')].map(txt).join(' '),basis));
  }
  return o;
}
export function weiterHw(D,basis,n){
  const a=[...D.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')).find(h=>h.includes('/seite-'+n+'/')||new RegExp('currentPage(%5D|\\])=' +n+'(&|$)').test(h));
  return a?new URL(a.replace(/&amp;/g,'&'),basis).href:null;
}
// Heubach, Lorch, Bopfingen
export function liesZm(D,basis){
  return[...D.querySelectorAll('.zmitem')].map(e=>{
    const z=txt(e.querySelector('.zmitem__time'))||txt(e),d=datum(z),a=e.querySelector('h3 a')||e.querySelector('a.titel')||e.querySelector('a.details')||e.querySelector('a[href]'),titel=txt(e.querySelector('.titel')||e.querySelector('h3')||a);
    const feld=[...e.querySelectorAll('.label')].find(x=>/ort/i.test(txt(x))),orte=[...e.querySelectorAll('.location'),...(feld&&feld.nextElementSibling?[feld.nextElementSibling]:[])].map(x=>txt(x).replace(/^Veranstaltungsort:?\s*/,'')).filter(Boolean);
    return d.length&&a?eintrag(titel,d,uhrzeit(' '+txt(e.querySelector('.dtTimeInfo'))+' ')||uhrzeit((z.replace(/\d{1,2}\.\d{1,2}\.\d{4}/g,''))),orte[0]||'',txt(e.querySelector('.zmitem__kat')),new URL(a.getAttribute('href').split('?')[0],basis).href):null;
  }).filter(Boolean);
}
export function weiterZm(D,basis,n){const a=[...D.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')).find(h=>h.includes('/page'+n+'/'));return a?new URL(a.replace(/&amp;/g,'&'),basis).href:null;}
const INTERN=/(mitglieder|haupt|generals?|jahreshaupt|vereins|jagd|vertreter|delegierten)versammlung|\bJHV\b|gemeinderat|ausschuss|ortschaftsrat|sitzung|sirenen|altpapier|papiersammlung|altmetall|(christ|weihnachts)baum-?\s?samm|abfuhr|sprechstunde|sprechtag|öffnungszeit|geschlossen|abgesagt|entfällt|(weihnachts|jahres)(feier|abschluss)|vorstands|\bgremi|ferienbeginn|ferienende|müll|helfer(essen|fest)|ehrungsabend|kameradschaftsabend|gruppenstunde|konfi|kommunion|firmung|schulanmeldung|schulung\b|hausaufgaben|jahresauftakt|probe(n|abend)?\b|training\b(?<!gedächtnistraining)|^mehr\b/i;
export function rubrik(t,k){
  const s=(t+' '+k).toLowerCase(),n=t.toLowerCase();
  if(/ausstellung|galerie|vernissage|malerei|lichtkunst|museum(?!sgalerie)(?=.*(geöffnet|ausstellung))/.test(n)||/ausstellung/.test(k.toLowerCase())&&!/führung|vortrag|workshop/.test(n))return'ausstellung';
  if(/gottesdienst|(\s|en|er)messe\b|andacht|gebet|sternsing|emmaus|kreuzweg|palm|anbetung|wallfahrt|reitermesse|ökum|kirchgang/.test(n)&&!/konzert/.test(n))return'kirche';
  if(/konzert|musik|musikanten|chor\b|gesang|band\b|guggen|orchester|orgel|sing|jazz|rock\b|tanzcafé|liederspiel|kubaa stage/.test(n))return'musik';
  if(/markt\b|flohm|basar|börse|hochzeitsträume/.test(n)&&!/marktplatz/.test(n))return'markt';
  if(/theater|kabarett|comedy|lesung|kino|film|vortrag|literatur|bühne|musical|führung|slam|dinner|schwanensee|quijote|geschichte|caveman|sydow|klüpfel|schubart|scherz/.test(n))return'kultur';
  if(/turnier|cup\b|lauf\b|wander|ski|schieß|meisterschaft|radtour|yoga|heimkampf|heimspiel|\bgegen\b|kegeln|eispark|eisstock|fliegen|bezirksh|hallenrunde/.test(n))return/binokel|spieleabend/.test(n)?'fest':'sport';
  if(/kinder|familie|zwerge|jugend|spielenachmittag|märchen|lego/.test(n))return'familie';
  if(/fest\b|fasnet|fasching|umzug|party|ball\b|feier|hock\b|maibaum|silvester|narren|brunnen|kappenabend|kehraus|empfang|offenen tür|glühwein|glühn|winterhütte|masken|binokel|schmei(ß|ss) den|weihnachtsbaumwerfen|baum werfen|unterhaltung/.test(n))return'fest';
  if(/caf[eé]|brunch|frühstück|mittagstisch|kuttel|essen\b|kaffee|vesper|senioren|treff\b|begegnung/.test(n))return'essen';
  if(/musik|konzert/i.test(k))return'musik';if(/sport/i.test(k))return'sport';if(/kinder|familie/i.test(k))return'familie';if(/theater|kabarett|bühne|kunst|literatur|film|führung|vortr/i.test(k))return'kultur';if(/fest|feier|gesellig/i.test(k))return'fest';
  return'mehr';
}
// Dieselbe Ausstellung an vielen Öffnungstagen wird ein Eintrag mit Zeitraum, andere Serien zeigen höchstens vier Termine.
function serien(liste){
  const g=new Map();for(const x of liste){const s=x.t+'|'+x.g;g.set(s,[...(g.get(s)||[]),x]);}
  return[...g.values()].flatMap(a=>{a.sort((x,y)=>x.von.localeCompare(y.von));return a.length>2&&a[0].k==='ausstellung'?[{...a[0],bis:a[a.length-1].bis||a[a.length-1].von,z:undefined}]:a.slice(0,4);});
}
export function aufraeumen(liste,heute,ende){
  const da=new Set(),o=[];
  for(const x of liste){
    if(!x.t||x.t.length<3||!x.von||x.bis<heute||x.von>ende||INTERN.test(x.t+' '+x.k))continue;
    const s=(x.t+x.von+x.z).toLowerCase().replace(/[^a-z0-9äöüß]/g,'');if(da.has(s))continue;da.add(s);
    o.push({t:x.t.slice(0,140),von:x.von,...(x.bis!==x.von&&{bis:x.bis}),...(x.z&&{z:x.z}),...(x.o&&{o:x.o.slice(0,80)}),g:x.g,k:rubrik(x.t,x.k),u:x.u});
  }
  return serien(o).map(x=>{const y={...x};if(!y.z)delete y.z;return y;}).sort((a,b)=>a.von.localeCompare(b.von)||(a.z||'99').localeCompare(b.z||'99')||a.t.localeCompare(b.t,'de'));
}
