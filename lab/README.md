# FAROL Security Lab



Laboratório educacional de segurança desenvolvido como parte do projeto FAROL Security.



## 1. Objetivo



Demonstrar vulnerabilidades comuns em aplicações web, reproduzir seus impactos, apresentar correções e validar as medidas de proteção por meio de testes automatizados.



## 2. Tecnologias



- Node.js

- Express

- SQLite em memória

- Supertest

- Node.js Test Runner



## 3. Execução



Abra o PowerShell na pasta `lab`:



```powershell

cd C:\\Users\\bruno\\farol-security\\lab

```



Instale as dependências, se necessário:



```powershell

npm install

```



Inicie o laboratório:



```powershell

npm start

```



O servidor fica disponível exclusivamente em:



`http://127.0.0.1:4000`



Para encerrar, pressione `Ctrl + C`.



## 4. Testes automatizados



Execute:



```powershell

npm test

```



A suíte possui 16 testes:



| Vulnerabilidade | Testes |

|---|---:|

| XSS | 3 |

| IDOR | 4 |

| Broken Authentication | 5 |

| SQL Injection | 4 |

| **Total** | **16** |



Última validação: 16 testes aprovados e nenhuma falha.



## 5. Vulnerabilidades demonstradas



### 5.1 Cross-Site Scripting (XSS)



- Vulnerável: `GET /lab/xss?name=`

- Corrigida: `GET /lab/xss-fixed?name=`



A versão vulnerável reflete conteúdo HTML sem escape. A corrigida escapa caracteres especiais antes de apresentar a entrada.



Relatório: `../docs/relatorio-xss.md`



### 5.2 Insecure Direct Object Reference (IDOR)



- Vulnerável: `GET /lab/idor/:documentId`

- Corrigida: `GET /lab/idor-fixed/:documentId`



A versão vulnerável não verifica a propriedade do documento. A corrigida verifica a autorização do usuário.



Resultados esperados na versão corrigida:

- Sem identificação: HTTP 401.

- Sem autorização: HTTP 403.

- Proprietário autorizado: HTTP 200.



Nota: a identificação por cabeçalho HTTP é apenas uma simulação didática.



Relatório: `../docs/relatorio-idor.md`



### 5.3 Broken Authentication



- Vulnerável: `GET /lab/auth-vulnerable/profile?token=`

- Corrigidas:

&#x20; - `POST /lab/auth-fixed/login`

&#x20; - `GET /lab/auth-fixed/profile`

&#x20; - `POST /lab/auth-fixed/logout`



A demonstração compara tokens previsíveis com sessões identificadas por tokens aleatórios e invalidação no logout.



Relatório: `../docs/relatorio-auth.md`



### 5.4 SQL Injection (SQLi)



- Vulnerável: `POST /lab/sqli-vulnerable/login`

- Corrigida: `POST /lab/sqli-fixed/login`



A versão vulnerável concatena dados diretamente na consulta SQL. A corrigida utiliza consultas parametrizadas.



Relatório: `../docs/relatorio-sqli.md`



## 6. Estrutura



```text

lab/

├── server.js

├── server.test.js

├── package.json

├── package-lock.json

└── README.md



docs/

├── relatorio-xss.md

├── relatorio-idor.md

├── relatorio-auth.md

└── relatorio-sqli.md

```



## 7. Segurança e limitações



Este laboratório é exclusivamente educacional e deve permanecer isolado e acessível somente localmente.



- Não exponha o servidor à internet.

- Não utilize dados ou credenciais reais.

- Não utilize as implementações demonstrativas diretamente em produção.

- As correções apresentadas são exemplos didáticos e não substituem uma auditoria completa de segurança.



## 8. Evidências



Os quatro relatórios técnicos na pasta `docs` descrevem a reprodução, o impacto, a causa, a correção e os testes de cada vulnerabilidade.



---



**FAROL — Segurança digital, verificação e prevenção.**





