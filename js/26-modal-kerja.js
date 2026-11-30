// == MODAL KERJA: tukar KANDUNGAN, bukan modal ======================================
// Apabila satu modal kerja (DATA, Rumusan, Edit Program, Daftar/Edit Penyertaan, Daftar Program) sudah terbuka dan fungsi lain
// membuka modal kerja lain, bingkai & latar kekal — hanya kandungan bertukar (tiada animasi tutup+buka bertindih, tiada kelip latar,
// kunci skrol/bilangan modal/fokus asal dikekalkan). Dialog sebenar (pengesahan, PIN, dsb.) masih bertindih seperti biasa.
var _WS_MODAL = {'mo-tugasan':1,'mo-lihat':1,'mo-rum':1,'mo-edit':1,'mo-peny':1,'mo-daftar-prog':1,'mo-ag-det':1};
var _ws = {tutupId:'', tutupT:0, kembali:null};
// Modal INDUK -> ANAK: bila anak ditutup (selesai/batal), kandungan bertukar semula ke induk (modal kekal terbuka).
var _WS_INDUK = {'mo-lihat':{'mo-peny':1,'mo-rum':1,'mo-edit':1}, 'mo-tugasan':{'mo-peny':1}};
var _wsInduk = null;   // {ind, anak}
// Segarkan kandungan induk bila dipulihkan (data mungkin berubah semasa anak dibuka)
var _WS_SEGAR = {
  'mo-lihat': function(){ var k=window._lastLihat; if(k && typeof lihatPeny==='function') lihatPeny(k.pid,k.nm); else openMoOnce('mo-lihat'); },
  'mo-tugasan': function(){ if(typeof _tgSegar==='function') _tgSegar(); }
};
function _wsLain(id){
  var r=null; Array.prototype.forEach.call(document.querySelectorAll('.mo.on'),function(m){ if(_WS_MODAL[m.id] && m.id!==id) r=m; });
  return r;
}
(function(){
  var _om=openMo, _cm=closeMo;
  // rekod modal kerja yang baru ditutup (fungsi lama biasanya closeMo(A) kemudian openMo(B) dalam satu giliran)
  closeMo=function(id){
    var el=document.getElementById(id), adaOn=!!(el&&el.classList.contains('on')); var r=_cm.apply(this,arguments);
    if(_WS_MODAL[id]&&adaOn){ _ws.tutupId=id; _ws.tutupT=Date.now(); }
    // anak ditutup -> pulihkan induk (kecuali modal kerja lain sudah menggantikan dalam giliran yang sama)
    if(adaOn && _wsInduk && _wsInduk.anak===id){
      var ind=_wsInduk.ind; _wsInduk=null;
      setTimeout(function(){
        if(_wsLain(ind)) return;
        var pe=document.getElementById(ind); if(pe&&pe.classList.contains('on')) return;
        try{ (_WS_SEGAR[ind]||function(){ openMoOnce(ind); })(); }catch(e){ console.warn('pulih induk:',e); }
      },0);
    } else if(adaOn && _WS_MODAL[id] && _wsInduk && _wsInduk.ind===id){ _wsInduk=null; }   // induk ditutup terus -> lupakan
    return r;
  };
  openMo=function(id){
    if(!_WS_MODAL[id]) return _om.apply(this,arguments);
    var el=document.getElementById(id); if(el&&el.classList.contains('on')) return _om.apply(this,arguments);
    var lain=_wsLain(id), baru=(!lain && _ws.tutupId && _ws.tutupId!==id && (Date.now()-_ws.tutupT)<150);
    if(!lain && !baru) return _om.apply(this,arguments);
    // --- PERTUKARAN KANDUNGAN ---
    var _ind=lain?lain.id:(baru?_ws.tutupId:''); if(_ind && _WS_INDUK[_ind] && _WS_INDUK[_ind][id]) _wsInduk={ind:_ind,anak:id};
    var b=document.body; b.classList.add('ws-swap');
    if(lain){
      lain.classList.remove('on');                        // tutup tanpa menyentuh kiraan modal / kunci skrol / tindanan fokus
      var r=_om.apply(this,arguments);                    // buka baharu (kiraan +1, fokus ditolak)
      _moOpenCount=Math.max(0,_moOpenCount-1);            // modal lama sudah diganti -> kiraan bersih tidak berubah
      if(_moFocusStack.length>1) _moFocusStack.pop();      // kekalkan fokus asal (pencetus pertama) untuk dipulihkan semasa tutup akhir
    } else { var r=_om.apply(this,arguments); }
    if(el){ el.classList.add('ws-in'); setTimeout(function(){ el.classList.remove('ws-in'); },220); }
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ b.classList.remove('ws-swap'); }); });
    return r;
  };
})();
