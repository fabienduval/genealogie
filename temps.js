/* Arbre dans le temps (temps.html#<identifiant>) : une personne et ses ancêtres.
   L'axe vertical est celui des années, le passé en haut : une carte commence à la
   naissance et finit au décès. Parents et enfants ayant vécu en même temps sont donc
   côte à côte, jamais l'un sur l'autre. L'enfant est accroché à ses parents par un
   trait à la hauteur de sa naissance ; sous ce trait, la carte du parent est teintée :
   ce sont les années vécues ensemble.
   Données : arbre.json. t = [naissance, dernière année attestée, fin], estimées si besoin. */
(function(){
  var PX=3.4,W=88,COL=100,AIR=3,MARGE=44; // pixels par an, largeur, pas des colonnes,
      // années libres entre deux cartes d'une même colonne, largeur de la règle des années
  var $=function(i){return document.getElementById(i);},
      vue=$('vue'),scene=$('scene'),regle=$('regle'),annees=$('annees'),msg=$('msg'),qui=$('qui'),
      trouves=$('trouves'),detail=$('detail'),titre=document.title,
      data=null,liste=[],noeuds=[],traits=[],moi=null,actif=null,base=0,boite=null,
      x=0,y=0,k=1,kRegle=0;

  function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;
    if(txt!==undefined)e.textContent=txt;return e;}
  function norm(s){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
  function connu(id){return typeof id==='string'&&Object.prototype.hasOwnProperty.call(data,id);}
  function nom(p){return (p.g+' '+p.n).trim()||'Sans nom';}
  function Y(an){return (an-base)*PX;}
  function bornes(p){return p.d?p.d.split(' – '):['?','?'];} // telles qu'affichées : « ~1702 », « ? »

  // --- Placement -------------------------------------------------------------
  // Une colonne par personne ; une colonne ressert dès que la vie précédente est finie.
  // 1. De génération en génération, chacun prend la colonne libre la plus proche de son
  //    enfant (père plutôt à gauche, mère plutôt à droite) : près de la racine tout est serré.
  // 2. Puis on déplace ou échange des cartes tant que cela raccourcit les traits ou
  //    évite d'en faire passer derrière la carte de quelqu'un d'autre.
  function place(id){
    var col={},unions,i,tour,change;
    noeuds=[];traits=[];
    function noeud(q,enfant,i){
      var n={e:enfant,g:enfant?enfant.g+1:0,m:i,ps:[]},t;
      if(connu(q)){t=data[q].t;n.id=q;n.p=data[q];n.a=t[0];n.u=t[1];n.z=t[2];}
      else{n.id=null;n.a=enfant.a-5;n.u=n.z=enfant.a+5;} // personne vivante : étiquette sans année
      if(enfant){n.prob=!!enfant.p.q;enfant.ps.push(n);traits.push(n);}
      noeuds.push(n);
    }
    function boucle(q,n){for(;n;n=n.e)if(n.id===q)return true;return false;}
    noeud(id,null,0);
    for(i=0;i<noeuds.length;i++)if(noeuds[i].id)noeuds[i].p.p.forEach(function(q,j){
      if(q===1||connu(q)&&data[q].t&&!boucle(q,noeuds[i]))noeud(q,noeuds[i],j);});

    function genants(c,n){return (col[c]||[]).filter(function(m){
      return m!==n&&m.a-AIR<=n.z&&n.a-AIR<=m.z;});}
    function met(n,c){
      if(n.c!==undefined)col[n.c].splice(col[n.c].indexOf(n),1);
      n.c=c;(col[c]=col[c]||[]).push(n);
      if(unions){etend(n);if(n.e)etend(n.e);}
    }
    function etend(u){ // colonnes extrêmes du trait qui relie un enfant à ses parents
      u.l=u.h=u.c;
      for(var i=0;i<u.ps.length;i++){u.l=Math.min(u.l,u.ps[i].c);u.h=Math.max(u.h,u.ps[i].c);}
    }
    noeuds.forEach(function(n){
      if(!n.e)return met(n,0);
      var best=null,s=n.m?1:-1,d;
      for(d=0;best===null||d<best[0];d++)[s,-s].forEach(function(w){
        var c=n.e.c+w*d,k=d+(w===s?0:1.5)+.01*Math.abs(c);
        if((best===null||k<best[0])&&!genants(c,n).length)best=[k,c];
      });
      met(n,best[1]);
    });

    // Une « union » = un enfant et ses parents, reliés par un trait à l'année de sa naissance
    unions=noeuds.filter(function(n){return n.ps.length;});unions.forEach(etend);
    function cout(u){
      var k=(u.h-u.l)*(1+8/(u.g+1)),c,i,m,v,q;
      if(u.ps.length>1&&u.ps[0].c>u.ps[1].c)k+=1.5;
      for(c=u.l+1;c<u.h;c++)for(q=col[c]||[],i=0;i<q.length;i++){
        m=q[i];if(m.a<=u.a&&u.a<=m.z&&m.e!==u&&m!==u)k++;}
      for(i=0;i<unions.length;i++){ // deux traits presque confondus
        v=unions[i];if(v!==u&&Math.abs(v.a-u.a)<2&&v.l<u.h&&u.l<v.h)k+=1.5;}
      return k;
    }
    function total(ns){ // coût des unions que ces cartes touchent ou cachent
      var k=0,i,j,u,n,sien;
      for(i=0;i<unions.length;i++){
        u=unions[i];sien=false;
        for(j=0;j<ns.length;j++)if(ns[j]===u||ns[j].e===u)sien=true;
        if(sien){k+=cout(u);continue;}
        for(j=0;j<ns.length;j++){n=ns[j];if(n.a<=u.a&&u.a<=n.z&&u.l<n.c&&n.c<u.h)k++;}
      }
      return k;
    }
    function ameliore(n){
      if(!n.e)return;
      var c0=n.c,k0=total([n]),best=null,vus={};vus[c0]=1;
      [n,n.e].concat(n.ps).map(function(o){return o.c;}).forEach(function(x){
        for(var c=x-6;c<=x+6;c++){
          if(vus[c])continue;vus[c]=1;
          var g=genants(c,n),m=g[0],avant,gain;
          if(!m){met(n,c);gain=k0-total([n]);met(n,c0);}
          else{
            if(g.length>1||!m.e||genants(c0,m).some(function(o){return o!==n;}))continue;
            avant=total([n,m]);met(n,c);met(m,c0);gain=avant-total([n,m]);met(m,c);met(n,c0);
          }
          if(gain>1e-6&&(!best||gain>best[0]))best=[gain,c,m];
        }
      });
      if(best){met(n,best[1]);if(best[2])met(best[2],c0);change=true;}
    }
    for(tour=0;tour<8;tour++){change=false;noeuds.forEach(ameliore);if(!change)break;}
  }

  // --- Dessin ------------------------------------------------------------------
  function carte(n){
    var h=Math.max(26,(n.z-n.a)*PX),b=el('button','vie '+(n.p?n.p.s:'')),fond=el('span','fond'),d,s;
    b.type='button';n.b=b;
    b.style.left=(n.c*COL-W/2)+'px';b.style.top=Y(n.a)+'px';b.style.height=h+'px';
    if(!n.id){b.className='vie vivante';b.appendChild(el('span','txt','Pers. vivante'));b.disabled=true;return b;}
    d=bornes(n.p);
    if(!n.e)b.className+=' moi';
    if(n.prob)b.className+=' prob';
    if(h<96)b.className+=h<52?' court mini':' court';
    if(n.e){ // les années vécues avec l'enfant
      s=el('span','commun');s.style.top=((n.e.a-n.a)*PX)+'px';
      if(n.e.a<=n.z)fond.appendChild(s);
    }
    // Date inconnue : la carte s'efface au lieu de finir net
    var haut=d[0]==='?'?Math.min(30,h/3):0,bas=d[1]==='?'?Math.max(Math.min(30,h/3),Math.min(h*.6,(n.z-n.u)*PX)):0;
    if(haut||bas){
      var m='linear-gradient(to bottom,'+(haut?'transparent,':'')+'#000 '+haut+'px,#000 '+(h-bas)+'px'+(bas?',transparent':'')+')';
      fond.style.webkitMaskImage=m;fond.style.maskImage=m;
    }
    b.appendChild(fond);
    b.appendChild(el('span','an',d[0]));
    s=el('span','txt');
    if(n.p.g)s.appendChild(el('span','',n.p.g));
    s.appendChild(el('span','s',n.p.n||(n.p.g?'':'Sans nom')));
    var long=Math.max.apply(null,n.p.n.split(/[ -]/).map(function(m){return m.length;}));
    if(long>8)s.lastChild.style.fontSize=Math.max(8,12*8.2/long)+'px'; // un nom long tient sur sa ligne
    if(n.prob)s.appendChild(el('span','etq','probable'));
    b.appendChild(s);b.appendChild(el('span','an fin',d[1]));
    var reste=n.e?(n.z-n.e.a)*PX:99; // le trait de naissance ne doit pas barrer l'année du décès
    if(reste>=0&&reste<18&&h>=52)b.lastChild.style.paddingBottom=(reste+3)+'px';
    b.title=nom(n.p)+(n.p.d?' ('+n.p.d+')':'')+(n.prob?' – lien probable, non confirmé':'');
    b.onclick=function(){choisit(n);};
    return b;
  }
  function chemin(n){ // du parent à l'enfant, à la hauteur de la naissance de l'enfant
    var e=n.e,s=n.c<e.c?1:-1,y0=Y(e.a),bas=Y(n.z),fin=e.c*COL-(n.c===e.c?0:s*W/2);
    return e.a>n.z?'M'+n.c*COL+' '+bas+'V'+y0+'H'+(n.c===e.c?n.c*COL:fin) // mort avant la naissance
      :'M'+(n.c*COL-s*W/2)+' '+y0+'H'+fin;
  }
  function dessine(){
    var NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');
    scene.textContent='';actif=null;scene.className='';detail.className='hidden';
    scene.appendChild(svg);
    traits.forEach(function(n){
      var p=document.createElementNS(NS,'path');p.setAttribute('d',chemin(n));
      if(n.prob)p.setAttribute('class','prob');
      n.trait=p;svg.appendChild(p);
    });
    boite=[1e9,1e9,-1e9,-1e9];
    noeuds.forEach(function(n){
      scene.appendChild(carte(n));
      boite=[Math.min(boite[0],n.c*COL-W/2),Math.min(boite[1],Y(n.a)),
        Math.max(boite[2],n.c*COL+W/2),Math.max(boite[3],Y(n.z))];
    });
    $('legende').className=traits.some(function(n){return n.prob;})?'':'hidden';
    kRegle=0;
  }

  // --- Une carte touchée : sa lignée ressort, et un résumé s'affiche -------------
  function lien(n){
    var f=n.p.s==='F',h=n.p.s==='M',g=n.g;
    if(!g)return 'Point de départ';
    if(g===1)return f?'Mère':h?'Père':'Parent';
    if(g===2)return f?'Grand-mère':h?'Grand-père':'Grand-parent';
    if(g===3)return f?'Arrière-grand-mère':h?'Arrière-grand-père':'Arrière-grand-parent';
    return 'Ancêtre à la '+g+'ᵉ génération';
  }
  function ensemble(n){ // années communes avec l'enfant, seulement si les dates sont connues
    var e=n.e;if(!e||!e.id)return '';
    var dn=bornes(n.p),de=bornes(e.p),qui=e.p.g.split(' ')[0]||'son enfant',
        voyelle=/^[aeiouyh]/.test(norm(qui)),t=dn[1]+de[0]+de[1],env=t.indexOf('~')>=0;
    if(t.indexOf('?')>=0)return '';
    var c=Math.min(n.z,e.z)-e.a;
    if(c<0)return 'Décès avant la naissance '+(voyelle?'d’':'de ')+qui+(env?' (dates approximatives)':'');
    return (env?'Environ ':'')+(c<1?'moins d’un an':c+(c>1?' ans':' an'))+' vécu'+(c>1?'s':'')+' en même temps '+(voyelle?'qu’':'que ')+qui;
  }
  function choisit(n){
    if(actif===n){ferme();return;}
    noeuds.forEach(function(o){o.b.classList.remove('vif');if(o.trait)o.trait.classList.remove('vif');});
    actif=n;scene.className='trie';
    for(var o=n;o;o=o.e){o.b.classList.add('vif');if(o.trait)o.trait.classList.add('vif');}
    traits.forEach(function(o){if(o.e===n){o.b.classList.add('vif');o.trait.classList.add('vif');}});
    var fois=noeuds.filter(function(o){return o.id===n.id;}).length,c=ensemble(n),l=el('div','liens'),a;
    detail.textContent='';
    detail.appendChild(el('div','sub',lien(n)+(n.prob?' · lien probable, non confirmé':'')));
    detail.appendChild(el('b','',nom(n.p)));
    detail.appendChild(el('div','sub',n.p.d||'Dates inconnues, place estimée'));
    if(c)detail.appendChild(el('div','',c[0].toUpperCase()+c.slice(1)));
    if(fois>1)detail.appendChild(el('div','sub','Présent'+(n.p.s==='F'?'e':'')+' '+fois+' fois : ancêtre par plusieurs branches'));
    a=el('a','btn','Voir la fiche');a.href='p/'+n.id+'.html';l.appendChild(a);
    if(n.e){a=el('a','btn','Partir d’ici');a.href='#'+n.id;l.appendChild(a);}
    a=el('button','x','×');a.type='button';a.setAttribute('aria-label','Fermer');a.onclick=ferme;
    detail.appendChild(l);detail.appendChild(a);detail.className='card';
  }
  function ferme(){
    actif=null;scene.className='';detail.className='hidden';
  }

  // --- Déplacement, zoom et règle des années -------------------------------------
  function pose(){
    var l=vue.clientWidth,h=vue.clientHeight;
    if(!boite)return;
    // le centre de l'écran reste toujours dans l'arbre
    x=Math.max(l/2-boite[2]*k,Math.min(l/2-boite[0]*k,x));
    y=Math.max(h/2-boite[3]*k,Math.min(h/2-boite[1]*k,y));
    scene.style.transform='translate('+x+'px,'+y+'px) scale('+k+')';
    if(kRegle!==k)gradue();
    regle.style.transform=annees.firstChild.style.transform='translateY('+y+'px)';
  }
  function gradue(){
    var pas=[10,20,50,100].filter(function(p){return p*PX*k>=44;})[0]||200,a,g,
        fin=Math.min(new Date().getFullYear(),base+boite[3]/PX+pas);
    kRegle=k;regle.textContent=annees.firstChild.textContent='';
    for(a=Math.floor((base+boite[1]/PX)/pas)*pas;a<=fin;a+=pas){
      g=el('div',a%100?'':'siecle');g.style.top=(Y(a)*k)+'px';regle.appendChild(g);
      g=el('span',a%100?'':'siecle',a);g.style.top=(Y(a)*k-9)+'px';annees.firstChild.appendChild(g);
    }
  }
  function centre(){ // la racine en bas : l'arbre se découvre en remontant
    var l=vue.clientWidth,h=vue.clientHeight,r=noeuds[0];
    k=Math.max(.62,Math.min(1,(l-MARGE)/(5*COL)));
    x=(l+MARGE)/2;y=h-76-Math.max(Y(r.z),Y(r.a)+26)*k;pose();
  }
  function entier(){
    var l=vue.clientWidth,h=vue.clientHeight,bl=boite[2]-boite[0],bh=boite[3]-boite[1];
    k=Math.max(.04,Math.min(1,(l-MARGE-20)/bl,(h-90)/bh));
    x=(l+MARGE)/2-k*(boite[0]+bl/2);y=(h-60)/2-k*(boite[1]+bh/2);pose();
  }
  function zoom(f,cx,cy){
    var n=Math.max(.04,Math.min(2.5,k*f));x=cx-(cx-x)*n/k;y=cy-(cy-y)*n/k;k=n;pose();
  }

  var doigts={},bouge=false,dep=null,vx=0,vy=0,der=0,elan=0,
      calme=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
  function pts(){return Object.keys(doigts).map(function(i){return doigts[i];});}
  vue.addEventListener('pointerdown',function(e){
    if(e.button||e.target.closest('.outils,#detail'))return;
    cancelAnimationFrame(elan);vx=vy=0;
    if(!pts().length){bouge=false;dep=[e.clientX,e.clientY];}
    doigts[e.pointerId]=[e.clientX,e.clientY];});
  window.addEventListener('pointermove',function(e){
    var av=doigts[e.pointerId];if(!av||!moi)return;
    var ps=pts();
    if(!bouge&&ps.length<2&&Math.hypot(e.clientX-dep[0],e.clientY-dep[1])<7)return;
    if(!bouge){bouge=true;vue.classList.add('drag');}
    var o=ps.length>1?ps.filter(function(p){return p!==av;})[0]:null,r=vue.getBoundingClientRect(),
        dx=e.clientX-av[0],dy=e.clientY-av[1],dt=Math.max(1,e.timeStamp-der);
    der=e.timeStamp;
    if(o){
      var d0=Math.hypot(av[0]-o[0],av[1]-o[1]),d1=Math.hypot(e.clientX-o[0],e.clientY-o[1]);
      x+=dx/2;y+=dy/2;vx=vy=0;
      if(d0>10)zoom(d1/d0,(e.clientX+o[0])/2-r.left,(e.clientY+o[1])/2-r.top);
    }else{
      x+=dx;y+=dy;pose();
      if(dt<100){vx=.7*vx+.3*dx/dt;vy=.7*vy+.3*dy/dt;}
    }
    doigts[e.pointerId]=[e.clientX,e.clientY];});
  function fin(e){
    if(!doigts[e.pointerId])return;
    delete doigts[e.pointerId];if(pts().length)return;
    vue.classList.remove('drag');
    if(!bouge||calme||e.timeStamp-der>60||Math.hypot(vx,vy)<.15)return;
    var t0=performance.now(); // le geste continue sur sa lancée, comme un défilement
    (function glisse(){elan=requestAnimationFrame(function(t){
      var dt=Math.min(40,Math.max(0,t-t0)),f=Math.exp(-dt/325);t0=t;
      x+=vx*dt;y+=vy*dt;vx*=f;vy*=f;pose();
      if(Math.hypot(vx,vy)>.02)glisse();});})();
  }
  window.addEventListener('pointerup',fin);window.addEventListener('pointercancel',fin);
  vue.addEventListener('click',function(e){
    if(bouge&&e.detail){e.preventDefault();e.stopPropagation();return;}
    if(!e.target.closest('.vie,.outils,#detail'))ferme();
  },true);
  vue.addEventListener('dragstart',function(e){e.preventDefault();});
  // Molette : défiler dans le temps ; avec Ctrl, ou en pinçant le pavé tactile : zoomer
  vue.addEventListener('wheel',function(e){
    if(!moi)return;e.preventDefault();cancelAnimationFrame(elan);
    var r=vue.getBoundingClientRect(),u=e.deltaMode?18:1;
    if(e.ctrlKey||e.metaKey)zoom(Math.exp(-e.deltaY*u*.01),e.clientX-r.left,e.clientY-r.top);
    else{x-=e.deltaX*u;y-=e.deltaY*u;pose();}
  },{passive:false});
  // Au clavier, le navigateur fait défiler la zone : on déplace l'arbre à la place
  vue.addEventListener('scroll',function(){x-=vue.scrollLeft;y-=vue.scrollTop;vue.scrollLeft=vue.scrollTop=0;pose();});

  // --- Choix de la personne --------------------------------------------------------
  function ancetres(id){
    var vus={},file=[id];vus[id]=1;
    while(file.length)data[file.pop()].p.forEach(function(q){if(connu(q)&&!vus[q]){vus[q]=1;file.push(q);}});
    return Object.keys(vus).length-1;
  }
  function range(){trouves.textContent='';trouves.classList.add('hidden');}
  function cherche(){
    var mots=norm(qui.value.trim());range();
    if(!data||mots.length<2)return;
    mots=mots.split(/\s+/);
    var l=liste.filter(function(p){return mots.every(function(w){return p.k.indexOf(w)>=0;});});
    l.slice(0,50).forEach(function(q){
      var p=data[q.i],a=el('a','row'),t=el('span','t'),n=ancetres(q.i);
      a.href='#'+q.i;a.appendChild(el('span','dot '+p.s));
      t.appendChild(el('div','n',nom(p)));
      t.appendChild(el('div','d',(p.d?p.d+' · ':'')+(n?n+(n>1?' ancêtres':' ancêtre'):'aucun ancêtre publié')));
      a.appendChild(t);a.onclick=function(){qui.blur();range();if(q.i===moi)va();};
      trouves.appendChild(a);
    });
    if(!l.length)trouves.appendChild(el('div','row','Aucun résultat'));
    if(l.length>50)trouves.appendChild(el('div','row sub','Précise le nom pour voir les autres'));
    trouves.classList.remove('hidden');
  }
  function va(){
    var id=decodeURIComponent(location.hash.slice(1))||vue.getAttribute('data-depart'),
        ok=connu(id)&&data[id].t;
    cancelAnimationFrame(elan);range();
    msg.className=ok?'hidden':'';
    if(!ok){
      msg.textContent=connu(id)?'Aucune date ne permet de placer cette personne dans le temps.':'Personne introuvable dans l’arbre.';
      scene.textContent=regle.textContent=annees.firstChild.textContent='';noeuds=[];boite=null;moi=null;detail.className='hidden';
      $('legende').className='hidden';qui.value=connu(id)?nom(data[id]):'';return;
    }
    moi=id;base=data[id].t[0];qui.value=nom(data[id]);
    document.title=nom(data[id])+' – '+titre;
    place(id);dessine();centre();
  }
  function bouton(id,f){$(id).onclick=function(){if(moi){cancelAnimationFrame(elan);f();}};}
  bouton('moins',function(){zoom(1/1.3,vue.clientWidth/2,vue.clientHeight/2);});
  bouton('zplus',function(){zoom(1.3,vue.clientWidth/2,vue.clientHeight/2);});
  bouton('recentrer',centre);bouton('tout',entier);
  qui.addEventListener('input',cherche);
  qui.addEventListener('focus',function(){qui.select();});
  qui.addEventListener('keydown',function(e){
    var a=trouves.querySelector('a');
    if(e.key==='Enter'&&a)a.click();
    if(e.key==='Escape')range();
  });
  document.addEventListener('click',function(e){if(!e.target.closest('.choix'))range();});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')ferme();});
  window.addEventListener('hashchange',function(){if(data)va();});
  var larg=vue.clientWidth,ht=vue.clientHeight;
  window.addEventListener('resize',function(){x+=(vue.clientWidth-larg)/2;y+=vue.clientHeight-ht;
    larg=vue.clientWidth;ht=vue.clientHeight;kRegle=0;if(moi)pose();});
  fetch('arbre.json').then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(d){
    data=d;
    liste=Object.keys(d).map(function(i){return {i:i,k:norm(nom(d[i])),n:norm(d[i].n+' '+d[i].g)};})
      .sort(function(p,q){return p.n<q.n?-1:p.n>q.n?1:0;});
    va();
  }).catch(function(){msg.textContent='Impossible de charger l’arbre. Réessaie dans un instant.';msg.className='';});
})();
