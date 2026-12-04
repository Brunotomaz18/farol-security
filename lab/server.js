const express = require("express");
const helmet = require("helmet");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

const app = express();
const PORT = 4000;
const HOST = "127.0.0.1";

app.use(express.json());
app.use(helmet());

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// Banco SQLite em memória, exclusivo do laboratório.
const sqlDatabase = new DatabaseSync(":memory:");

sqlDatabase.exec(`
    CREATE TABLE lab_accounts (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL
    )
`);

const insertAccount = sqlDatabase.prepare(`
    INSERT INTO lab_accounts (name, email, password)
    VALUES (?, ?, ?)
`);

insertAccount.run("Alice", "alice@farol.local", "alice-demo-123");
insertAccount.run("Bob", "bob@farol.local", "bob-demo-123");

// Usuários fictícios para as demonstrações de autenticação.
const users = {
    "user-1": {
        id: "user-1",
        name: "Alice",
        email: "alice@farol.local",
        password: "alice-demo-123"
    },
    "user-2": {
        id: "user-2",
        name: "Bob",
        email: "bob@farol.local",
        password: "bob-demo-123"
    }
};

// Documentos fictícios para demonstração de IDOR.
const documents = {
    "1001": {
        id: "1001",
        owner: "user-1",
        title: "Documento privado de Alice",
        content: "Conteúdo fictício pertencente ao usuário user-1."
    },
    "1002": {
        id: "1002",
        owner: "user-2",
        title: "Documento privado de Bob",
        content: "Conteúdo fictício pertencente ao usuário user-2."
    }
};

// Sessões aleatórias da versão corrigida.
const sessions = new Map();

function getBearerToken(req) {
    const authorization = req.header("authorization") || "";

    if (!authorization.startsWith("Bearer ")) {
        return null;
    }

    return authorization.slice(7).trim();
}

app.get("/", (req, res) => {
    res.json({
        name: "FAROL Security Lab",
        status: "running",
        message: "Laboratório local de segurança ativo."
    });
});

// Demonstração intencional de XSS refletido.
app.get("/lab/xss", (req, res) => {
    res.removeHeader("Content-Security-Policy");

    const name = req.query.name || "visitante";

    res.type("html").send(`
        <!DOCTYPE html>
        <html lang="pt-BR">
        <head>
            <meta charset="UTF-8">
            <title>FAROL Lab - XSS</title>
        </head>
        <body>
            <h1>Laboratório de XSS refletido</h1>
            <p>Olá, ${name}!</p>
            <p>Esta página demonstra a renderização insegura de dados.</p>
        </body>
        </html>
    `);
});

// Versão corrigida do XSS.
app.get("/lab/xss-fixed", (req, res) => {
    const name = escapeHtml(req.query.name || "visitante");

    res.type("html").send(`
        <!DOCTYPE html>
        <html lang="pt-BR">
        <head>
            <meta charset="UTF-8">
            <title>FAROL Lab - XSS Corrigido</title>
        </head>
        <body>
            <h1>Laboratório de XSS - Versão corrigida</h1>
            <p>Olá, ${name}!</p>
            <p>Os dados recebidos são tratados como texto, não como código HTML.</p>
        </body>
        </html>
    `);
});

// IDOR vulnerável: não verifica a propriedade do documento.
app.get("/lab/idor/:documentId", (req, res) => {
    const document = documents[req.params.documentId];

    if (!document) {
        return res.status(404).json({
            error: "Documento não encontrado."
        });
    }

    res.json({
        vulnerability: "IDOR",
        message: "Demonstração vulnerável: propriedade não verificada.",
        document
    });
});

// IDOR corrigido: verifica a propriedade do documento.
app.get("/lab/idor-fixed/:documentId", (req, res) => {
    const userId = req.header("x-user-id");

    if (!userId) {
        return res.status(401).json({
            error: "Identificação do usuário não informada."
        });
    }

    const document = documents[req.params.documentId];

    if (!document) {
        return res.status(404).json({
            error: "Documento não encontrado."
        });
    }

    if (document.owner !== userId) {
        return res.status(403).json({
            error: "Acesso negado. Este documento pertence a outro usuário."
        });
    }

    res.json({
        vulnerability: "IDOR",
        message: "Acesso autorizado: propriedade verificada.",
        document
    });
});

