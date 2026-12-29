(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const caixaAlta=v=>String(v??'').toLocaleUpperCase('pt-BR');
const unidade=v=>String(v||'L').toUpperCase()==='KG'?'KG':'L';
const norm=v=>String(v||'').trim().toUpperCase().replace(/\s+/g,' ');
const num=v=>{const m=String(v??'0').replace(',','.').match(/-?[0-9]+(?:\.[0-9]+)?/);return m?Number(m[0]):0};
const rows=()=>Array.isArray(db.manejosIntegrados)?db.manejosIntegrados:(db.manejosIntegrados=[]);
let editing=null,importBusy=false;
// Nomes e hectares da origem, preservando a identidade da área de cada registro.
const nomesOriginais=[
 ['FRENTE 01 - ALEX',16],['FRENTE 02 - ALEX',29],['FRENTE 03 - BELMIRO',26],
 ['FUNDO 04 - OVELHA',18],['FUNDO 05 - SAIBRO EUCALIPTO',14],
 ['FUNDO 06 - BERGAMOTEIRA',24],['FUNDO 07 - TAPERA ADÃO',25],
 ['FUNDO 08 - ÁREA NOVA MATO',22],['FUNDO 09 - MATO',53],['FUNDO 10 - VALDOMIRO',10]
];
const chavesOriginais=['frente01','frente02','frente03','fundo04','fundo05','fundo06','fundo07','fundo08','fundo09','fundo10'];
const indicesLegados=[0,1,2,2,2,3,3,4,5,6,7,8,9];
function resolverArea(r,areas){
 const idx=r.areaKey?chavesOriginais.indexOf(r.areaKey):indicesLegados[Number(r.areaIndex)];
 const porChave=areas.find(a=>a.key===r.areaKey);
 const base=porChave||(Number.isInteger(idx)&&idx>=0?{nome:nomesOriginais[idx][0],ha:nomesOriginais[idx][1]}:null);
 return {nome:base?.nome||r.areaNome||'',ha:num(base?.ha)||num(r.areaHa)};
}
function areaExibida(r){return esc(r.areaNome||'SEM ÁREA')+' — <b>'+num(r.areaHa).toLocaleString('pt-BR')+' ha</b>'}

// Controle de estoque desativado a pedido: o MANEJO não altera o saldo das compras.
function descontar(id){
 const p=pro(id);if(!p)return 0;
 let total=0;const ids=idsMesmoProduto(id);
 for(const r of rows())for(const x of r.produtos||[]){
  if(norm(x.produto)!==norm(p.nome)||norm(x.unidade)!==norm(p.unidade))continue;
  const qty=num(x.dose)*num(r.areaHa);if(qty<=0)continue;
  // Um lançamento manual equivalente já existente não pode ser debitado novamente.
  const duplicado=db.aplicacoes.some(a=>ids.includes(a.produtoId)&&a.data===r.dia&&Math.abs(num(a.qtdTotal)-qty)<0.001&&Math.abs(num(a.dose)-num(x.dose))<0.001);
  if(!duplicado)total+=qty;
 }
 return total;
}
// Nenhuma baixa de estoque é calculada ou aplicada.
function mostrar(){
 const host=$('areaManejoIntegrado');if(!host)return;
 host.innerHTML='<div class="no-print" style="margin-bottom:10px"><button class="btn" onclick="voltarManejoIntegrado()">← VOLTAR</button></div>'+
 '<h2>MANEJO DAS LAVOURAS</h2><p style="font-size:13px">Registros armazenados no GASTOS. O manejo não desconta produtos nem controla estoque.</p>'+
 '<div class="card" style="padding:12px;margin-bottom:12px"><h3>NOVO MANEJO / EDITAR</h3><form id="miForm"><div class="r2"><div><label>Lavoura</label><select id="miArea" required></select></div><div><label>Data</label><input id="miDia" type="date" required></div></div>'+
 '<div class="r2"><div><div class="mi-tipo-top"><label for="miTipo">Tipo de manejo</label><button type="button" class="btn" id="miConfigProdutos" aria-label="Configurar produtos deste tipo de manejo">⚙ Configurar</button></div><select id="miTipo"><option>Manejo de inverno</option><option>Dessecação</option><option>Plantio</option><option>Adubação</option><option>Capina</option><option>Fungicida</option><option>Herbicida</option><option>Inseticida</option><option>Colheita</option><option>Outro</option></select><small id="miProdutoInfo" aria-live="polite"></small></div><div><label>Observação</label><input id="miObs"></div></div>'+
 '<div id="miProdutos"></div><div class="actions"><button type="button" class="btn" id="miAdd">+ PRODUTO</button><button class="btn pri" type="submit">SALVAR MANEJO</button><button type="button" class="btn" id="miCancel">CANCELAR</button></div></form></div>'+
 '<div class="card" style="padding:12px;margin-bottom:12px"><h3>REGISTROS</h3><div id="miLista"></div></div>'+
 '<details class="card" style="padding:12px"><summary style="cursor:pointer;font-weight:bold">IMPORTAR MANEJOS ANTIGOS (UMA VEZ)</summary><p style="font-size:13px">Para preservar o histórico do Firebase antigo, informe o acesso do MANEJO uma única vez. Os documentos serão copiados pelo ID original. Nenhum registro antigo será apagado.</p><form id="miImport"><label>E-mail do MANEJO</label><input id="miEmail" type="email" required autocomplete="username"><label>Senha do MANEJO</label><input id="miSenha" type="password" required autocomplete="current-password"><button class="btn pri" type="submit">IMPORTAR REGISTROS</button></form><p id="miImportStatus" role="status"></p></details>';
 $('miArea').innerHTML=db.lavouras.map(l=>'<option value="'+esc(l.id)+'">'+esc(caixaAlta(l.nome))+' — '+num(l.area)+' ha</option>').join('');
 $('miDia').value=new Date().toISOString().slice(0,10);
 $('miAdd').onclick=()=>addProduto();
 $('miConfigProdutos').onclick=configurarProdutosMI;
 $('miTipo').onchange=atualizarProdutosTipoMI;
 $('miCancel').onclick=limpar;
 $('miForm').onsubmit=salvarManejo;
 if($('miImport'))$('miImport').onsubmit=importar;
 addProduto();listar();
}
function produtosCompradosMI(){
 const ids=new Set((db.compras||[]).map(c=>String(c.produtoId)));
 const unicos=new Map();
 for(const p of db.produtos||[]){
  if(!ids.has(String(p.id))||!String(p.nome||'').trim())continue;
  const key=norm(p.nome)+'|'+unidade(p.unidade);
  if(!unicos.has(key))unicos.set(key,{nome:String(p.nome).trim(),unidade:unidade(p.unidade)});
 }
 return [...unicos.values()].sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
}
function chaveProdutoMI(nome,un){
 return JSON.stringify([norm(nome),unidade(un)]);
}
function filtroTipoMI(tipo=$('miTipo')?.value){
 const lista=db.manejoProdutosPorTipo?.[norm(tipo)];
 return Array.isArray(lista)?new Set(lista):null;
}
function catalogoTipoMI(tipo=$('miTipo')?.value){
 const todos=produtosCompradosMI(),filtro=filtroTipoMI(tipo);
 return filtro===null?todos:todos.filter(p=>filtro.has(chaveProdutoMI(p.nome,p.unidade)));
}
function atualizarEstadoFiltroMI(){
 const info=$('miProdutoInfo');if(!info)return;
 const todos=produtosCompradosMI(),tipo=$('miTipo')?.value,filtro=filtroTipoMI(tipo);
 info.textContent=filtro===null?(todos.length?'Todos os produtos':'Nenhum produto nas compras'):catalogoTipoMI(tipo).length+' de '+todos.length+' produtos habilitados';
}
function produtoDeRegistroMI(produto,un,tipo){
 if(!editing)return false;
 const r=rows().find(x=>x.id===editing);
 return !!r&&norm(r.tipo)===norm(tipo)&&(r.produtos||[]).some(p=>chaveProdutoMI(p.produto,p.unidade)===chaveProdutoMI(produto,un));
}
function dadosProdutoMI(el){
 const select=el.querySelector('.miNome'),op=select.selectedOptions[0];
 return {produto:op?.dataset.nome||'',dose:num(el.querySelector('.miDose').value),unidade:op?.dataset.unidade||el.querySelector('.miUnidade').value};
}
function linhaProdutosMI(el,anterior){
 const select=el.querySelector('.miNome'),unit=el.querySelector('.miUnidade');
 const p=anterior||dadosProdutoMI(el),tipo=$('miTipo').value;
 const catalogo=catalogoTipoMI(tipo),todos=produtosCompradosMI();
 select.replaceChildren();
 const placeholder=new Option(catalogo.length?'SELECIONE O PRODUTO':(todos.length?'NENHUM PRODUTO HABILITADO':'CADASTRE PRIMEIRO UMA COMPRA'),'');
 select.append(placeholder);
 for(const item of catalogo){
  const option=new Option(caixaAlta(item.nome)+' — '+item.unidade,chaveProdutoMI(item.nome,item.unidade));
  option.dataset.nome=item.nome;option.dataset.unidade=item.unidade;select.append(option);
 }
 const key=chaveProdutoMI(p.produto,p.unidade);
 const atual=catalogo.find(item=>chaveProdutoMI(item.nome,item.unidade)===key);
 if(atual)select.value=key;
 else if(p.produto){
  const historico=produtoDeRegistroMI(p.produto,p.unidade,tipo);
  const option=new Option(caixaAlta(p.produto)+(historico?' (REGISTRO ANTERIOR)':' (NÃO HABILITADO)'),key);
  option.dataset.nome=p.produto;option.dataset.unidade=unidade(p.unidade);
  option.dataset.bloqueado=historico?'0':'1';option.dataset.extra='1';option.disabled=true;
  select.append(option);option.selected=true;
 }
 unit.value=select.selectedOptions[0]?.dataset.unidade||'L';
 unit.disabled=true;
 select.onchange=()=>{
  unit.value=select.selectedOptions[0]?.dataset.unidade||'L';
  for(const option of [...select.options])if(option.dataset.extra&&!option.selected)option.remove();
 };
}
function atualizarProdutosTipoMI(){
 for(const el of $('miProdutos')?.children||[])linhaProdutosMI(el);
 atualizarEstadoFiltroMI();
}
function validarProdutosTipoMI(){
 atualizarProdutosTipoMI();
 if([...($('miProdutos')?.children||[])].some(el=>el.querySelector('.miNome')?.selectedOptions[0]?.dataset.bloqueado==='1')){
  alert('Há produto não habilitado para este tipo de manejo. Escolha outro, remova a linha ou habilite-o em Configurar.');
  return false;
 }
 return true;
}
function configurarProdutosMI(){
 const tipo=$('miTipo')?.value;if(!tipo)return;
 const key=norm(tipo),catalogo=produtosCompradosMI(),chaves=catalogo.map(p=>chaveProdutoMI(p.nome,p.unidade));
 const filtro=filtroTipoMI(tipo);
 const marcados=new Set(filtro===null?chaves:chaves.filter(k=>filtro.has(k)));
 $('miProdutoConfig')?.remove();
 const dialog=document.createElement('dialog');dialog.id='miProdutoConfig';dialog.setAttribute('aria-labelledby','miConfigTitulo');
 dialog.innerHTML='<div class="mi-config-top"><h3 id="miConfigTitulo">PRODUTOS — '+esc(caixaAlta(tipo))+'</h3><button type="button" class="btn" id="miConfigFechar" aria-label="Cancelar configuração">×</button></div>'+
 '<p class="mi-config-tip">Marque os produtos que deseja usar neste tipo de manejo.</p>'+
 '<label for="miConfigBusca">Buscar produto</label><input id="miConfigBusca" type="search" placeholder="Buscar pelo nome" autocomplete="off">'+
 '<div class="mi-config-controls"><button type="button" class="btn" id="miConfigTodos">Marcar todos</button><button type="button" class="btn" id="miConfigLimpar">Desmarcar todos</button></div>'+
 '<div id="miConfigLista" class="mi-config-list"></div><p id="miConfigTotal" class="mi-config-tip" role="status"></p>'+
 '<div class="mi-config-actions"><button type="button" class="btn" id="miConfigSemFiltro">Sem filtro</button><button type="button" class="btn pri" id="miConfigSalvar">Salvar</button></div>';
 document.body.append(dialog);
 const list=$('miConfigLista'),busca=$('miConfigBusca');
 function contagem(){$('miConfigTotal').textContent=marcados.size+' de '+catalogo.length+' selecionados'}
 function listarOpcoes(){
  const q=norm(busca.value);list.replaceChildren();
  for(const item of catalogo){
   if(q&&!norm(item.nome+' '+item.unidade).includes(q))continue;
   const k=chaveProdutoMI(item.nome,item.unidade),label=document.createElement('label'),check=document.createElement('input'),nome=document.createElement('span');
   label.className='mi-config-item';check.type='checkbox';check.checked=marcados.has(k);nome.textContent=caixaAlta(item.nome)+' — '+item.unidade;
   check.onchange=()=>{if(check.checked)marcados.add(k);else marcados.delete(k);contagem()};
   label.append(check,nome);list.append(label);
  }
  if(!list.children.length){const p=document.createElement('p');p.className='mi-config-tip';p.textContent=catalogo.length?'Nenhum produto encontrado.':'Nenhum produto cadastrado nas compras.';list.append(p)}
  contagem();
 }
 function gravar(lista){
  if(typeof window.compraNotaPronta==='function'&&!window.compraNotaPronta()){alert('Aguarde a sincronização das compras e tente novamente.');return}
  const antes=db.manejoProdutosPorTipo;
  db.manejoProdutosPorTipo={...(antes||{}),[key]:lista};
  try{save()}catch(err){if(antes===undefined)delete db.manejoProdutosPorTipo;else db.manejoProdutosPorTipo=antes;alert('Não foi possível salvar a configuração. Tente novamente.');return}
  dialog.close();atualizarProdutosTipoMI();
 }
 $('miConfigFechar').onclick=()=>dialog.close();
 $('miConfigTodos').onclick=()=>{chaves.forEach(k=>marcados.add(k));listarOpcoes()};
 $('miConfigLimpar').onclick=()=>{marcados.clear();listarOpcoes()};
 $('miConfigSemFiltro').onclick=()=>gravar(null);
 $('miConfigSalvar').onclick=()=>gravar(chaves.filter(k=>marcados.has(k)));
 busca.oninput=listarOpcoes;
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 listarOpcoes();dialog.showModal();
}
function addProduto(p={},foco=false){
 const el=document.createElement('div');el.className='r2';el.style.marginBottom='8px';
 el.innerHTML='<div><label>Produto</label><select class="miNome" required aria-label="Produto habilitado para o tipo de manejo"></select></div><div style="display:flex;gap:5px;align-items:end"><div style="flex:1"><label>Dose/ha</label><input class="miDose" inputmode="decimal" value="'+esc(p.dose||'')+'"></div><div style="width:70px"><label>Unid.</label><select class="miUnidade"><option>L</option><option>KG</option></select></div><button class="btn danger miRem" type="button">×</button></div>';
 linhaProdutosMI(el,p);
 $('miProdutos').appendChild(el);
 el.querySelector('.miRem').onclick=()=>el.remove();
 atualizarEstadoFiltroMI();
 if(foco)el.querySelector('.miNome').focus();
}
function limpar(){editing=null;$('miForm').reset();$('miProdutos').innerHTML='';addProduto()}
function salvarManejo(e){
 e.preventDefault();const lav=lavById($('miArea').value);if(!lav)return alert('Selecione uma lavoura');
 const tipo=$('miTipo').value;
 if(!validarProdutosTipoMI())return;
 const produtos=[...document.querySelectorAll('#miProdutos>.r2')].map(dadosProdutoMI).filter(p=>p.produto&&p.dose>0);
 if(!['Plantio','Colheita','Outro'].includes(tipo)&&!produtos.length)return alert('Informe produto e dose.');
 const r={id:editing||'gastos-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),lavouraId:lav.id,areaNome:lav.nome,areaHa:num(lav.area),dia:$('miDia').value,tipo,observacao:$('miObs').value.trim(),produtos};
 const i=rows().findIndex(x=>x.id===r.id);if(i>=0)db.manejosIntegrados[i]=r;else rows().push(r);
 save();limpar();listar();alert('Manejo salvo no GASTOS.');
}
function lavById(id){return db.lavouras.find(l=>String(l.id)===String(id))}
function listar(){
 const target=$('miLista');if(!target)return;
 const arr=[...rows()].sort((a,b)=>String(b.dia||'').localeCompare(String(a.dia||'')));
 target.innerHTML=arr.length?'<div style="overflow-x:auto"><table><tr><th>Data</th><th>Área</th><th>Manejo / Produtos</th><th>Ações</th></tr>'+arr.map(r=>'<tr><td>'+esc(r.dia)+'</td><td>'+esc(caixaAlta(r.areaNome))+'</td><td><b>'+esc(caixaAlta(r.tipo))+'</b><div>'+esc((r.produtos||[]).map(p=>p.produto+' '+p.dose+' '+p.unidade+'/ha').join(' • '))+'</div></td><td><button class="btn miEdit" data-id="'+esc(r.id)+'">EDITAR</button> <button class="btn danger miDelete" data-id="'+esc(r.id)+'">EXCLUIR</button></td></tr>').join('')+'</table></div>':'Nenhum manejo registrado neste banco.';
 target.querySelectorAll('.miEdit').forEach(b=>b.onclick=()=>editar(b.dataset.id));
 target.querySelectorAll('.miDelete').forEach(b=>b.onclick=()=>excluir(b.dataset.id));
}
function editar(id){const r=rows().find(x=>x.id===id);if(!r)return;editing=id;$('miArea').value=r.lavouraId;$('miDia').value=r.dia;$('miTipo').value=r.tipo;$('miObs').value=r.observacao||'';$('miProdutos').innerHTML='';(r.produtos||[]).forEach(p=>addProduto(p));if(!r.produtos?.length)addProduto();$('miForm').scrollIntoView({behavior:'smooth'})}
function excluir(id){if(!confirm('Excluir este manejo?'))return;db.manejosIntegrados=rows().filter(x=>x.id!==id);save();listar()}
async function importar(e){
 e.preventDefault();if(importBusy)return;
 const status=$('miImportStatus');importBusy=true;status.textContent='Conectando ao banco antigo...';
 try{
  const nome='migracao-manejo';let app=firebase.apps.find(x=>x.name===nome);
  if(!app)app=firebase.initializeApp({apiKey:'AIzaSyBREfDuGOG2IwXlzsZaseCSQLGMYTmyZ5A',authDomain:'manejo-celular.firebaseapp.com',projectId:'manejo-celular',appId:'1:88332679453:web:8f8a62078441c02ad7c9f4'},nome);
  const a=app.auth();const user=await a.signInWithEmailAndPassword($('miEmail').value.trim(),$('miSenha').value);
  if(user.user.uid!=='cFbvu67r3DhBptgBLaZfFybtCEf2')throw Error('Esta conta não está autorizada no MANEJO.');
  const fs=app.firestore();const snap=await fs.collection('manejos').get();const areaSnap=await fs.doc('configuracao_areas/areas').get();const areas=areaSnap.exists&&Array.isArray(areaSnap.data().areas)?areaSnap.data().areas:[];
  if(areas.length)db.manejoAreas=areas.filter(a=>a&&a.key&&a.nome&&num(a.ha)>0).map(a=>({key:a.key,nome:a.nome,ha:num(a.ha)}));
  let novos=0,existentes=0;const ids=new Set(rows().map(x=>x.id));
  snap.forEach(doc=>{
   if(ids.has('antigo-'+doc.id)){const antigo=rows().find(x=>x.id==='antigo-'+doc.id);if(antigo){const area=resolverArea(doc.data(),areas);antigo.areaNome=area.nome;antigo.areaHa=area.ha;if(doc.data().areaKey)antigo.areaKey=doc.data().areaKey;}existentes++;return}
   const r=doc.data(),ps=(r.produtos||[]).map(p=>{const m=String(p.dose||'').match(/^\s*([0-9.,]+)\s*(L|KG)?/i);return {produto:p.produto||'',dose:m?num(m[1]):0,unidade:m?.[2]?.toUpperCase()||'L'}}).filter(p=>p.produto&&p.dose>0);
   const area=resolverArea(r,areas);const lav=db.lavouras.find(l=>norm(l.nome)===norm(area.nome))||null;
   rows().push({id:'antigo-'+doc.id,origem:'manejo-celular',areaKey:r.areaKey||'',dia:r.dia||'',tipo:r.tipo||'Outro',lavouraId:lav?.id||'',areaNome:area.nome,areaHa:area.ha,observacao:r.observacao||'',produtos:ps});
   novos++;
  });
  save();atualizarCatalogoMI();listar();$('miSenha').value='';
  status.textContent='Conferência concluída: '+novos+' novos; '+existentes+' atualizados/conferidos. Nomes e hectares recuperados do MANEJO original.';
  await a.signOut();
 }catch(err){status.textContent='Importação não concluída: '+(err.code||err.message);console.error('Importação',err)}
 finally{importBusy=false}
}
window.abrirManejoIntegrado=function(){document.querySelectorAll('.page').forEach(x=>x.classList.toggle('active',x.id==='produtos'));$('menuPrincipalGastos').style.display='none';$('areaCompras').style.display='none';$('areaManejoIntegrado').style.display='block';mostrar();window.scrollTo(0,0)};
window.voltarManejoIntegrado=function(){$('areaManejoIntegrado').style.display='none';$('menuPrincipalGastos').style.display='flex';window.scrollTo(0,0)};

/* Quadro visual compacto, inspirado no layout original do MANEJO. */
let areaSelecionadaMI='',formAbertoMI=false;
const nomesAntigosMI={
 'FRENTE 16':'frente01','FRENTE 29':'frente02','FRENTE 3':'frente03','FRENTE 14':'frente03','FRENTE 9':'frente03',
 'FUNDO OVELHA 10':'fundo04','FUNDO OVELHA 8':'fundo04','FUNDO SAIBRO 14':'fundo05',
 'FUNDO BERGAMOTEIRA 23':'fundo06','FUNDO TAPERA 25':'fundo07','FUNDO ÁREA NOVA 22':'fundo08',
 'FUNDO MATO 53':'fundo09','FUNDO VALDOMIRO 9':'fundo10'
};
const formatoHaMI=n=>num(n).toLocaleString('pt-BR',{maximumFractionDigits:2});
const formatoDoseMI=n=>num(n).toLocaleString('pt-BR',{minimumFractionDigits:num(n)>0&&num(n)<1?3:0,maximumFractionDigits:3});
const dataBRMI=d=>/^\d{4}-\d\d-\d\d$/.test(d||'')?d.slice(8,10)+'/'+d.slice(5,7):esc(d||'');
function catalogoMI(){
 const base=nomesOriginais.map((x,i)=>({key:chavesOriginais[i],nome:x[0],ha:x[1]}));
 const catalogo=Array.isArray(db.manejoAreas)?db.manejoAreas:[];
 for(const a of catalogo){if(!a||!a.key)continue;const i=base.findIndex(b=>b.key===a.key);const novo={key:String(a.key),nome:String(a.nome||''),ha:num(a.ha)};if(i>=0)base[i]=novo;else base.push(novo)}
 for(const r of rows()){
  const chave=chaveMI(r);
  if(base.some(a=>a.key===chave))continue;
  base.push({key:chave,nome:String(r.areaNome||'ÁREA SEM NOME'),ha:num(r.areaHa)});
 }
 return base;
}
function chaveMI(r){
 if(r.areaKey)return String(r.areaKey);
 const nome=norm(r.areaNome);
 const original=nomesOriginais.findIndex(a=>norm(a[0])===nome);
 if(original>=0)return chavesOriginais[original];
 if(nomesAntigosMI[nome])return nomesAntigosMI[nome];
 return 'extra-'+nome.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z0-9]+/g,'-').toLowerCase();
}
function pendenciasCalc(tipo,vez,desde){
 const contagem=new Map();
 for(const r of rows()){
  if(norm(r.tipo)!==norm(tipo)||(desde&&(!r.dia||r.dia<desde)))continue;
  const k=chaveMI(r);
  contagem.set(k,(contagem.get(k)||0)+1);
 }
 return catalogoMI().filter(a=>a.ha>0&&(contagem.get(a.key)||0)<vez);
}
window.pendenciasCalc=pendenciasCalc;
// Contagem de dias corridos por lavoura, a partir do último manejo de fungicida.
const INTERVALO_FUNGICIDA_MI=17,MS_DIA_MI=86400000;
function diaCivilMI(ano,mes,dia){
 if(!Number.isInteger(ano)||ano<1900||ano>9999||mes<1||mes>12||dia<1||dia>31)return null;
 const instante=new Date(Date.UTC(ano,mes-1,dia));
 if(instante.getUTCFullYear()!==ano||instante.getUTCMonth()!==mes-1||instante.getUTCDate()!==dia)return null;
 return instante.getTime()/MS_DIA_MI;
}
function diaAplicacaoMI(valor){
 const s=String(valor||'').trim(),iso=s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if(iso)return diaCivilMI(+iso[1],+iso[2],+iso[3]);
 const br=s.match(/^(\d{2})[\/-](\d{2})[\/-](\d{4})$/);
 return br?diaCivilMI(+br[3],+br[2],+br[1]):null;
}
function diaHojeMI(agora=new Date()){
 return diaCivilMI(agora.getFullYear(),agora.getMonth()+1,agora.getDate());
}
function dataAvisoMI(dia){
 const d=new Date(dia*MS_DIA_MI);
 return String(d.getUTCDate()).padStart(2,'0')+'/'+String(d.getUTCMonth()+1).padStart(2,'0')+'/'+d.getUTCFullYear();
}
function ultimasAplicacoesFungicidaMI(hoje=diaHojeMI()){
 if(hoje===null)return [];
 const ultimos=new Map(),areas=new Map(catalogoMI().map(a=>[a.key,a]));
 for(const r of rows()){
  if(norm(r.tipo)!=='FUNGICIDA')continue;
  const dia=diaAplicacaoMI(r.dia);
  if(dia===null||dia>hoje)continue;
  const key=chaveMI(r),anterior=ultimos.get(key);
  if(!anterior||dia>anterior.dia)ultimos.set(key,{key,dia,nome:areas.get(key)?.nome||r.areaNome||'ÁREA SEM NOME'});
 }
 return [...ultimos.values()].map(r=>({...r,dias:hoje-r.dia,limite:r.dia+INTERVALO_FUNGICIDA_MI}));
}
function avisosFungicidaMI(hoje=diaHojeMI()){
 return ultimasAplicacoesFungicidaMI(hoje).filter(r=>r.dias>=INTERVALO_FUNGICIDA_MI)
  .sort((a,b)=>b.dias-a.dias||a.nome.localeCompare(b.nome,'pt-BR'));
}
function atualizarDiasFungicidaRegistrosMI(ultimos=ultimasAplicacoesFungicidaMI(),hoje=diaHojeMI()){
 const lista=$('miLista');if(!lista)return;
 const porArea=new Map(ultimos.map(r=>[r.key,r.dia]));
 for(const badge of lista.querySelectorAll('.mi-fung-registro-dias')){
  const dia=diaAplicacaoMI(badge.dataset.dia);
  badge.hidden=hoje===null||dia===null||dia>hoje;
  if(badge.hidden)continue;
  const n=hoje-dia,ultima=porArea.get(badge.dataset.area)===dia;
  // Aplicações anteriores continuam com a idade visível, mas não parecem alertas ativos.
  const estado=!ultima?'historico':n>INTERVALO_FUNGICIDA_MI?'passou':n===INTERVALO_FUNGICIDA_MI?'limite':'ok';
  const dias=n+' '+(n===1?'DIA':'DIAS');
  badge.className='mi-fung-registro-dias mi-fung-registro-'+estado;
  if(badge.textContent!==dias)badge.textContent=dias;
  badge.title='Aplicação de fungicida em '+dataAvisoMI(dia)+' — '+dias.toLowerCase()+(ultima?' (última aplicação)':' (aplicação anterior)');
  badge.setAttribute('aria-label','Há '+dias.toLowerCase()+' da aplicação de fungicida em '+dataAvisoMI(dia));
 }
}
function indicadorFungicidaRegistroMI(r){
 if(norm(r.tipo)!=='FUNGICIDA')return '';
 return '<span class="mi-fung-registro-dias" data-area="'+esc(chaveMI(r))+'" data-dia="'+esc(r.dia||'')+'" hidden></span>';
}
function atualizarAvisosFungicidaMI(){
 const menu=$('miAvisoFungMenu'),painel=$('miAvisosFungicida'),lista=$('miLista');
 if(!menu&&!painel&&!lista)return;
 const ultimos=ultimasAplicacoesFungicidaMI();
 atualizarDiasFungicidaRegistrosMI(ultimos);
 const avisos=ultimos.filter(r=>r.dias>=INTERVALO_FUNGICIDA_MI).sort((a,b)=>b.dias-a.dias||a.nome.localeCompare(b.nome,'pt-BR')),n=avisos.length;
 const mensagem=n===1?'1 lavoura com alerta de fungicida':n+' lavouras com alerta de fungicida';
 if(menu){menu.hidden=!n;const texto=n?'⚠ '+mensagem:'';if(menu.textContent!==texto)menu.textContent=texto}
 if(!painel)return;
 painel.hidden=!n;
 if(!n){painel.innerHTML='';return}
 const html='<div class="mi-fung-titulo"><strong>⚠ ALERTAS DE FUNGICIDA</strong><span>'+n+'</span></div>'+
  '<div class="mi-fung-lista">'+avisos.map(a=>'<div class="mi-fung-linha"><div class="mi-fung-ident"><strong>'+esc(caixaAlta(a.nome))+'</strong><small>Última aplicação: '+dataAvisoMI(a.dia)+' • 17 dias em '+dataAvisoMI(a.limite)+'</small></div>'+
  '<span class="mi-fung-dias'+(a.dias>INTERVALO_FUNGICIDA_MI?' mi-fung-passou':'')+'">'+a.dias+' dias</span></div>').join('')+'</div>';
 if(painel.innerHTML!==html)painel.innerHTML=html;
}
function areaMI(){return catalogoMI().find(a=>a.key===areaSelecionadaMI)}
function atualizarCatalogoMI(){
 const areas=catalogoMI();
 if(areaSelecionadaMI&&areaSelecionadaMI!=='__todas__'&&!areas.some(a=>a.key===areaSelecionadaMI))areaSelecionadaMI='';
 const sel=$('miAreaSelect');if(!sel)return;
 sel.innerHTML='<option value="">SELECIONE UMA LAVOURA</option><option value="__todas__">TODAS AS LAVOURAS</option>'+areas.map(a=>'<option value="'+esc(a.key)+'">'+esc(caixaAlta(a.nome))+' — '+formatoHaMI(a.ha)+' ha</option>').join('');
 sel.value=areaSelecionadaMI;
 $('miTotal').textContent=formatoHaMI(areas.reduce((v,a)=>v+num(a.ha),0))+' ha';
}
mostrar=function(){
 const host=$('areaManejoIntegrado');if(!host)return;
 host.innerHTML='<div style="padding:10px 12px;background:#f2f6f1"><button class="btn" id="miVoltar">← VOLTAR</button></div><div class="mi-hero"><img class="mi-logo" src="https://marcioespindolamge-star.github.io/quadro-manejo/LogoTrator.png" alt="Manejo"><h2>MANEJO DAS LAVOURAS</h2><p>AGROPECUÁRIA PAINEIRA</p></div>'+
 '<div class="mi-wrap"><div class="mi-tools"><div class="mi-total">ÁREA TOTAL<strong id="miTotal">—</strong></div><div class="mi-toolbuttons"><button class="mi-caderno" id="miCaderno">📋 CADERNO DE CAMPO</button><button class="mi-report" id="miRelatorio">📄 RELATÓRIO GERAL</button></div></div>'+
 '<section id="miAvisosFungicida" class="mi-fung-painel" aria-label="Alertas de fungicida" aria-live="polite" hidden></section>'+
 '<div class="mi-panel"><h3>SELECIONE A LAVOURA</h3><div class="mi-picker"><select id="miAreaSelect" aria-label="Selecione a lavoura"></select><div class="mi-atalhos"><button type="button" class="mi-areaadd" id="miCalculadora">Calculadora</button><button type="button" class="mi-areaadd" id="miNovaArea">+ ÁREA</button></div></div></div>'+
 '<div class="mi-reportview" id="miReportView"></div>'+
 '<div id="miLista"></div>'+
 '<div class="mi-panel mi-formpanel" id="miFormPanel"><h3 id="miFormTitulo">NOVO MANEJO</h3><form id="miForm"><div class="r2"><div><label>Lavoura</label><select id="miArea" required></select></div><div><label>Data</label><input id="miDia" type="date" required></div></div>'+
 '<div class="r2"><div><div class="mi-tipo-top"><label for="miTipo">Tipo de manejo</label><button type="button" class="btn" id="miConfigProdutos" aria-label="Configurar produtos deste tipo de manejo">⚙ Configurar</button></div><select id="miTipo"><option>Manejo de inverno</option><option>Dessecação</option><option>Plantio</option><option>Adubação</option><option>Capina</option><option>Fungicida</option><option>Herbicida</option><option>Inseticida</option><option>Colheita</option><option>Outro</option></select><small id="miProdutoInfo" aria-live="polite"></small></div><div><label>Observação</label><input id="miObs"></div></div>'+
 '<div class="r2"><div><label for="miSafraRegistro">Safra do registro</label><select id="miSafraRegistro"></select></div></div><div id="miProdutos"></div><div class="actions"><button type="button" class="btn" id="miAdd">+ PRODUTO</button><button class="btn pri" type="submit">SALVAR MANEJO</button><button type="button" class="btn" id="miCancel">CANCELAR</button></div></form></div>'+
 '</div>';
 $('miAreaSelect').onchange=e=>{areaSelecionadaMI=e.target.value;formAbertoMI=false;if($('miFormPanel'))$('miFormPanel').classList.remove('on');listar()};
 $('miCalculadora').onclick=()=>window.abrirCalculadoraLocal('lavoura',false);
 $('miNovaArea').onclick=()=>editarAreaMI(true);
 $('miCaderno').onclick=()=>window.abrirCadernoIntegrado();
 $('miRelatorio').onclick=relatorioMI;
 $('miVoltar').onclick=voltarManejoIntegrado;
 $('miVoltar').classList.add('mi-voltar');host.querySelector('.mi-hero').prepend($('miVoltar'));
 $('miAdd').onclick=()=>addProduto({},true);
 $('miConfigProdutos').onclick=configurarProdutosMI;
 $('miTipo').onchange=atualizarProdutosTipoMI;
 $('miCancel').onclick=limpar;
 $('miForm').onsubmit=salvarManejo;
 if($('miImport'))$('miImport').onsubmit=importar;
 $('miDia').value=new Date().toLocaleDateString('en-CA');
 atualizarCatalogoMI();window.CGSafra?.montar({catalogo:catalogoMI,chave:chaveMI,listar:()=>listar(),areaSelecionada:()=>areaSelecionadaMI});addProduto();listar();
};
function abrirFormularioMI(id){
 const todas=areaSelecionadaMI==='__todas__'&&!id;
 const area=areaMI();if(!area&&!todas)return;
 formAbertoMI=true;
 $('miFormPanel').classList.add('on');
 $('miFormTitulo').textContent=id?'EDITAR MANEJO':'NOVO MANEJO — '+(todas?'TODAS AS LAVOURAS':area.nome);
 $('miArea').innerHTML=(id?'':'<option value="__todas__">TODAS AS LAVOURAS</option>')+catalogoMI().map(a=>'<option value="'+esc(a.key)+'">'+esc(caixaAlta(a.nome))+' — '+formatoHaMI(a.ha)+' ha</option>').join('');
 $('miArea').value=areaSelecionadaMI;
 if(!id){editing=null;$('miForm').reset();$('miArea').value=areaSelecionadaMI;$('miDia').value=new Date().toLocaleDateString('en-CA');$('miProdutos').innerHTML='';addProduto();window.CGSafra?.setRegistro(null)}
 $('miFormPanel').scrollIntoView({behavior:'smooth',block:'start'});
}
function produtoNoCartaoMI(produto, hectares){
 const dose=num(produto.dose);
 const area=num(hectares);
 const un=unidade(produto.unidade);
 const formatar=valor=>valor.toLocaleString('pt-BR',{maximumFractionDigits:4});
 const total=area>0?formatar(dose*area)+' '+un:'—';
 return '<span class="mi-pname">'+esc(caixaAlta(produto.produto))+'</span>'+
  '<span class="mi-pdose mi-dose-total">'+formatar(dose)+' '+un+'/ha'+
  '<small>Total: '+total+'</small></span>';
}
listar=function(){
 atualizarAvisosFungicidaMI();
 const target=$('miLista');if(!target)return;
 atualizarCatalogoMI();
 if(areaSelecionadaMI==='__todas__'){
  const areas=catalogoMI(),ha=areas.reduce((s,a)=>s+num(a.ha),0);
  target.innerHTML='<div class="mi-panel"><h3>TODAS AS LAVOURAS</h3><p>'+areas.length+' lavouras — '+formatoHaMI(ha)+' ha</p><p>Informe o produto, a dose e a data uma vez. Será criado um manejo em cada lavoura.</p><button type="button" class="mi-new" id="miNovo">+ MANEJO EM TODAS</button></div>';
  $('miNovo').onclick=()=>abrirFormularioMI();return;
 }
 const area=areaMI();if(!area){target.innerHTML='<div class="mi-panel" style="text-align:center;color:#55705d;padding:18px">Selecione uma lavoura acima para visualizar seus manejos.</div>';return}
 const rs=rows().filter(r=>chaveMI(r)===area.key&&(!window.CGSafra||window.CGSafra.visivel(r))).sort((a,b)=>String(a.dia||'').localeCompare(String(b.dia||'')));
 target.innerHTML='<section class="mi-field"><div class="mi-fieldhead"><span class="mi-name">'+esc(caixaAlta(area.nome))+'</span><button class="mi-icon" id="miEditarArea" title="Editar área">✎</button><span class="mi-ha">'+formatoHaMI(area.ha)+' ha</span></div>'+
 (rs.length?rs.map(r=>'<article class="mi-card"><div class="mi-cardtop"><span class="mi-date">'+dataBRMI(r.dia)+'</span><span class="mi-kind'+(norm(r.tipo)==='FUNGICIDA'?' mi-kind-fungicida':'')+'">'+esc(caixaAlta(r.tipo||'Outro'))+indicadorFungicidaRegistroMI(r)+'</span><button class="mi-icon miEdit" data-id="'+esc(r.id)+'" title="Editar manejo">✎</button><button class="mi-icon danger miDelete" data-id="'+esc(r.id)+'" title="Excluir manejo">×</button></div>'+
 ((r.produtos||[]).length?'<div class="mi-products">'+r.produtos.map(p=>produtoNoCartaoMI(p,r.cgAreaHa??r.areaHa)).join('')+'</div>':'')+
 (r.observacao?'<p class="mi-note">'+esc(caixaAlta(r.observacao))+'</p>':'')+(window.CGSafra?.cardCusto(r)||'')+'</article>').join(''):'<p class="mi-note" style="padding:12px">Nenhum manejo registrado nesta lavoura.</p>')+
 '<button class="mi-new" id="miNovo">+ MANEJO</button></section>';
 atualizarDiasFungicidaRegistrosMI();
 $('miEditarArea').onclick=()=>editarAreaMI(false);
 $('miNovo').onclick=()=>abrirFormularioMI();
 target.querySelectorAll('.miEdit').forEach(b=>b.onclick=()=>editar(b.dataset.id));
 target.querySelectorAll('.miDelete').forEach(b=>b.onclick=()=>excluir(b.dataset.id));
};
limpar=function(){editing=null;formAbertoMI=false;const el=$('miFormPanel');if(el)el.classList.remove('on');if($('miForm')){$('miForm').reset();$('miProdutos').innerHTML='';addProduto()}};
editar=function(id){
 const r=rows().find(x=>x.id===id);if(!r)return;
 areaSelecionadaMI=chaveMI(r);abrirFormularioMI(id);editing=id;
 $('miArea').value=areaSelecionadaMI;$('miDia').value=r.dia;$('miTipo').value=r.tipo;$('miObs').value=r.observacao||'';window.CGSafra?.setRegistro(r);
 $('miProdutos').innerHTML='';(r.produtos||[]).forEach(p=>addProduto(p));if(!(r.produtos||[]).length)addProduto();
};
salvarManejo=function(e){
 e.preventDefault();
 const todas=$('miArea').value==='__todas__';
 if(todas&&editing)return alert('Edite apenas a lavoura deste registro.');
 const areas=catalogoMI().filter(a=>todas||a.key===$('miArea').value);
 if(!areas.length)return alert('Selecione uma lavoura.');
 if(!$('miDia').value)return alert('Informe a data do manejo.');
 const tipo=$('miTipo').value;
 if(!validarProdutosTipoMI())return;
 const produtos=[...document.querySelectorAll('#miProdutos>.r2')].map(dadosProdutoMI).filter(p=>p.produto&&p.dose>0);
 if(!['Plantio','Colheita','Outro'].includes(tipo)&&!produtos.length)return alert('Informe produto e dose.');
 const anterior=editing?rows().find(r=>r.id===editing):null;
 if(editing&&!anterior){alert('Este manejo não está mais disponível. Confira a lista antes de editar.');limpar();listar();return;}
 const novos=areas.map(area=>{const r={...anterior,id:editing||'gastos-'+Date.now().toString(36)+'-'+area.key+'-'+Math.random().toString(36).slice(2),areaKey:area.key,areaNome:area.nome,areaHa:area.ha,lavouraId:anterior?.lavouraId||'',dia:$('miDia').value,tipo,observacao:$('miObs').value.trim(),produtos:produtos.map(p=>({...p}))};return window.CGSafra?window.CGSafra.prepararManejo(r,anterior,$('miSafraRegistro')?.value||''):r});
 for(const r of novos){
  const i=rows().findIndex(x=>x.id===r.id);if(i>=0)db.manejosIntegrados[i]=r;else rows().push(r);
 }
 areaSelecionadaMI=todas?'__todas__':areas[0].key;save();limpar();listar();
 if(todas)alert('Manejo salvo em '+novos.length+' lavouras na mesma data.');
};
function editarAreaMI(nova){
 const a=areaMI(),antigo=$('miAreaEditor');if(antigo)antigo.remove();
 const overlay=document.createElement('div');overlay.id='miAreaEditor';
 overlay.style.cssText='position:fixed;inset:0;background:#0009;z-index:9999;display:flex;align-items:center;justify-content:center;padding:15px';
 overlay.innerHTML='<form id="miAreaForm" style="background:white;border-radius:14px;padding:20px;width:min(100%,420px);box-shadow:0 10px 35px #0004">'+
 '<h3 style="color:#245d39;margin:0 0 15px">'+(nova?'NOVA LAVOURA':'EDITAR LAVOURA')+'</h3>'+
 '<label for="miNomeArea" style="font-weight:800;display:block;margin-bottom:5px">NOME DA LAVOURA</label>'+
 '<input id="miNomeArea" required style="width:100%;margin-bottom:14px" value="'+esc(nova?'':a?.nome||'')+'">'+
 '<label for="miHectaresArea" style="font-weight:800;display:block;margin-bottom:5px">ÁREA (HECTARES)</label>'+
 '<input id="miHectaresArea" required inputmode="decimal" style="width:100%;margin-bottom:18px" value="'+esc(nova?'':String(a?.ha??''))+'">'+
 '<div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn" id="miCancelarArea">CANCELAR</button><button type="submit" class="btn pri">SALVAR</button></div></form>';
 document.body.appendChild(overlay);
 $('miCancelarArea').onclick=()=>overlay.remove();
 overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove()});
 $('miAreaForm').onsubmit=e=>{
  e.preventDefault();
  const nome=$('miNomeArea').value.trim().toUpperCase(),raw=$('miHectaresArea').value.trim().replace(',','.');
  const ha=Number(raw);
  if(!nome||!Number.isFinite(ha)||ha<=0)return alert('Informe o nome e uma área válida em hectares.');
  const lista=catalogoMI();
  if(nova){const key='nova-'+Date.now().toString(36);lista.push({key,nome,ha});areaSelecionadaMI=key}
  else{const item=lista.find(x=>x.key===areaSelecionadaMI);if(!item)return;item.nome=nome;item.ha=ha;rows().forEach(r=>{if(chaveMI(r)===item.key){r.areaNome=nome;r.areaHa=ha}})}
  db.manejoAreas=lista;save();overlay.remove();atualizarCatalogoMI();listar();
 };
 $('miNomeArea').focus();
}
function gruposRelatorioMI(chaveSelecionada='__todas__',safra='__todas__'){
 const grupos=new Map();
 for(const area of catalogoMI())grupos.set(area.key,{key:area.key,nome:area.nome,ha:area.ha,registros:[]});
 for(const r of rows()){
  if(window.CGSafra&&!window.CGSafra.visivel(r,safra))continue;
  const chave=chaveMI(r);
  if(!grupos.has(chave))grupos.set(chave,{key:chave,nome:r.areaNome||'SEM ÁREA',ha:r.areaHa||0,registros:[]});
  grupos.get(chave).registros.push(r);
 }
 return [...grupos.values()].filter(g=>chaveSelecionada==='__todas__'?g.registros.length:g.key===chaveSelecionada).map(g=>({
  ...g,registros:g.registros.sort((a,b)=>String(a.dia||'').localeCompare(String(b.dia||'')))
 }));
}
function dadosRelatorioMI(chave=$('miFiltroLavouraRel')?.value||'__todas__'){
 const areas=catalogoMI();
 const area=areas.find(a=>a.key===chave);
 const selecionada=area?chave:'__todas__';
 const safra=$('miFiltroSafraRel')?.value||'__todas__';
 const grupos=gruposRelatorioMI(selecionada,safra);
 return {
  chave:selecionada,area,grupos,safra,
  quantidade:grupos.reduce((n,g)=>n+g.registros.length,0),
  hectares:area?num(area.ha):areas.reduce((n,a)=>n+num(a.ha),0)
 };
}
function renderRelatorioMI(){
 const {grupos,quantidade,hectares}=dadosRelatorioMI();
 $('miReportResumo').textContent=quantidade+' '+(quantidade===1?'registro':'registros')+' • '+formatoHaMI(hectares)+' ha de área cadastrada';
 $('miReportConteudo').innerHTML=grupos.length?grupos.map(g=>'<section class="mi-report-area"><h4>'+esc(caixaAlta(g.nome))+' — '+formatoHaMI(g.ha)+' ha <small>('+g.registros.length+' manejos)</small></h4>'+
 (g.registros.length?'<div style="overflow-x:auto"><table><thead><tr><th>DATA</th><th>MANEJO</th><th>PRODUTOS / DOSES</th></tr></thead><tbody>'+
 g.registros.map(r=>'<tr><td>'+dataBRMI(r.dia)+'</td><td>'+esc(caixaAlta(r.tipo))+'</td><td>'+esc((r.produtos||[]).map(p=>caixaAlta(p.produto)+' '+formatoDoseMI(p.dose)+' '+unidade(p.unidade)+'/ha').join(' / ')||caixaAlta(r.observacao)||'—')+'</td></tr>').join('')+
 '</tbody></table></div>':'<p class="mi-report-empty">Nenhum manejo cadastrado nesta lavoura.</p>')+'</section>').join(''):'<p class="mi-report-empty">Nenhum manejo cadastrado.</p>';
}
function relatorioMI(){
 const box=$('miReportView');if(box.classList.contains('on')){box.classList.remove('on');document.body.classList.remove('mi-relatorio-aberto');return}
 const areas=catalogoMI();
 box.innerHTML='<div class="mi-report-top"><button type="button" class="btn" id="miVoltarRel">← VOLTAR</button></div><h3>RELATÓRIO — MANEJO DAS LAVOURAS</h3>'+
 '<div class="mi-report-filtro"><label for="miFiltroLavouraRel">Lavoura</label><select id="miFiltroLavouraRel" aria-label="Selecionar lavoura do relatório"><option value="__todas__">TODAS AS LAVOURAS</option>'+areas.map(a=>'<option value="'+esc(a.key)+'">'+esc(caixaAlta(a.nome))+' — '+formatoHaMI(a.ha)+' ha</option>').join('')+'</select></div>'+
 '<div class="mi-report-filtro"><label for="miFiltroSafraRel">Safra</label><select id="miFiltroSafraRel">'+(window.CGSafra?.opcoes('filtro')||'<option value="__todas__">TODAS AS SAFRAS</option>')+'</select></div>'+
 '<p class="mi-note" id="miReportResumo" aria-live="polite"></p><div id="miReportConteudo"></div>'+
 '<div class="actions"><button class="btn pri" id="miExportar">EXPORTAR PDF</button></div>';
 $('miFiltroLavouraRel').onchange=renderRelatorioMI;
 $('miFiltroSafraRel').value=window.CGSafra?.filtro()||'__todas__';$('miFiltroSafraRel').onchange=renderRelatorioMI;
 renderRelatorioMI();
 box.classList.add('on');document.body.classList.add('mi-relatorio-aberto');box.scrollTop=0;$('miExportar').onclick=exportarMI;$('miVoltarRel').onclick=()=>{box.classList.remove('on');document.body.classList.remove('mi-relatorio-aberto');};
}
function exportarMI(){
 if(!window.jspdf?.jsPDF)return alert('Gerador PDF indisponível.');
 const {area,grupos,quantidade,hectares,safra}=dadosRelatorioMI();
 const doc=new window.jspdf.jsPDF();let y=18;doc.setFontSize(15);doc.text('MANEJO DAS LAVOURAS - AGROPECUARIA PAINEIRA',12,y);y+=12;doc.setFontSize(10);
 const linhaPDF=(linha)=>{for(const trecho of doc.splitTextToSize(String(linha),184)){if(y>280){doc.addPage();y=17}doc.text(trecho,12,y);y+=5}};
 linhaPDF(area?'LAVOURA: '+caixaAlta(area.nome):'TODAS AS LAVOURAS');
 linhaPDF('SAFRA: '+(safra==='__todas__'?'TODAS':safra==='__sem_safra__'?'SEM SAFRA':safra));
 linhaPDF(quantidade+' '+(quantidade===1?'registro':'registros')+' - '+formatoHaMI(hectares)+' ha de área cadastrada');y+=4;
 if(!grupos.length)linhaPDF('Nenhum manejo cadastrado.');
 for(const g of grupos){
  if(y>258){doc.addPage();y=17}
  doc.setFont('helvetica','bold');linhaPDF(caixaAlta(g.nome)+' - '+formatoHaMI(g.ha)+' ha ('+g.registros.length+' manejos)');doc.setFont('helvetica','normal');y+=2;
  if(!g.registros.length)linhaPDF('Nenhum manejo cadastrado nesta lavoura.');
  for(const r of g.registros){
   linhaPDF(dataBRMI(r.dia)+'  '+caixaAlta(r.tipo));
   for(const p of r.produtos||[])linhaPDF('   '+caixaAlta(p.produto)+': '+formatoDoseMI(p.dose)+' '+unidade(p.unidade)+'/ha');
   if(!(r.produtos||[]).length&&r.observacao)linhaPDF('   '+caixaAlta(r.observacao));
   y+=3;
  }
  y+=5;
 }
 const nome=area?String(area.nome).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''):'todas-as-lavouras';
 doc.save('relatorio-manejo-'+(nome||'lavoura')+'.pdf');
}
// Mostra apenas o cabeçalho do MANEJO enquanto esta aba está aberta.
const abrirManejoOriginalMI=window.abrirManejoIntegrado;
window.abrirManejoIntegrado=function(){abrirManejoOriginalMI();const h=document.querySelector('header.topo-gastos');if(h)h.style.display='none'};
const voltarManejoOriginalMI=window.voltarManejoIntegrado;
window.voltarManejoIntegrado=function(){voltarManejoOriginalMI();const h=document.querySelector('header.topo-gastos');if(h)h.style.display=''};
// Atualiza também após a sincronização, sem interferir nos demais módulos.
if(typeof render==='function'){
 const renderBaseAvisosMI=render;
 render=function(){renderBaseAvisosMI();atualizarAvisosFungicidaMI();window.CGSafra?.atualizarSafras();window.CGSafra?.atualizarResultados();if($('miLista')&&$('areaManejoIntegrado')?.style.display==='block'&&!formAbertoMI)listar();if($('miReportView')?.classList.contains('on'))renderRelatorioMI()};
}
atualizarAvisosFungicidaMI();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)atualizarAvisosFungicidaMI()});
window.addEventListener('focus',atualizarAvisosFungicidaMI);
window.setInterval(atualizarAvisosFungicidaMI,60000);
})();
