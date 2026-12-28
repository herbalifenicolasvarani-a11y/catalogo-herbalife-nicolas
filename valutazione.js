// Calcoli e payload della valutazione pubblica.
// Stime trasparenti di benessere generale: non diagnosi, non terapia, niente claim.
// Prodotti consigliati: nome generico + parole chiave per trovare nome/codice
// nel catalogo pubblico (nome/codice/categorie, mai prezzi). Uso solo da etichetta.
export const PROPOSTE={
  'controllo-peso':[
    {prodotto:'Formula 1',cerca:['formula 1'],uso:'1 pasto sostitutivo al giorno, solo secondo etichetta'},
    {prodotto:'Infuso a base di erbe',cerca:['infuso'],uso:'secondo etichetta, senza zuccheri aggiunti'},
    {prodotto:'Aloe',cerca:['aloe mango','aloe naturale','aloemax'],uso:'secondo etichetta'}],
  'massa-muscolare':[
    {prodotto:'Formula 1',cerca:['formula 1'],uso:'secondo etichetta, a colazione o spuntino'},
    {prodotto:'Proteine personalizzate / PDM',cerca:['pdm','protein drink mix','proteine personalizzate'],uso:'per aumentare le proteine dei pasti, secondo etichetta'},
    {prodotto:'Rebuild Strength',cerca:['rebuild strength'],uso:'dopo allenamento, secondo etichetta'}],
  'energia-sport':[
    {prodotto:'CR7 Drive',cerca:['cr7 drive'],uso:'durante attività, secondo etichetta'},
    {prodotto:'Hydrate',cerca:['hydrate'],uso:'per l’idratazione, secondo etichetta'},
    {prodotto:'LiftOff',cerca:['liftoff'],uso:'secondo etichetta, attenzione alla caffeina se presente'}],
  'regolarita-intestinale':[
    {prodotto:'Aloe',cerca:['aloe mango','aloe naturale','aloemax'],uso:'secondo etichetta'},
    {prodotto:'Bevanda multi fibre',cerca:['multi fibre','concentrata di fibre'],uso:'secondo etichetta, con acqua a sufficienza'},
    {prodotto:'Formula 1',cerca:['formula 1'],uso:'colazione equilibrata, secondo etichetta'}],
  'nutrizione':[
    {prodotto:'Formula 1',cerca:['formula 1'],uso:'colazione equilibrata, secondo etichetta'},
    {prodotto:'Formula 2 vitamine/minerali',cerca:['formula 2'],uso:'secondo etichetta'},
    {prodotto:'Aloe',cerca:['aloe mango','aloe naturale','aloemax'],uso:'secondo etichetta'}]
};
function durataDaNome(nome){
  const m=String(nome||'').match(/(\d+)\s*(bustine|compresse|porzioni)/i);
  return m?`circa ${m[1]} ${m[2].toLowerCase()} (1 al giorno = circa ${m[1]} giorni, secondo etichetta)`:'secondo porzioni e modalità in etichetta';
}
function scegliProdotto(item,d,catalogo){
  const gusti=(d.gusti||'').toLowerCase();
  let candidati=(catalogo||[]).filter(p=>item.cerca.some(k=>p.name.toLowerCase().includes(k)));
  if(item.prodotto==='Formula 2 vitamine/minerali')
    candidati=candidati.filter(p=>d.sesso==='Donna'?/donna/i.test(p.name):d.sesso==='Uomo'?/uomo/i.test(p.name):true);
  if(!candidati.length)return {...item,codice:null,nomeCatalogo:null,durata:'secondo etichetta'};
  const punti=p=>{let n=0;const nome=p.name.toLowerCase();
    for(const g of gusti.split(/[,;]/).map(x=>x.trim()).filter(Boolean))if(nome.includes(g))n+=3;
    if(/550 g|51g|473 ml|20 bustine|10 compresse/.test(nome))n+=1;
    if(/kit|borraccia|cucchiaio|detergente|bagnoschiuma|balsamo|shampoo|gel/.test(nome))n-=5;
    return n;};
  const scelto=[...candidati].sort((a,b)=>punti(b)-punti(a))[0];
  return {prodotto:item.prodotto,codice:scelto.code,nomeCatalogo:scelto.name,uso:item.uso,durata:durataDaNome(scelto.name)};
}
const num=v=>{const n=parseFloat(String(v??'').replace(',','.'));return Number.isFinite(n)&&n>0?n:null;};
const r1=v=>v==null?null:Math.round(v*10)/10;
const r2=v=>v==null?null:Math.round(v*100)/100;
const round=v=>v==null?null:Math.round(v);

