import {calcolaRiepilogo,payloadValutazione,schedaClienteDaValutazione,trovaClienteDuplicato,aggiornaSchedaConValutazione,noteValutazione,salvaNoteValutazione,PASTI_GIORNATA,giornataValutazione,salvaGiornataValutazione,opzioniProdottiGiornata,prodottoCorrispondeRicercaCatalogo,opzioniRicercaCatalogo} from './valutazione.js?v=48';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const eur=v=>v==null||isNaN(v)?'—':Number(v).toLocaleString('it-IT',{style:'currency',currency:'EUR'});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cfg=window.FIREBASE_CONFIG||{};
const firebaseConfigured=!!cfg.apiKey&&!String(cfg.apiKey).includes('INCOLLA')&&!String(cfg.projectId||'').includes('INCOLLA');
let fb=null, user=null, products=[], categories=[], clients=[], valutazioni=[], percMio=50, catalogoPubblico=[], selectedClientId='', clientDetailOpen=false, linkHgo='';
const linkEtichettaPdf=codice=>'https://www.herbalife.com/assets/market-reusable-assets/emea/italy/documents/product-label/pl-'+encodeURIComponent(String(codice).toLowerCase())+'-it.pdf';
const linkAcquistoGo=codice=>'https://nicolasvarani.goherbalife.com/Catalog/Product/Details/it-IT/'+encodeURIComponent(codice);
function testoEtichette(items){
  const validi=items.filter(x=>x?.code);
  const elenco=validi.map(x=>`- ${x.name||'Prodotto'} (codice ${x.code})\n  Etichetta PDF Herbalife: ${linkEtichettaPdf(x.code)}\n  Se va bene, acquista su GoHerbalife: ${linkAcquistoGo(x.code)}`).join('\n');
  const uno=validi.length===1;
  const codici=validi.map(x=>x.code).join(', ');
  return `Ciao, sono Nicolas Varani. Ti mando ${uno?'l\'etichetta PDF Herbalife':'le etichette PDF Herbalife'} da guardare con calma:\n${elenco}\n\nGuarda bene contenuti e allergeni. Se hai dubbi, terapie in corso o situazioni particolari, ${uno?'falla':'falle'} vedere al medico prima di ${uno?'usarlo':'usarli'}.\nRispondimi OK seguito dal codice se va bene, NO seguito dal codice se non va bene (codici: ${codici}). Se confermi, dal link GoHerbalife puoi aggiungerlo al carrello e acquistarlo.`;
}
function pulsantiAcquistoGo(items){
  const validi=items.filter(x=>x?.code); if(!validi.length)return '';
  const elenco=validi.map(x=>`- ${x.name||'Prodotto'} (codice ${x.code})${x.qty?` x ${x.qty}`:''}: ${linkAcquistoGo(x.code)}`).join('\n');
  const testo=encodeURIComponent(`Ciao, sono Nicolas Varani. Ecco i link GoHerbalife dei prodotti confermati, aprili per aggiungerli al carrello:\n${elenco}\n\nControlla bene carrello e totale prima di pagare. Se hai dubbi su contenuti o allergeni, guarda l'etichetta e senti il medico.`);
  const oggetto=encodeURIComponent('Link acquisto GoHerbalife');
  return `<a class="button" target="_blank" rel="noopener" href="https://wa.me/?text=${testo}">Invia link acquisto GoHerbalife WhatsApp</a>
        <a class="button" href="mailto:?subject=${oggetto}&body=${testo}">Invia link acquisto GoHerbalife email</a>`;
}
function pulsantiEtichette(items,labelWhatsapp,labelEmail){
  const validi=items.filter(x=>x?.code); if(!validi.length)return '';
  const testo=encodeURIComponent(testoEtichette(validi));
  const oggetto=encodeURIComponent(validi.length===1?'Etichetta PDF Herbalife da guardare':'Etichette PDF Herbalife da guardare');
  return `<a class="button" target="_blank" rel="noopener" href="https://wa.me/?text=${testo}">${labelWhatsapp}</a>
        <a class="button" href="mailto:?subject=${oggetto}&body=${testo}">${labelEmail}</a>`;
}
fetch('data/prodotti-pubblici.json').then(r=>r.ok?r.json():[]).then(d=>{catalogoPubblico=Array.isArray(d)?d:[]; aggiornaDatalistProdottiGiornata();}).catch(()=>{});

