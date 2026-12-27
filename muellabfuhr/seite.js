// Müllseiten: Straße wählen, Termine sehen, in die App übernehmen. Keine Cookies, keine Anmeldung.
(()=>{
const W='https://goa-abfall.emre18celik.workers.dev',$=id=>document.getElementById(id),wahl=$('wahl');
const heute=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
document.querySelectorAll('[data-bis]').forEach(e=>{if(e.dataset.bis<heute())e.classList.add('weg-damit')});
document.querySelectorAll('table').forEach(t=>{if(t.querySelector('tr[data-bis]')&&!t.querySelector('tr[data-bis]:not(.weg-damit)')){t.hidden=true;const l=t.nextElementSibling;if(l&&l.classList.contains('leer'))l.hidden=false}});
const baum=$('christbaum');if(baum&&baum.dataset.ende<heute())baum.hidden=true;
if(!wahl)return;
const K=wahl.dataset.k,ORT=wahl.dataset.ort,st=$('strasse'),hn=$('hnr'),erg=$('ergebnis'),li=$('termine'),me=$('meldung');
const ART={'Restmüll':['Hausmüll','rest'],'Bioabfall':['Bio','bio'],'Blaue Tonne':['Blaue Tonne','papier'],'Gelber Sack':['Gelber Sack','gelb'],'Gartentonne':['Gartentonne','garten'],'Christbaumabfuhr':['Christbaum','baum'],'Grünabfuhr':['Grüngut','gruen'],'Schadstoffmobil':['Schadstoffmobil','schad']};
let T=[],ics='',alle=false;
const hol=async p=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),20000);try{const r=await fetch(W+p,{signal:c.signal});if(!r.ok)throw 0;return r}finally{clearTimeout(t)}};
const opt=(s,l,t)=>{s.innerHTML='';s.add(new Option(t,''));l.forEach(x=>s.add(new Option(x.label,x.value)))};
const fehler=()=>{me.hidden=false;me.textContent='Die GOA antwortet gerade nicht. Versuch es in ein paar Minuten noch einmal.'};
hol('/strassen?kommune='+K).then(r=>r.json()).then(d=>{if(!d.strassen||!d.strassen.length)throw 0;opt(st,d.strassen,'Straße wählen');st.disabled=false}).catch(()=>{opt(st,[],'Nicht erreichbar');fehler()});
st.onchange=async()=>{erg.hidden=true;$('hnr-feld').hidden=true;me.hidden=true;if(!st.value)return;me.hidden=false;me.textContent='Termine werden geladen';
  try{const h=(await(await hol(`/hnr?kommune=${K}&strasse=${st.value}`)).json()).hnr||[];opt(hn,h,'Hausnummer wählen');if(h.length>1){$('hnr-feld').hidden=false;me.hidden=true}else{if(h[0])hn.value=h[0].value;await laden()}}catch(e){fehler()}};
hn.onchange=()=>{if(hn.value)laden().catch(fehler)};
async function laden(){
  me.hidden=false;me.textContent='Termine werden geladen';
  ics=await(await hol(`/termine?kommune=${K}&strasse=${st.value}`+(hn.value?'&hnr='+hn.value:''))).text();
  const g=(e,k)=>(e.match(new RegExp(k+'[^:\\r\\n]*:([^\\r\\n]*)'))||[])[1]||'';
  T=ics.replace(/\r?\n[ \t]/g,'').split('BEGIN:VEVENT').slice(1).map(e=>{const d=g(e,'DTSTART').slice(0,8),s=g(e,'SUMMARY').trim();return{d:d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6,8),s,o:/Schadstoff/.test(s)?((g(e,'DESCRIPTION').match(/\d+:\d+ - \d+:\d+/)||[''])[0].replace(' - ',' bis ')+' Uhr, '+g(e,'LOCATION').replace(/\\/g,'')):''}}).filter(t=>t.d>=heute()).sort((a,b)=>a.d.localeCompare(b.d));
  if(!T.length)throw 0;alle=false;zeigen();me.hidden=true;erg.hidden=false;
}
function zeigen(){
  li.textContent='';(alle?T:T.slice(0,8)).forEach(t=>{const a=ART[t.s]||[t.s,/papier/i.test(t.s)?'verein':'rest'],l=document.createElement('li'),i=new Image(34,44),b=document.createElement('b'),z=document.createElement('time');
    i.src='/tonnen/'+a[1]+'-k.webp';i.alt='';b.textContent=a[0];if(t.o){const s=document.createElement('small');s.textContent=t.o;b.append(s)}z.dateTime=t.d;z.textContent=new Date(t.d+'T12:00').toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'long'}).replace('.,',',');l.append(i,b,z);li.append(l)});
  $('mehr').hidden=alle||T.length<=8;$('mehr').textContent=`Alle ${T.length} Termine zeigen`;
  $('erg-titel').textContent=st.selectedOptions[0].text+(hn.options.length>2?' '+hn.selectedOptions[0].text:'');
}
$('mehr').onclick=()=>{alle=true;zeigen()};
$('app').onclick=()=>{try{sessionStorage.setItem('neueAdresse',JSON.stringify({kommune:K,strasse:st.value,hnr:hn.value,kommuneLabel:ORT,strasseLabel:st.selectedOptions[0].text,hnrLabel:hn.value?hn.selectedOptions[0].text:''}))}catch(e){}location.href='/'};
})();
