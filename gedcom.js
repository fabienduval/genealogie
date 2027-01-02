// « Télécharger ses ancêtres (.ged) » sur les fiches : lit le .ged public de la version
// choisie (7.0 ou 5.5.1), sans personne vivante, et n'en garde que la personne, ses ancêtres et leurs sources.
(function(){
  function extrait(texte,depart,nom){
    var fiches={},ordre=[],tete='';
    texte.split(/\n(?=0 )/).forEach(function(b){
      var m=/^0 (@[^@]+@) (\w+)/.exec(b);
      if(m){fiches[m[1]]={type:m[2],faits:b.replace(/\n$/,'').split(/\n(?=1 )/)};ordre.push(m[1]);}
      else if(/^0 HEAD/.test(b))tete=b.replace(/\n1 FILE .*/,'\n1 FILE '+nom);
    });
    function cible(fait,tag){var m=/^1 (\w+) (@[^@]+@)/.exec(fait);return m&&m[1]===tag?m[2]:null;}
    if(!fiches[depart])throw new Error('fiche absente');
    // Comme sur le site : les parents certains, sinon les parents probables
    var garde={},lien={},todo=[depart];garde[depart]=1;
    while(todo.length){
      var i=todo.pop(),liens=fiches[i].faits.filter(function(f){return cible(f,'FAMC');});
      var l=liens.filter(function(f){return !/\n2 STAT challenged/i.test(f);})[0]||liens[0];
      if(!l)continue;
      var fam=cible(l,'FAMC'),parents=fiches[fam].faits.map(function(f){return cible(f,'HUSB')||cible(f,'WIFE');})
        .filter(Boolean);
      if(!parents.length)continue;
      lien[i]=fam;garde[fam]=1;
      parents.forEach(function(p){if(!garde[p]){garde[p]=1;todo.push(p);}});
    }
    function utile(id,fait){
      var m=/^1 (FAMC|FAMS|HUSB|WIFE|CHIL|ASSO) (@[^@]+@)/.exec(fait);
      if(!m)return true;
      if(m[1]==='FAMC')return lien[id]===m[2];
      if(m[1]==='CHIL')return lien[m[2]]===id;
      return !!garde[m[2]];
    }
    var corps={};
    ordre.forEach(function(id){
      if(garde[id])corps[id]=fiches[id].faits.filter(function(f){return utile(id,f);}).join('\n');
    });
    Object.keys(corps).forEach(function(id){
      (corps[id].match(/^\d+ SOUR @[^@]+@/gm)||[]).forEach(function(s){garde[s.replace(/^\d+ SOUR /,'')]=1;});
    });
    return [tete].concat(ordre.filter(function(id){return garde[id]||fiches[id].type==='SUBM';})
      .map(function(id){return corps[id]||fiches[id].faits.join('\n');}),['0 TRLR','']).join('\n');
  }
  if(typeof module!=='undefined'){module.exports=extrait;return;}

  document.querySelectorAll('button[data-ged]').forEach(function(b){
    var n=b.querySelector('.n'),libelle=n.textContent;
    b.addEventListener('click',function(){
      b.disabled=true;n.textContent='Préparation…';
      fetch(b.dataset.ged).then(function(r){if(!r.ok)throw 0;return r.text();}).then(function(t){
        var url=URL.createObjectURL(new Blob([extrait(t,b.dataset.id,b.dataset.nom)],{type:'application/octet-stream'}));
        var a=document.createElement('a');a.href=url;a.download=b.dataset.nom;
        document.body.appendChild(a);a.click();a.remove();
        setTimeout(function(){URL.revokeObjectURL(url);},60000);
        n.textContent=libelle;
      }).catch(function(){n.textContent='Échec, toucher pour réessayer';}).then(function(){b.disabled=false;});
    });
  });
})();
