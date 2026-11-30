# Demanda+ — Previsão de demanda

Aplicação web desenvolvida em React, TypeScript e Vite para acompanhar vendas e estimar a demanda dos próximos dias.

## Funcionalidades

- Login demonstrativo para iniciar a jornada do usuário.
- Painel com o acompanhamento das etapas do processo.
- Importação demonstrativa do histórico de vendas em formato CSV.
- Análise dos dados e indicadores do histórico.
- Configuração e processamento da previsão de demanda.
- Resultado da previsão para os próximos 7 dias.
- Apoio ao planejamento com recomendações de compras, produção e equipe.
- Tela de dados de vendas com registro de novos itens.
- Modelagem lógica e script inicial do banco de dados PostgreSQL.
- Layout responsivo para computador, tablet e celular.

## Tecnologias utilizadas

- React 19
- TypeScript
- Vite
- Python
- FastAPI
- PostgreSQL (DDL inicial)
- Bibliotecas Python para análise de dados e aprendizado de máquina
- CSS

## Como executar o projeto

### Pré-requisitos

- Node.js 20.19 ou superior
- npm

### Instalação

Na pasta do projeto, execute:

```bash
npm install
```

### Executar em desenvolvimento

```bash
npm run dev
```

Depois, acesse o endereço exibido pelo Vite, normalmente:

```text
http://localhost:5173
```

Para iniciar o projeto aceitando acesso pela rede local, também é possível usar:

```bash
npm start
```

### Gerar a versão de produção

```bash
npm run build
```

Após o build, para testar a versão de produção:

```bash
npm run preview
```

### Verificar o código

```bash
npm run lint
```

### Executar a API Python

Em outro terminal, na raiz do projeto:

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```

A documentação interativa da API ficará disponível em:

```text
http://localhost:8000/docs
```

## Estrutura principal

```text
src/
  App.tsx       # Telas e componentes principais da aplicação
  App.css       # Estilos da interface
  index.css     # Estilos globais
  main.tsx      # Ponto de entrada do React

backend/
  main.py       # API FastAPI para vendas, importação e previsão
  requirements.txt  # Dependências Python do backend

database/
  schema.sql    # Tabelas, relacionamentos, índices e dados iniciais

docs/
  modelagem-logica.md  # Documentação do modelo de dados
  arquitetura-solucao.md  # Arquitetura e fluxos da solução
```

## Banco de dados

O script [`database/schema.sql`](database/schema.sql) contém a estrutura inicial das tabelas:

- `usuarios`
- `produtos`
- `vendas`
- `previsoes`
- `previsao_produtos`

A documentação dos relacionamentos e das regras de negócio está em [`docs/modelagem-logica.md`](docs/modelagem-logica.md).

A arquitetura e os fluxos implementados estão em [`docs/arquitetura-solucao.md`](docs/arquitetura-solucao.md).

As instruções da API estão em [`backend/README.md`](backend/README.md).
