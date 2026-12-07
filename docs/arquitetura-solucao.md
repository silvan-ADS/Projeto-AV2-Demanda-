# Arquitetura da solução — Demanda+

## Visão geral

A aplicação foi organizada como uma interface web de página única (SPA). Nesta primeira etapa, os dados exibidos e os novos registros ficam em memória no navegador para validar o fluxo do protótipo. O script PostgreSQL já define a estrutura para a persistência da próxima etapa.

```text
Usuário
   |
   v
Interface React + TypeScript
   |-- Painel
   |-- Previsões
   |-- Dados de vendas
   |
   `-- Formulários locais (Checkpoint 1)
           |
           v
      API Node.js + Express
             |
             v
      PostgreSQL (schema operacional da API)
```

## Camadas

- **Apresentação:** componentes React em `src/App.tsx`.
- **API:** endpoints em Node.js, Express e TypeScript em `backend/src/`.
- **Estilos:** `src/App.css` e `src/index.css`, com comportamento responsivo.
- **Dados de demonstração:** estado local do React, usado para validar navegação, geração de previsão e registro de venda.
- **Persistência:** schema operacional da API em `backend/sql/schema.sql`; o DDL conceitual existente em `database/schema.sql` foi preservado.
- **Documentação:** regras e relacionamentos em `docs/modelagem-logica.md`.

## Fluxos implementados nesta etapa

1. A pessoa entra pela tela de **Login** demonstrativa.
2. No **Painel**, acompanha o estado da jornada.
3. Em **Importação de dados**, carrega o histórico de vendas de exemplo em formato CSV.
4. Em **Análise dos dados**, consulta os indicadores e a leitura do histórico.
5. Em **Configuração/processamento**, inicia a geração da previsão.
6. Em **Resultado da previsão**, visualiza os 590 pedidos estimados para os próximos 7 dias.
7. Em **Apoio ao planejamento**, consulta recomendações de compras, produção, equipe e ações comerciais.
8. Em **Dados de vendas**, registra novas vendas e atualiza o histórico da sessão.

## Estado da integração

A API persiste importações, vendas e previsões no PostgreSQL. O Vite já encaminha `/api` para a API durante o desenvolvimento, mas a interface continua usando dados demonstrativos locais até que as telas sejam conectadas aos endpoints.