function ricette(d,medico){
  if(medico)return [];
  const gusti=(d.gusti||'').toLowerCase(), intol=(d.intolleranze||'').toLowerCase();
  const noLatte=/latte|lattosio/.test(intol), noGlutine=/glutine|celiach/.test(intol),
        noSoia=/soia/.test(intol), noUova=/uov/.test(intol), noFruttaSecca=/frutta secca|noci|mandorl|nocciol/.test(intol);
  const gusto=/cioccolat|cacao/.test(gusti)?'cioccolato e cacao amaro in polvere'
    :/frutti di bosco|fragol|mirtill/.test(gusti)?'frutti di bosco'
    :/caff/.test(gusti)?'caffè (se tollerato)'
    :/vaniglia/.test(gusti)?'vaniglia':'frutta di stagione';
  const baseColazione=noLatte
    ?`Frullato con acqua${noSoia?'':' o bevanda vegetale senza latte'}, ${gusto}, avena${noGlutine?' certificata senza glutine':''} e una fonte proteica tollerata`
    :`Frullato con latte o yogurt greco, ${gusto} e avena${noGlutine?' certificata senza glutine':''}`;
  const proteinaPranzo=noUova?'pollo, tacchino, pesce o legumi':'pollo, pesce, uova o legumi';
  const condimento=noFruttaSecca?'olio extravergine d’oliva':'olio extravergine d’oliva oppure una piccola manciata di frutta secca, se tollerata';
  return [
    {nome:'Colazione frullata semplice',ingredienti:baseColazione+'.',
     preparazione:'Frulla 1 minuto. Se usi un prodotto Herbalife, quantità e preparazione solo come in etichetta; controlla sempre allergeni.'},
    {nome:'Piatto unico pranzo',ingredienti:`${proteinaPranzo}; riso, patate o pane${noGlutine?' senza glutine':''}; verdure abbondanti; ${condimento}.`,
     preparazione:'Metà piatto verdure, un quarto proteine, un quarto carboidrati. Cuoci in modo semplice e condisci a crudo.'},
    {nome:'Cena leggera con verdure e legumi',ingredienti:`Zuppa o insalata tiepida di legumi e verdure${noGlutine?'':' con una fetta di pane integrale'}; erbe aromatiche a piacere.`,
     preparazione:'Cuoci legumi e verdure finché teneri, aggiungi olio a crudo. Porzione secondo fame e obiettivo, senza saltare le proteine della giornata.'}
  ];
}
function giornataTipo(d,proposta,medico){
  if(medico)return [];
  const p=n=>proposta[n]?`${proposta[n].prodotto} (${proposta[n].uso})`:null;
  const noLatte=/latte|lattosio/i.test(d.intolleranze||'');
  return [
    {pasto:'Colazione',idea:p(0)||(noLatte?'Fonte proteica tollerata + frutta + cereali tollerati':'Yogurt greco o uova + frutta + cereali')},
    {pasto:'Spuntino',idea:'Frutta oppure una piccola fonte proteica tollerata, solo se hai fame.'},
    {pasto:'Pranzo',idea:'Piatto pratico: 1/2 verdure, 1/4 proteine, 1/4 carboidrati, condimento misurato.'},
    {pasto:'Spuntino / pre-post attività',idea:p(2)||'Acqua; se ti alleni, carboidrati facilmente digeribili prima e proteine dopo, secondo tolleranza.'},
    {pasto:'Cena',idea:(p(1)?p(1)+' + ':'')+'verdure abbondanti e una fonte proteica; carboidrati secondo attività e fame.'}
  ];
}
function allenamento(d,medico){
  if(medico)return null;
  const piani={
    sedentario:'2-3 sedute/settimana da 20-40 minuti: camminata, mobilità e rinforzo leggero a corpo libero; aumenta gradualmente.',
    leggera:'3 sedute/settimana: 2 di rinforzo generale e 1 aerobica moderata; 1 giorno facile tra le sedute impegnative.',
    media:'3-4 sedute/settimana: rinforzo 2-3 volte e attività aerobica 1-2 volte, alternando giorni intensi e facili.',
    intensa:'4-5 sedute/settimana con almeno 1-2 giorni facili o di riposo; evita di aumentare carico e durata insieme.'
  };
  const extra=d.obiettivo==='massa-muscolare'
    ?' Priorità a esercizi multiarticolari, progressione graduale dei carichi e proteine distribuite nei pasti.'
    :d.obiettivo==='controllo-peso'
    ?' Aggiungi passi quotidiani e attività piacevole e sostenibile; il deficit deve restare moderato.'
    :' Mantieni varietà e tecnica corretta; fermati in caso di dolore o sintomi.';
  return {settimana:(piani[d.attivita]||piani.sedentario)+extra,
    recupero:'Sonno obiettivo generale 7-9 ore, giorni di recupero, idratazione regolare e progressione graduale. Dolore persistente o sintomi: professionista sanitario.'};
}

