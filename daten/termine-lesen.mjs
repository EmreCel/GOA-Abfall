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
    const w=c=>txt(e.querySelector('.list_icon_'+c)).replace(/^(Datum|Uhrzeit|Veranstalter|Ort|Veranstaltungsort)\s*/,''),d=datum(w('calendar'));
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
    const z=txt(e.querySelector('.zmitem__time'))||txt(e),d=datum(z),a=e.querySelector('h3 a')||e.querySelector('a.titel')||e.querySelector('a[href]');
    const orte=[...e.querySelectorAll('.location')].map(x=>txt(x).replace(/^Veranstaltungsort:?\s*/,'')).filter(Boolean);
    return d.length&&a?eintrag(txt(a),d,uhrzeit(txt(e.querySelector('.dtTimeInfo'))||z.replace(/\d{1,2}\.\d{1,2}\.\d{4}/g,'')),orte[0]||'',txt(e.querySelector('.zmitem__kat')),new URL(a.getAttribute('href').split('?')[0],basis).href):null;
  }).filter(Boolean);
}
export function weiterZm(D,basis,n){const a=[...D.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')).find(h=>h.includes('/page'+n+'/'));return a?new URL(a.replace(/&amp;/g,'&'),basis).href:null;}
export function liesGmuend(D,basis){
  return[...D.querySelectorAll('.event.layout_list')].map(e=>{
    const z=txt(e.querySelector('.date')),d=datum(z),h=e.querySelector('h3'),a=h&&h.querySelector('a[href]'),s=h&&(h.querySelector('.show-tablet-up')||h),b=txt(e.querySelector('.teaser')),u=a&&new URL(a.getAttribute('href'),'https://www.schwaebisch-gmuend.de/').href;
    return d.length?eintrag(txt(s),d,uhrzeit(z.replace(/\d{1,2}\.\s*\S+\s*\d{4}/g,'')),/^(in|im|auf|am|an)\s/i.test(b)&&b.length<60?b.replace(/^(in der|in dem|im|auf dem|auf der|am|an der|in)\s+/i,''):'',txt(e.querySelector('.category')),u&&u.includes('schwaebisch-gmuend.de')?u:basis):null;
  }).filter(Boolean);
}
export function weiterGmuend(D,basis,n){const a=[...D.querySelectorAll('.pagination a[href]')].map(a=>a.getAttribute('href')).find(h=>new RegExp('page_\\w+='+n+'$').test(h));return a?new URL(a,'https://www.schwaebisch-gmuend.de/').href:null;}

const INTERN=/(mitglieder|haupt|general|jahreshaupt|vereins)versammlung|\bJHV\b|gemeinderat|ausschuss|ortschaftsrat|sitzung|sirenen|altpapier|papiersammlung|altmetall|christbaumsamml|abfuhr|sprechstunde|sprechtag|öffnungszeit|geschlossen|abgesagt|entfällt|(weihnachts|jahres)(feier|abschluss)|vorstands|\bgremi|ferienbeginn|ferienende|müll/i;
export function rubrik(t,k){
  const s=(t+' '+k).toLowerCase();
  if(/ausstellung|museum|galerie|vernissage/.test(s))return'ausstellung';
  if(/konzert|musik|chor\b|gesang|band\b|guggen|orchester|gala|orgel|singen|jazz|rock/.test(s))return'musik';
  if(/markt|flohm|basar|börse|messe\b(?!.*kirche)/.test(s)&&!/marktplatz/.test(s))return'markt';
  if(/theater|kabarett|comedy|lesung|kino|film|vortrag|literatur|bühne|musical|führung|kultur/.test(s))return'kultur';
  if(/fest\b|fasnet|fasching|umzug|party|ball\b|feier|hock|maibaum|silvester|narren|geselligkeit|brunnen/.test(s))return'fest';
  if(/kinder|familie|jugend|spiel(e|n)/.test(s))return'familie';
  if(/sport|turnier|cup\b|lauf\b|wander|ski|schieß|meisterschaft|radtour|yoga/.test(s))return'sport';
  return'mehr';
}
export function aufraeumen(liste,heute,ende){
  const da=new Set(),o=[];
  for(const x of liste){
    if(!x.t||x.t.length<3||!x.von||x.bis<heute||x.von>ende||INTERN.test(x.t+' '+x.k))continue;
    const s=(x.t+x.von+x.z).toLowerCase().replace(/[^a-z0-9äöüß]/g,'');if(da.has(s))continue;da.add(s);
    o.push({t:x.t.slice(0,140),von:x.von,...(x.bis!==x.von&&{bis:x.bis}),...(x.z&&{z:x.z}),...(x.o&&{o:x.o.slice(0,80)}),g:x.g,k:rubrik(x.t,x.k),u:x.u});
  }
  return o.sort((a,b)=>a.von.localeCompare(b.von)||(a.z||'99').localeCompare(b.z||'99')||a.t.localeCompare(b.t,'de'));
}
