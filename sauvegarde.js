/* Sauvegarde complète : avis, réservations, abonnés et clients premium dans un seul fichier ZIP
   (un CSV par table lisible dans Excel + une copie brute .json). Réservé à la direction. */
(function(){
'use strict';
var $=function(i){return document.getElementById(i)};
var C=window.PAIX_CFG||window.LEON_CFG||{},HOTEL=window.PAIX_CFG?'hotel-de-la-paix':'leon-hotel';
var LAST=HOTEL+'_derniere_sauvegarde';
var TABLES=[['reviews','avis'],['reservations','reservations'],['abonnes','abonnes'],['clients_premium','clients-premium']];
function pad(n){return n<10?'0'+n:''+n}
function today(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
/* --- état "dernière sauvegarde" (rappel visible dans l'espace direction) --- */
function status(){
  var el=$('bkinfo');if(!el)return;var t=0;try{t=parseInt(localStorage.getItem(LAST)||'0',10)||0}catch(e){}
  if(!t){el.textContent='Aucune sauvegarde faite depuis cet appareil. Faites-en une dès maintenant.';el.className='bk-warn';return}
  var j=Math.floor((Date.now()-t)/86400000);
  el.textContent='Dernière sauvegarde : '+(j<=0?"aujourd'hui":'il y a '+j+' jour'+(j>1?'s':''))+(j>31?' — il est temps d\'en refaire une.':'.');
  el.className=j>31?'bk-warn':'';
}
/* --- CSV générique --- */
function cell(v){if(v==null)return '';if(typeof v==='object')v=JSON.stringify(v);v=String(v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'}
function toCsv(rows){
  if(!rows.length)return '﻿(aucune donnée)\r\n';
  var keys=[];rows.forEach(function(r){Object.keys(r).forEach(function(k){if(keys.indexOf(k)<0)keys.push(k)})});
  return '﻿'+[keys.map(cell).join(';')].concat(rows.map(function(r){return keys.map(function(k){return cell(r[k])}).join(';')})).join('\r\n');
}
/* --- ZIP minimal (sans compression) --- */
var CRC=(function(){var t=[],c,n,k;for(n=0;n<256;n++){c=n;for(k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(b){var c=0xFFFFFFFF;for(var i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function u16(n){return [n&255,(n>>>8)&255]}function u32(n){return [n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255]}
function zip(files){
  var enc=new TextEncoder(),parts=[],cd=[],off=0,d=new Date(),
      dt=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate(),tm=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1);
  files.forEach(function(f){
    var name=enc.encode(f.name),data=enc.encode(f.text),crc=crc32(data);
    var h=[].concat(u32(0x04034b50),u16(20),u16(0x0800),u16(0),u16(tm),u16(dt),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0));
    parts.push(new Uint8Array(h),name,data);
    cd.push([].concat(u32(0x02014b50),u16(20),u16(20),u16(0x0800),u16(0),u16(tm),u16(dt),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(off)),Array.prototype.slice.call(name));
    off+=h.length+name.length+data.length;
  });
  var cdLen=0;cd.forEach(function(a){cdLen+=a.length;parts.push(new Uint8Array(a))});
  parts.push(new Uint8Array([].concat(u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),u32(cdLen),u32(off),u16(0))));
  return new Blob(parts,{type:'application/zip'});
}
function save(blob,name){var u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},1500)}
/* --- récupération des données --- */
function fetchAll(table,tok){
  return fetch(C.SUPABASE_URL+'/rest/v1/'+table+'?select=*&order=created_at.desc&limit=10000',{headers:{apikey:C.SUPABASE_ANON_KEY,Authorization:'Bearer '+tok}})
    .then(function(r){if(!r.ok)throw new Error(r.status);return r.json()});
}
function run(){
  var b=$('bk'),msg=$('bkmsg');
  if(!C.SUPABASE_URL){msg.textContent='Base de données non configurée : rien à sauvegarder.';return}
  b.disabled=true;msg.textContent='Préparation de la sauvegarde…';
  Auth.token().then(function(tok){
    return Promise.all(TABLES.map(function(t){return fetchAll(t[0],tok).then(function(rows){return {t:t,rows:rows}},function(e){return {t:t,err:String(e&&e.message||e)}})}));
  }).then(function(res){
    var files=[],raw={},notes=[],total=0;
    res.forEach(function(r){
      if(r.err){notes.push('- '+r.t[0]+' : non sauvegardée (erreur '+r.err+')');return}
      files.push({name:r.t[1]+'.csv',text:toCsv(r.rows)});raw[r.t[0]]=r.rows;total+=r.rows.length;
    });
    files.push({name:'copie-complete.json',text:JSON.stringify(raw,null,1)});
    files.push({name:'LISEZMOI.txt',text:'Sauvegarde du '+today()+' — '+HOTEL+'\r\n\r\nLes fichiers .csv s\'ouvrent dans Excel ou Google Sheets (séparateur ";").\r\ncopie-complete.json contient les mêmes données brutes, pour une restauration.\r\nGardez ce fichier sur votre ordinateur, pas seulement dans l\'espace interne.\r\n'+(notes.length?'\r\nAttention :\r\n'+notes.join('\r\n')+'\r\n':'')});
    save(zip(files),'sauvegarde-'+HOTEL+'-'+today()+'.zip');
    if(!notes.length){try{localStorage.setItem(LAST,String(Date.now()))}catch(e){}}
    msg.textContent=notes.length?'Sauvegarde téléchargée, mais incomplète : '+notes.join(' '):'Sauvegarde téléchargée ('+total+' enregistrements). Rangez-la dans un dossier daté.';
    status();
  }).catch(function(){msg.textContent='Impossible de préparer la sauvegarde. Reconnectez-vous puis réessayez.'}).then(function(){b.disabled=false});
}
if($('bk')){$('bk').addEventListener('click',run);status()}
})();
