# FAROL Security Lab
## Relatório Técnico 02 — IDOR (Insecure Direct Object Reference)

**Status:** Vulnerabilidade reproduzida e correção validada  
**Ambiente:** Laboratório local isolado  
**Categoria:** Controle de acesso

---

## 1. Descrição

IDOR é uma falha de controle de acesso que ocorre quando uma aplicação permite acessar recursos por identificadores sem verificar adequadamente se o usuário possui autorização.

## 2. Reprodução

Foram criados dois documentos fictícios:

- Documento 1001: pertence ao user-1.
- Documento 1002: pertence ao user-2.

Na rota vulnerável, a aplicação consulta o documento pelo identificador sem verificar sua propriedade.

Rota: GET /lab/idor/1002

Resultado: o documento pertencente ao user-2 foi retornado sem verificar a autorização do solicitante.

## 3. Impacto potencial

Em aplicações reais, uma falha IDOR pode permitir:

- Acesso a documentos privados de outros usuários.
- Exposição de informações pessoais ou comerciais.
- Consulta ou alteração de recursos sem autorização.
- Violação de confidencialidade e integridade dos dados.

## 4. Causa técnica

A aplicação utilizava o identificador do documento para localizar o recurso, mas não verificava se o usuário solicitante era seu proprietário.

## 5. Correção implementada

Foi implementada uma verificação de propriedade antes de retornar o documento.

A rota corrigida compara a identidade do usuário com o proprietário registrado no documento.

Rota: GET /lab/idor-fixed/:documentId

Resultados esperados:

- Sem identificação: HTTP 401.
- Documento de outro usuário: HTTP 403.
- Documento próprio: HTTP 200.

**Observação:** a identificação por cabeçalho HTTP é simulada para fins didáticos. Em produção, a identidade deve ser obtida de uma sessão ou token validado pelo servidor.

## 6. Testes automatizados

Arquivo: lab/server.test.js

| Teste | Resultado |
|---|---|
| Reprodução do acesso indevido na versão vulnerável | Aprovado |
| Bloqueio de documento de outro usuário | Aprovado |
| Acesso permitido ao próprio documento | Aprovado |
| Identificação obrigatória | Aprovado |

**Resultado: 4 testes aprovados e nenhuma falha.**

## 7. Conclusão

A falha foi reproduzida em ambiente local controlado. A correção foi implementada com verificação de propriedade e validada por testes automatizados.

O experimento demonstra identificação, reprodução, análise da causa, correção e prevenção de regressões de uma falha de controle de acesso IDOR.

---

**FAROL — Segurança digital, verificação e prevenção.**
