// Zeigt je Eintrag, ob gerade offen ist. Zeiten stehen als Tag-Beginn-Ende (Minuten, Mo = 0) in data-z.
(function(){
  function feiertag(d){ // Baden-Württemberg
    var y=d.getFullYear(),a=y%19,b=y/100|0,c=y%100,h=(19*a+b-(b/4|0)-((b-((b+8)/25|0)+1)/3|0)+15)%30,l=(32+2*(b%4)+2*(c/4|0)-h-c%4)%7,m=(a+11*h+22*l)/451|0,s=h+l-7*m+114,o=new Date(y,(s/31|0)-1,s%31+1);
    var n=Math.round((new Date(y,d.getMonth(),d.getDate(),12)-new Date(y,o.getMonth(),o.getDate(),12))/864e5);
    return/^(1-1|6-1|1-5|3-10|1-11|25-12|26-12)$/.test(d.getDate()+'-'+(d.getMonth()+1))||[-2,1,39,50,60].indexOf(n)>=0;
  }
  function uhr(m){m%=1440;return(m/60|0)+(m%60?':'+('0'+m%60).slice(-2):'');}
  var T=['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag','Sonntag'];
  function zeigen(){
    var j=new Date();
    document.querySelectorAll('[data-z]').forEach(function(li){
      var z=li.dataset.z.split(' ').map(function(x){return x.split('-').map(Number);}),m=j.getHours()*60+j.getMinutes(),d=(j.getDay()+6)%7,t='',auf=false;
      if(feiertag(j))t='Heute Feiertag, Zeiten können abweichen';
      else{
        z.forEach(function(x){if(x[0]===d&&x[1]<=m&&m<x[2]||x[0]===(d+6)%7&&m+1440<x[2]){auf=true;t='Offen bis '+uhr(x[2])+' Uhr';}});
        for(var i=0;i<8&&!t;i++){var n=new Date(j);n.setDate(n.getDate()+i);if(i&&feiertag(n))continue;
          z.filter(function(x){return x[0]===(d+i)%7&&(i||x[1]>m);}).sort(function(a,b){return a[1]-b[1];}).slice(0,1).forEach(function(x){t='Zu, öffnet '+(i===0?'um ':i===1?'morgen ':T[x[0]]+' ')+uhr(x[1])+' Uhr';});}
      }
      var s=li.querySelector('.stand');if(!s){s=document.createElement('small');li.firstElementChild.insertBefore(s,li.querySelector('.zeit'));}
      s.className='stand'+(auf?' auf':'');s.textContent=t;
    });
  }
  zeigen();document.addEventListener('visibilitychange',function(){if(!document.hidden)zeigen();});
})();
