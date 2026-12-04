# FAROL Security Lab
## Relatório Técnico 04 — SQL Injection (SQLi)

**Status:** Vulnerabilidade reproduzida e correção validada  
**Ambiente:** Laboratório local isolado  
**Categoria:** Injeção de código / Segurança de banco de dados

---

## 1. Descrição

SQL Injection é uma vulnerabilidade que ocorre quando dados fornecidos pelo usuário são incorporados diretamente a uma consulta SQL, permitindo que entradas maliciosas alterem a lógica da instrução executada pelo banco de dados.

## 2. Reprodução

Foi criada uma base de dados fictícia com contas de usuários para demonstrar a falha.

Na rota vulnerável, os campos de e-mail e senha são concatenados diretamente à consulta SQL.

Rota: POST /lab/sqli-vulnerable/login

Entrada demonstrativa no campo de senha:

`' OR 1=1 -- `

Resultado: a aplicação realizou o login sem validar as credenciais legítimas, retornando o primeiro registro encontrado.

## 3. Impacto potencial

Em aplicações reais, uma falha SQL Injection pode permitir:

- Bypass de autenticação.
- Acesso não autorizado a registros.
- Exposição de informações pessoais ou comerciais.
- Alteração ou exclusão indevida de dados.
- Comprometimento da integridade e confidencialidade do banco de dados.

## 4. Causa técnica

A aplicação construía a consulta SQL por concatenação direta dos valores recebidos na requisição.

Dessa forma, a entrada do usuário era interpretada como parte do código SQL, em vez de ser tratada exclusivamente como dado.

## 5. Correção implementada

Foi implementada uma consulta parametrizada, utilizando parâmetros separados da instrução SQL.

Rota: POST /lab/sqli-fixed/login

A consulta utiliza parâmetros vinculados (`?`) para impedir que os valores informados pelo usuário alterem a estrutura da instrução SQL.

Resultados esperados:

- Tentativa de injeção: HTTP 401.
- Credenciais válidas: HTTP 200.
- Credenciais incorretas: HTTP 401.

**Observação:** a demonstração utiliza credenciais fictícias e armazenamento simplificado para fins didáticos. Em produção, também devem ser implementados mecanismos adequados de hash de senhas, proteção contra tentativas automatizadas e gerenciamento seguro de sessões.

## 6. Testes automatizados

Arquivo: lab/server.test.js

| Teste | Resultado |
|---|---|
| Reprodução do bypass de login na versão vulnerável | Aprovado |
| Bloqueio da tentativa de injeção na versão corrigida | Aprovado |
| Login permitido com credenciais válidas | Aprovado |
| Rejeição de credenciais incorretas | Aprovado |

**Resultado: 4 testes aprovados e nenhuma falha.**

## 7. Conclusão

A vulnerabilidade foi reproduzida em ambiente local controlado. A correção foi implementada com consultas parametrizadas e validada por testes automatizados.

O experimento demonstra identificação, reprodução, análise da causa, correção e prevenção de regressões de uma falha de injeção SQL.

---

**FAROL — Segurança digital, verificação e prevenção.**