// BROKEN AUTHENTICATION: sessão previsível.
app.get("/lab/auth-vulnerable/profile", (req, res) => {
    const token = req.query.token;

    if (!token) {
        return res.status(401).json({
            error: "Token de sessão não informado."
        });
    }

    const userId = token.startsWith("session-")
        ? token.slice("session-".length)
        : null;

    const user = users[userId];

    if (!user) {
        return res.status(401).json({
            error: "Sessão inválida."
        });
    }

    res.json({
        vulnerability: "Broken Authentication",
        message: "Perfil acessado usando uma sessão previsível.",
        profile: {
            id: user.id,
            name: user.name,
            email: user.email
        }
    });
});

// Autenticação corrigida: login com credenciais e token aleatório.
app.post("/lab/auth-fixed/login", (req, res) => {
    const { email, password } = req.body || {};

    if (typeof email !== "string" || typeof password !== "string") {
        return res.status(400).json({
            error: "Informe e-mail e senha."
        });
    }

    const user = Object.values(users).find(
        (item) => item.email === email && item.password === password
    );

    if (!user) {
        return res.status(401).json({
            error: "Credenciais inválidas."
        });
    }

    const token = crypto.randomBytes(32).toString("hex");

    sessions.set(token, {
        userId: user.id,
        createdAt: Date.now()
    });

    res.json({
        message: "Autenticação realizada com sucesso.",
        token,
        tokenType: "Bearer"
    });
});

// Perfil protegido por sessão validada.
app.get("/lab/auth-fixed/profile", (req, res) => {
    const token = getBearerToken(req);

    if (!token) {
        return res.status(401).json({
            error: "Token de autenticação não informado."
        });
    }

    const session = sessions.get(token);

    if (!session) {
        return res.status(401).json({
            error: "Sessão inválida ou inexistente."
        });
    }

    const user = users[session.userId];

    if (!user) {
        sessions.delete(token);

        return res.status(401).json({
            error: "Usuário da sessão não encontrado."
        });
    }

    res.json({
        message: "Acesso autorizado por sessão validada.",
        profile: {
            id: user.id,
            name: user.name,
            email: user.email
        }
    });
});

// Encerramento de sessão.
app.post("/lab/auth-fixed/logout", (req, res) => {
    const token = getBearerToken(req);

    if (!token || !sessions.has(token)) {
        return res.status(401).json({
            error: "Sessão inválida ou inexistente."
        });
    }

    sessions.delete(token);

    res.json({
        message: "Sessão encerrada com sucesso."
    });
});

// SQL INJECTION: consulta vulnerável por concatenação.
app.post("/lab/sqli-vulnerable/login", (req, res) => {
    const { email, password } = req.body || {};

    if (typeof email !== "string" || typeof password !== "string") {
        return res.status(400).json({
            error: "Informe e-mail e senha."
        });
    }

    const query = `
        SELECT id, name, email
        FROM lab_accounts
        WHERE email = '${email}'
        AND password = '${password}'
    `;

    try {
        const account = sqlDatabase.prepare(query).get();

        if (!account) {
            return res.status(401).json({
                error: "Credenciais inválidas."
            });
        }

        res.json({
            vulnerability: "SQL Injection",
            message: "Login demonstrativo realizado.",
            profile: account
        });
    } catch (error) {
        res.status(400).json({
            error: "Erro ao processar consulta SQL."
        });
    }
});

// SQL INJECTION corrigida: consulta parametrizada.
app.post("/lab/sqli-fixed/login", (req, res) => {
    const { email, password } = req.body || {};

    if (typeof email !== "string" || typeof password !== "string") {
        return res.status(400).json({
            error: "Informe e-mail e senha."
        });
    }

    const query = sqlDatabase.prepare(`
        SELECT id, name, email
        FROM lab_accounts
        WHERE email = ? AND password = ?
    `);

    const account = query.get(email, password);

    if (!account) {
        return res.status(401).json({
            error: "Credenciais inválidas."
        });
    }

    res.json({
        message: "Login realizado com consulta parametrizada.",
        profile: account
    });
});

if (require.main === module) {
    app.listen(PORT, HOST, () => {
        console.log(`FAROL Security Lab rodando em http://${HOST}:${PORT}`);
    });
}

module.exports = app;
