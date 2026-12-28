const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const eur=v=>v==null||isNaN(v)?'—':Number(v).toLocaleString('it-IT',{style:'currency',currency:'EUR'});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cfg=window.FIREBASE_CONFIG||{};
const firebaseConfigured=!!cfg.apiKey&&!String(cfg.apiKey).includes('INCOLLA')&&!String(cfg.projectId||'').includes('INCOLLA');
let fb=null, user=null, products=[], categories=[], clients=[], valutazioni=[], percMio=50;

if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
$$('.navbtn').forEach(b=>b.onclick=()=>{
  $$('.navbtn').forEach(x=>x.classList.toggle('active',x===b));
  $$('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+b.dataset.view));
  location.hash=b.dataset.view;
});
if(location.hash==='#privata') document.querySelector('[data-view="privata"]').click();

async function initFirebase(){
  if(!firebaseConfigured) return null;
  const [{initializeApp},{getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut},
         {getFirestore,collection,addDoc,getDocs,doc,setDoc,deleteDoc,serverTimestamp,query,orderBy}] =
    await Promise.all([
      import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js')]);
  const app=initializeApp(cfg);
  return {auth:getAuth(app),db:getFirestore(app),onAuthStateChanged,signInWithEmailAndPassword,signOut,
          collection,addDoc,getDocs,doc,setDoc,deleteDoc,serverTimestamp,query,orderBy};
}

// ---------- Calcoli prezzi (formula MyHerbalife verificata) ----------
export const costoNicolas=(p,perc)=>p.prezzoMy==null?null:p.prezzoMy-(p.baseScontoMy||0)*perc/100;
export const prezzoCliente=(p,client)=>{
  const base=p.baseScontoMy||0, sconto=Number(client.scontoPct||0);
  if(client.modo==='B') return p.prezzoGo==null?null:p.prezzoGo-base*sconto/100;
  return p.prezzoMy==null?null:p.prezzoMy-base*sconto/100;
};

// ---------- Valutazione pubblica ----------
const PROPOSTE={
  'controllo-peso':[['Formula 1','1 pasto sostitutivo al giorno secondo etichetta'],['Infuso a base di erbe','secondo etichetta'],['Aloe','secondo etichetta']],
  'massa-muscolare':[['Formula 1','secondo etichetta'],['Proteine personalizzate / PDM','per aumentare le proteine dei pasti'],['Rebuild Strength / CR7','dopo allenamento, secondo etichetta']],
  'energia-sport':[['CR7 Drive','durante attività, secondo etichetta'],['Hydrate','per l’idratazione, secondo etichetta'],['LiftOff','secondo etichetta']],
  'regolarita-intestinale':[['Aloe','secondo etichetta'],['Fibre / Active Fiber','secondo etichetta'],['Formula 1','colazione equilibrata, secondo etichetta']],
  'nutrizione':[['Formula 1','colazione equilibrata, secondo etichetta'],['Formula 2 vitamine/minerali','secondo etichetta'],['Aloe','secondo etichetta']]
};
function calcolaRiepilogo(d){
  const peso=parseFloat(d.peso), altezza=parseFloat(d.altezza);
  const bmi=peso&&altezza?peso/((altezza/100)**2):null;
  const fattori={sedentario:1.2,leggera:1.4,media:1.6,intensa:1.9};
  const proteine=peso?Math.round(peso*(d.obiettivo==='massa-muscolare'?1.6:1.2)):null;
  const acqua=peso?Math.round(peso*30)/1000:null;
  const medico=!!(d.gravidanza||d.farmaci||d.sintomi||d.disturbiAlimentari||d.minore);
  let proposta=medico?[]:(PROPOSTE[d.obiettivo]||PROPOSTE.nutrizione).map(x=>({prodotto:x[0],uso:x[1]}));
  if(/latte|lattosio/i.test(d.intolleranze||'')) proposta=proposta.filter(p=>!/formula 1|barrette/i.test(p.prodotto));
  return {bmi:bmi?Math.round(bmi*10)/10:null,proteineG:proteine,acquaL:acqua,
          fattoreAttivita:fattori[d.attivita]||1.2,medico,proposta,
          nota:'Numeri indicativi di benessere generale, non diagnosi. Verificare allergie/intolleranze in etichetta.'};
}
function testoValutazione(d,r){
  return `Nuova valutazione benessere\nNome: ${d.nome}\nEmail: ${d.email||'-'}\nTelefono: ${d.telefono||'-'}\n`+
   `Età: ${d.eta||'-'} Peso: ${d.peso||'-'} kg Altezza: ${d.altezza||'-'} cm\nObiettivo: ${d.obiettivo}\n`+
   `Attività: ${d.attivita} Acqua: ${d.acqua||'-'} L Gusti: ${d.gusti||'-'} Intolleranze: ${d.intolleranze||'-'}\n`+
   `BMI indicativo: ${r.bmi??'-'} Proteine indicative: ${r.proteineG??'-'} g Acqua indicativa: ${r.acquaL??'-'} L\n`+
   (r.medico?'PRIMA IL MEDICO: situazione segnalata, nessuna proposta automatica.\n':
     'Proposta senza prezzi: '+r.proposta.map(p=>p.prodotto).join(', ')+'\n');
}
$('#formValutazione').addEventListener('submit',async e=>{
  e.preventDefault();
  const fd=new FormData(e.target), d={};
  for(const [k,v] of fd.entries()) d[k]=v;
  ['consenso','gravidanza','farmaci','sintomi','disturbiAlimentari','minore'].forEach(k=>d[k]=fd.has(k));
  const r=calcolaRiepilogo(d); d.riepilogo=r;
  const box=$('#riepilogo'); box.classList.remove('hidden');
  box.innerHTML=`<h2>Il tuo riepilogo indicativo</h2>
    <p>BMI: <strong>${r.bmi??'—'}</strong> · Proteine indicative: <strong>${r.proteineG??'—'} g/giorno</strong> · Acqua indicativa: <strong>${r.acquaL??'—'} L/giorno</strong></p>
    ${r.medico?'<p class="notice"><strong>Prima il medico:</strong> per la situazione segnalata non faccio una proposta automatica. Nicolas ti ricontatta dopo il parere medico.</p>'
      :'<h3>Proposta di partenza (senza prezzi)</h3><ul>'+r.proposta.map(p=>`<li><strong>${esc(p.prodotto)}</strong> — ${esc(p.uso)}</li>`).join('')+'</ul>'}
    <p class="muted">${esc(r.nota)}</p><div id="invioBox"></div>`;
  const invio=$('#invioBox'), esito=$('#esitoValutazione');
  if(fb){
    try{
      const payload={...d,creataIl:fb.serverTimestamp(),fonte:'sito-github-firebase'};
      await fb.addDoc(fb.collection(fb.db,'valutazioni'),payload);
      esito.textContent='Valutazione inviata a Nicolas. Grazie!';
      invio.innerHTML='<p><strong>Inviata.</strong> Nicolas la trova nella sua area privata e ti ricontatta.</p>';
      e.target.reset(); return;
    }catch(err){ esito.textContent='Invio automatico non riuscito: usa WhatsApp o email qui sotto.'; }
  }
  const testo=encodeURIComponent(testoValutazione(d,r));
  invio.innerHTML=`<p>Premi per mandare la valutazione a Nicolas:</p><div class="row">
    <a class="button" target="_blank" rel="noopener" href="https://wa.me/393287587785?text=${testo}">Invia su WhatsApp a Nicolas</a>
    <a class="button" href="mailto:herbalife.nicolas.varani@gmail.com?subject=${encodeURIComponent('Nuova valutazione benessere - '+d.nome)}&body=${testo}">Invia via email a Nicolas</a></div>`;
  esito.textContent=firebaseConfigured?'':'Archivio automatico non ancora configurato: invio con WhatsApp/email.';
});

// ---------- Dati privati ----------
async function loadLocalProducts(){
  try{ const r=await fetch('data/products.json'); if(!r.ok) throw 0; const d=await r.json();
    products=d.products||[]; categories=d.categories||[]; percMio=d.percMio??50; return true;
  }catch{ return false; }
}
function saveLocal(){ localStorage.setItem('nv-clienti',JSON.stringify(clients)); localStorage.setItem('nv-perc',String(percMio)); }
function loadLocal(){ try{clients=JSON.parse(localStorage.getItem('nv-clienti')||'[]')}catch{clients=[]}
  percMio=Number(localStorage.getItem('nv-perc')||percMio); }
async function loadFirestorePrivate(){
  const [ps,cs,vs,imp]=await Promise.all([
    fb.getDocs(fb.collection(fb.db,'prodotti')), fb.getDocs(fb.collection(fb.db,'clienti')),
    fb.getDocs(fb.query(fb.collection(fb.db,'valutazioni'),fb.orderBy('creataIl','desc'))),
    fb.getDocs(fb.collection(fb.db,'impostazioni'))]);
  if(ps.size){ products=ps.docs.map(x=>x.data()); categories=[...new Set(products.flatMap(p=>p.categories||[]))].sort(); }
  clients=cs.docs.map(x=>({id:x.id,...x.data()}));
  valutazioni=vs.docs.map(x=>({id:x.id,...x.data()}));
  imp.docs.forEach(x=>{ if(x.id==='nicolas'&&x.data().percMio!=null) percMio=x.data().percMio; });
}
async function persistClient(c){
  if(fb&&user){ const ref=c.id&&String(c.id).length>8?fb.doc(fb.db,'clienti',String(c.id)):fb.doc(fb.collection(fb.db,'clienti'));
    c.id=ref.id; await fb.setDoc(ref,c); }
  saveLocal();
}
function renderCategories(){
  $('#categoria').innerHTML='<option value="">Tutte</option>'+categories.map(c=>`<option>${esc(c)}</option>`).join('');
}
function fuori(p){ return p.archiviato||(p.fuoriCatalogo&&p.fuoriCatalogoMy); }
function renderProducts(){
  const q=$('#cerca').value.trim().toUpperCase(), cat=$('#categoria').value, filtro=$('#filtroCatalogo').value;
  percMio=Number($('#percMio').value||50);
  let list=products.filter(p=>{
    if(filtro==='principale'&&fuori(p))return false;
    if(filtro==='fuori'&&!fuori(p))return false;
    if(cat&&!(p.categories||[]).includes(cat))return false;
    return !q||String(p.code).toUpperCase().includes(q)||p.name.toUpperCase().includes(q);
  });
  $('#conteggioProdotti').textContent=`${list.length} prodotti · tua percentuale ${percMio}%`;
  $('#prodotti').innerHTML=list.slice(0,300).map(p=>{
    const costo=costoNicolas(p,percMio);
    const nut=p.nutrition?Object.entries({...p.nutrition.valori,...p.nutrition.altri}).filter(([,v])=>v&&v[0])
      .map(([k,v])=>`${esc(k)}: ${v[0]}${v[1]!=null?' / '+v[1]+' (100g/ml)':''}`).join('<br>'):'';
    return `<article class="prodotto"><h3>${esc(p.name)}</h3>
      <span class="codice">${esc(p.code)}</span> <button data-copy="${esc(p.code)}">Copia codice</button>
      <span class="muted">${esc((p.categories||[]).join(' · '))}</span>
      <div class="prezzi">
        <div class="prezzo"><small>GoHerbalife</small><strong>${eur(p.prezzoGo)}</strong></div>
        <div class="prezzo"><small>Costo a te (${percMio}%)</small><strong>${eur(costo)}</strong></div>
        <div class="prezzo"><small>Listino MyHerbalife</small><strong>${eur(p.prezzoMy)}</strong></div>
        <div class="prezzo"><small>Base calcolo sconto</small><strong>${eur(p.baseScontoMy)}</strong></div>
        <div class="prezzo"><small>Punti volume</small><strong>${p.volumeMy??'—'}</strong></div>
      </div>
      ${p.descrizione?`<p>${esc(p.descrizione)}</p>`:''}${p.modalitaUso?`<p><strong>Uso:</strong> ${esc(p.modalitaUso)}</p>`:''}
      <div class="row">
        <a class="button" target="_blank" rel="noopener" href="https://www.myherbalife.com/it-IT/Shop/Catalog/Items/Index/Ds/${encodeURIComponent(p.code)}">MyHerbalife</a>
        <a class="button" target="_blank" rel="noopener" href="https://nicolasvarani.goherbalife.com/Catalog/Product/Details/it-IT/${encodeURIComponent(p.code)}">GoHerbalife</a>
        ${p.labelUrl?`<a class="button" target="_blank" rel="noopener" href="${esc(p.labelUrl)}">Etichetta</a>`:''}
        <select data-add-client="${esc(p.code)}"><option value="">Aggiungi questo prodotto al cliente…</option>
          ${clients.map(c=>`<option value="${esc(c.id)}">${esc(c.name)} · ${esc(c.obiettivo||'')} · sconto ${c.scontoPct}% · modo ${c.modo}</option>`).join('')}</select>
      </div>
      ${nut?`<details><summary>Valori nutrizionali</summary><p>${nut}</p></details>`:''}
    </article>`}).join('')||'<p>Nessun prodotto trovato.</p>';
  $$('[data-copy]').forEach(b=>b.onclick=()=>navigator.clipboard.writeText(b.dataset.copy));
  $$('[data-add-client]').forEach(sel=>sel.onchange=async()=>{
    const c=clients.find(x=>String(x.id)===sel.value); if(!c)return;
    c.items=c.items||[]; const it=c.items.find(i=>i.code===sel.dataset.addClient);
    if(it)it.qty=(it.qty||0)+1; else c.items.push({code:sel.dataset.addClient,qty:1,included:true});
    await persistClient(c); renderClients(); sel.value='';
  });
}
function renderClients(){
  $('#clienti').innerHTML=clients.map(c=>{
    let totale=0,costoTot=0;
    const rows=(c.items||[]).map((it,idx)=>{
      const p=products.find(x=>x.code===it.code); if(!p)return '';
      const prezzo=prezzoCliente(p,c), costo=costoNicolas(p,percMio);
      if(it.included&&prezzo!=null)totale+=prezzo*it.qty;
      if(it.included&&costo!=null)costoTot+=costo*it.qty;
      return `<tr><td>${esc(p.name)}<br><span class="codice">${esc(p.code)}</span></td>
        <td><input type="number" min="0" step="1" value="${it.qty}" data-qty="${c.id}:${idx}" style="width:75px"></td>
        <td><input type="checkbox" ${it.included?'checked':''} data-inc="${c.id}:${idx}"> Somma</td>
        <td>${eur(prezzo)}</td><td><button data-remove="${c.id}:${idx}">Rimuovi</button></td></tr>`;
    }).join('');
    return `<article class="cliente"><h3>${esc(c.name)}</h3>
      <p class="muted">Obiettivo: ${esc(c.obiettivo||'—')} · Sconto ${c.scontoPct}% · Modo ${c.modo} (${c.modo==='A'?'da listino My':'da prezzo Go'})</p>
      <div class="row"><label>Sconto %<input type="number" min="0" max="100" step="0.1" value="${c.scontoPct}" data-sconto="${c.id}" style="width:90px"></label>
      <label>Modo<select data-modo="${c.id}"><option value="A" ${c.modo==='A'?'selected':''}>A listino My</option><option value="B" ${c.modo==='B'?'selected':''}>B prezzo Go</option></select></label>
      <button data-del-client="${c.id}">Elimina scheda</button></div>
      <table><tr><th>Prodotto</th><th>Qtà</th><th>Totale</th><th>Prezzo cliente</th><th></th></tr>${rows}</table>
      <p class="totale">Totale cliente: ${eur(totale)}</p><p class="muted">Costo tuo: ${eur(costoTot)} · Margine: ${eur(totale-costoTot)}</p></article>`;
  }).join('')||'<p>Nessuna scheda cliente.</p>';
  const find=id=>clients.find(c=>String(c.id)===String(id));
  $$('[data-qty]').forEach(i=>i.onchange=async()=>{const[id,idx]=i.dataset.qty.split(':');const c=find(id);c.items[idx].qty=Math.max(0,Number(i.value||0));await persistClient(c);renderClients();});
  $$('[data-inc]').forEach(i=>i.onchange=async()=>{const[id,idx]=i.dataset.inc.split(':');const c=find(id);c.items[idx].included=i.checked;await persistClient(c);renderClients();});
  $$('[data-remove]').forEach(b=>b.onclick=async()=>{const[id,idx]=b.dataset.remove.split(':');const c=find(id);c.items.splice(idx,1);await persistClient(c);renderClients();});
  $$('[data-sconto]').forEach(i=>i.onchange=async()=>{const c=find(i.dataset.sconto);c.scontoPct=Number(i.value||0);await persistClient(c);renderClients();});
  $$('[data-modo]').forEach(i=>i.onchange=async()=>{const c=find(i.dataset.modo);c.modo=i.value;await persistClient(c);renderClients();});
  $$('[data-del-client]').forEach(b=>b.onclick=async()=>{const c=find(b.dataset.delClient);
    if(fb&&user&&String(c.id).length>8)await fb.deleteDoc(fb.doc(fb.db,'clienti',String(c.id)));
    clients=clients.filter(x=>x!==c);saveLocal();renderClients();renderProducts();});
}
function renderValutazioni(){
  $('#valutazioniRicevute').innerHTML=valutazioni.map(v=>`<article class="valutazione">
    <h3>${esc(v.nome)}</h3><p>${esc(v.email||'')} ${esc(v.telefono||'')} · Obiettivo: ${esc(v.obiettivo)}</p>
    <p>Peso ${esc(v.peso||'—')} kg · Altezza ${esc(v.altezza||'—')} cm · BMI ${v.riepilogo?.bmi??'—'} · Proteine ${v.riepilogo?.proteineG??'—'} g · Acqua ${v.riepilogo?.acquaL??'—'} L</p>
    <p>${v.riepilogo?.medico?'<strong>Prima il medico.</strong>':'Proposta: '+esc((v.riepilogo?.proposta||[]).map(p=>p.prodotto).join(', '))}</p>
    <p class="muted">Intolleranze: ${esc(v.intolleranze||'—')} · Gusti: ${esc(v.gusti||'—')}</p></article>`).join('')
    ||'<p>Nessuna valutazione ricevuta in archivio.</p>';
}
function renderShare(){
  const link=location.origin+location.pathname+'#valutazione';
  $('#linkValutazione').value=link;
  const testo=`Ciao, ti mando la mia valutazione benessere gratuita. Compila qui e i risultati arrivano a me, Nicolas Varani: ${link}`;
  $('#btnShareWa').href='https://wa.me/?text='+encodeURIComponent(testo);
  $('#btnShareEmail').href='mailto:?subject='+encodeURIComponent('Valutazione benessere gratuita - Nicolas Varani')+'&body='+encodeURIComponent(testo);
  $('#btnCopiaLink').onclick=()=>navigator.clipboard.writeText(link);
}
async function showPrivate(){
  $('#privataContenuto').classList.remove('hidden');
  $('#percMio').value=percMio; renderCategories(); renderShare(); renderProducts(); renderClients(); renderValutazioni();
}
['cerca','categoria','filtroCatalogo'].forEach(id=>$('#'+id).addEventListener('input',renderProducts));
$('#percMio').addEventListener('input',async e=>{percMio=Number(e.target.value||50);saveLocal();
  if(fb&&user)await fb.setDoc(fb.doc(fb.db,'impostazioni','nicolas'),{percMio});
  renderProducts();renderClients();});
$('#formCliente').addEventListener('submit',async e=>{e.preventDefault();
  const c={id:Date.now(),name:$('#clienteNome').value.trim(),obiettivo:$('#clienteObiettivo').value.trim(),
    scontoPct:Number($('#clienteSconto').value||0),modo:$('#clienteModo').value,items:[]};
  clients.push(c);await persistClient(c);e.target.reset();renderClients();renderProducts();});
$('#fileImport').addEventListener('change',async e=>{
  const file=e.target.files[0]; if(!file||!fb||!user)return;
  const raw=JSON.parse(await file.text()), data=raw.data||raw;
  const list=data.products||[]; let n=0;
  for(const p of list){ await fb.setDoc(fb.doc(fb.db,'prodotti',String(p.code||p.id)),p); n++; }
  for(const c of (data.clients||[])){
    const items=(c.items||[]).map(it=>({...it,code:it.code||list.find(p=>p.id===it.productId)?.code})).filter(it=>it.code);
    await fb.setDoc(fb.doc(fb.db,'clienti',String(c.id)),{...c,items});
  }
  if(data.percMio!=null)await fb.setDoc(fb.doc(fb.db,'impostazioni','nicolas'),{percMio:data.percMio});
  $('#importEsito').textContent=`Importati ${n} prodotti in Firestore.`;
  await loadFirestorePrivate(); await showPrivate();
});

(async()=>{
  await loadLocalProducts(); loadLocal();
  try{ fb=await initFirebase(); }catch(e){ fb=null; }
  if(!fb){
    $('#statoFirebase').innerHTML='<strong>Modalità locale:</strong> Firebase non ancora configurato. Catalogo da data/products.json su questo dispositivo; schede clienti salvate solo in questo browser. Non pubblicare data/products.json nel repo pubblico.';
    $('#privataAzioni').classList.remove('hidden'); $('#btnLogout').classList.add('hidden');
    document.querySelector('.filebtn').classList.add('hidden');
    await showPrivate(); return;
  }
  $('#statoFirebase').textContent='Firebase configurato. Accedi con l’email proprietaria per vedere catalogo, clienti e valutazioni.';
  fb.onAuthStateChanged(fb.auth,async u=>{
    user=u;
    $('#formLogin').classList.toggle('hidden',!!u);
    $('#privataAzioni').classList.toggle('hidden',!u);
    if(u){
      if(u.email!==window.OWNER_EMAIL){$('#statoFirebase').textContent='Account non proprietario: accesso ai dati negato dalle regole.';return;}
      $('#statoFirebase').textContent='Accesso proprietario attivo: '+u.email;
      try{await loadFirestorePrivate();}catch(e){$('#statoFirebase').textContent='Firestore non leggibile: controlla regole e import iniziale. Catalogo locale di riserva.';}
      await showPrivate();
    } else $('#privataContenuto').classList.add('hidden');
  });
  $('#formLogin').addEventListener('submit',async e=>{e.preventDefault();
    try{await fb.signInWithEmailAndPassword(fb.auth,$('#loginEmail').value,$('#loginPassword').value);}
    catch(err){$('#statoFirebase').textContent='Accesso non riuscito: controlla email e password.';}});
  $('#btnLogout').onclick=()=>fb.signOut(fb.auth);
})();