if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
function showView(view){
  const v=['privata','clienti'].includes(view)?view:'valutazione';
  $$('.navbtn').forEach(x=>{x.classList.toggle('active',x.dataset.view===v);x.setAttribute('aria-selected',x.dataset.view===v?'true':'false');});
  $$('.view').forEach(x=>x.classList.toggle('active',x.id==='view-'+v));
  if(location.hash!=='#'+v) history.replaceState(null,'','#'+v);
  window.scrollTo({top:0,behavior:'smooth'});
}
$$('.navbtn').forEach(b=>b.onclick=()=>showView(b.dataset.view));
window.addEventListener('hashchange',()=>showView(location.hash.slice(1)));
showView(location.hash.slice(1));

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
function testoValutazione(d,r){
  return `Nuova valutazione benessere
Nome: ${d.nome}
Email: ${d.email||'-'}
Telefono: ${d.telefono||'-'}
`+
   `Età: ${d.eta||'-'} Peso: ${d.peso||'-'} kg Altezza: ${d.altezza||'-'} cm Vita: ${d.vita||'-'} Fianchi: ${d.fianchi||'-'}
Obiettivo: ${d.obiettivo}
`+
   `Attività: ${d.attivita} Acqua: ${d.acqua||'-'} L Sonno: ${d.sonno||'-'} h Gusti: ${d.gusti||'-'} Intolleranze: ${d.intolleranze||'-'}
`+
   `Stime: BMI ${r.bmi??'-'} (${r.bmiFascia??'-'}), basale ${r.metabolismoBasaleKcal??'-'} kcal, fabbisogno ${r.fabbisognoKcal??'-'} kcal, obiettivo ${r.kcalObiettivo??'-'} kcal
`+
   `Macro indicativi: proteine ${r.proteineG??'-'} g (${r.proteinePct??'-'}%), carboidrati ${r.carboidratiG??'-'} g (${r.carboidratiPct??'-'}%), grassi ${r.grassiG??'-'} g (${r.grassiPct}%), fibre ${r.fibreG??'-'} g, acqua ${r.acquaL??'-'} L
`+
   (r.medico?'PRIMA IL MEDICO: situazione segnalata, nessuna proposta automatica.\n':
     'Prodotti consigliati senza prezzi: '+r.proposta.map(p=>p.nomeCatalogo?p.nomeCatalogo+' ('+p.codice+')':p.prodotto).join(', ')+'\nRicette: '+r.ricette.map(x=>x.nome).join('; ')+'\n');
}
$('#formValutazione').addEventListener('submit',async e=>{
  e.preventDefault();
  const fd=new FormData(e.target), d={};
  for(const [k,v] of fd.entries()) if(!k.endsWith('Chip')) d[k]=v;
  d.gusti=fd.getAll('gustiChip').join(', ');
  d.intolleranze=[...fd.getAll('intolleranzeChip').filter(x=>x!=='nessuna'),d.intolleranzeAltro].filter(Boolean).join(', ');
  ['consenso','gravidanza','farmaci','sintomi','disturbiAlimentari','minore'].forEach(k=>d[k]=fd.has(k));
  const r=calcolaRiepilogo(d,catalogoPubblico);
  const box=$('#riepilogo'); box.classList.remove('hidden');
  const stat=(label,val,sub='')=>`<div class="stat"><small>${label}</small><strong>${val??'—'}</strong>${sub?`<span>${sub}</span>`:''}</div>`;
  const cardProdotto=x=>`<article class="prodotto-consigliato"><h4>${esc(x.nomeCatalogo||x.prodotto)} ${x.codice?`<span class="codice">${esc(x.codice)}</span>`:''}</h4>
    <p><strong>Come usarlo:</strong> ${esc(x.uso)}.</p><p><strong>Durata indicativa:</strong> ${esc(x.durata||'secondo etichetta')}.</p>
    <p class="muted">Controlla sempre allergeni e modalità in etichetta. Prezzi e scelta finale li vedete insieme con Nicolas.</p></article>`;
  box.innerHTML=`<h2>Il tuo report benessere stimato</h2>
    <p class="notice">Valori <strong>stimati e indicativi</strong> di benessere generale, non una diagnosi medica e senza promesse di risultato.</p>
    <h3>1. I tuoi numeri</h3><div class="stats">
      ${stat('BMI stimato',r.bmi,r.bmiFascia?'fascia '+r.bmiFascia:'')}
      ${stat('Vita/fianchi',r.vitaFianchi)}${stat('Vita/altezza',r.vitaAltezza)}
      ${stat('Acqua indicativa',r.acquaL&&r.acquaL+' L',r.acquaDichiarataL?'ora circa '+r.acquaDichiarataL+' L':'')}
      ${stat('Sonno dichiarato',r.sonnoOre&&r.sonnoOre+' h',r.stress?'stress '+r.stress:'')}
    </div>${r.datiExtraTesto?`<p><strong>Dati extra:</strong> ${esc(r.datiExtraTesto)}</p>`:''}
    <h3>2. Calorie e macro indicativi</h3><div class="stats">
      ${stat('Metabolismo basale',r.metabolismoBasaleKcal&&r.metabolismoBasaleKcal+' kcal')}
      ${stat('Fabbisogno stimato',r.fabbisognoKcal&&r.fabbisognoKcal+' kcal','fattore attività '+r.fattoreAttivita)}
      ${stat('Energia obiettivo',r.kcalObiettivo&&r.kcalObiettivo+' kcal')}
      ${stat('Proteine',r.proteineG&&r.proteineG+' g',(r.proteinePct??'—')+'% · '+r.proteinePerKg+' g/kg')}
      ${stat('Carboidrati',r.carboidratiG&&r.carboidratiG+' g',(r.carboidratiPct??'—')+'%')}
      ${stat('Grassi',r.grassiG&&r.grassiG+' g',r.grassiPct+'%')}
      ${stat('Fibre',r.fibreG&&r.fibreG+' g')}
    </div><p><strong>Piatto pratico:</strong> ${esc(r.piattoPratico)}</p>
    ${r.medico?'<p class="notice"><strong>Prima il medico:</strong> per la situazione segnalata non faccio proposta prodotti, ricette o piano automatico. Nicolas ti ricontatta dopo il parere medico.</p>':`
    <h3>3. Prodotti consigliati da usare (senza prezzi)</h3>${r.proposta.map(cardProdotto).join('')}
    <h3>4. Giornata tipo indicativa</h3><ul>${r.giornataTipo.map(x=>`<li><strong>${esc(x.pasto)}:</strong> ${esc(x.idea)}</li>`).join('')}</ul>
    <h3>5. Ricette semplici secondo gusti e intolleranze</h3>
    ${r.ricette.map(x=>`<article class="ricetta"><h4>${esc(x.nome)}</h4><p><strong>Ingredienti:</strong> ${esc(x.ingredienti)}</p><p>${esc(x.preparazione)}</p></article>`).join('')}
    <h3>6. Allenamento e recupero</h3><p>${esc(r.allenamento.settimana)}</p><p>${esc(r.allenamento.recupero)}</p>`}
    <h3>7. Prossimi passi con Nicolas</h3><ol>${r.prossimiPassi.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>
    <details><summary>Come sono calcolati i numeri</summary><p>${esc(r.formule)}</p></details>
    <p class="muted">${esc(r.nota)}</p><div id="invioBox"></div>`;
  const invio=$('#invioBox'), esito=$('#esitoValutazione');
  if(fb){
    try{
      const payload=payloadValutazione(d,r,fb.serverTimestamp());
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
function normalizzaCategorie(list){
  // CR7/H24: categoria Herbalife 24 anche per catalogo gia importato in Firestore, senza reimport.
  (list||[]).forEach(p=>{
    const n=String(p.name||'').toLowerCase();
    if(/cr7|h24|herbalife ?24|rebuild strength|creatine/.test(n)){
      p.categories=p.categories||[];
      if(!p.categories.includes('Herbalife 24')) p.categories.push('Herbalife 24');
    }
  });
  return list;
}
async function loadLocalProducts(){
  try{ const r=await fetch('data/products.json'); if(!r.ok) throw 0; const d=await r.json();
    products=normalizzaCategorie(d.products||[]); categories=[...new Set([...(d.categories||[]),...products.flatMap(p=>p.categories||[])])].sort(); percMio=d.percMio??50; return true;
  }catch{ return false; }
}
function saveLocal(){ localStorage.setItem('nv-clienti',JSON.stringify(clients)); localStorage.setItem('nv-perc',String(percMio)); localStorage.setItem('nv-link-hgo',linkHgo||''); }
function loadLocal(){ try{clients=JSON.parse(localStorage.getItem('nv-clienti')||'[]')}catch{clients=[]}
  percMio=Number(localStorage.getItem('nv-perc')||percMio); linkHgo=localStorage.getItem('nv-link-hgo')||''; }
async function loadFirestorePrivate(){
  const [ps,cs,vs,imp]=await Promise.all([
    fb.getDocs(fb.collection(fb.db,'prodotti')), fb.getDocs(fb.collection(fb.db,'clienti')),
    fb.getDocs(fb.query(fb.collection(fb.db,'valutazioni'),fb.orderBy('creataIl','desc'))),
    fb.getDocs(fb.collection(fb.db,'impostazioni'))]);
  if(ps.size){ products=normalizzaCategorie(ps.docs.map(x=>x.data())); categories=[...new Set(products.flatMap(p=>p.categories||[]))].sort(); }
  clients=cs.docs.map(x=>({id:x.id,...x.data()}));
  valutazioni=vs.docs.map(x=>({id:x.id,...x.data()}));
  imp.docs.forEach(x=>{ if(x.id==='nicolas'){ if(x.data().percMio!=null)percMio=x.data().percMio; if(x.data().linkHgo!=null)linkHgo=x.data().linkHgo; } });
}
async function persistClient(c){
  if(fb&&user){ const ref=c.id&&String(c.id).length>8?fb.doc(fb.db,'clienti',String(c.id)):fb.doc(fb.collection(fb.db,'clienti'));
    c.id=ref.id; await fb.setDoc(ref,c); }
  saveLocal();
}
function renderCategories(){
  $('#categoria').innerHTML='<option value="">Tutte</option>'+categories.map(c=>`<option>${esc(c)}</option>`).join('');
}
function renderSearchSuggestions(){
  const lista=$('#prodottiRicercaOptions'); if(!lista)return;
  lista.innerHTML=opzioniRicercaCatalogo(products)
    .map(p=>`<option value="${esc(p.value)}" label="${esc(p.label)}"></option>`).join('');
}
function fuori(p){ return p.archiviato||(p.fuoriCatalogo&&p.fuoriCatalogoMy); }
function renderProducts(){
  const q=$('#cerca').value, cat=$('#categoria').value, filtro=$('#filtroCatalogo').value;
  percMio=Number($('#percMio').value||50);
  let list=products.filter(p=>{
    if(filtro==='principale'&&fuori(p))return false;
    if(filtro==='fuori'&&!fuori(p))return false;
    if(cat&&!(p.categories||[]).includes(cat))return false;
    return prodottoCorrispondeRicercaCatalogo(p,q);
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
        <a class="button" target="_blank" rel="noopener" href="${linkEtichettaPdf(p.code)}">Apri etichetta PDF</a>
        ${pulsantiEtichette([{name:p.name,code:p.code}],'Invia etichetta WhatsApp','Invia etichetta email')}<small class="muted">Se il PDF non si apre, prodotto senza etichetta alimentare.</small>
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
    await persistClient(c); selectedClientId=String(c.id); clientDetailOpen=true; renderClients(); sel.value='';
  });
}

function dataValutazione(v){
  const x=v?.creataIl;
  if(x?.toDate)return x.toDate();
  if(x?.seconds)return new Date(x.seconds*1000);
  const d=x?new Date(x):null;
  return d&&!isNaN(d)?d:null;
}
function dataTesto(v){const d=dataValutazione(v);return d?d.toLocaleDateString('it-IT'):'data non indicata';}
const normTesto=x=>String(x||'').trim().toLowerCase().replace(/\s+/g,' ');
function valutazioniCliente(c){
  const contatto=normTesto(c.contatto), nome=normTesto(c.name);
  return valutazioni.filter(v=>{
    const vc=normTesto(v.contatto||[v.email,v.telefono].filter(Boolean).join(' | '));
    return (contatto&&vc&&contatto===vc)||(nome&&normTesto(v.nome)===nome);
  }).sort((a,b)=>(dataValutazione(a)||0)-(dataValutazione(b)||0));
}

const NON_SALVATO='<p class="muted">Non salvato in questa valutazione.</p>';
function giornataHtml(righe){
  return righe.length
    ? '<ul>'+righe.map(x=>`<li><strong>${esc(x.pasto)}:</strong> ${esc(x.idea)}</li>`).join('')+'</ul>'
    : '<p class="muted">Nessun pasto inserito.</p>';
}
function sezioni47Html(v,i){
  const r=v.riepilogo||{}, giornataMia=giornataValutazione(v,localStorage);
  const giornata=giornataMia
    ? giornataHtml(giornataMia)
    : ((r.giornataTipo||[]).length ? giornataHtml(r.giornataTipo) : NON_SALVATO);
  const ricette=(r.ricette||[]).length
    ? r.ricette.map(x=>`<article class="ricetta"><h5>${esc(x.nome)}</h5><p><strong>Ingredienti:</strong> ${esc(x.ingredienti)}</p><p>${esc(x.preparazione)}</p></article>`).join('') : NON_SALVATO;
  const all=r.allenamento;
  const allenamento=all
    ? `<p>${esc(typeof all==='string'?all:all.settimana||'')}</p>${all.recupero?`<p><strong>Recupero:</strong> ${esc(all.recupero)}</p>`:''}` : NON_SALVATO;
  const passi=(r.prossimiPassi||[]).length
    ? '<ol>'+r.prossimiPassi.map(x=>`<li>${esc(x)}</li>`).join('')+'</ol>' : NON_SALVATO;
  return `<section data-giornata-sezione="${i}"><h4>4. Giornata tipo${giornataMia?' (modificata da Nicolas)':''}</h4>${giornata}</section>
    <section><h4>5. Ricette semplici secondo gusti e intolleranze</h4><p class="muted">Gusti: ${esc(v.gusti||'—')} · Intolleranze: ${esc(v.intolleranze||'—')}</p>${ricette}</section>
    <section><h4>6. Allenamento e recupero</h4>${allenamento}</section>
    <section><h4>7. Prossimi passi</h4>${passi}</section>`;
}
function testoValutazioneCompleta(v){
  const r=v.riepilogo||{}, prodotti=v.proposta||r.proposta||[];
  const righe=[
    'Valutazione benessere - Nicolas Varani',
    'Nome: '+(v.nome||'-')+' · Data: '+dataTesto(v)+' · Obiettivo: '+(v.obiettivo||'-'),
    'Numeri indicativi: BMI '+(r.bmi??'-')+', energia obiettivo '+(r.kcalObiettivo??'-')+' kcal, proteine '+(r.proteineG??'-')+' g, acqua '+(r.acquaL??'-')+' L.',
    '',
    'Prodotti consigliati e come usarli:'
  ];
  if(r.medico) righe.push('Prima il medico: nessuna proposta automatica.');
  else if(prodotti.length) prodotti.forEach(x=>righe.push('- '+(x.nomeCatalogo||x.prodotto)+(x.codice?' ('+x.codice+')':'')+': '+(x.uso||'secondo etichetta')+(x.durata?' · '+x.durata:'')));
  else righe.push('Non salvato in questa valutazione.');
  const giornataMia=giornataValutazione(v,localStorage);
  righe.push('','4. Giornata tipo'+(giornataMia?' (modificata da Nicolas)':''));
  if(giornataMia){
    if(giornataMia.length) giornataMia.forEach(x=>righe.push('- '+x.pasto+': '+x.idea));
    else righe.push('Nessun pasto inserito.');
  }
  else if((r.giornataTipo||[]).length) r.giornataTipo.forEach(x=>righe.push('- '+x.pasto+': '+x.idea));
  else righe.push('Non salvato in questa valutazione.');
  righe.push('','5. Ricette semplici secondo gusti e intolleranze','Gusti: '+(v.gusti||'-')+' · Intolleranze: '+(v.intolleranze||'-'));
  if((r.ricette||[]).length) r.ricette.forEach(x=>righe.push('- '+x.nome+': '+x.ingredienti+' '+x.preparazione));
  else righe.push('Non salvato in questa valutazione.');
  righe.push('','6. Allenamento e recupero');
  if(r.allenamento) righe.push(typeof r.allenamento==='string'?r.allenamento:(r.allenamento.settimana||''), r.allenamento.recupero?'Recupero: '+r.allenamento.recupero:'');
  else righe.push('Non salvato in questa valutazione.');
  righe.push('','7. Prossimi passi');
  if((r.prossimiPassi||[]).length) r.prossimiPassi.forEach((x,i)=>righe.push((i+1)+'. '+x));
  else righe.push('Non salvato in questa valutazione.');
  const modifiche=noteValutazione(v,localStorage).trim();
  if(modifiche)righe.push('','Modifiche di Nicolas (ingredienti, colazione, pasti, ricette)',modifiche);
  righe.push('','Valori stimati e indicativi, non diagnosi. Controlla allergeni e modalità in etichetta; dubbi o terapie: senti il medico.');
  return righe.filter(x=>x!==undefined).join('\n');
}

function aggiornaDatalistProdottiGiornata(){
  if(!document.body)return;
  let lista=document.querySelector('#giornata-prodotti-options');
  if(!lista){lista=document.createElement('datalist');lista.id='giornata-prodotti-options';document.body.appendChild(lista);}
  const opzioni=opzioniProdottiGiornata(products,catalogoPubblico);
  lista.innerHTML='<option value="Altro" label="Altro: scrivi cosa nelle note/dosaggio"></option>'+
    opzioni.map(p=>`<option value="${esc(p.prodotto)}${p.codice?' ('+esc(p.codice)+')':''}" label="${esc([p.codice,...(p.categorie||[])].filter(Boolean).join(' · '))}"></option>`).join('');
}
function voceGiornataDaIdea(idea=''){return {prodotto:idea?'Altro':'',dosaggio:idea||''};}
function righeGiornataEditor(v){
  const salvata=giornataValutazione(v,localStorage);
  if(salvata)return salvata.length?salvata:[{pasto:'Spuntino',voci:[voceGiornataDaIdea()],idea:''}];
  const automatica=(v.riepilogo?.giornataTipo||[]).map(x=>({
    pasto:/colazione/i.test(x.pasto)?'Colazione':/pranzo/i.test(x.pasto)?'Pranzo':/cena/i.test(x.pasto)?'Cena':/spuntino/i.test(x.pasto)?'Spuntino':'Altro',
    voci:[voceGiornataDaIdea(x.idea||'')],idea:x.idea||''
  }));
  return automatica.length?automatica:[
    {pasto:'Colazione',voci:[{prodotto:'Formula 1',dosaggio:'secondo etichetta'}]},
    {pasto:'Spuntino',voci:[voceGiornataDaIdea()]},
    {pasto:'Pranzo',voci:[voceGiornataDaIdea()]},
    {pasto:'Spuntino',voci:[voceGiornataDaIdea()]},
    {pasto:'Cena',voci:[voceGiornataDaIdea()]}
  ];
}
function voceGiornataHtml(voce={prodotto:'',dosaggio:''}){
  const valore=voce.prodotto+(voce.codice?' ('+voce.codice+')':'');
  return `<div class="giornata-voce">
    <input type="text" data-giornata-prodotto list="giornata-prodotti-options" value="${esc(valore)}" placeholder="Scrivi prodotto, es. aloe, o Altro" aria-label="Prodotto o altro">
    <input type="text" data-giornata-dosaggio value="${esc(voce.dosaggio||'')}" placeholder="Dosaggio/note, es. 2 cucchiai" aria-label="Dosaggio o note">
    <button type="button" data-remove-giornata-voce>Togli voce</button>
  </div>`;
}
function rigaGiornataHtml(x={pasto:'Spuntino',voci:[voceGiornataDaIdea()]}){
  const voci=(x.voci?.length?x.voci:[voceGiornataDaIdea(x.idea||'')]);
  return `<div class="giornata-riga">
    <div class="giornata-pasto">
      <select data-giornata-pasto aria-label="Pasto">${PASTI_GIORNATA.map(p=>`<option value="${p}" ${p===x.pasto?'selected':''}>${p}</option>`).join('')}</select>
      <button type="button" data-remove-giornata-riga>Togli riga</button>
    </div>
    <div data-giornata-voci>${voci.map(voceGiornataHtml).join('')}</div>
    <button type="button" data-add-giornata-voce>Aggiungi prodotto al pasto</button>
  </div>`;
}
function giornataMiaHtml(v,i){
  aggiornaDatalistProdottiGiornata();
  return `<section class="giornata-mia" data-giornata-editor="${i}"><h4>Giornata mia modificabile</h4>
    <p class="muted">Per ogni pasto scrivi il prodotto e scegli dalla tendina, poi dosaggio o note a fianco. Puoi aggiungere più prodotti, oppure Altro e scrivere a mano, es. fette biscottate.</p>
    <div data-giornata-righe>${righeGiornataEditor(v).map(rigaGiornataHtml).join('')}</div>
    <div class="row"><button type="button" data-add-giornata-riga="${i}">Aggiungi pasto/spuntino</button>
    <button type="button" data-save-giornata="${i}">Salva giornata</button>
    <span class="muted" data-giornata-esito="${i}" role="status"></span></div></section>`;
}
function voceGiornataDaInput(rigaVoce){
  const grezzo=(rigaVoce.querySelector('[data-giornata-prodotto]')?.value||'').trim();
  const dosaggio=(rigaVoce.querySelector('[data-giornata-dosaggio]')?.value||'').trim();
  if(!grezzo&&!dosaggio)return null;
  const opzioni=opzioniProdottiGiornata(products,catalogoPubblico);
  const scelta=opzioni.find(p=>grezzo.toLowerCase()===(p.prodotto+(p.codice?' ('+p.codice+')':'')).toLowerCase())
    ||opzioni.find(p=>p.prodotto.toLowerCase()===grezzo.toLowerCase())
    ||opzioni.find(p=>p.codice&&p.codice.toLowerCase()===grezzo.toLowerCase());
  if(scelta)return {prodotto:scelta.prodotto,...(scelta.codice?{codice:scelta.codice}:{}),dosaggio};
  const conCodice=grezzo.match(/^(.*)\s+\(([^()]*)\)$/);
  if(conCodice)return {prodotto:conCodice[1].trim(),codice:conCodice[2].trim(),dosaggio};
  return {prodotto:grezzo||'Altro',dosaggio};
}
function bindGiornataNicolas(){
  aggiornaDatalistProdottiGiornata();
  $$('[data-add-giornata-riga]').forEach(b=>b.onclick=()=>{
    b.closest('[data-giornata-editor]')?.querySelector('[data-giornata-righe]')
      ?.insertAdjacentHTML('beforeend',rigaGiornataHtml());
    bindGiornataNicolas();
  });
  $$('[data-remove-giornata-riga]').forEach(b=>b.onclick=()=>b.closest('.giornata-riga')?.remove());
  $$('[data-add-giornata-voce]').forEach(b=>b.onclick=()=>{
    b.closest('.giornata-riga')?.querySelector('[data-giornata-voci]')
      ?.insertAdjacentHTML('beforeend',voceGiornataHtml());
    bindGiornataNicolas();
  });
  $$('[data-remove-giornata-voce]').forEach(b=>b.onclick=()=>b.closest('.giornata-voce')?.remove());
  $$('[data-save-giornata]').forEach(b=>b.onclick=async()=>{
    const i=Number(b.dataset.saveGiornata),v=valutazioni[i]; if(!v)return;
    const editor=b.closest('[data-giornata-editor]');
    const righe=[...(editor?.querySelectorAll('.giornata-riga')||[])].map(r=>({
      pasto:r.querySelector('[data-giornata-pasto]')?.value||'Altro',
      voci:[...r.querySelectorAll('.giornata-voce')].map(voceGiornataDaInput).filter(Boolean)
    }));
    b.disabled=true;
    try{
      const esito=await salvaGiornataValutazione(v,righe,{fb,user,storage:localStorage});
      $$(`[data-giornata-editor="${i}"]`).forEach(box=>box.outerHTML=giornataMiaHtml(v,i));
      $$(`[data-giornata-sezione="${i}"]`).forEach(box=>box.outerHTML=
        `<section data-giornata-sezione="${i}"><h4>4. Giornata tipo (modificata da Nicolas)</h4>${giornataHtml(esito.giornata)}</section>`);
      $$(`[data-pulsanti-valutazione="${i}"]`).forEach(box=>box.innerHTML=pulsantiValutazioneCompleta(v,i));
      bindGiornataNicolas(); bindValutazioneCompleta();
      $$(`[data-giornata-esito="${i}"]`).forEach(e=>e.textContent=esito.dove==='firestore'
        ?'Giornata salvata nel tuo archivio Firebase.'
        :(esito.errore?'Archivio Firebase non raggiunto: giornata salvata su questo dispositivo.':'Giornata salvata su questo dispositivo.'));
    }finally{ b.disabled=false; }
  });
}
function modificheMieHtml(v,i){
  return `<section class="modifiche-mie"><h4>Modifiche mie (ingredienti, colazione, pasti, ricette)</h4>
    <label>Aggiunte o cambi tuoi a ingredienti, colazione, pasti e ricette
    <textarea rows="4" data-note-text="${i}" placeholder="Es. Colazione: aggiungi... · Ricetta: cambia...">${esc(noteValutazione(v,localStorage))}</textarea></label>
    <div class="row"><button data-save-note="${i}">Salva modifiche</button>
    <span class="muted" data-note-esito="${i}" role="status"></span></div></section>`;
}
function pulsantiValutazioneCompleta(v,i){
  const testo=encodeURIComponent(testoValutazioneCompleta(v));
  return `<div data-pulsanti-valutazione="${i}"><div class="row"><button data-copy-valutazione="${i}">Copia testo completo valutazione</button>
    <a class="button" target="_blank" rel="noopener" href="https://wa.me/?text=${testo}">Invia valutazione WhatsApp</a>
    <a class="button" href="mailto:?subject=${encodeURIComponent('La tua valutazione benessere - Nicolas Varani')}&body=${testo}">Invia valutazione email</a>
    <button data-print-valutazione="${i}">Stampa valutazione</button>
    <span class="muted" data-valutazione-esito="${i}" role="status"></span></div></div>`;
}
function bindNoteNicolas(){
  $$('[data-save-note]').forEach(b=>b.onclick=async()=>{
    const i=Number(b.dataset.saveNote),v=valutazioni[i]; if(!v)return;
    const area=b.closest('.modifiche-mie')?.querySelector('textarea');
    b.disabled=true;
    try{
      const esito=await salvaNoteValutazione(v,area?.value||'',{fb,user,storage:localStorage});
      $$(`[data-note-text="${i}"]`).forEach(t=>t.value=esito.note);
      $$(`[data-pulsanti-valutazione="${i}"]`).forEach(box=>box.innerHTML=pulsantiValutazioneCompleta(v,i));
      bindValutazioneCompleta();
      $$(`[data-note-esito="${i}"]`).forEach(e=>e.textContent=esito.dove==='firestore'
        ?'Modifiche salvate nel tuo archivio Firebase.'
        :(esito.errore?'Archivio Firebase non raggiunto: modifiche salvate su questo dispositivo.':'Modifiche salvate su questo dispositivo.'));
    }finally{ b.disabled=false; }
  });
}
function bindValutazioneCompleta(){
  $$('[data-copy-valutazione]').forEach(b=>b.onclick=async()=>{
    await navigator.clipboard.writeText(testoValutazioneCompleta(valutazioni[Number(b.dataset.copyValutazione)]));
    $$(`[data-valutazione-esito="${b.dataset.copyValutazione}"]`).forEach(e=>e.textContent='Testo completo copiato.');
  });
  $$('[data-print-valutazione]').forEach(b=>b.onclick=()=>{
    const v=valutazioni[Number(b.dataset.printValutazione)];
    const w=window.open('','_blank');
    if(!w){alert('Finestra di stampa bloccata dal browser: usa Copia testo completo valutazione.');return;}
    w.document.write('<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Valutazione benessere</title><style>body{font-family:Arial,sans-serif;line-height:1.5;margin:32px;color:#111}pre{white-space:pre-wrap;font:inherit}</style></head><body><pre>'+esc(testoValutazioneCompleta(v))+'</pre></body></html>');
    w.document.close(); w.focus(); w.print();
  });
}
function valutazioniClienteHtml(c){
  const list=valutazioniCliente(c);
  if(!list.length)return '<section><h4>Valutazioni di questo cliente</h4><p class="muted">Nessuna valutazione collegata a questa scheda (collegamento per contatto o nome uguale).</p></section>';
  return '<section><h4>Valutazioni di questo cliente ('+list.length+')</h4><p class="muted">Storico per controlli, dalla più vecchia alla più recente.</p>'+
    list.map(v=>{const r=v.riepilogo||{},i=valutazioni.indexOf(v);
      const prodotti=(v.proposta||r.proposta||[]).map(x=>'<li><strong>'+esc(x.nomeCatalogo||x.prodotto)+'</strong>'+(x.codice?' <span class="codice">'+esc(x.codice)+'</span>':'')+' — '+esc(x.uso||'secondo etichetta')+(x.durata?' · '+esc(x.durata):'')+'</li>').join('');
      return '<details><summary><strong>'+esc(v.nome||c.name||'Valutazione')+' · '+esc(dataTesto(v))+'</strong> <span class="muted">(tocca per aprire)</span></summary>'
        +'<p>Obiettivo: '+esc(v.obiettivo||'—')+' · BMI '+(r.bmi??'—')+' · Energia obiettivo '+(r.kcalObiettivo??'—')+' kcal · Proteine '+(r.proteineG??'—')+' g</p>'
        +'<section><h4>Prodotti consigliati e come usarli</h4>'+(r.medico?'<p><strong>Prima il medico.</strong> Nessuna proposta automatica.</p>':prodotti?'<ul>'+prodotti+'</ul>':NON_SALVATO)+'</section>'
        +sezioni47Html(v,i)+giornataMiaHtml(v,i)+modificheMieHtml(v,i)+pulsantiValutazioneCompleta(v,i)+'</details>';}).join('')+'</section>';
}
function renderClients(){
  const box=$('#clienti');
  if(!clients.length){ selectedClientId='', clientDetailOpen=false, linkHgo=''; box.innerHTML='<p>Nessuna scheda cliente. Aggiungi il primo cliente qui sopra.</p>'; return; }
  if(!clients.some(c=>String(c.id)===String(selectedClientId))) selectedClientId=String(clients[0].id);
  const c=clients.find(x=>String(x.id)===String(selectedClientId));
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
  const ordineItems=(c.items||[]).map(it=>({it,p:products.find(x=>x.code===it.code)}))
    .filter(({it,p})=>p&&it.included&&Number(it.qty)>0);
  let ordineCosto=0,ordineVolume=0,volumeParziale=false;
  const ordineRows=ordineItems.map(({it,p})=>{
    const costo=costoNicolas(p,percMio), qty=Number(it.qty);
    if(costo!=null)ordineCosto+=costo*qty;
    if(p.volumeMy!=null)ordineVolume+=Number(p.volumeMy)*qty; else volumeParziale=true;
    return `<tr><td><span class="codice">${esc(p.code)}</span> <button data-copy-code="${esc(p.code)}">Copia codice</button><br>${esc(p.name)}</td>
      <td>${qty}</td><td>${eur(costo)}${costo!=null&&qty!==1?`<br><span class="muted">tot. ${eur(costo*qty)}</span>`:''}</td>
      <td><a class="button" target="_blank" rel="noopener" href="https://www.myherbalife.com/it-IT/Shop/Catalog/Items/Index/Ds/${encodeURIComponent(p.code)}">Apri in MyHerbalife</a></td></tr>`;
  }).join('');
  const ordineTesto=ordineItems.map(({it,p})=>`${p.code} x ${Number(it.qty)} — ${p.name}`).join('\n');
  const ordineHtml=`<section class="ordine-my"><h4>Prepara ordine MyHerbalife</h4>
    ${ordineRows?`<table><tr><th>Codice e prodotto</th><th>Quantità</th><th>Costo tuo</th><th>MyHerbalife</th></tr>${ordineRows}</table>
    <p class="totale">Totale costo tuo: ${eur(ordineCosto)}</p>
    <p class="muted">Punti volume: ${ordineVolume.toLocaleString('it-IT',{maximumFractionDigits:2})}${volumeParziale?' (parziale: volume non disponibile per qualche prodotto)':''}</p>
    <div class="row"><button data-copy-order="${esc(c.id)}">Copia elenco ordine</button>
    <a class="button" target="_blank" rel="noopener" href="https://www.myherbalife.com/it-IT/Shop/Catalog/Items/Search/Ds?searchText=*">Apri MyHerbalife catalogo/ricerca</a></div>
    <p class="muted" id="ordineEsito" role="status"></p>`
    :'<p class="muted">Nessun prodotto da ordinare: attiva “Somma” e metti quantità maggiore di 0.</p>'}
    <p class="notice">Nessun ordine automatico: apri i prodotti, mettili nel carrello MyHerbalife e <strong>controlla carrello prima di pagare</strong>.</p></section>`;
  const etichetteClienteHtml=ordineItems.length?`<section><h4>Etichette prodotti per il cliente</h4>
    <p class="muted">Invia le etichette PDF Herbalife dei prodotti con “Somma” attiva e quantità maggiore di 0, senza prezzi. La scheda cliente resta registrata con i prodotti scelti: invio etichette/link acquisto non cancella né azzera niente.</p>
    <div class="row">${pulsantiEtichette(ordineItems.map(({p})=>({name:p.name,code:p.code})),'Invia etichette prodotti WhatsApp','Invia etichette prodotti email')}</div>
    <div class="row">${pulsantiAcquistoGo(ordineItems.map(({it,p})=>({name:p.name,code:p.code,qty:Number(it.qty)})))}</div></section>`
    :'<section><h4>Etichette prodotti per il cliente</h4><p class="muted">Attiva “Somma” e metti quantità maggiore di 0 per inviare le schede prodotto.</p></section>';
  box.innerHTML=`
    <label class="cliente-selettore">Scegli cliente
      <select id="clienteSelezionato">
        ${clients.map(x=>`<option value="${esc(x.id)}" ${String(x.id)===String(c.id)?'selected':''}>${esc(x.name)}${x.obiettivo?' · '+esc(x.obiettivo):''} · sconto ${x.scontoPct}% · modo ${x.modo}</option>`).join('')}
      </select>
    </label>
    <details class="cliente-dettaglio" id="dettaglioCliente" ${clientDetailOpen?'open':''}>
      <summary><strong>${esc(c.name)}</strong>${c.obiettivo?' · '+esc(c.obiettivo):''} · sconto ${c.scontoPct}% · modo ${c.modo} · Totale cliente: ${eur(totale)} <span class="muted">(tocca per aprire/chiudere la scheda)</span></summary>
    <article class="cliente"><h3>${esc(c.name)}</h3>
      <p class="muted">Obiettivo: ${esc(c.obiettivo||'—')} · Sconto ${c.scontoPct}% · Modo ${c.modo} (${c.modo==='A'?'da listino My':'da prezzo Go'})</p>
      ${c.contatto?`<p class="muted">Contatto: ${esc(c.contatto)}</p>`:''}
      ${c.origine?.tipo==='valutazione'?`<p class="muted">Origine: valutazione benessere${c.origine.data?' del '+esc(String(c.origine.data).slice(0,10)):''}</p>`:''}
      ${c.note&&!c.contatto?`<p class="muted">${esc(c.note)}</p>`:''}
      <div class="row"><label>Sconto %<input type="number" min="0" max="100" step="0.1" value="${c.scontoPct}" data-sconto="${c.id}" style="width:90px"></label>
      <label>Modo<select data-modo="${c.id}"><option value="A" ${c.modo==='A'?'selected':''}>A listino My</option><option value="B" ${c.modo==='B'?'selected':''}>B prezzo Go</option></select></label>
      <button data-del-client="${c.id}">Elimina scheda</button></div>
      ${rows?`<table><tr><th>Prodotto</th><th>Qtà</th><th>Totale</th><th>Prezzo cliente</th><th></th></tr>${rows}</table>`
        :'<p class="muted">Nessun prodotto in scheda. Aggiungilo dal catalogo con “Aggiungi questo prodotto al cliente…”.</p>'}
      <p class="totale">Totale cliente: ${eur(totale)}</p><p class="muted">Costo tuo: ${eur(costoTot)} · Margine: ${eur(totale-costoTot)}</p>${etichetteClienteHtml}${ordineHtml}${valutazioniClienteHtml(c)}</article></details>`;
  const find=id=>clients.find(x=>String(x.id)===String(id));
  $('#clienteSelezionato').onchange=e=>{selectedClientId=e.target.value;clientDetailOpen=false, linkHgo='';renderClients();};
  const det=$('#dettaglioCliente'); if(det)det.ontoggle=()=>{clientDetailOpen=det.open;}; bindValutazioneCompleta(); bindNoteNicolas(); bindGiornataNicolas();
  $$('[data-copy-code]').forEach(b=>b.onclick=()=>navigator.clipboard.writeText(b.dataset.copyCode));
  $$('[data-copy-order]').forEach(b=>b.onclick=async()=>{await navigator.clipboard.writeText(ordineTesto);
    const e=$('#ordineEsito'); if(e)e.textContent='Elenco ordine copiato: codice x quantità — nome.';});
  $$('[data-qty]').forEach(i=>i.onchange=async()=>{const[id,idx]=i.dataset.qty.split(':');const x=find(id);x.items[idx].qty=Math.max(0,Number(i.value||0));await persistClient(x);renderClients();});
  $$('[data-inc]').forEach(i=>i.onchange=async()=>{const[id,idx]=i.dataset.inc.split(':');const x=find(id);x.items[idx].included=i.checked;await persistClient(x);renderClients();});
  $$('[data-remove]').forEach(b=>b.onclick=async()=>{const[id,idx]=b.dataset.remove.split(':');const x=find(id);x.items.splice(idx,1);await persistClient(x);renderClients();});
  $$('[data-sconto]').forEach(i=>i.onchange=async()=>{const x=find(i.dataset.sconto);x.scontoPct=Number(i.value||0);await persistClient(x);renderClients();renderProducts();});
  $$('[data-modo]').forEach(i=>i.onchange=async()=>{const x=find(i.dataset.modo);x.modo=i.value;await persistClient(x);renderClients();renderProducts();});
  $$('[data-del-client]').forEach(b=>b.onclick=async()=>{const x=find(b.dataset.delClient);
    if(fb&&user&&String(x.id).length>8)await fb.deleteDoc(fb.doc(fb.db,'clienti',String(x.id)));
    clients=clients.filter(y=>y!==x);selectedClientId='', clientDetailOpen=false, linkHgo='';saveLocal();renderClients();renderProducts();});
}
function testoRicontatto(v){
  const r=v.riepilogo||{}, prodotti=(v.proposta||r.proposta||[]).map(p=>p.nomeCatalogo?p.nomeCatalogo+' ('+p.codice+')':p.prodotto).join(', ');
  return `Ciao ${v.nome||''}, sono Nicolas Varani. Ho ricevuto la tua valutazione benessere. `+
   (r.medico?'Per la situazione segnalata senti prima il medico, poi ci sentiamo senza fretta.'
   :`I tuoi numeri indicativi: BMI ${r.bmi??'-'}, energia obiettivo circa ${r.kcalObiettivo??'-'} kcal, proteine circa ${r.proteineG??'-'} g, acqua circa ${r.acquaL??'-'} L. `+
    `Prodotti di partenza da vedere insieme, senza impegno: ${prodotti||'-'}. Verifichiamo gusti, intolleranze ed etichette prima di qualsiasi scelta. Quando ti va una breve chiamata?`);
}
function renderValutazioni(){
  $('#valutazioniRicevute').innerHTML=valutazioni.map((v,i)=>{
    const r=v.riepilogo||{}, d=v.dati||{};
    const prodotti=(v.proposta||r.proposta||[]).map(p=>`<li><strong>${esc(p.nomeCatalogo||p.prodotto)}</strong> ${p.codice?`<span class="codice">${esc(p.codice)}</span>`:''} — ${esc(p.uso||'')} · ${esc(p.durata||'')}</li>`).join('');
    return `<article class="valutazione"><details>
    <summary><strong>${esc(v.nome)} · ${esc(dataTesto(v))}</strong> <span class="muted">(tocca per aprire)</span></summary>
    <p>${esc(v.contatto||[v.email,v.telefono].filter(Boolean).join(' | '))} · Obiettivo: ${esc(v.obiettivo)}</p>
    <p>BMI ${r.bmi??'—'} · Energia obiettivo ${r.kcalObiettivo??'—'} kcal · Proteine ${r.proteineG??'—'} g · Acqua ${r.acquaL??'—'} L</p>
    <p>${r.medico?'<strong>Prima il medico.</strong>':'Prodotti: '+esc((v.proposta||r.proposta||[]).map(p=>p.nomeCatalogo||p.prodotto).join(', '))}</p>
      <p>Età ${esc(d.eta??'—')} · Peso ${esc(d.peso??v.peso??'—')} kg · Altezza ${esc(d.altezza??v.altezza??'—')} cm · Vita ${esc(d.vita??'—')} · Fianchi ${esc(d.fianchi??'—')} · Peso comodo ${esc(d.pesoDesiderato??'—')} kg (${esc(d.periodoComodo||'—')})</p>
      <p>Colazione: ${esc(d.colazione||'—')} · Pasti: ${esc(d.pastiGiorno||'—')} · Acqua circa ${esc(d.acqua??'—')} L · Attività ${esc(d.attivita||'—')} · Allenamenti ${esc(d.allenamentiSettimana||'—')} · Sonno ${esc(d.sonno??'—')} h · Stress ${esc(d.stress||'—')}</p>
      <p>Macro: proteine ${r.proteineG??'—'} g (${r.proteinePct??'—'}%), carboidrati ${r.carboidratiG??'—'} g (${r.carboidratiPct??'—'}%), grassi ${r.grassiG??'—'} g (${r.grassiPct??'—'}%), fibre ${r.fibreG??'—'} g · Fabbisogno ${r.fabbisognoKcal??'—'} kcal</p>
      <p>Gusti: ${esc(v.gusti||'—')} · Intolleranze: ${esc(v.intolleranze||'—')}</p>
      ${prodotti?`<ul>${prodotti}</ul>`:''}
      ${(()=>{const btn=pulsantiEtichette((v.proposta||r.proposta||[]).filter(p=>p.codice).map(p=>({name:p.nomeCatalogo||p.prodotto,code:p.codice})),'Invia etichette prodotti consigliati WhatsApp','Invia etichette prodotti consigliati email');return btn?`<div class="row">${btn}</div>`:'';})()}
      ${sezioni47Html(v,i)}
      ${giornataMiaHtml(v,i)}
      ${modificheMieHtml(v,i)}
      ${pulsantiValutazioneCompleta(v,i)}
      <div class="row"><button data-copy-ricontatto="${i}">Copia testo WhatsApp ricontatto</button><span class="muted" id="copiaEsito${i}"></span></div>
      ${r.medico?'<p class="notice">Scheda cliente non creata automaticamente: prima il medico, nessuna proposta prodotti.</p>':`
      <div class="crea-scheda">
        <div class="row">
          <label>Sconto personale %<input type="number" min="0" max="100" step="0.1" value="0" id="scontoValutazione${i}" style="width:90px"></label>
          <label>Modo<select id="modoValutazione${i}"><option value="B" selected>B: da prezzo GoHerbalife</option><option value="A">A: da listino MyHerbalife</option></select></label>
        </div>
        <button class="primary" data-crea-scheda="${i}">Aggiungi scheda cliente dai prodotti consigliati</button>
        <p class="muted" id="schedaEsito${i}" role="status"></p>
      </div>`}
    <div class="row"><button data-del-valutazione="${i}">Elimina valutazione</button><span class="muted" id="eliminaEsito${i}" role="status"></span></div></details></article>`}).join('')
    ||'<p>Nessuna valutazione ricevuta in archivio.</p>';
  bindValutazioneCompleta(); bindNoteNicolas(); bindGiornataNicolas();
  $$('[data-crea-scheda]').forEach(b=>b.onclick=async()=>{
    const i=Number(b.dataset.creaScheda),v=valutazioni[i],esito=$('#schedaEsito'+i);
    const opzioni={scontoPct:Number($('#scontoValutazione'+i)?.value||0),modo:$('#modoValutazione'+i)?.value||'B'};
    const {cliente:nuova,mancanti}=schedaClienteDaValutazione(v,products,opzioni);
    const avvisoMancanti=mancanti.length?' Saltati perché non nel catalogo privato: '+mancanti.map(x=>x.nome+' ('+x.codice+')').join(', ')+'.':'';
    if(!nuova.items.length){ if(esito)esito.textContent='Nessun prodotto consigliato trovato nel catalogo privato: scheda non creata.'+avvisoMancanti; return; }
    b.disabled=true;
    try{
      const esistente=trovaClienteDuplicato(clients,nuova);
      let scheda,msg;
      if(esistente){
        if(!confirm('Esiste già una scheda per '+esistente.name+'. Aggiorno quella scheda con i prodotti consigliati, senza duplicarla?')){
          if(esito)esito.textContent='Operazione annullata: scheda esistente non modificata.'; return;
        }
        const agg=aggiornaSchedaConValutazione(esistente,nuova);
        Object.assign(esistente,agg.cliente); scheda=esistente;
        msg='Scheda cliente aggiornata: '+agg.aggiunti+' prodotti aggiunti, '+agg.giaPresenti+' già presenti.';
      }else{
        scheda={id:Date.now(),...nuova}; clients.push(scheda);
        msg='Scheda cliente creata con '+nuova.items.length+' prodotti consigliati.';
      }
      await persistClient(scheda);
      selectedClientId=String(scheda.id); clientDetailOpen=true;
      renderClients(); renderProducts();
      const esitoScheda=$('#esitoSchedaCliente');
      if(esitoScheda){esitoScheda.textContent=msg+avvisoMancanti;esitoScheda.classList.remove('hidden');}
      if(esito)esito.textContent=msg+avvisoMancanti;
      document.querySelector('#clienti')?.scrollIntoView({behavior:'smooth',block:'start'});
    }catch(err){
      if(esito)esito.textContent='Salvataggio non riuscito: controlla accesso e connessione, poi riprova.';
    }finally{ b.disabled=false; }
  });
  $$('[data-del-valutazione]').forEach(b=>b.onclick=async()=>{
    const i=Number(b.dataset.delValutazione),v=valutazioni[i]; if(!v)return;
    if(!confirm('Elimino definitivamente la valutazione di '+(v.nome||'questa persona')+' del '+dataTesto(v)+'? La scheda cliente e i prodotti non vengono toccati.'))return;
    b.disabled=true;
    try{
      if(fb&&user&&v.id)await fb.deleteDoc(fb.doc(fb.db,'valutazioni',String(v.id)));
      valutazioni=valutazioni.filter(x=>x!==v);
      renderValutazioni(); renderClients();
      const box=$('#valutazioniRicevute');
      if(box)box.insertAdjacentHTML('afterbegin','<p class="notice" role="status">Valutazione eliminata.</p>');
    }catch(err){
      const e=$('#eliminaEsito'+i); if(e)e.textContent='Eliminazione non riuscita: controlla accesso e connessione, poi riprova.';
      b.disabled=false;
    }
  });
  $$('[data-copy-ricontatto]').forEach(b=>b.onclick=async()=>{
    await navigator.clipboard.writeText(testoRicontatto(valutazioni[Number(b.dataset.copyRicontatto)]));
    const e=$('#copiaEsito'+b.dataset.copyRicontatto); if(e)e.textContent='Testo copiato.';
  });
}
function renderShare(){
  const link=location.origin+location.pathname+'#valutazione';
  $('#linkValutazione').value=link;
  const testo=`Ciao, ti mando la mia valutazione benessere gratuita. Compila qui e i risultati arrivano a me, Nicolas Varani: ${link}`;
  $('#btnShareWa').href='https://wa.me/?text='+encodeURIComponent(testo);
  $('#btnShareEmail').href='mailto:?subject='+encodeURIComponent('Valutazione benessere gratuita - Nicolas Varani')+'&body='+encodeURIComponent(testo);
  $('#btnCopiaLink').onclick=()=>navigator.clipboard.writeText(link);
  $('#btnApriGitHub').href=link;
  const inp=$('#linkHgo'); inp.value=linkHgo||'';
  const aggiornaHgo=()=>{ const v=inp.value.trim(), ok=/^https:\/\//i.test(v);
    $('#btnApriHgo').href=ok?v:'#'; $('#btnApriHgo').classList.toggle('hidden',!ok);
    $('#btnCopiaHgo').classList.toggle('hidden',!ok); };
  inp.oninput=aggiornaHgo; aggiornaHgo();
  $('#btnCopiaHgo').onclick=()=>navigator.clipboard.writeText(inp.value.trim());
  $('#btnSalvaHgo').onclick=async()=>{
    const v=inp.value.trim(), esito=$('#hgoEsito');
    if(v&&!/^https:\/\//i.test(v)){ esito.textContent='Incolla un link completo che inizia con https://'; return; }
    linkHgo=v; saveLocal();
    if(fb&&user){ try{ await fb.setDoc(fb.doc(fb.db,'impostazioni','nicolas'),{linkHgo},{merge:true});
      esito.textContent=v?'Link HGO tuo salvato nel tuo archivio Firebase.':'Link HGO rimosso.';
    }catch(e){ esito.textContent='Salvato su questo dispositivo; archivio Firebase non raggiunto, riprova.'; } }
    else esito.textContent='Salvato su questo dispositivo.';
    aggiornaHgo();
  };
}
async function showPrivate(){
  $('#privataContenuto').classList.remove('hidden'); $('#clientiContenuto').classList.remove('hidden'); $('#clientiLoginMsg').classList.add('hidden');
  $('#percMio').value=percMio; renderCategories(); renderSearchSuggestions(); renderShare(); renderProducts(); renderClients(); renderValutazioni();
}
['cerca','categoria','filtroCatalogo'].forEach(id=>$('#'+id).addEventListener('input',renderProducts));
$('#percMio').addEventListener('input',async e=>{percMio=Number(e.target.value||50);saveLocal();
  if(fb&&user)await fb.setDoc(fb.doc(fb.db,'impostazioni','nicolas'),{percMio},{merge:true});
  renderProducts();renderClients();});
$('#formCliente').addEventListener('submit',async e=>{e.preventDefault();
  const c={id:Date.now(),name:$('#clienteNome').value.trim(),obiettivo:$('#clienteObiettivo').value.trim(),
    scontoPct:Number($('#clienteSconto').value||0),modo:$('#clienteModo').value,items:[]};
  clients.push(c);await persistClient(c);selectedClientId=String(c.id);clientDetailOpen=true;e.target.reset();renderClients();renderProducts();});
$('#fileImport').addEventListener('change',async e=>{
  const file=e.target.files[0]; if(!file||!fb||!user)return;
  const raw=JSON.parse(await file.text()), data=raw.data||raw;
  const list=data.products||[]; let n=0;
  for(const p of list){ await fb.setDoc(fb.doc(fb.db,'prodotti',String(p.code||p.id)),p); n++; }
  for(const c of (data.clients||[])){
    const items=(c.items||[]).map(it=>({...it,code:it.code||list.find(p=>p.id===it.productId)?.code})).filter(it=>it.code);
    await fb.setDoc(fb.doc(fb.db,'clienti',String(c.id)),{...c,items});
  }
  if(data.percMio!=null)await fb.setDoc(fb.doc(fb.db,'impostazioni','nicolas'),{percMio:data.percMio},{merge:true});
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
      if(u.email!==window.OWNER_EMAIL){$('#statoFirebase').textContent='Account non proprietario: accesso ai dati negato dalle regole.';$('#privataContenuto').classList.add('hidden');$('#clientiContenuto').classList.add('hidden');$('#clientiLoginMsg').classList.remove('hidden');return;}
      $('#statoFirebase').textContent='Accesso proprietario attivo: '+u.email;
      try{await loadFirestorePrivate();}catch(e){$('#statoFirebase').textContent='Firestore non leggibile: controlla regole e import iniziale. Catalogo locale di riserva.';}
      await showPrivate();
    } else { $('#privataContenuto').classList.add('hidden'); $('#clientiContenuto').classList.add('hidden'); $('#clientiLoginMsg').classList.remove('hidden'); }
  });
  $('#formLogin').addEventListener('submit',async e=>{e.preventDefault();
    try{await fb.signInWithEmailAndPassword(fb.auth,$('#loginEmail').value,$('#loginPassword').value);}
    catch(err){$('#statoFirebase').textContent='Accesso non riuscito: controlla email e password.';}});
  $('#btnLogout').onclick=()=>fb.signOut(fb.auth);
})();