export function calcolaRiepilogo(d,catalogoPubblico=[]){
  const peso=num(d.peso), altezza=num(d.altezza), eta=num(d.eta), vita=num(d.vita), fianchi=num(d.fianchi);
  const bmi=peso&&altezza?peso/((altezza/100)**2):null;
  const bmiFascia=bmi==null?null:bmi<18.5?'sotto 18,5':bmi<25?'18,5-24,9':bmi<30?'25-29,9':'30 o più';
  const fattori={sedentario:1.2,leggera:1.4,media:1.6,intensa:1.9};
  const fattore=fattori[d.attivita]||1.2;
  let bmr=null;
  if(peso&&altezza&&eta){
    const base=10*peso+6.25*altezza-5*eta;
    bmr=d.sesso==='Uomo'?base+5:d.sesso==='Donna'?base-161:base-78;
  }
  const tdee=bmr?bmr*fattore:null;
  const aggiustamenti={'controllo-peso':-0.15,'massa-muscolare':0.10,'energia-sport':0.05,'regolarita-intestinale':0,'nutrizione':0};
  let kcal=tdee?tdee*(1+(aggiustamenti[d.obiettivo]??0)):null;
  if(kcal&&bmr)kcal=Math.max(kcal,bmr); // niente deficit sotto il basale stimato
  const proteinePerKg={'controllo-peso':1.6,'massa-muscolare':1.8,'energia-sport':1.6,'regolarita-intestinale':1.2,'nutrizione':1.2}[d.obiettivo]||1.2;
  const proteine=peso?peso*proteinePerKg:null;
  const grassiPct={'controllo-peso':30,'massa-muscolare':25,'energia-sport':20,'regolarita-intestinale':30,'nutrizione':30}[d.obiettivo]||30;
  const grassi=kcal?kcal*grassiPct/100/9:null;
  const carboidrati=kcal&&proteine&&grassi?Math.max(0,(kcal-proteine*4-grassi*9)/4):null;
  const proteinePct=kcal&&proteine?proteine*4/kcal*100:null;
  const carboidratiPct=kcal&&carboidrati!=null?carboidrati*4/kcal*100:null;
  const acqua=peso?peso*0.030*(d.attivita==='intensa'?1.15:d.attivita==='media'?1.08:1):null;
  const medico=!!(d.gravidanza||d.farmaci||d.sintomi||d.disturbiAlimentari||d.minore);
  let proposta=medico?[]:(PROPOSTE[d.obiettivo]||PROPOSTE.nutrizione).map(x=>scegliProdotto(x,d,catalogoPubblico));
  if(/latte|lattosio/i.test(d.intolleranze||''))proposta=proposta.filter(p=>!/formula 1|barrette|pdm/i.test(p.prodotto));
  return {
    bmi:r1(bmi),bmiFascia,
    vitaFianchi:vita&&fianchi?r2(vita/fianchi):null,
    vitaAltezza:vita&&altezza?r2(vita/altezza):null,
    metabolismoBasaleKcal:round(bmr),fabbisognoKcal:round(tdee),kcalObiettivo:round(kcal),
    fattoreAttivita:fattore,proteineG:round(proteine),proteinePerKg,proteinePct:round(proteinePct),
    carboidratiG:round(carboidrati),carboidratiPct:round(carboidratiPct),
    grassiG:round(grassi),grassiPct,fibreG:kcal?round(kcal*14/1000):null,
    acquaL:r1(acqua),acquaDichiarataL:num(d.acqua)||(num(d.acquaBicchieri)?r1(num(d.acquaBicchieri)*0.25):null),acquaBicchieri:num(d.acquaBicchieri),sonnoOre:num(d.sonno),stress:d.stress||'',pastiGiorno:d.pastiGiorno||'',allenamentiSettimana:d.allenamentiSettimana||'',pesoDesiderato:num(d.pesoDesiderato),periodoComodo:d.periodoComodo||'',
    indiceStruttura:num(d.polso)&&altezza?r1(altezza/num(d.polso)):null,
    massaGrassaKg:peso&&num(d.grassoPct)?r1(peso*num(d.grassoPct)/100):null,
    massaMagraKg:peso&&num(d.grassoPct)?r1(peso*(1-num(d.grassoPct)/100)):null,
    datiExtraTesto:[['polso',num(d.polso),'cm'],['collo',num(d.collo),'cm'],['braccio',num(d.braccio),'cm'],['polpaccio',num(d.polpaccio),'cm'],['grasso',num(d.grassoPct),'%'],['peso obiettivo',num(d.pesoObiettivo),'kg'],['taglia',d.taglia,''],['lavoro',d.lavoro,''],['fumo',d.fumo,''],['alcol',d.alcol,'']].filter(x=>x[1]).map(x=>x[0]+' '+x[1]+(x[2]?' '+x[2]:'')).join(' · ')+(num(d.polso)&&altezza?' · indice struttura stimato altezza/polso '+r1(altezza/num(d.polso)):'')+(peso&&num(d.grassoPct)?' · massa grassa stimata '+r1(peso*num(d.grassoPct)/100)+' kg · massa magra stimata '+r1(peso*(1-num(d.grassoPct)/100))+' kg':''),
    piattoPratico:'1/2 piatto verdure, 1/4 proteine (circa un palmo), 1/4 carboidrati (circa un pugno), grassi circa un pollice di olio o equivalente.',
    ricette:ricette(d,medico),giornataTipo:giornataTipo(d,proposta,medico),
    allenamento:allenamento(d,medico),
    prossimiPassi:medico
      ?['Sentire prima il medico per la situazione segnalata.','Nicolas ti ricontatta solo dopo il parere medico, senza proposta automatica.']
      :['Nicolas verifica con te gusti, intolleranze ed etichette prima di qualsiasi prodotto.','Prova la giornata tipo per 7 giorni e annota fame, energia, sonno e digestione.','Rivaluta misure e abitudini dopo 2-4 settimane, senza inseguire variazioni rapide.'],
    medico,proposta,
    formule:'BMI=peso/altezza². Basale stimato Mifflin-St Jeor (uomo +5, donna −161, altro media −78); fabbisogno=basale×fattore attività dichiarato. Obiettivo: controllo peso −15% (mai sotto basale stimato), massa +10%, sport +5%, altri mantenimento. Proteine e macro sono ripartizioni indicative; fibre 14 g/1000 kcal; acqua circa 30 ml/kg, corretta per attività.',
    nota:'Numeri stimati e indicativi di benessere generale, non diagnosi né terapia e senza promesse di risultato. Verificare allergie/intolleranze e modalità in etichetta.'
  };
}

