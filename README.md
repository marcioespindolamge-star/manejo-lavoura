# MANEJO LAVOURA

Primeira versão funcional do sistema local para controle de lavouras.

## Já implementado

- Cadastro de lavouras com código único, nome, hectares, latitude, longitude e status.
- Safra/variedade com regra de apenas uma variedade de soja por lavoura em cada safra.
- Cadastro de produtos em litros ou quilos.
- Compras repetidas do mesmo produto com cálculo de valor unitário.
- Estoque automático: comprado, usado, saldo e custo médio.
- Aplicações por lavoura com dose por hectare e área total ou parcial.
- Cálculo automático de quantidade usada, custo da aplicação e custo por hectare.
- Bloqueio de aplicação quando o estoque é insuficiente.
- Edição e exclusão com proteções para preservar histórico.
- Dados persistidos no navegador através de localStorage.

## Uso

Abra o arquivo `index.html` em um navegador moderno. O sistema foi pensado para uso simples no computador, sem necessidade de servidor nesta primeira versão.

### Controle Geral — safra, resultados e segurança
- No Manejo, selecionar **Safra ativa** para os próximos registros; os antigos continuam disponíveis em **Sem safra** e **Todas as safras**. Não há migração automática.
- **Resultados** reúne custos estimados dos produtos registrados (preço médio das compras até a data, por L ou kg), produção total informada e sc/ha. Não faz baixa de estoque; valores não informados aparecem como indisponíveis/parciais.
- A fila local de sincronização preserva os lançamentos independentes por ID (inclusive compras, manejos e caderno), sem mudar as regras do Firebase. Atualize os dois aparelhos antes de editar. Não limpe o armazenamento do navegador se houver pendências.
- **Backup** oferece cópias locais da última versão sincronizada de até sete dias de uso. Baixe as cópias para guardar fora do aparelho; não são restauradas automaticamente.
- Testes com dados fictícios e sem acesso ao Firebase real: `npm test`.
