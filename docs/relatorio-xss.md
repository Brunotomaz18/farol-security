# FAROL Security Lab
## Relatório Técnico 01 — XSS Refletido

### Status
Vulnerabilidade reproduzida, corrigida e validada.

### 1. Descrição
Cross-Site Scripting (XSS) é uma vulnerabilidade que permite executar JavaScript no navegador quando dados não confiáveis são interpretados como código HTML.

### 2. Reprodução
Rota vulnerável: GET /lab/xss

Entrada utilizada:
<script>alert(1)</script>

Resultado: o navegador executou o JavaScript e exibiu uma janela de alerta.

### 3. Impacto potencial
- Manipulação do conteúdo apresentado à vítima.
- Execução de ações não autorizadas.
- Acesso a informações disponíveis ao JavaScript.
- Redirecionamento para páginas maliciosas.

### 4. Causa técnica
O servidor inseria diretamente o parâmetro recebido pela URL no HTML, sem escapar os caracteres especiais.

### 5. Correção
Foi implementada a função escapeHtml(), responsável por converter caracteres especiais em entidades HTML antes de inserir os dados na página.

Rota corrigida: GET /lab/xss-fixed

### 6. Testes automatizados
Arquivo: lab/server.test.js

| Teste | Resultado |
|---|---|
| Reprodução do XSS na versão vulnerável | Aprovado |
| Escape de tags HTML na versão corrigida | Aprovado |
| Preservação de texto comum | Aprovado |

Resultado: 3 testes aprovados e nenhuma falha.

Comando: npm test

### 7. Conclusão
A vulnerabilidade foi reproduzida em ambiente local isolado. A correção foi implementada e validada por testes automatizados de regressão.

O experimento demonstra identificação, reprodução, análise da causa, correção e validação de uma vulnerabilidade XSS refletida.

---
FAROL — Segurança digital, verificação e prevenção.
