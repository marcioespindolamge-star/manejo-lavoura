const assert=require('node:assert/strict');
const S=require('../safra-resultados.js');
const d={cgSafraAtiva:'26/27',produtos:[{id:'p',nome:'TESTE',unidade:'L'}],compras:[
 {produtoId:'p',data:'2026-11-01',qtd:2,conteudoEmbalagem:10,valorTotal:200},
 {produtoId:'p',data:'2026-12-01',qtd:1,conteudoEmbalagem:10,valorTotal:160},
 {produtoId:'p',data:'2027-01-01',qtd:1,conteudoEmbalagem:10,valorTotal:990}
]};
assert.equal(S.ativa(d),'26/27');assert(S.safraValida('26/27'));assert(!S.safraValida('26/28'));
assert.equal(S.precoCompras(d,'TESTE','L','2026-11-20'),10);
assert.equal(S.precoCompras(d,'TESTE','L','2026-12-20'),12);
assert.equal(S.precoCompras(d,'TESTE','KG','2026-12-20'),null);
const old={id:'old',areaKey:'a',areaNome:'ÁREA TESTE',areaHa:16,dia:'2026-11-20',produtos:[{produto:'TESTE',dose:2,unidade:'L'}]};
const prepared=S.preparar(d,{...old,id:'new'},null,'26/27');
assert.equal(prepared.produtos[0].cgPrecoUnit,10);assert.equal(prepared.cgAreaHa,16);
assert.equal(S.custoRegistro(d,prepared).total,320);
const edited=S.preparar(d,{...prepared,areaHa:20},prepared,'26/27');
assert.equal(edited.cgAreaHa,16);assert.equal(S.custoRegistro(d,edited).total,320);
const newPrices={...d,compras:[...d.compras,{produtoId:'p',data:'2026-11-02',qtd:1,conteudoEmbalagem:10,valorTotal:500}]};
assert.equal(S.custoRegistro(newPrices,prepared).total,320);
assert.equal(S.registroSafra(old),S.OLD);
const partial={...prepared,produtos:[...prepared.produtos,{produto:'SEM PREÇO',unidade:'L',dose:1,cgPrecoUnit:null}]};
assert.equal(S.custoRegistro(d,partial).semPreco,1);
d.manejosIntegrados=[old,prepared];d.cgColheitas=[{id:'col',safra:'26/27',areaKey:'a',areaNome:'ÁREA TESTE',areaHa:16,sacas:960}];
const res=S.resultados(d,[{key:'a',nome:'ÁREA TESTE',ha:16}],r=>r.areaKey,'26/27');
assert.equal(res.length,1);assert.equal(res[0].custoHa,20);assert.equal(res[0].colheita.sacas/res[0].colheita.areaHa,60);
assert.equal(S.resultados(d,[],r=>r.areaKey,S.ALL).length,2);
console.log('OK: safra manual, histórico sem safra, preço médio até aplicação, congelamento, custo/ha, preço ausente e produtividade.');