export function payloadValutazione(d,r,creataIl){
  // Chiavi ESATTE consentite da firestore.rules (hasOnly): non aggiungere campi top-level.
  return {
    nome:String(d.nome||'').trim(),
    contatto:[d.email,d.telefono].map(x=>String(x||'').trim()).filter(Boolean).join(' | '),
    consenso:d.consenso===true,
    dati:{
      sesso:d.sesso||'',eta:num(d.eta),peso:num(d.peso),altezza:num(d.altezza),
      vita:num(d.vita),fianchi:num(d.fianchi),torace:num(d.torace),coscia:num(d.coscia),
      attivita:d.attivita||'',acqua:num(d.acqua)||(num(d.acquaBicchieri)?r1(num(d.acquaBicchieri)*0.25):null),acquaBicchieri:num(d.acquaBicchieri),colazione:d.colazione||'',pastiGiorno:d.pastiGiorno||'',sonno:num(d.sonno),stress:d.stress||'',allenamentiSettimana:d.allenamentiSettimana||'',pesoDesiderato:num(d.pesoDesiderato),periodoComodo:d.periodoComodo||'',
      noteObiettivo:d.noteObiettivo||'',
      polso:num(d.polso),collo:num(d.collo),braccio:num(d.braccio),polpaccio:num(d.polpaccio),
      grassoPct:num(d.grassoPct),pesoObiettivo:num(d.pesoObiettivo),taglia:d.taglia||'',
      lavoro:d.lavoro||'',fumo:d.fumo||'',alcol:d.alcol||'',
      gravidanza:!!d.gravidanza,farmaci:!!d.farmaci,sintomi:!!d.sintomi,
      disturbiAlimentari:!!d.disturbiAlimentari,minore:!!d.minore
    },
    obiettivo:d.obiettivo||'',gusti:d.gusti||'',intolleranze:d.intolleranze||'',
    riepilogo:r,proposta:r.proposta,creataIl,fonte:'sito-github-firebase'
  };
}
export const CHIAVI_PAYLOAD=['nome','contatto','consenso','dati','obiettivo','gusti','intolleranze','riepilogo','proposta','creataIl','fonte'];

