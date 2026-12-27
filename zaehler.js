// Besucherzahlen ohne Cookies: schickt nur die aufgerufene Seite und die Herkunft (z. B. google.com).
// Es wird nichts auf dem Gerät gespeichert. Ausschalten: Datenschutzerklärung, Punkt 4.
(function(){
  var ZIEL='https://ostalb-zahlen.emre18celik.workers.dev/z',letzte='',wann=0,weg=0,erste=true;
  function aus(){try{return localStorage.getItem('zaehlenAus')==='1';}catch(e){return false;}}
  window.zaehle=function(seite){
    if(location.hostname!=='ostalbapp.de'||aus()||navigator.webdriver)return;
    var j=Date.now();if(seite===letzte&&j-wann<1500)return;letzte=seite;wann=j;
    var h='';if(erste){try{h=new URL(document.referrer).hostname;}catch(e){}erste=false;}
    var d=JSON.stringify({s:seite,h:h===location.hostname?'':h});
    try{if(!navigator.sendBeacon(ZIEL,d))throw 0;}catch(e){try{fetch(ZIEL,{method:'POST',body:d,keepalive:true,mode:'no-cors'}).catch(function(){});}catch(f){}}
  };
  zaehle(location.pathname.replace(/\.html$/,'').replace(/\/index$/,'/')||'/');
  // Installierte App: nach mindestens 30 Minuten Pause ist das Öffnen ein neuer Besuch
  document.addEventListener('visibilitychange',function(){
    if(document.hidden)weg=Date.now();else if(weg&&Date.now()-weg>18e5){wann=0;zaehle(letzte);}
  });
})();
