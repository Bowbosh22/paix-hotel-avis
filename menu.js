/* En-tête et menu de l'espace direction. */
(function(){
function account(){
var o=document.getElementById('acct');if(o){o.remove();return}
var rl={direction:'Direction',reception:'Réception'}[Auth.role()]||Auth.role();
o=document.createElement('div');o.id='acct';
o.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem';
o.innerHTML='<form style="background:#fff;border-radius:.9rem;max-width:380px;width:100%;padding:1.3rem 1.2rem;font:15px/1.4 system-ui,sans-serif;color:#111" autocomplete="off">'+
'<h2 style="margin:0 0 .8rem;font-size:1.05rem">Mon compte</h2>'+
'<p style="margin:0 0 .15rem;font-size:.8rem;color:#666">E-mail</p><p style="margin:0 0 .6rem;font-weight:600;word-break:break-all">'+(Auth.email()||'—')+'</p>'+
'<p style="margin:0 0 .15rem;font-size:.8rem;color:#666">Rôle</p><p style="margin:0 0 1rem;font-weight:600">'+rl+'</p>'+
'<p style="margin:0 0 .4rem;font-size:.8rem;color:#666;text-transform:uppercase;letter-spacing:.05em">Changer le mot de passe</p>'+
'<input id="ac1" type="password" placeholder="Mot de passe actuel" autocomplete="current-password" style="width:100%;box-sizing:border-box;padding:.6rem;margin-bottom:.45rem;border:1px solid #ccc;border-radius:.5rem;font:inherit">'+
'<input id="ac2" type="password" placeholder="Nouveau mot de passe (8 caractères min.)" autocomplete="new-password" style="width:100%;box-sizing:border-box;padding:.6rem;margin-bottom:.45rem;border:1px solid #ccc;border-radius:.5rem;font:inherit">'+
'<input id="ac3" type="password" placeholder="Confirmer le nouveau mot de passe" autocomplete="new-password" style="width:100%;box-sizing:border-box;padding:.6rem;margin-bottom:.6rem;border:1px solid #ccc;border-radius:.5rem;font:inherit">'+
'<p id="acm" role="status" style="min-height:1.2em;margin:0 0 .6rem;font-size:.85rem"></p>'+
'<div style="display:flex;gap:.5rem;justify-content:flex-end"><button type="button" id="acx" class="pill">Fermer</button><button type="submit" id="acs" class="pill" style="font-weight:700">Enregistrer</button></div></form>';
document.body.appendChild(o);
var m=o.querySelector('#acm');function say(t,ok){m.textContent=t;m.style.color=ok?'#1a7f37':'#b3261e'}
o.addEventListener('click',function(e){if(e.target===o)o.remove()});
o.querySelector('#acx').onclick=function(){o.remove()};
o.querySelector('form').addEventListener('submit',function(e){e.preventDefault();
 var c=o.querySelector('#ac1').value,n=o.querySelector('#ac2').value,k=o.querySelector('#ac3').value;
 if(!c||!n)return say('Remplissez les champs.');
 if(n.length<8)return say('8 caractères minimum.');
 if(n!==k)return say('Les deux mots de passe ne sont pas identiques.');
 if(n===c)return say('Le nouveau mot de passe doit être différent.');
 var b=o.querySelector('#acs');b.disabled=true;say('Enregistrement…',true);
 Auth.changePw(c,n).then(function(){say('Mot de passe modifié.',true);['#ac1','#ac2','#ac3'].forEach(function(s){o.querySelector(s).value=''});b.disabled=false},function(er){say(er.message||'Erreur.');b.disabled=false});
});
}
function build(){
var el=document.getElementById('hdr');if(!el)return;
var act=el.getAttribute('data-active');
var items=[['accueil.html','Accueil','home'],['admin.html','Avis','dash'],['stats.html','Stats','stats'],['clients.html','Clients','clients'],['reservations.html','Réservations','resa'],['exports.html','Exports','exports'],['qr.html','QR codes','qr']];
if(Auth.role()!=='direction')items=items.filter(function(i){return i[2]!=='exports'&&i[2]!=='qr'});
if(Auth.role()==='reception')items=items.filter(function(i){return i[2]==='resa'});
el.className='hdr noprint';
el.innerHTML='<div class="top"><div class="wm"><b>LA PAIX</b><i>HÔTEL</i></div><span><button type="button" class="pill" id="acc2">Mon compte</button> <button type="button" class="pill" id="out2">Quitter</button></span></div>'+
 '<nav class="menu" aria-label="Espace direction">'+items.map(function(i){return '<a href="'+i[0]+'"'+(i[2]===act?' aria-current="page"':'')+'>'+i[1]+'</a>'}).join('')+'</nav>';
if(window.Resa){Resa.ready().then(function(){var n=Resa.all().filter(function(r){return (r.statut||'Nouvelle')==='Nouvelle'}).length,a=el.querySelector('a[href="reservations.html"]');
  if(n&&a&&!a.querySelector('.nb')){var b=document.createElement('span');b.className='nb';b.textContent=n;a.appendChild(b)}})}
document.getElementById('acc2').addEventListener('click',account);
document.getElementById('out2').addEventListener('click',function(){Auth.out();location.href='admin.html'});
}
window.Menu={build:build,account:account};
build();
})();
