/* Caderno integrado: usa o mesmo objeto db e save() do Controle das Lavouras. */
(function(){
const fields=[['produto','PRODUTO'],['cultura','CULTURA'],['area','ÁREA (HA)'],['data','DATA','date'],['lat','LATITUDE'],['lon','LONGITUDE'],['municipio','MUNICÍPIO'],['vento','VENTO (KM/H)'],['umidade','UMIDADE (%)'],['temp','TEMPERATURA (°C)'],['receita','Nº RECEITA'],['art','Nº ART'],['nota','NOTA FISCAL'],['serie','SÉRIE'],['aplicador','APLICADOR'],['obs','OBSERVAÇÕES']];
const defaults={municipio:'RESTINGA SECA - RS',aplicador:'MARCIO GRIGOLETTO ESPINDOLA',obs:'CERTIFICADO DE APLICADOR DE AGROTÓXICO VÁLIDO ATÉ 30/06/2030'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const list=()=>Array.isArray(db.cadernoCampo)?db.cadernoCampo:(db.cadernoCampo=[]);
let selected=null;
function formData(){const obj={};fields.forEach(([k])=>obj[k]=document.getElementById('cc_'+k).value.trim());return obj}
function reset(){selected=null;fields.forEach(([k])=>document.getElementById('cc_'+k).value=defaults[k]||'');document.getElementById('cc_data').value=new Date().toLocaleDateString('en-CA');document.getElementById('cc_id').textContent='NOVO REGISTRO';}
function draw(){const el=document.getElementById('cc_list');if(!el)return;el.innerHTML=list().slice().sort((a,b)=>String(b.data||'').localeCompare(String(a.data||''))).map(r=>'<div class="cc-item"><b>'+esc(r.produto)+' — '+esc(r.cultura)+'</b><small>'+esc(r.data||'')+' · '+esc(r.area||'')+' HA</small><div class="cc-actions"><button data-act="edit" data-id="'+esc(r.id)+'">EDITAR</button><button data-act="pdf" data-id="'+esc(r.id)+'">EXPORTAR PDF</button><button data-act="del" data-id="'+esc(r.id)+'">EXCLUIR</button></div></div>').join('')||'<p>Nenhum registro no Caderno integrado. Os registros antigos precisam ser importados uma única vez.</p>';}
function showTab(tab){document.getElementById('cc_form').hidden=tab!=='form';document.getElementById('cc_history').hidden=tab!=='history';}
function saveRecord(){const v=formData();if(!v.produto||!v.cultura||!v.data){alert('Preencha PRODUTO, CULTURA e DATA.');return}Object.keys(v).forEach(k=>{if(k!=='data'&&k!=='lat'&&k!=='lon')v[k]=v[k].toUpperCase()});v.id=selected||'CC-'+Date.now()+'-'+Math.random().toString(36).slice(2,7);const a=list(),i=a.findIndex(x=>String(x.id)===v.id);if(i>=0)a[i]={...a[i],...v};else a.unshift(v);save();draw();showTab('history');selected=null;}
const logoPDF='data:image/png;base64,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';
function dataPDF(valor){
 const data=String(valor??'').trim();
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(data);
 return m?m[3]+'-'+m[2]+'-'+m[1]:data.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/,'$1-$2-$3');
}
function gerarCadernoPDF(r,PDF){
 const doc=new PDF({format:'a4',unit:'mm'});
 const esquerda=15,direita=195,largura=direita-esquerda;
 const img=doc.getImageProperties(logoPDF),escala=Math.min(23/img.width,23/img.height);
 doc.addImage(logoPDF,'PNG',esquerda,13,img.width*escala,img.height*escala);
 doc.setTextColor(36,92,54);
 doc.setFont('helvetica','bold').setFontSize(15).text('AGROPECUÁRIA PAINEIRA',105,20,{align:'center'});
 doc.setFontSize(12).text('CADERNO DE CAMPO',105,28,{align:'center'});
 doc.setDrawColor(210,226,214).line(esquerda,39,direita,39);
 let y=48;
 function reservar(altura){
  if(y+altura<=282)return;
  doc.addPage();y=18;
 }
 for(const [chave,rotulo] of fields){
  const valor=chave==='data'?dataPDF(r[chave]):String(r[chave]??'').trim();
  doc.setFontSize(9).setFont('helvetica','normal');
  const linhas=doc.splitTextToSize(valor||'—',largura-4);
  reservar(12);
  doc.setTextColor(36,92,54).setFont('helvetica','bold').text(rotulo,esquerda,y);
  y+=5;
  doc.setTextColor(30,45,34).setFont('helvetica','normal');
  for(const linha of linhas){
   reservar(5);doc.text(linha,esquerda,y);y+=4.5;
  }
  y+=3;
 }
 return doc;
}
function pdf(r){
 const PDF=window.jspdf?.jsPDF;
 if(!PDF){alert('O gerador de PDF não carregou. Atualize a página e tente novamente.');return;}
 try{
  const doc=gerarCadernoPDF(r,PDF);
  const data=dataPDF(r.data).replace(/[^0-9-]/g,'');
  const nome='caderno-de-campo'+(data?'-'+data:'')+'.pdf';
  const ios=/iPad|iPhone|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(!ios){doc.save(nome);return;}
  const url=URL.createObjectURL(doc.output('blob'));
  setTimeout(()=>URL.revokeObjectURL(url),300000);
  const janela=window.open(url,'_blank');
  if(janela)janela.opener=null;
  else window.location.assign(url);
 }catch(err){console.error('Exportação do Caderno de Campo:',err);alert('Não foi possível gerar o PDF deste registro.');}
}
window.abrirCadernoIntegrado=function(){let el=document.getElementById('cc_integrado');if(!el){el=document.createElement('div');el.id='cc_integrado';el.innerHTML='<div class="cc-head"><button id="cc_back">← VOLTAR</button><strong>CADERNO DE CAMPO</strong></div><div class="cc-content"><div class="cc-tabs"><button id="cc_new">NOVO REGISTRO</button><button id="cc_hist">HISTÓRICO</button></div><div id="cc_form"><h3 id="cc_id">NOVO REGISTRO</h3><div class="cc-grid">'+fields.map(([k,l,t])=>'<label>'+l+(k==='lat'?'<button type="button" id="cc_gps">GPS</button>':'')+(k==='obs'?'<textarea id="cc_'+k+'"></textarea>':'<input id="cc_'+k+'" type="'+(t||'text')+'">')+'</label>').join('')+'</div><button id="cc_save">SALVAR REGISTRO</button><button id="cc_cancel">CANCELAR</button></div><div id="cc_history" hidden><div id="cc_list"></div><p class="cc-note">IMPORTAR registros do Caderno antigo: selecione um arquivo JSON exportado do sistema anterior. Os registros existentes não serão substituídos.</p><input type="file" id="cc_import" accept=".json,application/json"><button id="cc_backup">BAIXAR CÓPIA DE SEGURANÇA (JSON)</button></div></div>';document.body.appendChild(el);
el.querySelector('#cc_back').onclick=()=>el.style.display='none';el.querySelector('#cc_new').onclick=()=>{reset();showTab('form')};el.querySelector('#cc_hist').onclick=()=>{draw();showTab('history')};el.querySelector('#cc_save').onclick=saveRecord;el.querySelector('#cc_cancel').onclick=()=>{reset();showTab('history')};el.querySelector('#cc_gps').onclick=()=>navigator.geolocation?.getCurrentPosition(p=>{document.getElementById('cc_lat').value=p.coords.latitude.toFixed(6);document.getElementById('cc_lon').value=p.coords.longitude.toFixed(6)},()=>alert('GPS indisponível'));
el.querySelector('#cc_list').onclick=e=>{const b=e.target.closest('button[data-act]');if(!b)return;const r=list().find(x=>String(x.id)===b.dataset.id);if(!r)return;if(b.dataset.act==='edit'){selected=r.id;fields.forEach(([k])=>document.getElementById('cc_'+k).value=r[k]||'');document.getElementById('cc_id').textContent='EDITAR REGISTRO';showTab('form')}if(b.dataset.act==='pdf')pdf(r);if(b.dataset.act==='del'&&confirm('Excluir este registro do Caderno integrado?')){db.cadernoCampo=list().filter(x=>String(x.id)!==String(r.id));save();draw()}};
el.querySelector('#cc_backup').onclick=()=>{const blob=new Blob([JSON.stringify(list(),null,2)],{type:'application/json'});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download='caderno-campo-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
el.querySelector('#cc_import').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());const rows=Array.isArray(data)?data:Array.isArray(data.cadernoCampo)?data.cadernoCampo:Array.isArray(data.cReg)?data.cReg:null;if(!rows)throw Error('Arquivo sem lista de registros');const current=list();let n=0;rows.forEach((r,i)=>{if(!r||typeof r!=='object'||!r.produto||!r.cultura)return;const id=String(r.id||r._id||'IMPORT-'+i);if(current.some(x=>String(x.id)===id))return;current.push({...r,id});n++});if(n)save();draw();alert(n+' registros importados. Nenhum registro existente foi apagado.')}catch(err){alert('Não foi possível importar: '+err.message)}e.target.value=''};
}
el.style.display='block';reset();draw();showTab('history');};
})();
