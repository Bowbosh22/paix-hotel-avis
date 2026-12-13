/* Accès aux données et à l'authentification.
   - Mode démonstration (config.js vide) : localStorage + mot de passe de démo.
   - Mode en ligne (config.js rempli) : base Supabase, comptes e-mail + mot de passe, rôles. */
(function(){
'use strict';
var CFG=window.PAIX_CFG||{},URL_=String(CFG.SUPABASE_URL||'').replace(/\/+$/,''),KEY_=String(CFG.SUPABASE_ANON_KEY||'').trim();
var REMOTE=!!(URL_&&KEY_);
var LKEY='paix_avis_v1',SKEY='paix_sess',DEMO_PW='paix2026',AK='paix_admin';
var mem=[],cache=[];
window.SVC={hebergement:'Hébergement',restaurant:'Restaurant',bar:'Bar & salon',snack:'Snack-bar'};
window.STATUTS=['Nouveau','En cours','Traité','Clos'];

function http(method,path,o){
  o=o||{};var h={apikey:KEY_,'Content-Type':'application/json'};if(o.token)h['Authorization']='Bearer '+o.token;
  if(o.h)for(var k in o.h)h[k]=o.h[k];
  var ctl=typeof AbortController!=='undefined'?new AbortController():null,tm=ctl&&setTimeout(function(){ctl.abort()},20000);
  return fetch(URL_+path,{method:method,headers:h,body:o.body?JSON.stringify(o.body):undefined,signal:ctl?ctl.signal:undefined}).then(function(r){
    if(tm)clearTimeout(tm);
    return r.text().then(function(t){
      var d=null;try{d=t?JSON.parse(t):null}catch(e){}
      if(!r.ok){var e=new Error((d&&(d.message||d.msg||d.error_description||d.hint))||('Erreur '+r.status));e.status=r.status;e.body=d;throw e}
      return {status:r.status,data:d};
    });
  },function(err){if(tm)clearTimeout(tm);var e=new Error('Connexion impossible. Vérifiez votre accès Internet.');e.network=true;throw e});
}
function sess(){try{return JSON.parse(localStorage.getItem(SKEY)||'null')}catch(e){return null}}
function setSess(s){try{if(s)localStorage.setItem(SKEY,JSON.stringify(s));else localStorage.removeItem(SKEY)}catch(e){}}
function now(){return Math.floor(Date.now()/1000)}
function mk(d,old){return {access_token:d.access_token,refresh_token:d.refresh_token,expires_at:now()+(d.expires_in||3600),user:{id:d.user&&d.user.id||old&&old.user.id,email:d.user&&d.user.email||old&&old.user.email},role:old&&old.role}}

window.Auth={
  remote:REMOTE,
  isIn:function(){
    if(!REMOTE){try{return sessionStorage.getItem(AK)==='1'}catch(e){return false}}
    var s=sess();return !!(s&&s.refresh_token&&s.role);
  },
  role:function(){if(!REMOTE)return 'direction';var s=sess();return s&&s.role||''},
  email:function(){var s=sess();return s&&s.user&&s.user.email||''},
  login:function(email,pw){
    if(!REMOTE){
      if(/^(localhost|127\.0\.0\.1)$/.test(location.hostname)&&String(pw).trim()===DEMO_PW){try{sessionStorage.setItem(AK,'1')}catch(e){}touch();return Promise.resolve({role:'direction'})}
      return Promise.reject(new Error('Mot de passe incorrect.'));
    }
    return http('POST','/auth/v1/token?grant_type=password',{body:{email:String(email).trim(),password:pw}}).then(function(r){
      var s=mk(r.data);
      return http('GET','/rest/v1/staff?select=role&user_id=eq.'+encodeURIComponent(s.user.id),{token:s.access_token}).then(function(q){
        if(!q.data||!q.data.length)throw new Error("Ce compte n'a pas accès à l'espace direction.");
        s.role=q.data[0].role;setSess(s);touch();return s;
      });
    },function(e){if(e.status===400||e.status===401||e.status===422)throw new Error('E-mail ou mot de passe incorrect.');throw e});
  },
  token:function(){
    var s=sess();if(!s)return Promise.reject(new Error('Session expirée'));
    if(s.expires_at-60>now())return Promise.resolve(s.access_token);
    return http('POST','/auth/v1/token?grant_type=refresh_token',{body:{refresh_token:s.refresh_token}}).then(function(r){
      var n=mk(r.data,s);n.role=s.role;setSess(n);return n.access_token;
    },function(e){if(!e.network){setSess(null)}throw e});
  },
  changePw:function(cur,np){
    if(!REMOTE)return Promise.reject(new Error('Indisponible en mode démo.'));
    var em=Auth.email();
    return http('POST','/auth/v1/token?grant_type=password',{body:{email:em,password:cur}}).then(function(r){
      return http('PUT','/auth/v1/user',{token:r.data.access_token,body:{password:np}});
    },function(e){if(e.status===400||e.status===401||e.status===422)throw new Error('Mot de passe actuel incorrect.');throw e});
  },
  out:function(){
    if(!REMOTE){try{sessionStorage.removeItem(AK)}catch(e){}return}
    var s=sess();setSess(null);readyP=null;cache=[];rready=null;rcache=[];
    if(s)http('POST','/auth/v1/logout',{token:s.access_token}).catch(function(){});
  }
};

/* Déconnexion automatique après 30 min sans activité (partagée entre les onglets). */
var IDLE=30*60*1000,ACT=SKEY+'_act',lastW=0;
function lastAct(){try{return +localStorage.getItem(ACT)||0}catch(e){return 0}}
function touch(){lastW=Date.now();try{localStorage.setItem(ACT,String(lastW))}catch(e){}}
function idleCheck(){
  if(!Auth.isIn())return;
  var l=lastAct();
  if(!l){touch();return}
  if(Date.now()-l>IDLE){Auth.out();try{localStorage.removeItem(ACT)}catch(e){}if(!/admin\.html$/.test(location.pathname)||!document.getElementById('login')||document.getElementById('login').hidden)location.replace('admin.html?expire=1');else location.reload()}
}
function onAct(){if(Auth.isIn()&&Date.now()-lastW>15000)touch()}
['mousemove','mousedown','keydown','scroll','touchstart','click'].forEach(function(ev){window.addEventListener(ev,onAct,{passive:true,capture:true})});
document.addEventListener('visibilitychange',function(){if(!document.hidden)idleCheck()});
window.addEventListener('focus',idleCheck);
setInterval(idleCheck,20000);
idleCheck();

/* Accès restreint : la réception ne voit que les pages listées ici (à élargir plus tard si la direction le décide). */
var REC_PAGES=['reservations.html','reinitialiser.html'];
Auth.canSee=function(p){return Auth.role()!=='reception'||REC_PAGES.indexOf(p)>-1};
(function(){
  if(!Auth.isIn()||Auth.role()!=='reception')return;
  var p=location.pathname.split('/').pop()||'index.html';
  if(REC_PAGES.indexOf(p)<0)location.replace('reservations.html');
})();

function fromRow(r){
  var has=r.prenom||r.nom||r.tel||r.email;
  return {id:r.id,date:r.created_at,service:r.service,lieu:r.lieu||null,note:r.note,details:r.details||{},comment:r.comment||'',lang:r.lang||'fr',
    contact:has?{prenom:r.prenom||'',nom:r.nom||'',tel:r.tel||'',email:r.email||''}:null,recontact:!!r.recontact,marketing:!!r.marketing,
    statut:r.statut||'Nouveau',historique:r.historique||[],noteInterne:r.note_interne||''};
}
function toRow(a){
  var c=a.contact||{};
  return {id:a.id,service:a.service,lieu:a.lieu||null,note:a.note,details:a.details||{},comment:a.comment||null,lang:a.lang||'fr',
    prenom:c.prenom||null,nom:c.nom||null,tel:c.tel||null,email:c.email||null,recontact:!!a.recontact,
    marketing:a.marketing?true:undefined};
}
function fetchAll(){
  var out=[],from=0,step=1000;
  function page(){
    return Auth.token().then(function(t){return http('GET','/rest/v1/reviews?select=*&order=created_at.asc',{token:t,h:{'Range-Unit':'items',Range:from+'-'+(from+step-1)}})}).then(function(r){
      var d=r.data||[];out=out.concat(d);
      if(d.length===step&&out.length<20000){from+=step;return page()}
      return out;
    });
  }
  return page();
}
function bar(msg){
  if(!document.body)return;
  var b=document.getElementById('dberr');
  if(!b){b=document.createElement('div');b.id='dberr';b.setAttribute('role','alert');
    b.style.cssText='position:fixed;left:0;right:0;top:0;z-index:99999;background:#b3261e;color:#fff;font:600 14px system-ui,sans-serif;padding:10px 14px;text-align:center';document.body.appendChild(b)}
  b.textContent=msg;
}
var readyP=null;
window.Store={
  remote:REMOTE,
  ready:function(){
    if(readyP)return readyP;
    if(!REMOTE||!Auth.isIn())return Promise.resolve();
    if(readyP)return readyP;
    readyP=fetchAll().then(function(rows){cache=rows.map(fromRow)},function(e){
      if(!Auth.isIn()){location.replace('admin.html');return}
      bar(e.message||'Impossible de charger les avis.');
    });
    return readyP;
  },
  all:function(){
    if(REMOTE)return cache.slice();
    try{return JSON.parse(localStorage.getItem(LKEY)||'[]')}catch(e){return mem.slice()}
  },
  save:function(l){if(REMOTE)return;try{localStorage.setItem(LKEY,JSON.stringify(l))}catch(e){mem=l}},
  add:function(a){
    if(REMOTE)return http('POST','/rest/v1/reviews',{body:toRow(a),h:{Prefer:'return=minimal'}});
    var l=this.all();l.push(a);this.save(l);return Promise.resolve();
  },
  clear:function(){this.save([])},
  update:function(id,fn){
    if(!REMOTE){var l=this.all();for(var i=0;i<l.length;i++){if(l[i].id===id){fn(l[i]);break}}this.save(l);return Promise.resolve(true)}
    var o=null;for(var j=0;j<cache.length;j++){if(cache[j].id===id){o=cache[j];break}}
    if(!o)return Promise.resolve(false);fn(o);
    return Auth.token().then(function(t){return http('PATCH','/rest/v1/reviews?id=eq.'+encodeURIComponent(id),{token:t,h:{Prefer:'return=minimal'},body:{statut:o.statut||'Nouveau',note_interne:o.noteInterne||null,historique:o.historique||[]}})}).then(function(){return true},function(e){bar('Modification non enregistrée : '+e.message);return false});
  },
  watch:function(fn){
    if(!REMOTE){window.addEventListener('storage',function(e){if(e.key===LKEY)fn()});return}
    setInterval(function(){
      if(!Auth.isIn())return;
      fetchAll().then(function(rows){
        var n=rows.map(fromRow),sig=function(l){return l.length+'|'+(l.length?l[l.length-1].id:'')};
        if(sig(n)!==sig(cache)){cache=n;fn()}
      }).catch(function(){});
    },Number(CFG.POLL_MS)||30000);
  },
  cfg:function(){try{return JSON.parse(localStorage.getItem('paix_cfg')||'{}')}catch(e){return {}}},
  setCfg:function(c){try{localStorage.setItem('paix_cfg',JSON.stringify(c))}catch(e){}}
};

/* ---- Demandes de réservation (même principe que les avis) ---- */
var RKEY='paix_resa_v1',rcache=[],rmem=[],rready=null;
function fromRowR(r){
  return {id:r.id,date:r.created_at,arrivee:r.arrivee,depart:r.depart,personnes:r.personnes,chambre:r.chambre,total:r.total_estime,
    nom:r.nom,tel:r.tel,email:r.email||'',canal:r.canal||'whatsapp',message:r.message||'',lang:r.lang||'fr',
    statut:r.statut||'Nouvelle',historique:r.historique||[],noteInterne:r.note_interne||''};
}
function fetchAllR(){
  var out=[],from=0,step=1000;
  function page(){
    return Auth.token().then(function(t){return http('GET','/rest/v1/reservations?select=*&order=created_at.asc',{token:t,h:{'Range-Unit':'items',Range:from+'-'+(from+step-1)}})}).then(function(r){
      var d=r.data||[];out=out.concat(d);
      if(d.length===step&&out.length<20000){from+=step;return page()}
      return out;
    });
  }
  return page();
}
window.Resa={
  remote:REMOTE,
  ready:function(){
    if(rready)return rready;
    if(!REMOTE||!Auth.isIn())return Promise.resolve();
    rready=fetchAllR().then(function(rows){rcache=rows.map(fromRowR)},function(e){
      if(!Auth.isIn()){location.replace('admin.html');return}
      bar(e.message||'Impossible de charger les réservations.');
    });
    return rready;
  },
  all:function(){
    if(REMOTE)return rcache.slice();
    try{return JSON.parse(localStorage.getItem(RKEY)||'[]')}catch(e){return rmem.slice()}
  },
  save:function(l){if(REMOTE)return;try{localStorage.setItem(RKEY,JSON.stringify(l))}catch(e){rmem=l}},
  update:function(id,fn){
    if(!REMOTE){var l=this.all();for(var i=0;i<l.length;i++){if(l[i].id===id){fn(l[i]);break}}this.save(l);return Promise.resolve(true)}
    var o=null;for(var j=0;j<rcache.length;j++){if(rcache[j].id===id){o=rcache[j];break}}
    if(!o)return Promise.resolve(false);fn(o);
    return Auth.token().then(function(t){return http('PATCH','/rest/v1/reservations?id=eq.'+encodeURIComponent(id),{token:t,h:{Prefer:'return=minimal'},body:{statut:o.statut||'Nouvelle',note_interne:o.noteInterne||null,historique:o.historique||[]}})}).then(function(){return true},function(e){bar('Modification non enregistrée : '+e.message);return false});
  },
  watch:function(fn){
    if(!REMOTE){window.addEventListener('storage',function(e){if(e.key===RKEY)fn()});return}
    setInterval(function(){
      if(!Auth.isIn())return;
      fetchAllR().then(function(rows){
        var n=rows.map(fromRowR),sig=function(l){return l.length+'|'+(l.length?l[l.length-1].id:'')};
        if(sig(n)!==sig(rcache)){rcache=n;fn()}
      }).catch(function(){});
    },Number(CFG.POLL_MS)||30000);
  }
};

/* ---- Clients premium : repérés en interne seulement (le client ne voit rien) ---- */
var PKEY='paix_prem_v1',pcache=[],pmem=[],pready=null;
function pd(t){return String(t||'').replace(/\D/g,'').slice(-9)}
window.Prem={
  ready:function(){
    if(pready)return pready;
    if(!REMOTE||!Auth.isIn())return Promise.resolve();
    pready=Auth.token().then(function(t){return http('GET','/rest/v1/clients_premium?select=*&order=created_at.asc',{token:t})}).then(function(r){pcache=r.data||[]},function(){pcache=[]});
    return pready;
  },
  all:function(){if(REMOTE)return pcache.slice();try{return JSON.parse(localStorage.getItem(PKEY)||'[]')}catch(e){return pmem.slice()}},
  find:function(r){
    var m=String(r.email||'').trim().toLowerCase(),d=pd(r.tel),l=this.all();
    for(var i=0;i<l.length;i++){var p=l[i];
      if(m&&p.email&&String(p.email).trim().toLowerCase()===m)return p;
      if(d.length>=7&&p.tel&&pd(p.tel)===d)return p}
    return null;
  },
  add:function(o){
    var row={nom:o.nom,tel:o.tel||null,email:o.email||null,note:o.note||null};
    if(!REMOTE){var l=this.all();row.id='p'+Date.now();row.created_at=new Date().toISOString();l.push(row);try{localStorage.setItem(PKEY,JSON.stringify(l))}catch(e){pmem=l}return Promise.resolve(true)}
    return Auth.token().then(function(t){return http('POST','/rest/v1/clients_premium',{token:t,h:{Prefer:'return=representation'},body:row})}).then(function(r){var d=r.data&&r.data[0];if(d)pcache.push(d);return true},function(){return false});
  },
  remove:function(id){
    if(!REMOTE){var l=this.all().filter(function(p){return p.id!==id});try{localStorage.setItem(PKEY,JSON.stringify(l))}catch(e){pmem=l}return Promise.resolve(true)}
    return Auth.token().then(function(t){return http('DELETE','/rest/v1/clients_premium?id=eq.'+encodeURIComponent(id),{token:t})}).then(function(){pcache=pcache.filter(function(p){return p.id!==id});return true},function(){return false});
  }
};

/* Déconnexion automatique après 30 minutes d'inactivité (espace interne, tous onglets). */
(function(){
  if(!REMOTE)return;
  var AKEY=SKEY+'_act',LIM=30*60*1000,lastW=0;
  function touch(){var n=Date.now();if(n-lastW<15000)return;lastW=n;try{localStorage.setItem(AKEY,String(n))}catch(e){}}
  ['click','keydown','touchstart','mousemove','scroll'].forEach(function(ev){document.addEventListener(ev,touch,{passive:true})});
  touch();
  setInterval(function(){
    if(!window.Auth||!Auth.isIn())return;
    var a=0;try{a=parseInt(localStorage.getItem(AKEY)||'0',10)||0}catch(e){}
    if(a&&Date.now()-a>LIM){Auth.out();location.href='admin.html'}
  },30000);
})();
})();
