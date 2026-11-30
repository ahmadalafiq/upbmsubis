// == DASHBOARD: susunan mengikut keutamaan + seksyen boleh dikecilkan (disimpan pada pelayar) ==========
// Keutamaan: statistik -> tapisan -> ranking -> pencapaian -> aktiviti luar -> carta -> jadual -> rujukan markah.
var _DS_KEY='upbm_ds_kecil';
function _dsBaca(){ try{ return JSON.parse(localStorage.getItem(_DS_KEY)||'{}')||{}; }catch(e){ return {}; } }
function _dsSimpan(o){ try{ localStorage.setItem(_DS_KEY,JSON.stringify(o)); }catch(e){} }
function _dsKunci(card){
  var ch=card.querySelector(':scope > .ch'); var t=ch?ch.textContent:card.id||'';
  return (card.id||t).replace(/[^A-Za-z0-9]+/g,'_').slice(0,32);
}
function dsToggle(card,paksa){
  var k=_dsKunci(card), kecil=(paksa==null)?!card.classList.contains('ds-kecil'):!!paksa;
  card.classList.toggle('ds-kecil',kecil);
  var b=card.querySelector(':scope > .ch > .ds-min'); if(b){ b.textContent=kecil?'＋':'－'; b.setAttribute('aria-expanded',!kecil); b.title=kecil?'Kembangkan':'Kecilkan'; }
  if(paksa==null){ var o=_dsBaca(); if(kecil) o[k]=1; else delete o[k]; _dsSimpan(o); }
}
function dsSemua(kecil){
  var o={}; document.querySelectorAll('#pg-dashboard .ds-kad').forEach(function(c){ dsToggle(c,kecil,true); if(kecil) o[_dsKunci(c)]=1; }); _dsSimpan(o);
}
function dsSusun(){
  var pg=document.getElementById('pg-dashboard'); if(!pg||pg.getAttribute('data-ds')) return;
  pg.setAttribute('data-ds','1');
  var q=function(s){ return pg.querySelector(s); };
  var up=function(el,sel){ while(el&&el!==pg&&!(el.matches&&el.matches(sel))) el=el.parentNode; return (el&&el!==pg)?el:null; };
  // kad pencapaian dikeluarkan daripada blok ranking lama (disembunyikan) supaya kekal kelihatan
  var penc=up(q('#dash-penc'),'.card'); if(penc) penc.classList.add('mb2');
  var ph=q('.ph'), sg=q('.sgrid'), fl=q('.dash-filter-bar'), rk=q('#rk-kad'), luar=q('#dash-luar');
  var row=function(id){ return up(q(id),'.two'); };
  var tTop=up(q('#mgrid'),'.card'), tProg=up(q('#dash-prog-body'),'.card'), tSek=q('#card-sek-tiada-rekod'), tPny=up(q('#dash-pny-body'),'.card'), lama=q('.rk-lama');
  var bar=document.createElement('div'); bar.className='ds-bar'; bar.innerHTML='<span>Susunan ikut keutamaan</span><button type="button" class="btn bs bsm" onclick="dsSemua(true)">－ Kecilkan semua</button><button type="button" class="btn bs bsm" onclick="dsSemua(false)">＋ Kembangkan semua</button>';
  var urutan=[ph,sg,fl,bar,rk,penc,luar,row('#ch-bidang'),row('#ch-trend'),row('#ch-prog'),tProg,tSek,tPny,tTop,lama];
  urutan.forEach(function(el){ if(el) pg.appendChild(el); });
  // butang kecilkan pada setiap kad ber-tajuk (.ch) yang belum ada mekanisme buka/tutup sendiri
  var o=_dsBaca();
  Array.prototype.forEach.call(pg.querySelectorAll('.card'),function(c){
    if(up(c,'.rk-lama')&&!c.contains(q('#dash-penc'))) return;
    var ch=c.querySelector(':scope > .ch'); if(!ch||ch.querySelector('.cbtn')||ch.querySelector('.ds-min')) return;
    c.classList.add('ds-kad');
    var b=document.createElement('button'); b.type='button'; b.className='ds-min'; b.textContent='－'; b.setAttribute('aria-expanded','true'); b.title='Kecilkan';
    b.onclick=function(){ dsToggle(c); };
    if(!ch.querySelector('.ml')) b.style.marginLeft='auto'; ch.appendChild(b);
    if(o[_dsKunci(c)]) dsToggle(c,true,true);
  });
  // penapis: boleh dikecilkan juga
  if(fl){ var tt=fl.querySelector('.dash-filter-title'); if(tt){ var fb=document.createElement('button'); fb.type='button'; fb.className='ds-min'; fb.textContent='－'; fb.title='Kecilkan tapisan'; fb.onclick=function(){ var k=fl.classList.toggle('ds-kecil'); fb.textContent=k?'＋':'－'; var s=_dsBaca(); if(k) s.tapisan=1; else delete s.tapisan; _dsSimpan(s); }; tt.appendChild(fb); if(o.tapisan){ fl.classList.add('ds-kecil'); fb.textContent='＋'; } } }
}
dsSusun();