// ---------- Scheda cliente da valutazione ricevuta (area privata) ----------
const OBIETTIVI_LABEL={'controllo-peso':'Controllo del peso','massa-muscolare':'Massa muscolare',
  'energia-sport':'Energia e sport','regolarita-intestinale':'Regolarità intestinale','nutrizione':'Nutrizione quotidiana'};
const normTesto=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
function dataValutazione(v){
  const x=v?.creataIl;
  if(!x)return '';
  if(typeof x==='string')return x;
  if(x instanceof Date)return x.toISOString();
  if(typeof x.toDate==='function')return x.toDate().toISOString();
  if(typeof x.seconds==='number')return new Date(x.seconds*1000).toISOString();
  return '';
}
export function schedaClienteDaValutazione(v,catalogo=[],opzioni={}){
  const contatto=String(v?.contatto||[v?.email,v?.telefono].filter(Boolean).join(' | ')||'').trim();
  const obiettivo=OBIETTIVI_LABEL[v?.obiettivo]||String(v?.obiettivo||'').trim();
  const data=dataValutazione(v);
  const codiciCatalogo=new Set((catalogo||[]).map(p=>String(p.code||'').trim().toUpperCase()).filter(Boolean));
  const items=[],mancanti=[],visti=new Set();
  for(const p of (v?.proposta||v?.riepilogo?.proposta||[])){
    const codice=String(p.codice||'').trim().toUpperCase();
    const nome=p.nomeCatalogo||p.prodotto||codice||'Prodotto senza codice';
    if(!codice||!codiciCatalogo.has(codice)){ mancanti.push({codice:codice||'—',nome}); continue; }
    if(visti.has(codice))continue;
    visti.add(codice);
    items.push({code:codice,qty:1,included:true});
  }
  const sconto=Math.min(100,Math.max(0,Number(opzioni.scontoPct||0)||0));
  const cliente={
    name:String(v?.nome||'Cliente da valutazione').trim()||'Cliente da valutazione',
    obiettivo,contatto,
    note:['Da valutazione benessere',data?'del '+data.slice(0,10):'',contatto?'Contatto: '+contatto:''].filter(Boolean).join(' · '),
    origine:{tipo:'valutazione',valutazioneId:String(v?.id||''),data,contatto},
    scontoPct:sconto,modo:opzioni.modo==='A'?'A':'B',items
  };
  return {cliente,mancanti};
}
export function trovaClienteDuplicato(clienti,cliente){
  const nome=normTesto(cliente?.name),contatto=normTesto(cliente?.contatto);
  if(!nome)return null;
  return (clienti||[]).find(c=>normTesto(c.name)===nome&&
    (!contatto||!normTesto(c.contatto)||normTesto(c.contatto)===contatto))||null;
}
export function aggiornaSchedaConValutazione(esistente,nuova){
  const items=[...(esistente.items||[])].map(it=>({...it}));
  let aggiunti=0,giaPresenti=0;
  for(const it of (nuova.items||[])){
    const trovato=items.find(x=>String(x.code).toUpperCase()===String(it.code).toUpperCase());
    if(trovato){ trovato.qty=Math.max(1,Number(trovato.qty||0)); trovato.included=true; giaPresenti++; }
    else { items.push({...it}); aggiunti++; }
  }
  return {cliente:{...esistente,obiettivo:nuova.obiettivo||esistente.obiettivo,
    contatto:nuova.contatto||esistente.contatto||'',note:nuova.note||esistente.note||'',
    origine:nuova.origine||esistente.origine,scontoPct:nuova.scontoPct,modo:nuova.modo,items},
    aggiunti,giaPresenti};
}

