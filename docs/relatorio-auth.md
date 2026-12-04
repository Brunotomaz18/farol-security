# FAROL Security Lab
## Relatório Técnico 03 — Broken Authentication

**Status:** Vulnerabilidade reproduzida e correção validada  
**Ambiente:** Laboratório local isolado  
**Categoria:** Falhas de autenticação e gerenciamento de sessão

---

## 1. Descrição

Broken Authentication é uma categoria de vulnerabilidades relacionada a mecanismos inadequados de autenticação e gerenciamento de sessões.

Neste experimento, foi implementada uma sessão previsível, derivada diretamente do identificador do usuário, permitindo que um terceiro simule a identidade de outra conta.

## 2. Reprodução

A aplicação possui uma rota vulnerável:

GET /lab/auth-vulnerable/profile

Foi utilizado o seguinte token demonstrativo:

session-user-2

A aplicação interpreta o identificador presente no token sem verificar se ele foi emitido após uma autenticação legítima.

**Resultado:** o perfil fictício de Bob foi acessado sem apresentar credenciais válidas.

## 3. Impacto potencial

Em aplicações reais, mecanismos de sessão previsíveis ou falsificáveis podem permitir:

- Acesso indevido a contas de outros usuários.
- Exposição de informações privadas.
- Personificação de usuários.
- Realização de ações não autorizadas.
- Comprometimento de dados e recursos da aplicação.

## 4. Causa técnica

A versão vulnerável confia em um identificador de sessão construído a partir do ID do usuário.

Não existe validação de autenticidade, aleatoriedade ou emissão legítima da sessão.

## 5. Correção implementada

Foi implementado um fluxo demonstrativo com:

- Verificação de credenciais no login.
- Geração de token aleatório usando crypto.randomBytes.
- Registro de sessões no servidor.
- Validação do token antes de liberar o perfil.
- Encerramento e invalidação da sessão no logout.

Rotas corrigidas:

- POST /lab/auth-fixed/login
- GET /lab/auth-fixed/profile
- POST /lab/auth-fixed/logout

## 6. Testes automatizados

Arquivo: lab/server.test.js

| Teste | Resultado |
|---|---|
| Reprodução da sessão previsível | Aprovado |
| Login com credenciais válidas | Aprovado |
| Rejeição de credenciais incorretas | Aprovado |
| Bloqueio de acesso sem token | Aprovado |
| Invalidação após logout | Aprovado |

**Resultado: 5 testes aprovados e nenhuma falha.**

## 7. Limitações da demonstração

A implementação é exclusivamente didática.

As credenciais fictícias estão armazenadas em texto puro e as sessões são mantidas em memória. Não representa uma solução pronta para produção.

Um sistema real deve utilizar armazenamento seguro de senhas com hash e salt, proteção contra tentativas automatizadas, expiração de sessões, armazenamento persistente apropriado e transporte seguro.

## 8. Conclusão

A vulnerabilidade foi reproduzida em ambiente local controlado. A correção demonstrativa introduziu tokens aleatórios, validação de sessão e mecanismo de logout.

O experimento demonstra identificação, reprodução, análise da causa, correção e prevenção de regressões de uma falha de autenticação.

---

**FAROL — Segurança digital, verificação e prevenção.**
