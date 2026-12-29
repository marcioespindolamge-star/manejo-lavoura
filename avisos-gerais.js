/* Controle Geral: avisos existentes, em uma única faixa do menu.
   Leitura visual da manutenção já integrada; nenhuma conexão, escrita ou sincronização nova. */
(function () {
 'use strict';
 const DIA_MS = 86400000;
 const STORAGE_MANUTENCAO = 'paineira-manutencao';
 const ORIGIN_MANUTENCAO = 'https://marcioespindolamge-star.github.io';
 // Data civil, sem depender de horas do dia ou da duração de um dia local.
 function diaCivil(valor) {
   if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
   const [ano, mes, dia] = valor.split('-').map(Number);
   const d = new Date(0);
   d.setUTCFullYear(ano, mes - 1, dia);
   if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null;
   return Math.round(d.getTime() / DIA_MS);
 }
 function diaHoje(data = new Date()) {
   return diaCivil([data.getFullYear(), String(data.getMonth()+1).padStart(2,'0'), String(data.getDate()).padStart(2,'0')].join('-'));
 }
 function aniversario(dia) {
   const d = new Date(dia * DIA_MS);
   d.setUTCFullYear(d.getUTCFullYear() + 1);
   return Math.round(d.getTime() / DIA_MS);
 }
 function formatoBR(dia) {
   const d = new Date(dia * DIA_MS);
   return [String(d.getUTCDate()).padStart(2,'0'), String(d.getUTCMonth()+1).padStart(2,'0'), d.getUTCFullYear()].join('/');
 }
 function calcularRevisoes(registros, maquinas, hoje = diaHoje()) {
   if (!Array.isArray(registros) || !Array.isArray(maquinas) || !maquinas.length || !Number.isFinite(hoje)) return null;
   const nomes = [...new Set(maquinas.filter(m=>typeof m === 'string' && m.trim()))];
   const revisoes = [], semHistorico = [], conferir = [];
   for (const maquina of nomes) {
     const rows = registros.filter(r=>r && r.m === maquina);
     if (!rows.length) { semHistorico.push(maquina); continue; }
     const datas = rows.map(r=>diaCivil(r.d));
     // Não adivinhar se o registro mais recente não pode ser confirmado.
     if (datas.some(d=>d===null || d>hoje)) { conferir.push(maquina); continue; }
     const ultima = Math.max(...datas);
     const prazo = aniversario(ultima);
     revisoes.push({maquina, prazo, dias:prazo-hoje});
   }
   revisoes.sort((a,b)=>a.dias-b.dias || a.maquina.localeCompare(b.maquina,'pt-BR'));
   return {
     vencidas:revisoes.filter(r=>r.dias<0),
     hoje:revisoes.filter(r=>r.dias===0),
     proximas:revisoes.filter(r=>r.dias>0&&r.dias<=30),
     futuras:revisoes.filter(r=>r.dias>30),
     semHistorico, conferir
   };
 }
 function estadoSincronizacao(msg) {
   const t=String(msg||'').trim();
   if (/permission-denied|não autorizado|não foi possível|erro|falha|bloquead|desconect|offline/i.test(t)) return 'erro';
   if (/^Firebase (?:conectado|sincronizado)\s*✓/.test(t)) return 'ok';
   return 'aguardando';
 }
 function plural(n,s,p) { return n===1?s:p; }
 function mensagemRevisoes(resumo) {
   if (!resumo) return {nivel:'neutro',titulo:'Confira os avisos no módulo de manutenção.',detalhe:''};
   const {vencidas,hoje,proximas,futuras,semHistorico,conferir}=resumo;
   const contagens=[];
   if (vencidas.length) contagens.push(vencidas.length+' '+plural(vencidas.length,'vencida','vencidas'));
   if (hoje.length) contagens.push(hoje.length+' '+plural(hoje.length,'vence hoje','vencem hoje'));
   if (proximas.length) contagens.push(proximas.length+' nos próximos 30 dias');
   let nivel=vencidas.length||hoje.length?'urgente':proximas.length?'atencao':'neutro';
   const detalhes=[];
   const primeira=(vencidas[0]||hoje[0]||proximas[0]||futuras[0]);
   let titulo;
   if (contagens.length) titulo='Revisões anuais: '+contagens.join(' • ');
   else if (primeira) titulo='Próxima revisão anual: '+formatoBR(primeira.prazo);
   else if (conferir.length) titulo='Datas de revisão a conferir';
   else titulo='Nenhuma revisão cadastrada';
   if (primeira) {
     detalhes.push(primeira.maquina+(contagens.length?' · '+formatoBR(primeira.prazo):''));
   }
   if (conferir.length) detalhes.push(conferir.length+' '+plural(conferir.length,'máquina com data a conferir','máquinas com datas a conferir'));
   if (semHistorico.length && primeira) detalhes.push(semHistorico.length+' sem histórico');
   if (primeira) detalhes.push('Histórico no aparelho; horas: confira o horímetro.');
   if (conferir.length && nivel==='neutro') nivel='atencao';
   return {nivel,titulo,detalhe:detalhes.join(' • ')};
 }
 // Permite testes apenas com registros fictícios no Node.
 if (typeof module === 'object' && module.exports) {
   module.exports={diaCivil,diaHoje,calcularRevisoes,estadoSincronizacao,mensagemRevisoes};
   return;
 }
 function iniciar() {
   const menu=document.getElementById('menuPrincipalGastos');
   const fung=document.getElementById('miAvisoFungMenu');
   const frame=document.getElementById('manutencaoIntegradaFrame');
   const botaoOriginal=document.getElementById('btnMenuManutencao');
   if (!menu||!fung||!frame||!botaoOriginal||document.getElementById('cgAvisosGerais')) return;
   const estilo=document.createElement('style');
   estilo.id='cgAvisosGeraisCSS';
   estilo.textContent=`
     #cgAvisosGerais{flex:1 1 100%;width:100%;max-width:600px;min-width:0;box-sizing:border-box;display:flex;flex-direction:column;gap:5px;padding:0 4px}
     #cgAvisosGerais #miAvisoFungMenu{flex:none;display:block;width:100%;min-height:36px;max-width:none;margin:0;font-size:12px}
     #cgAvisosGerais #miAvisoFungMenu[hidden]{display:none!important}
     #cgAvisoManutencao{display:block;width:100%;margin:0;min-height:40px;padding:7px 9px;text-align:left;white-space:normal;overflow-wrap:anywhere;border:1px solid #d9e3dc;border-radius:8px;background:#edf4ef;color:#24533a;cursor:pointer;font:inherit;font-size:12px;line-height:1.3}
     #cgAvisoManutencao[data-nivel="urgente"]{background:#fff0ed;color:#902b25;border-color:#d89e95}
     #cgAvisoManutencao[data-nivel="atencao"]{background:#fff8e6;color:#775318;border-color:#d9ba75}
     #cgAvisoManutencao strong{display:block;font-size:12px;font-weight:800}
     #cgAvisoManutencao small{display:block;font-size:11px;margin-top:3px;font-weight:500}
     #cgAvisoManutencao small[hidden]{display:none}
     @media print{#cgAvisosGerais{display:none!important}}
   `;
   document.head.append(estilo);
   const faixa=document.createElement('section');
   faixa.id='cgAvisosGerais';
   faixa.className='no-print';
   faixa.setAttribute('aria-label','Avisos do controle geral');
   menu.insertBefore(faixa,fung);
   faixa.append(fung); // Reutiliza exatamente o alerta e a navegação de fungicida existentes.
   const botao=document.createElement('button');
   botao.id='cgAvisoManutencao';botao.type='button';
   botao.setAttribute('aria-live','polite');
   botao.onclick=()=>botaoOriginal.click();
   const titulo=document.createElement('strong');
   const detalhe=document.createElement('small');
   botao.append(titulo,detalhe);
   faixa.append(botao);
   let status=window.__paineiraStatusManutencao||'';
   let last='';
   function mostrar(dados) {
     const assinatura=JSON.stringify(dados);
     if (last===assinatura) return;
     last=assinatura;
     botao.dataset.nivel=dados.nivel;
     titulo.textContent='MANUTENÇÃO · '+dados.titulo;
     detalhe.textContent=dados.detalhe;
     detalhe.hidden=!dados.detalhe;
     botao.title='Abrir o módulo Manutenção';
   }
   function atualizar() {
     const st=estadoSincronizacao(status);
     if (navigator.onLine===false) {
       mostrar({nivel:'neutro',titulo:'Sem conexão. Abra para conferir.',detalhe:''});
       return;
     }
     if (st!=='ok') {
       mostrar({nivel:'neutro',titulo:st==='erro'?'Abra para conferir a conexão.':'Aguardando sincronização…',detalhe:''});
       return;
     }
     // O iframe já atualiza o seu próprio cache após a sincronização.
     // Nunca usa cache não confirmado nem tenta abrir um banco adicional.
     try {
       const doc=frame.contentDocument;
       if (!doc) throw new Error('Iframe inacessível');
       if (estadoSincronizacao(doc.getElementById('firebaseMessage')?.textContent)!=='ok') throw new Error('Sincronização não confirmada');
       const select=doc.getElementById('m');
       if (!select) throw new Error('Máquinas indisponíveis');
       const maquinas=Array.from(select.options).map(op=>op.value).filter(Boolean);
       const raw=frame.contentWindow.localStorage.getItem(STORAGE_MANUTENCAO);
       if (raw===null) throw new Error('Histórico indisponível');
       mostrar(mensagemRevisoes(calcularRevisoes(JSON.parse(raw),maquinas)));
     } catch (_) {
       // Em origens diferentes (ou formato não reconhecido), não confirma prazos.
       mostrar({nivel:'neutro',titulo:'Abra Manutenção para conferir as revisões.',detalhe:''});
     }
   }
   window.addEventListener('message',event=>{
     if (event.origin!==ORIGIN_MANUTENCAO||event.source!==frame.contentWindow) return;
     const data=event.data;
     if (!data||data.source!=='paineira-manutencao'||data.type!=='sync') return;
     status=data.message||'';
     atualizar();
   });
   frame.addEventListener('load',()=>{if (!status) atualizar();});
   window.addEventListener('storage',event=>{
     if (event.key===STORAGE_MANUTENCAO||event.key===null) atualizar();
   });
   window.addEventListener('focus',atualizar);
   window.addEventListener('online',atualizar);
   window.addEventListener('offline',atualizar);
   document.addEventListener('visibilitychange',()=>{if(!document.hidden)atualizar()});
   window.setInterval(()=>{if(!document.hidden)atualizar()},60000);
   atualizar();
 }
 if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',iniciar,{once:true});
 else iniciar();
})();
