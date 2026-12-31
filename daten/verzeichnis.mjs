// Ortsverzeichnis aus OpenStreetMap (ODbL): zuordnen, aussortieren, Dubletten zusammenlegen.
export const ABFRAGE='(nwr["amenity"~"^(doctors|dentist|pharmacy|clinic|hospital|veterinary|bank|atm|post_office|parcel_locker|townhall|police|library|toilets|public_bath)$"](area.x);nwr["healthcare"](area.x);nwr["shop"~"^(bakery|butcher|chemist|hairdresser|optician|hearing_aids|florist|doityourself|hardware|garden_centre|beverages|farm|bicycle|car_repair)$"](area.x);nwr["leisure"~"^(playground|water_park)$"](area.x);nwr["leisure"="sports_centre"]["sport"~"swimming"](area.x);nwr["leisure"="swimming_pool"]["name"](area.x);nwr["amenity"="vending_machine"]["vending"~"food|milk|eggs|meat|cheese|honey"](area.x);nwr["emergency"="defibrillator"](area.x););out center tags;';
// Fachrichtungen: aus dem Eintrag oder, wenn sie fehlt, aus dem Namen der Praxis
const FACH=[['Hausarzt',/^(general|internal|internal_medicine|family)$/,/allgemein(medizin|arzt)|hausarzt|innere medizin/i],['Kinderarzt',/^pa?ediatrics$/,/kinder- und jugend(med|arzt)|kinder(arzt|ärzt)/i],['Frauenarzt',/^gyna?ecology$/,/frauen(arzt|ärzt|heilk)|gynäk|geburtshilfe/i],['Augenarzt',/^ophthalmology$/,/augen(arzt|ärzt|zentrum|praxis|klinik)/i],['HNO',/^otolaryngology$/,/\bhno\b|hals-nasen/i],['Hautarzt',/^dermatology$/,/haut(arzt|ärzt|zentrum|praxis)|dermat/i],['Orthopädie',/^orthopaedics$/,/orthop(ä|ae)d(?!isch.*schuh)/i],['Chirurgie',/^(surgery|vascular_surgery|abdominal_surgery|trauma|plastic_surgery)$/,/chirurg/i],['Urologie',/^urology$/,/urolog/i],['Kardiologie',/^cardiology$/,/kardiolog/i],['Neurologie',/^neurology$/,/neurolog/i],['Psychiatrie',/^(psychiatry|child_psychiatry)$/,/psychiat/i],['Radiologie',/^(radiology|diagnostic_radiology|radiotherapy|nuclear)$/,/radiolog|radioonko/i],['Lungenarzt',/^pulmonology$/,/pneumolog|lungen/i],['Magen und Darm',/^(gastroenterology|proctology)$/,/gastroent|proktolog/i],['Diabetes',/^diabetology$/,/diabet/i],['Nieren, Dialyse',/^(nephrology|dialysis)$/,/nephrolog|dialyse/i],['Krebs',/^oncology$/,/onkolog/i]];
const THERAPIE=[['Physiotherapie',/physio|krankengym|massage|osteopath|therapiezentrum|atlaslog|myoreflex|\breha/i],['Psychotherapie',/psychoth|dipl\.? ?psych/i],['Logopädie',/logop|sprechtherap|stimm-/i],['Ergotherapie',/ergoth/i],['Fußpflege',/podolog|fu(ß|ss)pflege|fuß- und/i]];
const HC={physiotherapist:'Physiotherapie',psychotherapist:'Psychotherapie',speech_therapist:'Logopädie',occupational_therapist:'Ergotherapie',podiatrist:'Fußpflege',rehabilitation:'Physiotherapie'};
const km=(a,b,c,d)=>Math.hypot((a-c)*111.2,(b-d)*73.2),sauber=s=>String(s||'').replace(/\s+/g,' ').trim();
const platt=s=>s.toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/[^a-z0-9]/g,'');
function telefon(t){
  let p=sauber(t.phone||t['contact:phone']||t['contact:mobile']).split(/[;,]/)[0].replace(/\(0\)/,'').replace(/^\+49[\s/-]*0?|^0049[\s/-]*0?/,'0').replace(/[^\d\s/-]/g,'').replace(/[\s/-]+/g,' ').trim();
  return /^0\d[\d ]{5,}$/.test(p)?p:'';
}
// „Mo-Sa 8-12; Mo-Tu 14-18“ heißt streng gelesen: Mo und Di nur nachmittags. Gemeint ist fast immer beides,
// also spätere Zeiten am selben Tag anhängen statt ersetzen.
const TAGE=['Mo','Tu','We','Th','Fr','Sa','Su'];
function tageVon(r){
  const m=r.match(/^((?:Mo|Tu|We|Th|Fr|Sa|Su)(?:\s*[-,]\s*(?:Mo|Tu|We|Th|Fr|Sa|Su))*) (\d\d:\d\d)-(\d\d:\d\d)((?:\s*,\s*\d\d:\d\d-\d\d:\d\d)*)$/);if(!m)return null;
  const d=new Set();for(const t of m[1].split(',')){const[a,b]=t.trim().split(/\s*-\s*/).map(x=>TAGE.indexOf(x));for(let i=a;;i=(i+1)%7){d.add(i);if(b===undefined||i===b)break;}}
  return{d,von:m[2],bis:(m[4].match(/\d\d:\d\d/g)||[m[3]]).pop()};
}
export function zeiten(h){
  const r=h.replace(/\bPH (?=(Mo|Tu|We|Th|Fr|Sa|Su)\b)/g,'PH,').split(/\s*;\s*/).filter(Boolean);let o='';const vor=[];
  for(const x of r){const t=tageVon(x),dazu=t&&vor.some(v=>[...t.d].some(i=>v.d.has(i)))&&vor.every(v=>![...t.d].some(i=>v.d.has(i))||v.bis<=t.von);
    o+=o?(dazu?', ':'; ')+x:x;if(t)vor.push(t);}
  return o;
}
function seite(t){const w=sauber(t.website||t['contact:website']||t.url).split(';')[0];return /^https?:\/\/[^\s"'<>]+$/.test(w)?w:'';}
function einordnen(t){
  const a=t.amenity,h=t.healthcare,s=t.shop,l=t.leisure,n=sauber(t.name);
  if(Object.keys(t).some(k=>/^(disused|abandoned|demolished):(amenity|shop|healthcare)/.test(k)))return null;
  if(/\bEUTB\b/.test(n))return null; // Beratungsstelle, keine Praxis
  if(t.emergency==='defibrillator')return'aed';
  if(a==='hospital'||(a==='clinic'&&t.emergency==='yes'))return'klinik';
  if(a==='doctors'||a==='clinic'||a==='dentist'||h){
    if(/amplifon|hörger|hörakust/i.test(n)||/optometrist|audiologist/.test(h||''))return'optik';
    if(a==='dentist'||h==='dentist'||/zahn|kieferortho|dental|\bdent\b/i.test(n)||/zahnmedizin|orthodontics/.test(t['healthcare:speciality']||''))return'zahnarzt';
    if((HC[h]&&a!=='doctors')||((a==='doctors'||h)&&THERAPIE.some(x=>x[1].test(n))&&!/\bdr\.|\bärzt|\barzt/i.test(n)))return'therapie';
    if(a==='doctors'||a==='clinic'||h==='doctor'||h==='clinic')return/sanitätsstation|margaritenheim|selbstentfaltung/i.test(n)?null:'arzt';
    if(h==='pharmacy'||a==='pharmacy')return'apotheke';
    if(a==='veterinary')return'tierarzt';
    if(!s)return null;
  }
  if(a)return({pharmacy:'apotheke',veterinary:'tierarzt',bank:'geld',atm:'geld',post_office:'post',parcel_locker:'post',townhall:/jobcenter/i.test(n)?null:'rathaus',police:'polizei',library:/esperanto|^gebäude/i.test(n)?null:'buecherei',toilets:'wc',public_bath:'bad',vending_machine:'hofladen'})[a]||null;
  if(s)return({bakery:'baecker',butcher:'metzger',chemist:'drogerie',hairdresser:'friseur',optician:'optik',hearing_aids:'optik',florist:'blumen',doityourself:'baumarkt',hardware:'baumarkt',garden_centre:/christbaum/i.test(n)?null:'baumarkt',beverages:'getraenke',farm:'hofladen',bicycle:'fahrrad',car_repair:'werkstatt'})[s]||null;
  if(l==='playground')return'spielplatz';
  if(l)return/becken|^schwimmbad$/i.test(n)&&!/lehrschwimm/i.test(n)?null:'bad';
  return null;
}
const OHNE={polizei:'Polizei',rathaus:'Rathaus',spielplatz:'Spielplatz',wc:'Öffentliche Toilette',aed:'Defibrillator',apotheke:'Apotheke',hofladen:'Hofladen',getraenke:'Getränkemarkt'};
// Diese Läden, Praxen und Ämter haben an Feiertagen zu, auch wenn das im Eintrag fehlt
const FEIERTAG_ZU=/^(arzt|zahnarzt|therapie|tierarzt|apotheke|metzger|drogerie|getraenke|baumarkt|geld|friseur|werkstatt|fahrrad|rathaus|buecherei|optik)$/;
const VERKAUF={milk:'Milch',eggs:'Eier',meat:'Fleisch',sausage:'Wurst',sausages:'Wurst',cheese:'Käse',honey:'Honig',potatoes:'Kartoffeln',potato:'Kartoffeln',noodles:'Nudeln',nudeln:'Nudeln',ice:'Eis',ice_cream:'Eis',icecream:'Eis',apple_juice:'Apfelsaft'};
// Von Nutzern gemeldet und bei Betrieb oder Gemeinde nachgeschlagen: fehlt (noch) in OpenStreetMap
const AB={g:'Abtsgmünd',z:'73453'};
const ERGAENZT=[
  {k:'arzt',n:'Praxis Matthias Eh, Dr. Stefanie Rozsnoki',...AB,s:'Hauptstraße 26',lat:48.89226,lng:10.00349,p:'07366 6361',w:'https://praxis-eh.de/',f:['Hausarzt']},
  {k:'arzt',n:'Hausarztpraxis Özlem Akçay und Ahmet Gönen',...AB,s:'Rathausplatz 3',lat:48.89375,lng:10.00467,p:'07366 7041053',w:'https://praxisag.de/',f:['Hausarzt']},
  {k:'zahnarzt',n:'Zahnarztpraxis Oana Cuiava',...AB,s:'Hauptstraße 22',lat:48.89252,lng:10.00261,p:'07366 9223202',w:'https://www.cuiava-za.de/'},
  {k:'zahnarzt',n:'Zahnärztehaus Abtsgmünd, Dres. Günter, Krkoutli und Kollegen',...AB,s:'Kolpingstraße 8',lat:48.8896,lng:10.0056,h:'Mo-Th 08:00-12:00,13:00-19:00; Fr 08:00-12:00,13:00-18:00; PH off',p:'07366 9256090',w:'https://www.zahnaerztehaus-abtsgmuend.de/'},
  {k:'friseur',n:'Salon Gold',...AB,s:'Osteren 10',lat:48.89615,lng:10.00986,p:'07366 5683'},
  {k:'friseur',n:'Friseur Vanessa Melber',...AB,s:'Hauptstraße 43',lat:48.89439,lng:10.00685,p:'07366 9670175'},
  {k:'bad',n:'Hallenbad Abtsgmünd',...AB,s:'Gaildorfer Straße 4',lat:48.89604,lng:10.00056,h:'Su 08:00-12:00,14:00-18:00; PH off',p:'07366 7940',w:'https://www.abtsgmuend.de/erholung-kultur/seen-baeder/hallenbad',i:'Nur sonntags für alle geöffnet'},
  {k:'werkstatt',n:'Autohaus Vogt',...AB,s:'Hohenstadter Straße 1',lat:48.89493,lng:10.00049,p:'07366 969710',w:'https://www.citroen-haendler.de/vogt-abtsgmuend/'},
  {k:'baumarkt',n:'Kfz- und Heimwerkerbedarf Kunzmann',...AB,s:'Hauptstraße 42',lat:48.89379,lng:10.00605,h:'Mo-Fr 09:00-13:00,14:00-18:00; Sa 09:00-13:00; PH off',p:'07366 9670693',i:'Autoteile, Kfz-Zubehör und Werkzeug'},
  {k:'optik',n:'Optic Haag',...AB,s:'Hauptstraße 43',lat:48.89433,lng:10.00687,h:'Mo,Tu,Th,Fr 09:00-12:00,14:00-18:00; Sa 09:00-12:00; PH off',p:'07366 3356',w:'https://www.optichaag.com/',f:['Optiker']},
  {k:'therapie',n:'Physikalische Praxis Dobsch',...AB,s:'Hohenstadter Straße 5',lat:48.89428,lng:10.00053,h:'Mo,Tu,Th,Fr 07:30-19:30; We 07:30-14:00; PH off',p:'07366 2178',f:['Physiotherapie']},
  {k:'therapie',n:'AF Therapie & Training, Achim Faul',...AB,s:'Osteren 7',lat:48.896,lng:10.01044,h:'Mo-Th 07:00-20:00; Fr 07:00-16:00; PH off',p:'07366 9259836',w:'https://www.af-therapie-training.de/',f:['Physiotherapie']},
  {k:'metzger',n:'Metzgerei Stütz',...AB,s:'Rathausplatz 3',lat:48.89375,lng:10.00479,h:'Mo,Tu 08:00-13:00; We-Fr 08:00-18:00; Sa 07:30-12:30; PH off',p:'07366 921680'},
  {k:'werkstatt',n:'Reifen Brenner',...AB,s:'Bachgasse 5',lat:48.89226,lng:10.00577,h:'Mo-Fr 08:00-12:00,13:00-17:00; PH off',p:'07366 6326',i:'Reifen'},
  {k:'friseur',n:'Kochertal-Haartreff',...AB,s:'Vorderer Rötenbach 2/2',lat:48.91742,lng:9.91499,p:'07975 910644'},
  {k:'hofladen',n:'Hofladen Hermannsfeld, Lebensmittelautomat',...AB,s:'Kirchstraße 8',lat:48.89515,lng:10.00366,h:'24/7',p:'0175 3403935',f:['Automat']},
  {k:'optik',n:'DIfAA Hörgeräte',g:'Aalen',o:'Wasseralfingen',z:'73433',s:'Wilhelmstraße 10',lat:48.86614,lng:10.10485,h:'Mo,Tu,Th,Fr 09:00-13:00,14:00-18:00; We 09:00-13:00; PH off',p:'07361 6339570',w:'https://www.difaahoergeraete.de',f:['Hörgeräte']},
  {k:'optik',n:'audeplus Hörgeräte',g:'Ellwangen',z:'73479',s:'Marienstraße 39',lat:48.95918,lng:10.12982,h:'Mo,Tu,Th,Fr 09:00-13:00,14:00-18:00; We 09:00-13:00; PH off',p:'07961 55100',w:'https://audeplus.de/standorte/ellwangen/',f:['Hörgeräte'],i:'Mittwochnachmittag nach Vereinbarung'},
  {k:'baecker',n:'Handwerksbäckerei Mack im Netto',g:'Aalen',o:'Ebnat',z:'73432',s:'Thurn-und-Taxis-Straße 44',lat:48.8041,lng:10.19114,h:'Mo-Sa 06:00-19:00; Su 07:30-10:30',p:'07367 9230891',w:'https://www.handwerksbaeckerei-mack.de/filialen/'},
  {k:'baecker',n:'Handwerksbäckerei Mack im Netto',g:'Bopfingen',z:'73441',s:'Neue Nördlinger Straße 18',lat:48.85695,lng:10.35794,h:'Mo-Fr 05:30-19:00; Sa 06:00-18:30',p:'07362 920646',w:'https://www.handwerksbaeckerei-mack.de/filialen/'},
  {k:'baecker',n:'Handwerksbäckerei Mack im Netto',g:'Ellwangen',z:'73479',s:'Obere Brühlstraße 10',lat:48.96393,lng:10.13213,h:'Mo-Fr 06:00-18:00; Sa 06:30-13:00',p:'07961 564391',w:'https://www.handwerksbaeckerei-mack.de/filialen/'},
  {k:'baecker',n:'Handwerksbäckerei Mack im Netto',g:'Neresheim',z:'73450',s:'Heidenheimer Straße 33',lat:48.75481,lng:10.32611,h:'Mo-Fr 06:00-19:00; Sa 06:00-18:30; Su 07:30-17:00',p:'07326 5805',w:'https://www.handwerksbaeckerei-mack.de/filialen/'},
  {k:'baecker',n:'Handwerksbäckerei Mack im REWE',g:'Spraitbach',z:'73565',s:'Gschwender Straße 32',lat:48.88246,lng:9.76331,h:'Mo-Sa 06:00-20:00; Su 07:30-10:30',p:'07176 4549840',w:'https://www.handwerksbaeckerei-mack.de/filialen/'},
  {k:'baecker',n:'Handwerksbäckerei Mack',g:'Hüttlingen',z:'73460',s:'Bachstraße 7',lat:48.89122,lng:10.10002,h:'Mo-Fr 06:00-18:00; Sa 06:00-17:00; Su 06:30-18:00',p:'07361 760879',w:'https://www.handwerksbaeckerei-mack.de/filialen/'},
  {k:'baecker',n:'Bäckerei Stollenmeier',g:'Hüttlingen',z:'73460',s:'An der Pfitze 10',lat:48.89227,lng:10.09932,h:'Mo-Fr 05:30-18:00; Sa 05:30-12:30; Su 05:30-13:00',p:'07361 76430',w:'https://stollenmeier.de/'},
  {k:'baecker',n:'Bäckerei Stollenmeier im EDEKA',g:'Hüttlingen',z:'73460',s:'Kocherstraße 5',lat:48.88897,lng:10.09889,h:'Mo-Sa 07:00-21:00',p:'07361 970126',w:'https://stollenmeier.de/'},
  {k:'arzt',n:'Hausarztpraxis Christos Bomporis',g:'Waldstetten',o:'Wißgoldingen',z:'73550',s:'Herrengasse 4/1',lat:48.73022,lng:9.81057,p:'07162 27172',f:['Hausarzt']},
  {k:'arzt',n:'Dr. Ulf Krause und Veronika Ebert',g:'Waldstetten',z:'73550',s:'Hardtstraße 27',lat:48.76664,lng:9.8143,p:'07171 42590',w:'https://www.drmedkrause.de/',f:['Hausarzt']},
  {k:'arzt',n:'Dr. Axel Menden, Jessica Rogoll und Dr. Vanessa Helmer',g:'Waldstetten',z:'73550',s:'Straßdorfer Straße 2',lat:48.7662,lng:9.81959,p:'07171 42338',f:['Hausarzt']},
  {k:'arzt',n:'Hausarztpraxis Dr. Stefan Schaible und Dr. Joachim Strobel',g:'Waldstetten',z:'73550',s:'Breslauer Straße 8',lat:48.76277,lng:9.81624,p:'07171 42725',w:'http://www.hausarzt-waldstetten.de',f:['Hausarzt']},
  {k:'zahnarzt',n:'Dr. Norman Geiger',g:'Waldstetten',z:'73550',s:'Joseph-Haydn-Straße 5',lat:48.76472,lng:9.81482,p:'07171 42174',w:'https://www.geiger-zahnarzt.de'},
  {k:'zahnarzt',n:'Zahnärzte Dres. Veitinger und Class',g:'Waldstetten',z:'73550',s:'Schorrenweiherstraße 5',lat:48.76292,lng:9.82173,p:'07171 49210',w:'https://www.veitinger-class.de'},
  {k:'arzt',n:'Praxis Jagstzell, Dr. Claus Karle',g:'Jagstzell',z:'73489',s:'Talblick 28',lat:49.03253,lng:10.0939,h:'Mo-Tu 07:30-12:00,15:00-18:00; We-Fr 07:30-12:00; PH off',p:'07967 90290',w:'https://www.praxis-jagstzell.de/',f:['Hausarzt']},
  {k:'arzt',n:'Hausarztpraxis Peter Gangl',g:'Kirchheim',o:'Kirchheim am Ries',z:'73467',s:'Klosterhof 22',lat:48.87686,lng:10.39694,p:'07362 9599100',f:['Hausarzt']},
  {k:'arzt',n:'Hausarztpraxis Dr. Krubasik und Dr. Hajdarevic',g:'Eschach',z:'73569',s:'Steigäckerstraße 16',lat:48.88762,lng:9.86669,p:'07175 8088',w:'https://hausarzt-drkrubasik.de',f:['Hausarzt']},
  {k:'zahnarzt',n:'Zahnarztpraxis Dr. Markus Eschrich',g:'Tannhausen',z:'73497',s:'Thannhäuserstraße 23',lat:48.97804,lng:10.36182,p:'07964 1220'},
  {k:'zahnarzt',n:'Zahnarztpraxis Dr. Eschrich',g:'Unterschneidheim',z:'73485',s:'Badstraße 3',lat:48.94015,lng:10.36396,p:'07966 666'},
  {k:'zahnarzt',n:'Zahnarzt Gregor Waldenmaier',g:'Schechingen',z:'73579',s:'Raiffeisenstraße 2',lat:48.87362,lng:9.91861,p:'07175 5447'},
];
// Falsch geschrieben oder unvollständig in OpenStreetMap: Rubrik|Gemeinde|Name
const BERICHTIGT={'metzger|Hüttlingen|Zanken':{n:'Metzgerei Mäurer im Landgasthaus Zanken',g:'Abtsgmünd',o:undefined,s:'Zanken 1',z:'73453',h:'Tu,Th 08:30-13:00; We 08:30-13:00,14:30-17:30; Fr 08:30-13:00,14:00-17:30; Sa 07:30-12:00; PH off',p:'07366 6329',w:'https://www.zanken.de/'},
  'werkstatt|Abtsgmünd|Karl Funke':{n:'Autohaus Karl Funk',s:'Hauptstraße 49',z:'73453'},
  // Seit August 2025 Bäckerei Mack, Angaben von handwerksbaeckerei-mack.de am 31.12.2026
  'baecker|Aalen|Bäckerei und Cafe Stollenmeier':{n:'Handwerksbäckerei Mack',s:'Poststraße 1',z:'73434',h:'Mo-Fr 06:00-18:00; Sa 06:00-13:00; Su 07:30-10:30',p:'07366 9239560',w:'https://www.handwerksbaeckerei-mack.de/filialen/'},
  // Zusammenschluss von Abtsgmünder Bank und Raiffeisenbank Rosenstein, geprüft auf vr.de am 29.12.2026
  'geld|Abtsgmünd|Abtsgmünder Bank':{n:'VR-Bank Rosenstein Abtsgmünd',s:'Hauptstraße 13',z:'73453',h:'Mo 09:00-12:00; Tu,Th 09:00-12:00,14:00-17:00; We,Fr 09:00-13:00; PH off',p:'07173 1809 0'},
  'geld|Abtsgmünd|Abtsgmünder Bank - Raiffeisen - eG, Zweigstelle Untergröningen':{n:'VR-Bank Rosenstein Abtsgmünd, SB-Geschäftsstelle',p:'07173 1809 0'},
  'geld|Aalen|Abtsgmünder Bank':{n:'VR-Bank Rosenstein Abtsgmünd',s:'Wasseralfinger Straße 1',z:'73434',p:'07173 1809 0'},
  'geld|Heubach|Raiffeisenbank Rosenstein eG':{n:'VR-Bank Rosenstein Abtsgmünd',h:'Mo,Tu 09:00-12:30,14:00-17:00; We,Fr 09:00-12:30; Th 09:00-12:30,14:00-17:30; PH off'},
  'geld|Bartholomä|Raiffeisenbank Rosenstein eG':{n:'VR-Bank Rosenstein Abtsgmünd, SB-Geschäftsstelle',p:'07173 1809 0'}};
// Einträge ohne eindeutigen Namen: Rubrik, Position und Namensmuster. null = gibt es dort nicht mehr.
// Abgeglichen mit den Filiallisten auf handwerksbaeckerei-mack.de und stollenmeier.de am 31.12.2026
const MACK='https://www.handwerksbaeckerei-mack.de/filialen/',HM='Handwerksbäckerei Mack',STOLL='https://stollenmeier.de/';
const VOR_ORT=[
  ['baecker',48.86502,10.10497,/braunger|stollenm/i,{n:'Bäckerei Stollenmeier',s:'Karlstraße 43',z:'73433',h:'Mo-Fr 05:30-18:00; Sa 05:30-12:30; Su 07:30-10:30',p:'07361 71139',w:STOLL}],
  ['baecker',48.89318,10.00516,/stollenm/i,{n:'Bäckerei Stollenmeier',s:'Hauptstraße 34',z:'73453',h:'Mo-Fr 05:30-18:00; Sa 05:30-12:30; Su 07:15-11:00',p:'07366 920080',w:STOLL}],
  ['baecker',48.86548,10.10468,/mack/i,{n:HM,s:'Wilhelmstraße 11',z:'73433',h:'Mo-Fr 05:30-18:00; Sa 06:00-14:00; Su 06:30-17:00',p:'07361 971223',w:MACK}],
  ['baecker',48.8239,10.20257,/mack/i,{n:HM,h:'Mo-Fr 05:30-13:00; Sa 06:00-12:30; Su 07:30-10:30',p:'07367 5425',w:MACK}],
  ['baecker',48.84095,10.09598,/mack/i,{n:'Das Macks',h:'Mo-Fr 05:00-18:00; Sa 06:00-17:00; Su 07:00-17:00',p:'07361 69838',w:MACK}],
  ['baecker',48.84329,10.11124,/mack/i,{n:HM,s:'Am Tannenwäldle 2',z:'73431',h:'Mo-Sa 07:00-18:00; Su 07:00-12:00',p:'07361 3764822',w:MACK}],
  ['baecker',48.89253,10.00267,/mack/i,{n:HM,s:'Hauptstraße 22',z:'73453',h:'Mo-Fr 06:00-18:00; Sa 06:00-17:00; Su 07:00-17:00',p:'07366 9209903',w:MACK}],
  ['baecker',48.85765,10.35341,/mack/i,{n:'Das Macks',s:'Hauptstraße 10',z:'73441',h:'Mo-Fr 05:30-18:00; Sa,Su 06:00-17:00',p:'07362 969801',w:MACK}],
  ['baecker',48.96037,10.13016,/mack/i,{n:HM,h:'Mo-Sa 07:00-17:00',p:'07961 52969',w:MACK}],
  ['baecker',48.96604,10.12989,/mack/i,{n:HM,h:'Mo-Sa 06:00-19:00; Su 07:00-17:00',p:'07961 9246524',w:MACK}],
  ['baecker',48.78206,10.10645,/mack/i,{n:HM,s:'Am Bahnhof 3',z:'73447',h:'Mo-Th 05:30-19:00; Fr 05:30-18:30; Sa 06:30-14:00',p:'07364 955083',w:MACK}],
  ['baecker',48.88354,10.17808,/mack/i,{n:HM,s:'Baiershofener Straße 2-4',z:'73463',h:'Mo-Fr 05:30-19:00; Sa 06:00-18:30; Su 06:30-17:00',p:'07363 3729',w:MACK}],
  ['baecker',48.88412,10.18682,/mack/i,{n:HM,s:'Dalkinger Straße 4',z:'73463',h:'Mo-Sa 06:00-13:00',p:'07363 919172',w:MACK}],
  // Mack ging dort im Juni 2025 mit Kaufland, seit März 2026 eigene Bäckerei von Edeka Miller
  ['baecker',48.82408,10.05778,/mack/i,{n:'Marktbäckerei im E-Center Miller',h:undefined,p:undefined,w:undefined}],
  // Im Hasennest 8 und Ellwanger Straße 22: nicht mehr in der Filialliste von Mack
  ['baecker',48.84903,10.09601,/mack/i,null],
  ['baecker',48.86865,10.10803,/mack/i,null]];
const vorOrt=x=>VOR_ORT.find(([k,la,ln,m])=>x.k===k&&km(x.lat,x.lng,la,ln)<.08&&m.test(x.n));
export function nachtragen(liste){
  const o=liste.map(x=>({...x,...BERICHTIGT[x.k+'|'+x.g+'|'+x.n]})).map(x=>{const v=vorOrt(x);return v?v[4]&&{...x,...v[4]}:x;}).filter(Boolean);
  // Steht der Betrieb inzwischen in OpenStreetMap, gilt der Eintrag von dort
  for(const x of ERGAENZT)if(!o.some(y=>y.k===x.k&&(km(x.lat,x.lng,y.lat,y.lng)<.03||(x.p&&y.p&&y.p.replace(/ /g,'')===x.p.replace(/ /g,''))||(y.g===x.g&&platt(y.n)===platt(x.n)))))o.push({...x});
  return o.sort((a,b)=>a.k.localeCompare(b.k)||a.g.localeCompare(b.g,'de')||a.n.localeCompare(b.n,'de'));
}
export function verzeichnis(elemente,orte){
  let g='';const roh=[];
  for(const e of elemente){
    const t=e.tags||{};if(t.boundary){g=t.name.replace(/ \(.*| an der .*| am .*/,'');continue;}
    const c=e.center||e;if(!g||!c.lat)continue;
    const k=einordnen(t);if(!k)continue;
    if(/^(private|no|permit)$/.test(t.access||'')||(k==='wc'&&t.access==='customers')||(k==='spielplatz'&&t.access==='customers'))continue;
    let n=sauber(t.name).replace(/\s*(GmbH.*|e\.? ?K\.?)$/,'').trim(),f=[],i='';const marke=sauber(t.operator||t.brand);
    if(k==='arzt'){const sp=(t['healthcare:speciality']||'').split(';').map(sauber);f=FACH.filter(x=>sp.some(y=>x[1].test(y))||x[2].test(n)).map(x=>x[0]);if(f.length>5)f=['Mehrere Fachärzte'];if(/notfallpraxis|bereitschaftspraxis/i.test(n)){f=['Notfallpraxis'];i='Bitte vorher 116117 anrufen';}}
    if(k==='therapie')f=[...new Set([HC[t.healthcare],...THERAPIE.filter(x=>x[1].test(n)).map(x=>x[0])].filter(Boolean))];
    if(k==='zahnarzt'&&(/orthodontics/.test(t['healthcare:speciality']||'')||/kieferortho/i.test(n)))f=['Kieferorthopädie'];
    if(/^(arzt|zahnarzt|therapie)$/.test(k)){const z=n.match(/^(.+?)\s*\(([^)]{3,})\)?$/);if(z){n=z[1];if(!i&&!/^(hno|praxis)$/i.test(z[2]))i=z[2];}n=n.replace(/\s*\/\s*/g,', ');}
    if(k==='optik')f=[t.shop==='hearing_aids'||/hör|amplifon/i.test(n)?'Hörgeräte':'Optiker'];
    if(k==='geld'){const auto=t.amenity==='atm';f=auto?['Geldautomat']:['Bank',...(t.atm==='yes'?['Geldautomat']:[])];if(auto||!n)n=marke.split(';')[0]||n||(auto?'Geldautomat':'Bank');n=n.replace(/^Kreissparkasse( Aalen)?$/,'Kreissparkasse Ostalb');}
    if(k==='post'){
      const b=(marke+' '+n),dhl=/dhl|deutsche post|postfiliale/i.test(b);
      if(t.amenity==='parcel_locker'){n=/amazon/i.test(b)?'Amazon Abholstation':/poststation/i.test(b)?'DHL Poststation':'DHL Packstation'+(/^\d+$/.test(t.ref||'')?' '+t.ref:'');f=['Paketstation'];}
      else if(/hermes/i.test(b)){n='Hermes PaketShop';f=['Paketshop'];}else if(/\bgls\b/i.test(b)){n='GLS PaketShop';f=['Paketshop'];}
      else if(dhl||/schreibwaren/i.test(n)){const rest=n.replace(/(deutsche )?post(filiale)?( ag)?\.?|filiale|im einzelhandel|^im |\bdhl\b|\d+|[()]/gi,' ').replace(/^[\s\-–,]+|[\s\-–,]+$/g,'').replace(/\s+/g,' ').trim();n='Post'+(rest.length>3&&!/^und /.test(rest)?' bei '+rest:'filiale');f=['Post'];}
      else if(n)f=['Paketshop'];else continue;
    }
    if(k==='hofladen'&&t.amenity==='vending_machine'){f=['Automat'];i=[...new Set((t.vending||'').split(';').map(x=>VERKAUF[sauber(x)]).filter(Boolean))].join(', ');if(!n)n=marke||(/milk/.test(t.vending)?'Milchautomat':/^eggs/.test(t.vending)?'Eierautomat':'Lebensmittelautomat');}
    if(k==='wc')i=[t.fee==='no'?'kostenlos':t.fee==='yes'?'kostet etwas':'',t.wheelchair==='yes'||t.wheelchair==='designated'?'mit dem Rollstuhl nutzbar':''].filter(Boolean).join(', ');
    if(k==='aed'){i=[t.indoor==='no'?'draußen':t.indoor==='yes'?'im Gebäude':'',sauber(t['defibrillator:location:de']||t['defibrillator:location']).replace(/^(.{100}\S*).*$/,'$1 …')].filter(Boolean).join(', ');n='';}
    if(k==='spielplatz'&&!/platz|park/i.test(n))n=n?'Spielplatz '+n:'';
    if(!n)n=OHNE[k]||'';if(!n)continue;
    const stadt=sauber(t['addr:city']).replace(/ \(.*| an der .*| am .*/,''),G=stadt!==g&&orte.some(o=>o[0]===stadt)?stadt:g; // Anschrift gewinnt an der Gemeindegrenze
    const hier=orte.filter(o=>o[0]===G&&o[4]).map(o=>[km(c.lat,c.lon,o[2],o[3]),o[1]]).sort((a,b)=>a[0]-b[0])[0];
    let o=hier&&hier[0]<4?hier[1]:G;if(o.startsWith(G))o=G;if(k==='rathaus'&&n==='Rathaus')n='Rathaus '+o;
    let h=zeiten(sauber(t.opening_hours));if(f[0]==='Notfallpraxis')h='';if(/^temporar(il)?y closed/i.test(h)){h='';i='Zurzeit geschlossen';}if(h&&FEIERTAG_ZU.test(k)&&f[0]!=='Geldautomat'&&!/PH|24\/7/.test(h))h=h.replace(/;\s*$/,'')+'; PH off';
    const x={k,n,g:G};if(o!==G)x.o=o;
    const s=sauber((t['addr:street']||t['addr:place']||'')+' '+(t['addr:housenumber']||''));if(s)x.s=s;if(/^\d{5}$/.test(t['addr:postcode']||''))x.z=t['addr:postcode'];
    x.lat=+c.lat.toFixed(5);x.lng=+c.lon.toFixed(5);
    const p=telefon(t),w=seite(t);if(h)x.h=h;if(p)x.p=p;if(w)x.w=w;if(f.length)x.f=f;if(i)x.i=i;
    roh.push(x);
  }
  // Dubletten: gleiche Rubrik, gleicher Name und nah beieinander; Automat an der eigenen Bank
  const o=[];
  for(const x of roh.sort((a,b)=>Object.keys(b).length-Object.keys(a).length)){
    const nah=x.k==='spielplatz'||x.k==='wc'?.03:x.k==='aed'?.02:.15;
    const y=o.find(y=>y.k===x.k&&km(x.lat,x.lng,y.lat,y.lng)<nah&&(platt(y.n)===platt(x.n)||(x.k==='geld'&&platt(y.n).slice(0,6)===platt(x.n).slice(0,6))||(x.k!=='geld'&&x.p&&x.p===y.p)));
    if(!y){o.push(x);continue;}
    for(const f of['s','z','h','p','w','i'])if(!y[f]&&x[f]&&!(x.k==='geld'&&f==='h'))y[f]=x[f];
    if(x.f)y.f=[...new Set([...(y.f||[]),...x.f])];
  }
  return nachtragen(o);
}
