/* Safras, custo estimado de insumos e produtividade, sem controlar estoque. */
(function (root) {
'use strict';
const ALL='__todas__', OLD='__sem_safra__';
const safraValida=v=>/^\d{2}\/\d{2}$/.test(String(v||''))&&((+String(v).slice(0,2)+1)%100===+String(v).slice(3));
const norma=v=>String(v??'').trim().toUpperCase().replace(/\s+/g,' ');
const un=v=>['L','KG'].includes(norma(v))?norma(v):'';
const numero=v=>{if(v===null||v===undefined||String(v).trim()==='')return null;const x=Number(String(v).trim().replace(',','.'));return Number.isFinite(x)?x:null};
const positivo=v=>{const x=numero(v);return x!==null&&x>0?x:null};
const naoNegativo=v=>{const x=numero(v);return x!==null&&x>=0?x:null};
const tem=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
const iso=v=>/^\d{4}-\d\d-\d\d$/.test(String(v||''));
const ativa=d=>safraValida(d.cgSafraAtiva)?d.cgSafraAtiva:'';
const registroSafra=r=>safraValida(r?.cgSafra)?r.cgSafra:OLD;
const filtroRegistro=(r,f)=>!f||f===ALL||registroSafra(r)===f;
const safraPorAno=y=>`${String((y%100+100)%100).padStart(2,'0')}/${String(((y+1)%100+100)%100).padStart(2,'0')}`;
function safras(d,hoje=new Date()){
 const y=hoje.getFullYear(),values=new Set();
 for(let i=-8;i<=3;i++)values.add(safraPorAno(y+i));
 for(const v of [d.cgSafraAtiva,...(d.manejosIntegrados||[]).map(r=>r.cgSafra),...(d.cgColheitas||[]).map(r=>r.safra),...(d.safras||[]).map(r=>r.ano)])if(safraValida(v))values.add(v);
 return [...values].sort((a,b)=>b.localeCompare(a));
}
function precoCompras(d,produto,unidade,dia){
 // Utiliza somente compras anteriores ou na data da aplicação, na mesma unidade física.
 if(!iso(dia)||!un(unidade)||!norma(produto))return null;
 const ids=new Set((d.produtos||[]).filter(p=>norma(p.nome)===norma(produto)&&un(p.unidade)===un(unidade)).map(p=>String(p.id)));
 let quantidade=0,valor=0;
 for(const c of d.compras||[]){
  if(!ids.has(String(c.produtoId))||!iso(c.data)||c.data>dia)continue;
  const q=positivo(c.qtd),emb=positivo(c.conteudoEmbalagem),v=naoNegativo(c.valorTotal);
  if(q===null||emb===null||v===null)continue;
  quantidade+=q*emb;valor+=v;
 }
 return quantidade>0&&Number.isFinite(valor/quantidade)?valor/quantidade:null;
}
function preparar(d,r,anterior,ano){
 const mesmoCampo=anterior&&(anterior.areaKey||anterior.areaNome)===(r.areaKey||r.areaNome);
 const cgAreaHa=mesmoCampo?(positivo(anterior.cgAreaHa)??positivo(anterior.areaHa)??positivo(r.areaHa)):positivo(r.areaHa);
 const anteriores=[...(anterior?.produtos||[])];
 return {...r,cgSafra:safraValida(ano)?ano:'',cgAreaHa,produtos:(r.produtos||[]).map(p=>{
  const i=anteriores.findIndex(q=>norma(q.produto)===norma(p.produto)&&un(q.unidade)===un(p.unidade));
  const antigo=i>=0?anteriores.splice(i,1)[0]:null;
  const freeze=anterior?.dia===r.dia&&tem(antigo,'cgPrecoUnit')&&naoNegativo(antigo.cgPrecoUnit)!==null;
  return {...p,cgPrecoUnit:freeze?naoNegativo(antigo.cgPrecoUnit):precoCompras(d,p.produto,p.unidade,r.dia)};
 })};
}
function custoRegistro(d,r){
 const ha=positivo(r.cgAreaHa)??positivo(r.areaHa);let total=0,semPreco=0,estimados=0,produtos=0;
 for(const p of r.produtos||[]){
  produtos++;
  const dose=positivo(p.dose);
  const congelado=tem(p,'cgPrecoUnit');
  const valor=congelado?naoNegativo(p.cgPrecoUnit):precoCompras(d,p.produto,p.unidade,r.dia);
  if(valor===null||dose===null||ha===null){semPreco++;continue}
  if(!congelado)estimados++;
  total+=dose*ha*valor;
 }
 return {ha,total,semPreco,estimados,produtos,semProdutos:produtos===0};
}
function resultados(d,catalogo,chave,filtro=ALL,campo=ALL){
 const groups=new Map();
 const areas=new Map(catalogo.map(a=>[String(a.key),a]));
 function grupo(safra,key,nome){
  const id=JSON.stringify([safra,key]);
  if(!groups.has(id))groups.set(id,{safra,key,nome:areas.get(key)?.nome||nome||'SEM ÁREA',manejos:0,total:0,semPreco:0,estimados:0,produtos:0,semProdutos:0,hectares:[],colheita:null});
  return groups.get(id);
 }
 for(const r of d.manejosIntegrados||[]){
  const key=String(chave(r)),s=registroSafra(r);if(!filtroRegistro(r,filtro)||(campo!==ALL&&campo!==key))continue;
  const g=grupo(s,key,r.areaNome),c=custoRegistro(d,r);
  g.manejos++;g.total+=c.total;g.semPreco+=c.semPreco;g.estimados+=c.estimados;g.produtos+=c.produtos;if(c.semProdutos)g.semProdutos++;
  if(c.ha!==null)g.hectares.push(c.ha);
 }
 for(const r of d.cgColheitas||[]){
  if(!safraValida(r.safra)||(filtro!==ALL&&filtro!==r.safra)||(campo!==ALL&&campo!==String(r.areaKey)))continue;
  const g=grupo(r.safra,String(r.areaKey),r.areaNome);g.colheita=r;
 }
 return [...groups.values()].map(g=>{
  const hectares=g.hectares.length===g.manejos&&g.manejos&&g.hectares.every(h=>Math.abs(h-g.hectares[0])<0.0001)?g.hectares[0]:null;
  return {...g,haCusto:hectares,custoHa:hectares!==null&&g.produtos>g.semPreco?g.total/hectares:null};
 }).sort((a,b)=>(a.safra===OLD?1:0)-(b.safra===OLD?1:0)||b.safra.localeCompare(a.safra)||a.nome.localeCompare(b.nome,'pt-BR'));
}
const pure={ALL,OLD,safraValida,safraPorAno,ativa,safras,registroSafra,filtroRegistro,precoCompras,preparar,custoRegistro,resultados};
if(typeof module==='object'&&module.exports)module.exports=pure;
if(!root||!root.document)return;
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dinheiro=x=>x.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const fmt=x=>Number(x).toLocaleString('pt-BR',{maximumFractionDigits:2});
const data=()=>db;
function hojeLocal(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
let filtro=ALL;
let contexto=null;
function opcoes(qual='registro',selecionada=''){
 const ini=qual==='registro'?'<option value="">SEM SAFRA</option>':qual==='ativa'?'<option value="">SELECIONAR SAFRA</option>':'<option value="'+ALL+'">TODAS AS SAFRAS</option><option value="'+OLD+'">SEM SAFRA</option>';
 return ini+safras(data()).map(s=>'<option value="'+s+'"'+(selecionada===s?' selected':'')+'>'+s+'</option>').join('');
}
function atualizarSelect(el,qual,valor){if(!el)return;el.innerHTML=opcoes(qual,valor);el.value=valor}
function atualizarSafras(){
 atualizarSelect($('cgSafraAtiva'),'ativa',ativa(data()));
 atualizarSelect($('cgFiltroSafra'),'filtro',filtro);
 const v=$('miSafraRegistro');if(v){const anterior=v.value;atualizarSelect(v,'registro',anterior)};
}
function setRegistro(r){const el=$('miSafraRegistro');if(!el)return;atualizarSelect(el,'registro',r?safraValida(r.cgSafra)?r.cgSafra:'':ativa(data()))}
function montar(ctx){
 contexto=ctx;
 const wrap=$('miAreaSelect')?.closest('.mi-panel');if(!wrap||$('cgSafraControl'))return;
 const el=document.createElement('div');el.id='cgSafraControl';el.className='cg-safra-control';el.innerHTML='<label for="cgSafraAtiva">SAFRA ATIVA<select id="cgSafraAtiva"></select></label><label for="cgFiltroSafra">EXIBIR<select id="cgFiltroSafra"></select></label><button class="mi-areaadd" type="button" id="cgResultadosBtn">RESULTADOS</button>';
 wrap.before(el);atualizarSafras();
 $('cgSafraAtiva').onchange=e=>{const ano=e.target.value;if(ano===ativa(data()))return;if(ano&&!safraValida(ano))return;data().cgSafraAtiva=ano;save();atualizarSafras()};
 $('cgFiltroSafra').onchange=e=>{filtro=e.target.value||ALL;contexto.listar()};
 $('cgResultadosBtn').onclick=abrirResultados;
 setRegistro(null);
}
function safraNome(s){return s===OLD?'SEM SAFRA':s}
function cardCusto(r){
 const c=custoRegistro(data(),r),parcial=c.semPreco?' (parcial)':'',texto=c.produtos>c.semPreco?dinheiro(c.total)+parcial+' · '+dinheiro(c.total/c.ha)+'/ha'+parcial:'CUSTO NÃO DISPONÍVEL';
 return '<p class="cg-mi-info">'+esc(safraNome(registroSafra(r)))+(c.produtos?' · '+esc(texto):'')+(c.estimados?' · estimativa histórica':'')+(positivo(r.cgAreaHa)!==null&&positivo(r.areaHa)!==positivo(r.cgAreaHa)?' · '+fmt(r.cgAreaHa)+' ha na aplicação':'')+'</p>';
}
function linhasResultado(f,c){return resultados(data(),contexto.catalogo(),contexto.chave,f,c)}
function infoColheita(rec){if(!rec)return 'COLHEITA NÃO INFORMADA';const sacas=naoNegativo(rec.sacas),ha=positivo(rec.areaHa);return sacas!==null&&ha!==null?fmt(sacas)+' sc · '+fmt(sacas/ha)+' sc/ha · '+fmt(ha)+' ha':'COLHEITA INCOMPLETA'}
function infoCusto(g){if(!g.manejos||g.produtos===0||g.semPreco===g.produtos)return 'CUSTO NÃO DISPONÍVEL';return dinheiro(g.total)+(g.custoHa!==null?' · '+dinheiro(g.custoHa)+'/ha':' · R$/ha indisponível (áreas variáveis)')+(g.semPreco||g.semProdutos?' · PARCIAL':'')}
function renderResultados(){
 if(!$('cgResultadoLista'))return;
 const f=$('cgResultadoSafra').value,c=$('cgResultadoArea').value,gs=linhasResultado(f,c);
 $('cgResultadoLista').innerHTML=gs.length?gs.map(g=>'<article class="cg-res-card"><b>'+esc(g.nome)+'</b> <small>'+esc(safraNome(g.safra))+'</small><div>'+esc(infoCusto(g))+'</div><div>'+esc(infoColheita(g.colheita))+'</div><small>'+esc([g.manejos+' manejo(s)',g.semPreco?g.semPreco+' produto(s) sem preço':'',g.estimados?'preço histórico estimado':'',g.semProdutos?g.semProdutos+' registro(s) sem produtos':''].filter(Boolean).join(' • '))+'</small></article>').join(''):'<p>Nenhum manejo ou colheita nesta seleção.</p>';
}
function colheitaId(s,key){return 'cg-colheita:'+s+':'+key}
function colheitaAtual(){const s=$('cgColSafra').value,key=$('cgColArea').value;return (data().cgColheitas||[]).find(r=>r.safra===s&&String(r.areaKey)===key)}
function preencherColheita(){
 const r=colheitaAtual(),area=contexto.catalogo().find(a=>a.key===$('cgColArea').value);
 $('cgColSacas').value=r?.sacas??'';$('cgColHa').value=r?.areaHa??area?.ha??'';$('cgColData').value=r?.data??hojeLocal();
 $('cgColExcluir').hidden=!r;
}
function abrirResultados(){
 if($('cgResultadoOverlay'))return;
 const div=document.createElement('div');div.id='cgResultadoOverlay';div.className='cg-resultado-overlay';div.setAttribute('role','dialog');div.setAttribute('aria-modal','true');div.setAttribute('aria-label','Resultados das lavouras');
 const areas=contexto.catalogo();const areaOpts=areas.map(a=>'<option value="'+esc(a.key)+'">'+esc(a.nome)+'</option>').join('');
 div.innerHTML='<section class="cg-resultado-box"><div class="cg-res-top"><button class="btn" type="button" id="cgResultadoVoltar">← VOLTAR</button><h3>RESULTADOS DAS LAVOURAS</h3></div><details class="cg-colheita"><summary>REGISTRAR / EDITAR COLHEITA</summary><form id="cgColForm"><div class="r2"><div><label for="cgColSafra">Safra</label><select id="cgColSafra" required>'+opcoes('registro',ativa(data()))+'</select></div><div><label for="cgColArea">Lavoura</label><select id="cgColArea" required><option value="">Selecione</option>'+areaOpts+'</select></div></div><div class="r2"><div><label for="cgColHa">Área colhida (ha)</label><input id="cgColHa" type="number" min="0.01" step="any" required></div><div><label for="cgColSacas">Produção total (sc)</label><input id="cgColSacas" type="number" inputmode="decimal" min="0" step="any" required></div></div><label for="cgColData">Data</label><input id="cgColData" type="date" required><p class="cg-res-note">Informe o total da colheita desta lavoura na safra, não apenas a carga do dia.</p><div class="actions"><button class="btn pri" type="submit">SALVAR COLHEITA</button><button class="btn danger" type="button" id="cgColExcluir" hidden>EXCLUIR</button></div></form></details><div class="r2"><div><label for="cgResultadoSafra">Safra</label><select id="cgResultadoSafra">'+opcoes('filtro',ativa(data())||ALL)+'</select></div><div><label for="cgResultadoArea">Lavoura</label><select id="cgResultadoArea"><option value="'+ALL+'">TODAS AS LAVOURAS</option>'+areaOpts+'</select></div></div><p class="cg-res-note">Custo estimado apenas dos produtos registrados no manejo. Compras até a data da aplicação; sem baixa de estoque. Preços ausentes não entram no total. Safras antigas sem classificação aparecem em SEM SAFRA.</p><div id="cgResultadoLista"></div><div class="actions"><button id="cgResultadoPdf" class="btn pri" type="button">EXPORTAR PDF</button></div></section>';
 document.body.appendChild(div);
 const fechar=()=>div.remove();$('cgResultadoVoltar').onclick=fechar;
 div.addEventListener('keydown',e=>{if(e.key==='Escape')fechar()});
 $('cgColSafra').value=ativa(data());$('cgResultadoSafra').value=ativa(data())||ALL;
 $('cgColArea').value=areas.some(a=>a.key===contexto.areaSelecionada())?contexto.areaSelecionada():'';
 $('cgColSafra').onchange=$('cgColArea').onchange=preencherColheita;
 $('cgResultadoSafra').onchange=$('cgResultadoArea').onchange=renderResultados;
 $('cgColForm').onsubmit=e=>{
  e.preventDefault();const s=$('cgColSafra').value,key=$('cgColArea').value,a=areas.find(x=>x.key===key),ha=positivo($('cgColHa').value),sacas=naoNegativo($('cgColSacas').value),dia=$('cgColData').value;
  if(!safraValida(s)||!a||ha===null||sacas===null||!iso(dia))return alert('Confira a safra, lavoura, data, hectares e produção.');
  const antigo=colheitaAtual();if(antigo&&!confirm('Atualizar a colheita já registrada desta lavoura e safra?'))return;
  const lista=data().cgColheitas||(data().cgColheitas=[]),r={id:antigo?.id||colheitaId(s,key),safra:s,areaKey:key,areaNome:a.nome,areaHa:ha,sacas,data:dia};
  const i=lista.findIndex(x=>x.id===r.id);if(i>=0)lista[i]=r;else lista.push(r);save();preencherColheita();renderResultados();alert('Colheita salva.');
 };
 $('cgColExcluir').onclick=()=>{const r=colheitaAtual();if(r&&confirm('Excluir esta colheita?')){data().cgColheitas=data().cgColheitas.filter(x=>x.id!==r.id);save();preencherColheita();renderResultados()}};
 $('cgResultadoPdf').onclick=exportarResultados;
 preencherColheita();renderResultados();$('cgResultadoVoltar').focus();
}
function exportarResultados(){
 if(!root.jspdf?.jsPDF)return alert('Gerador PDF indisponível.');
 try{
 const doc=new root.jspdf.jsPDF();let y=14;
 const linha=(s,t=10)=>{doc.setFontSize(t);for(const l of doc.splitTextToSize(s,184)){if(y>280){doc.addPage();y=15}doc.text(l,13,y);y+=5.5}};
 const logo=document.querySelector('header.topo-gastos .marca-logo img')?.src;
 if(logo?.startsWith('data:image/')){try{const info=doc.getImageProperties(logo),escala=Math.min(20/info.width,20/info.height);doc.addImage(logo,info.fileType,13,10,info.width*escala,info.height*escala);y=35;}catch(e){console.warn('Logo PDF indisponível',e)}}
 linha('RESULTADOS - AGROPECUÁRIA PAINEIRA',14);linha('Custo estimado dos produtos utilizados, sem controle de estoque.');
 const f=$('cgResultadoSafra').value,c=$('cgResultadoArea').value;
 linha('SAFRA: '+(f===ALL?'TODAS':safraNome(f))+' | LAVOURA: '+(c===ALL?'TODAS':contexto.catalogo().find(a=>a.key===c)?.nome||'SELECIONADA'));
 const gs=linhasResultado(f,c);
 if(!gs.length)linha('Nenhum registro nesta seleção.');
 for(const g of gs){if(y>255){doc.addPage();y=15}y+=3;linha(g.nome+' - '+safraNome(g.safra),12);linha(infoCusto(g));linha(infoColheita(g.colheita));if(g.semPreco||g.semProdutos||g.estimados)linha(g.semPreco+' produto(s) sem preço; '+g.semProdutos+' manejo(s) sem produtos; '+g.estimados+' estimativa(s) histórica(s).');}
 const nome='resultados-lavouras'+(safraValida(f)?'-'+f.replace('/','-'):'')+'.pdf';
 const ios=/iPad|iPhone|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 if(!ios){doc.save(nome);return;}
 const url=URL.createObjectURL(doc.output('blob'));setTimeout(()=>URL.revokeObjectURL(url),300000);const janela=root.open(url,'_blank');if(janela)janela.opener=null;else root.location.assign(url);
 }catch(e){console.error('PDF de resultados',e);alert('Não foi possível exportar este relatório.');}
}
const css=document.createElement('style');css.textContent='.cg-safra-control{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;align-items:end;gap:5px;background:white;padding:8px;border:1px solid #d9e3dc;border-radius:10px;margin-bottom:8px}.cg-safra-control label{font-size:10px;font-weight:800;color:#245d39;margin:0}.cg-safra-control select{width:100%;font-size:12px;margin:3px 0 0;padding:5px;height:34px}.cg-safra-control button{font-size:10px;white-space:nowrap;height:34px;padding:4px 6px}.cg-mi-info{font-size:11px;margin:4px 9px;color:#355c43;font-weight:700}.cg-resultado-overlay{position:fixed;inset:0;background:#0007;z-index:10050;overflow:auto;padding:8px;display:flex;align-items:flex-start;justify-content:center}.cg-resultado-box{background:#f2f6f1;border-radius:10px;padding:11px;width:min(100%,650px);min-height:90%}.cg-res-top{display:flex;align-items:center;gap:7px;margin-bottom:10px}.cg-res-top h3{font-size:16px;margin:0;color:#245d39}.cg-colheita,.cg-res-card{padding:9px;background:white;border:1px solid #d9e3dc;border-radius:8px;margin-bottom:7px}.cg-colheita summary{font-weight:700;color:#245d39;cursor:pointer}.cg-colheita form{margin-top:10px}.cg-res-card b{font-size:13px}.cg-res-card div{margin-top:4px;font-weight:600;font-size:13px}.cg-res-card small{font-size:11px;color:#55705d}.cg-res-note{font-size:12px;line-height:1.3;color:#55705d}@media(max-width:350px){.cg-safra-control{grid-template-columns:1fr 1fr}.cg-safra-control button{grid-column:1/-1}}';document.head.appendChild(css);
root.CGSafra={...pure,ativa:()=>ativa(data()),montar,atualizarSafras,setRegistro,prepararManejo:(r,a,s)=>preparar(data(),r,a,s),filtro:()=>filtro,visivel:(r,f=filtro)=>filtroRegistro(r,f),opcoes,cardCusto,safraNome,atualizarResultados:renderResultados};
})(typeof window!=='undefined'?window:null);
