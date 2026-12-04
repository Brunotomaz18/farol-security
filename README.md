# FAROL Security

**Segurança digital, verificação e prevenção.**

O FAROL Security é uma plataforma de análise de riscos digitais que auxilia na identificação de possíveis golpes, links suspeitos, mensagens fraudulentas e operações potencialmente perigosas no ambiente Web3.

## Funcionalidades

- **Verificação de identidade:** consulta de identidades cadastradas e validação de assinaturas digitais Ed25519.
- **Análise de URLs:** identificação de características suspeitas e possíveis tentativas de phishing.
- **Análise de mensagens:** detecção de urgência, solicitações de credenciais e indicadores de fraude.
- **Análise Web3:** decodificação de operações conhecidas e identificação de permissões potencialmente perigosas.
- **Laboratório educacional:** demonstração de vulnerabilidades web, correções e testes automatizados.

## Tecnologias

| Camada | Tecnologias |
|---|---|
| Frontend | React, Vite, JavaScript, Axios |
| Backend | Node.js, Express |
| Banco de dados | SQLite |
| Criptografia | Ed25519, Node.js Crypto |
| Web3 | ethers.js |
| Segurança | Helmet, CORS, express-rate-limit |
| Laboratório | Express, Supertest, Node.js Test Runner |

## Estrutura do projeto

- `backend/`: API, análise de riscos e verificação de identidades.
- `frontend/`: interface web da plataforma.
- `lab/`: laboratório educacional de segurança.
- `docs/`: relatórios técnicos das vulnerabilidades.

## Requisitos

- Node.js instalado.
- npm.
- Navegador atualizado.

## Como executar

### Backend

Abra um terminal na pasta `backend` e execute `npm install`.

Configure o arquivo `backend/.env` com:

```env
PORT=3000
FRONTEND_URL=http://localhost:5173
```


Inicie o servidor de desenvolvimento:

```powershell
npm run dev
```

A API ficará disponível em `http://localhost:3000`.

Verifique seu funcionamento em `http://localhost:3000/api/health`.



### Frontend

Na pasta frontend, execute npm install e depois npm run dev. Acesse http://localhost:5173.

Configure frontend/.env com VITE_API_URL=http://localhost:3000.

### Laboratório de segurança

Na pasta lab, execute npm install, depois npm test e npm start. O laboratório fica disponível em http://127.0.0.1:4000. Os 16 testes automatizados estão aprovados.

## Vulnerabilidades demonstradas

- Cross-Site Scripting (XSS).
- Insecure Direct Object Reference (IDOR).
- Broken Authentication.
- SQL Injection (SQLi).

Os relatórios técnicos estão na pasta docs: relatorio-xss.md, relatorio-idor.md, relatorio-auth.md e relatorio-sqli.md.

## Segurança e limitações

O FAROL auxilia na análise de riscos, mas não garante segurança absoluta. Uma identidade reconhecida não garante que um conteúdo seja seguro. Links são analisados sem serem abertos. Transações Web3 não são assinadas nem transmitidas.

O laboratório contém código propositalmente vulnerável e deve permanecer isolado em ambiente local. Nunca exponha seu servidor à internet nem utilize credenciais reais.

---

**FAROL Security — Segurança digital, verificação e prevenção.**
