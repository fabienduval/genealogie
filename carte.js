/* Cartes du site : petite carte des fiches (#mini) et carte par année (#carte). */
(function(){
  function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;
    if(txt!==undefined)e.textContent=txt;return e;}
  function fond(id,opts){
    var m=L.map(id,opts);
    m.attributionControl.setPrefix(false);
    L.tileLayer('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0'+
      '&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png'+
      '&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
      {maxZoom:18,attribution:'© <a href="https://www.ign.fr/" target="_blank" rel="noopener">IGN</a>'}).addTo(m);
    return m;
  }

  // --- Fiche d'une personne ------------------------------------------------
  function mini(boite){
    var pts=JSON.parse(boite.getAttribute('data-points')),
        // au doigt, on laisse la page défiler : le zoom se fait à deux doigts ou avec +/−
        m=fond(boite,{scrollWheelZoom:false,dragging:!L.Browser.mobile}),couche=L.layerGroup().addTo(m);
    m.fitBounds(pts.map(function(p){return p.pos;}),{padding:[34,34],maxZoom:13});
    function dessine(){ // les pastilles qui se toucheraient à ce zoom sont mises côte à côte
      var gs=[];couche.clearLayers();
      pts.forEach(function(p){
        var xy=m.project(p.pos),g=gs.filter(function(g){return g.xy.distanceTo(xy)<26;})[0];
        if(g)g.p.push(p);else gs.push({xy:xy,p:[p]});
      });
      gs.forEach(function(g){
        var d=el('div','pins'),pop=el('div');
        g.p.forEach(function(p){
          d.appendChild(el('span','pin '+p.t,p.t.toUpperCase()));
          pop.appendChild(el('div','',p.l+(p.a?' · '+p.a:'')));
          pop.appendChild(el('div','sub',p.nom));
        });
        L.marker(g.p[0].pos,{icon:L.divIcon({className:'',html:d,iconSize:[24*g.p.length,24]}),
          title:g.p[0].nom}).bindPopup(pop).addTo(couche);
      });
    }
    m.on('zoomend',dessine);dessine();
  }

  // --- Carte par année -------------------------------------------------------
  function parAnnee(){
    var cur=document.getElementById('annee'),lib=document.getElementById('an'),
        bilan=document.getElementById('bilan'),sans=document.getElementById('sans'),
        m=fond('carte',{zoomControl:true}),couche=L.layerGroup().addTo(m),data=null,depart=null,
        qui=document.getElementById('qui'),tous=document.getElementById('tous'),
        trouves=document.getElementById('trouves'),min=+cur.min,max=+cur.max,
        choisi=null,groupe=null,cadre=null; // groupe : {identifiant:1}, ou null = tout le monde

    function norm(s){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
    // La personne et tous ses ancêtres publiés : 1 = lien certain, 2 = atteint
    // seulement en passant par un lien probable (data.prob : parents probables).
    function lignee(id){
      var vus={};vus[id]=1;
      [1,2].forEach(function(t){
        var file=Object.keys(vus);
        while(file.length){
          var c=file.pop();
          if(t===1&&data.prob[c])continue;
          (data.parents[c]||[]).forEach(function(q){if(!vus[q]){vus[q]=t;file.push(q);}});
        }
      });
      return vus;
    }
    // N'affiche que cette personne et ses ancêtres (null = tout le monde) ;
    // le curseur se limite aux années où quelqu'un du groupe est en vie.
    function filtre(p){
      var an=+cur.value,id=p?p.i:null;
      qui.value=p?p.n:'';tous.classList.toggle('hidden',!p);ferme();
      if(id===choisi)return;
      choisi=id;groupe=p?lignee(id):null;cadre=depart;
      var lo=min,hi=max;
      if(p){
        var g=data.pers.filter(function(q){return groupe[q.i];}),pts=[];
        lo=Math.min.apply(null,g.map(function(q){return q.a;}));
        hi=Math.max.apply(null,g.map(function(q){return q.z;}));
        g.forEach(function(q){q.e.forEach(function(e){pts.push(data.lieux[e[1]].slice(0,2));});});
        // comme la carte entière : cadré sur l'essentiel, sans les lieux extrêmes
        if(pts.length)cadre=[.1,.9].map(function(k){return [0,1].map(function(c){
          return pts.map(function(x){return x[c];}).sort(function(u,v){return u-v;})
            [Math.floor(k*(pts.length-1))];});});
      }
      cur.min=lo;cur.max=hi;cur.value=Math.max(lo,Math.min(hi,an));
      recentre();
    }
    function recentre(){m.closePopup();m.fitBounds(cadre,cadre===depart?{}:{padding:[30,30],maxZoom:13});}
    function ferme(){trouves.textContent='';trouves.classList.add('hidden');}
    function cherche(){
      var mots=norm(qui.value.trim());ferme();
      if(!data||mots.length<2)return;
      mots=mots.split(/\s+/);
      var l=data.pers.filter(function(p){var n=norm(p.n);
        return mots.every(function(w){return n.indexOf(w)>=0;});});
      l.slice(0,50).forEach(function(p){
        var a=el('a','row'),t=el('span','t'),v=lignee(p.i),ids=Object.keys(v),n=ids.length-1,
            k=ids.filter(function(i){return v[i]===2;}).length;
        a.href='#'+cur.value+'/'+p.i;a.appendChild(el('span','dot '+p.s));
        t.appendChild(el('div','n',p.n));
        t.appendChild(el('div','d',(p.d?p.d+' · ':'')+(n?n+(n>1?' ancêtres':' ancêtre')+
          (k?', dont '+k+(k>1?' probables':' probable'):''):'aucun ancêtre publié')));
        a.appendChild(t);
        a.onclick=function(ev){ev.preventDefault();qui.blur();filtre(p);change();};
        trouves.appendChild(a);
      });
      if(!l.length)trouves.appendChild(el('div','row','Aucun résultat'));
      if(l.length>50)trouves.appendChild(el('div','row sub','Précise le nom pour voir les autres'));
      trouves.classList.remove('hidden');
    }

    // Événement le plus proche de l'année ; à égalité : village précis, puis le passé
    function proche(p,an){
      var best=null,note=0;
      p.e.forEach(function(e){
        var s=e[0]===0?9999:Math.abs(e[0]-an);
        s+=(data.lieux[e[1]][3]?0:.4)+(e[0]>an?.2:0);
        if(best===null||s<note){best=e;note=s;}
      });
      return best;
    }
    function ligne(p,e,an){
      var a=el('a','qui');a.href='p/'+p.i+'.html';
      a.appendChild(el('span','dot '+p.s));
      var t=el('span','t');t.appendChild(el('span','n',p.n));
      var d=p.d;
      if(e)d+=(d?' · ':'')+e[2]+(e[0]?' en '+e[0]:'');
      if(an>p.u)d+=' · décès inconnu';
      if(groupe&&groupe[p.i]===2)d+=' · ascendance probable, non confirmée';
      t.appendChild(el('span','d',d));a.appendChild(t);return a;
    }
    function dessine(){
      var an=+cur.value,g={},n=0,perdus=[];
      lib.textContent=an;couche.clearLayers();
      data.pers.forEach(function(p){
        if(an<p.a||an>p.z||groupe&&!groupe[p.i])return;
        n++;var e=proche(p,an);
        if(e)(g[e[1]]=g[e[1]]||[]).push([p,e]);else perdus.push(p);
      });
      Object.keys(g).forEach(function(i){
        var l=data.lieux[i],q=g[i],r=Math.round(24+Math.min(26,Math.sqrt(q.length)*4)),
            doute=q.every(function(x){return an>x[0].u;});
        L.marker([l[0],l[1]],{zIndexOffset:-q.length*50,title:l[2]+' : '+q.length,
          icon:L.divIcon({className:'',iconSize:[r,r],
            html:el('div','bulle'+(l[3]?'':' commune')+(doute?' doute':''),q.length)})})
        .bindPopup(function(){
          var d=el('div');d.appendChild(el('b','',l[2]));
          if(!l[3])d.appendChild(el('div','sub','Commune seule, village non précisé'));
          q.forEach(function(x){d.appendChild(ligne(x[0],x[1],an));});
          return d;
        },{maxHeight:260,minWidth:220}).addTo(couche);
      });
      bilan.textContent=n+(n>1?' personnes':' personne')+
        (perdus.length?' · '+perdus.length+' sans lieu connu':'');
      sans.textContent='';
      if(perdus.length){
        var s=el('details');s.appendChild(el('summary','','Sans lieu connu ('+perdus.length+')'));
        perdus.forEach(function(p){s.appendChild(ligne(p,null,an));});sans.appendChild(s);
      }
    }
    function change(){dessine();try{history.replaceState(null,'','#'+cur.value+(choisi?'/'+choisi:''));}catch(e){}}
    function lit(){ // adresse : #<année> ou #<année>/<identifiant>
      var h=location.hash.slice(1).split('/');
      filtre(data.pers.filter(function(p){return p.i===h[1];})[0]||null);
      if(+h[0]>=+cur.min&&+h[0]<=+cur.max)cur.value=h[0];
    }
    function pas(d){return function(){cur.value=+cur.value+d;change();};}
    cur.addEventListener('input',function(){if(data)dessine();});
    cur.addEventListener('change',function(){if(data)change();});
    document.getElementById('avant').onclick=pas(-1);
    document.getElementById('apres').onclick=pas(1);
    window.addEventListener('hashchange',function(){if(data){lit();dessine();}});
    depart=JSON.parse(document.getElementById('carte').getAttribute('data-cadre'));
    cadre=depart;recentre();
    document.getElementById('recentrer').onclick=recentre;
    qui.addEventListener('input',cherche);
    qui.addEventListener('focus',function(){if(choisi)qui.select();else cherche();});
    qui.addEventListener('keydown',function(e){
      var a=trouves.querySelector('a');
      if(e.key==='Enter'&&a)a.click();
      if(e.key==='Escape')ferme();
    });
    document.addEventListener('click',function(e){if(!e.target.closest('.choix'))ferme();});
    tous.onclick=function(){filtre(null);change();};
    fetch('carte.json').then(function(r){if(!r.ok)throw 0;return r.json();})
      .then(function(d){data=d;lit();dessine();})
      .catch(function(){bilan.textContent='Impossible de charger la carte. Réessaie dans un instant.';});
  }

  var b=document.getElementById('mini');
  if(b)mini(b);
  if(document.getElementById('carte'))parAnnee();
})();