// ---------- Modifiche mie di Nicolas su valutazione ricevuta ----------
export function chiaveNoteValutazione(v){
  return 'nv-note-valutazione-'+String(v?.id||'senza-id');
}
export function noteValutazione(v,storage){
  if(typeof v?.noteNicolas==='string')return v.noteNicolas;
  try{return storage?.getItem(chiaveNoteValutazione(v))||'';}catch{return '';}
}
export async function salvaNoteValutazione(v,note,{fb=null,user=null,storage=null}={}){
  const testo=String(note??'').trim();
  if(fb&&user&&v?.id){
    try{
      await fb.setDoc(fb.doc(fb.db,'valutazioni',String(v.id)),{noteNicolas:testo},{merge:true});
      v.noteNicolas=testo;
      try{storage?.removeItem(chiaveNoteValutazione(v));}catch{}
      return {dove:'firestore',note:testo};
    }catch{
      try{storage?.setItem(chiaveNoteValutazione(v),testo);}catch{}
      v.noteNicolas=testo;
      return {dove:'locale',note:testo,errore:true};
    }
  }
  try{storage?.setItem(chiaveNoteValutazione(v),testo);}catch{}
  if(v)v.noteNicolas=testo;
  return {dove:'locale',note:testo};
}

// ---------- Giornata modificabile di Nicolas su valutazione ricevuta ----------
export const PASTI_GIORNATA=['Colazione','Spuntino','Pranzo','Cena','Altro'];
export function testoVoceGiornata(voce){
  const prodotto=String(voce?.prodotto??'').trim(), codice=String(voce?.codice??'').trim(),
    dosaggio=String(voce?.dosaggio??'').trim();
  if(!prodotto&&!dosaggio)return '';
  if(prodotto.toLowerCase()==='altro'&&!codice)return dosaggio||'Altro';
  return (prodotto||'Altro')+(codice?' ('+codice+')':'')+(dosaggio?' - '+dosaggio:'');
}
function normalizzaVoceGiornata(voce){
  const prodotto=String(voce?.prodotto??'').trim(), codice=String(voce?.codice??'').trim(),
    dosaggio=String(voce?.dosaggio??'').trim();
  if(!prodotto&&!dosaggio)return null;
  return {prodotto:prodotto||'Altro',...(codice?{codice}:{}),dosaggio};
}
export function normalizzaGiornata(righe){
  if(!Array.isArray(righe))return null;
  return righe.map(x=>{
    let voci=Array.isArray(x?.voci)?x.voci.map(normalizzaVoceGiornata).filter(Boolean):[];
    const ideaVecchia=String(x?.idea??'').trim();
    if(!voci.length&&ideaVecchia)voci=[{prodotto:'Altro',dosaggio:ideaVecchia}];
    return {
      pasto:PASTI_GIORNATA.includes(x?.pasto)?x.pasto:'Altro',
      voci,
      idea:voci.map(testoVoceGiornata).filter(Boolean).join('; ')
    };
  }).filter(x=>x.voci.length);
}
export function opzioniProdottiGiornata(...cataloghi){
  const viste=new Set(), opzioni=[];
  for(const catalogo of cataloghi)for(const p of catalogo||[]){
    const prodotto=String(p?.name||p?.prodotto||'').trim(), codice=String(p?.code||p?.codice||'').trim();
    if(!prodotto)continue;
    const chiave=(codice||prodotto).toLowerCase();
    if(viste.has(chiave))continue;
    viste.add(chiave);
    opzioni.push({prodotto,codice,categorie:Array.isArray(p?.categories)?p.categories:(p?.categorie||[])});
  }
  return opzioni.sort((a,b)=>a.prodotto.localeCompare(b.prodotto,'it'));
}
export function filtraProdottiGiornata(opzioni,query){
  const q=String(query||'').trim().toLowerCase();
  if(!q)return [...(opzioni||[])];
  return (opzioni||[]).filter(p=>[p.prodotto,p.codice,...(p.categorie||[])].join(' ').toLowerCase().includes(q));
}
export function chiaveGiornataValutazione(v){
  return 'nv-giornata-valutazione-'+String(v?.id||'senza-id');
}
export function giornataValutazione(v,storage){
  const salvata=normalizzaGiornata(v?.giornataNicolas);
  if(salvata)return salvata;
  try{
    const locale=storage?.getItem(chiaveGiornataValutazione(v));
    if(locale!=null)return normalizzaGiornata(JSON.parse(locale))||[];
  }catch{}
  return null;
}
export async function salvaGiornataValutazione(v,righe,{fb=null,user=null,storage=null}={}){
  const giornata=normalizzaGiornata(righe)||[];
  if(fb&&user&&v?.id){
    try{
      await fb.setDoc(fb.doc(fb.db,'valutazioni',String(v.id)),{giornataNicolas:giornata},{merge:true});
      v.giornataNicolas=giornata;
      try{storage?.removeItem(chiaveGiornataValutazione(v));}catch{}
      return {dove:'firestore',giornata};
    }catch{
      try{storage?.setItem(chiaveGiornataValutazione(v),JSON.stringify(giornata));}catch{}
      v.giornataNicolas=giornata;
      return {dove:'locale',giornata,errore:true};
    }
  }
  try{storage?.setItem(chiaveGiornataValutazione(v),JSON.stringify(giornata));}catch{}
  if(v)v.giornataNicolas=giornata;
  return {dove:'locale',giornata};
}

