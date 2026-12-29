// Cópias locais separadas da fila de sincronização: uma por dia (última
// versão confirmada) e até sete dias. Nenhuma restauração é automática.
(function(){
 'use strict';
 let conexao,sequencia=Promise.resolve(),ultima=null,erro=false,ultimaHash=null;
 const banco='PaineiraControleBackupsV1',tabela='copias';
 const dataCivil=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 const formato=d=>new Date(d).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
 function abrir(){
  if(!conexao)conexao=new Promise((resolve,reject)=>{
   if(!window.indexedDB){reject(new Error('IndexedDB indisponível'));return;}
   const req=indexedDB.open(banco,1);
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(tabela))req.result.createObjectStore(tabela,{keyPath:'dia'});};
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
   req.onblocked=()=>reject(new Error('Backup bloqueado por outra janela'));
  }).catch(e=>{conexao=null;throw e;});
  return conexao;
 }
 function executar(db,modo,fn){
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(tabela,modo),store=tx.objectStore(tabela);let result;
   tx.oncomplete=()=>resolve(result);
   tx.onerror=tx.onabort=()=>reject(tx.error||new Error('Falha ao acessar backup'));
   fn(store,v=>{result=v;});
  });
 }
 function listar(){
  return abrir().then(db=>executar(db,'readonly',(store,done)=>{const r=store.getAll();r.onsuccess=()=>done(r.result.sort((a,b)=>b.dia.localeCompare(a.dia)));}));
 }
 async function guardar(snapshot){
  try{
   const json=JSON.stringify(snapshot),hoje=dataCivil(new Date());
   if(ultimaHash===json&&ultima?.dia===hoje&&!erro)return;
   const db=await abrir(),registro={dia:hoje,data:new Date().toISOString(),json};
   await executar(db,'readwrite',(store,done)=>{
    store.put(registro);
    const r=store.getAllKeys();
    r.onsuccess=()=>{const chaves=r.result.map(String).sort().reverse();for(const k of chaves.slice(7))store.delete(k);done(registro);};
   });
   ultima=registro;ultimaHash=json;erro=false;
  }catch(e){console.warn('Backup local indisponível',e);erro=true;}
  pintar();
 }
 function registrarConfirmado(dados){
  // Captura a versão de servidor já confirmada, não um objeto mutável ou
  // pendente. Erros do backup nunca interferem na gravação de lançamentos.
  let copia;try{copia=JSON.parse(JSON.stringify(dados));}catch(e){return;}
  sequencia=sequencia.then(()=>guardar(copia)).catch(e=>{erro=true;pintar();});
 }
 function baixar(registro){
  const payload={formato:'Controle Geral - Agropecuária Paineira',versao:1,data:registro.data,db:JSON.parse(registro.json)};
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='controle-geral-backup-'+registro.dia+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 async function verCopias(){
  try{
   const copias=await listar();
   if(!copias.length){alert('Ainda não há cópia confirmada neste aparelho. Aguarde a sincronização.');return;}
   document.getElementById('cgBackupDialog')?.remove();
   const dialog=document.createElement('dialog');dialog.id='cgBackupDialog';dialog.style.cssText='width:min(92vw,420px);max-height:82vh;overflow:auto;border:1px solid #c5d8cc;border-radius:12px;padding:16px;color:#16452e;';
   const h=document.createElement('h3');h.textContent='BACKUPS LOCAIS';h.style.margin='0 0 8px';dialog.appendChild(h);
   const p=document.createElement('p');p.textContent='Até 7 dias com sincronização confirmada neste aparelho. Baixe a cópia para guardar fora do navegador.';p.style.fontSize='13px';dialog.appendChild(p);
   for(const registro of copias){
    const b=document.createElement('button');b.type='button';b.className='btn';b.style.cssText='width:100%;margin:4px 0;min-height:40px';b.textContent='Baixar '+formato(registro.data);b.onclick=()=>baixar(registro);dialog.appendChild(b);
   }
   const fechar=document.createElement('button');fechar.type='button';fechar.className='btn';fechar.style.cssText='width:100%;margin-top:10px';fechar.textContent='VOLTAR';fechar.onclick=()=>dialog.close();dialog.appendChild(fechar);dialog.addEventListener('close',()=>dialog.remove());document.body.appendChild(dialog);if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
  }catch(e){alert('Não foi possível ler as cópias deste aparelho. Os lançamentos não foram alterados.');}
 }
 function pintar(){
  const el=document.getElementById('cgBackupStatus');
  if(el){el.textContent=erro?'Backup local indisponível':ultima?'Backup local: '+formato(ultima.data):'Backup local: aguardando confirmação';el.style.color=erro?'#b3261e':'#51695a';}
 }
 function iniciar(){
  const host=document.getElementById('fbUserBar');
  if(!host||document.getElementById('cgBackupStatus'))return;
  const div=document.createElement('span');div.style.cssText='display:flex;align-items:center;justify-content:flex-end;gap:5px;margin-top:5px;flex-wrap:wrap';
  const label=document.createElement('small');label.id='cgBackupStatus';label.setAttribute('aria-live','polite');div.appendChild(label);
  const b=document.createElement('button');b.type='button';b.textContent='Backup';b.onclick=verCopias;div.appendChild(b);host.appendChild(div);pintar();
  listar().then(a=>{if(a.length&&!ultima){ultima=a[0];ultimaHash=ultima.json;}pintar();}).catch(()=>{erro=true;pintar();});
 }
 window.cgBackup={registrarConfirmado};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar,{once:true});else iniciar();
})();
