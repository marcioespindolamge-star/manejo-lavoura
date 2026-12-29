const assert=require('node:assert/strict');
const {diaCivil,diaHoje,calcularRevisoes,estadoSincronizacao,mensagemRevisoes}=require('../avisos-gerais.js');
const hoje=diaCivil('2026-12-29');
const maquinas=['Trator A','Trator B','Trator C','Trator D','Trator E','Trator F'];
const registros=[
  {m:'Trator A',d:'2025-12-01',id:'a0',w:true,h:300,s:[0]},
  {m:'Trator A',d:'2025-12-28',id:'a1',w:true,h:600,s:[0]},
  {m:'Trator B',d:'2025-12-29',id:'b',w:false,h:'',s:[0]},
  {m:'Trator C',d:'2026-01-10',id:'c',w:true,h:1200,s:[0]},
  {m:'Trator D',d:'2026-08-21',id:'d',w:true,h:600,s:[0]},
  {m:'Trator E',d:'2026-02-30',id:'e',w:false,h:'',s:[0]},
  {m:'FORA DO CADASTRO',d:'2020-01-01',id:'z'}
];
const antes=JSON.stringify(registros);
const r=calcularRevisoes(registros,maquinas,hoje);
assert.deepEqual(r.vencidas.map(x=>[x.maquina,x.dias]),[['Trator A',-1]]);
assert.deepEqual(r.hoje.map(x=>x.maquina),['Trator B']);
assert.deepEqual(r.proximas.map(x=>[x.maquina,x.dias]),[['Trator C',12]]);
assert.deepEqual(r.futuras.map(x=>x.maquina),['Trator D']);
assert.deepEqual(r.conferir,['Trator E']);
assert.deepEqual(r.semHistorico,['Trator F']);
assert.equal(mensagemRevisoes(r).nivel,'urgente');
assert.equal(JSON.stringify(registros),antes);
assert.equal(mensagemRevisoes(calcularRevisoes([],maquinas,hoje)).titulo,'Nenhuma revisão cadastrada');
assert.equal(calcularRevisoes(null,maquinas,hoje),null);
assert.match(mensagemRevisoes(null).titulo,/Confira/);
assert.equal(diaCivil('2026-02-30'),null);
assert.equal(diaCivil('texto'),null);
assert.equal(diaHoje(new Date(2026,11,29,23,58)),hoje);
assert.equal(diaHoje(new Date(2026,11,29,0,2)),hoje);
assert.equal(calcularRevisoes([{m:'A',d:'2024-02-29'}],['A'],diaCivil('2025-02-28')).proximas[0].dias,1);
assert.deepEqual(calcularRevisoes([{m:'A',d:'2026-12-30'}],['A'],hoje).conferir,['A']);
assert.equal(estadoSincronizacao('Firebase conectado ✓ 3 manutenção(ões) sincronizada(s).'),'ok');
assert.equal(estadoSincronizacao('Firebase sincronizado ✓'),'ok');
assert.equal(estadoSincronizacao('Conferindo registros existentes...'),'aguardando');
assert.equal(estadoSincronizacao('Não foi possível sincronizar: permission-denied. Registros locais preservados.'),'erro');
assert.equal(estadoSincronizacao('Acesso do atalho não autorizado. Identificação deste dispositivo: teste. Registros locais preservados.'),'erro');
console.log('OK: datas civis, última revisão, vencida/hoje/30 dias, sem histórico, dados inválidos/futuros, status, nenhum registro alterado');