// ---------- Ricerca catalogo privato con parole parziali ----------
export function normalizzaRicercaCatalogo(testo){
  return String(testo??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase().replace(/[^a-z0-9]+/g,' ')
    .replace(/\bimmunobooster\b/g,'immuno booster')
    .replace(/\bimmunebooster\b/g,'immune booster')
    .replace(/\bimmune\b/g,'immune immuno').trim();
}
export function prodottoCorrispondeRicercaCatalogo(prodotto,query){
  const termini=normalizzaRicercaCatalogo(query).split(' ').filter(Boolean);
  if(!termini.length)return true;
  const testo=normalizzaRicercaCatalogo([
    prodotto?.name||prodotto?.prodotto||'',
    prodotto?.code||prodotto?.codice||'',
    ...(Array.isArray(prodotto?.categories)?prodotto.categories:(prodotto?.categorie||[]))
  ].join(' '));
  return termini.every(termine=>testo.includes(termine));
}
export function opzioniRicercaCatalogo(prodotti){
  const opzioni=[];
  for(const p of opzioniProdottiGiornata(prodotti)){
    opzioni.push({
      value:p.prodotto+(p.codice?' ('+p.codice+')':''),
      label:[p.codice,...(p.categorie||[])].filter(Boolean).join(' · ')
    });
    if(/\bimmune booster\b/i.test(p.prodotto))opzioni.push({
      value:'Immuno Booster'+(p.codice?' ('+p.codice+')':''),
      label:[p.prodotto,p.codice,...(p.categorie||[])].filter(Boolean).join(' · ')
    });
  }
  return opzioni;
}
