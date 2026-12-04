const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const app = require("./server");

// TESTES XSS

test("XSS: versão vulnerável reflete HTML sem escapar", async () => {
    const response = await request(app)
        .get("/lab/xss")
        .query({ name: "<script>alert(1)</script>" });

    assert.equal(response.status, 200);
    assert.match(response.text, /<script>alert\(1\)<\/script>/);
});

test("XSS: versão corrigida escapa tags HTML", async () => {
    const response = await request(app)
        .get("/lab/xss-fixed")
        .query({ name: "<script>alert(1)</script>" });

    assert.equal(response.status, 200);
    assert.match(response.text, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.doesNotMatch(response.text, /<script>alert\(1\)<\/script>/);
});

test("XSS: versão corrigida preserva texto comum", async () => {
    const response = await request(app)
        .get("/lab/xss-fixed")
        .query({ name: "Bruno" });

    assert.equal(response.status, 200);
    assert.match(response.text, /Olá, Bruno!/);
});

// TESTES IDOR

test("IDOR: versão vulnerável permite consultar documento de outro usuário", async () => {
    const response = await request(app)
        .get("/lab/idor/1002");

    assert.equal(response.status, 200);
    assert.equal(response.body.document.owner, "user-2");
});

test("IDOR: versão corrigida bloqueia acesso de outro usuário", async () => {
    const response = await request(app)
        .get("/lab/idor-fixed/1002")
        .set("x-user-id", "user-1");

    assert.equal(response.status, 403);
    assert.match(response.body.error, /Acesso negado/);
});

test("IDOR: versão corrigida permite acesso ao próprio documento", async () => {
    const response = await request(app)
        .get("/lab/idor-fixed/1001")
        .set("x-user-id", "user-1");

    assert.equal(response.status, 200);
    assert.equal(response.body.document.owner, "user-1");
});

test("IDOR: versão corrigida exige identificação do usuário", async () => {
    const response = await request(app)
        .get("/lab/idor-fixed/1001");

    assert.equal(response.status, 401);
});

// TESTES BROKEN AUTHENTICATION

test("AUTH: versão vulnerável aceita sessão previsível de outro usuário", async () => {
    const response = await request(app)
        .get("/lab/auth-vulnerable/profile")
        .query({ token: "session-user-2" });

    assert.equal(response.status, 200);
    assert.equal(response.body.profile.id, "user-2");
});

test("AUTH: versão corrigida autentica com credenciais válidas", async () => {
    const login = await request(app)
        .post("/lab/auth-fixed/login")
        .send({
            email: "alice@farol.local",
            password: "alice-demo-123"
        });

    assert.equal(login.status, 200);
    assert.equal(typeof login.body.token, "string");
    assert.equal(login.body.token.length, 64);

    const profile = await request(app)
        .get("/lab/auth-fixed/profile")
        .set("Authorization", `Bearer ${login.body.token}`);

    assert.equal(profile.status, 200);
    assert.equal(profile.body.profile.id, "user-1");
});

test("AUTH: versão corrigida rejeita credenciais incorretas", async () => {
    const response = await request(app)
        .post("/lab/auth-fixed/login")
        .send({
            email: "alice@farol.local",
            password: "senha-incorreta"
        });

    assert.equal(response.status, 401);
});

test("AUTH: versão corrigida bloqueia acesso sem token", async () => {
    const response = await request(app)
        .get("/lab/auth-fixed/profile");

    assert.equal(response.status, 401);
});

test("AUTH: versão corrigida invalida a sessão após logout", async () => {
    const login = await request(app)
        .post("/lab/auth-fixed/login")
        .send({
            email: "bob@farol.local",
            password: "bob-demo-123"
        });

    assert.equal(login.status, 200);

    const token = login.body.token;

    const logout = await request(app)
        .post("/lab/auth-fixed/logout")
        .set("Authorization", `Bearer ${token}`);

    assert.equal(logout.status, 200);

    const profile = await request(app)
        .get("/lab/auth-fixed/profile")
        .set("Authorization", `Bearer ${token}`);

    assert.equal(profile.status, 401);
});

// TESTES SQL INJECTION

test("SQLi: versão vulnerável permite contornar o login por injeção SQL", async () => {
    const response = await request(app)
        .post("/lab/sqli-vulnerable/login")
        .send({
            email: "nao-existe@farol.local",
            password: "' OR 1=1 -- "
        });

    assert.equal(response.status, 200);
    assert.equal(response.body.vulnerability, "SQL Injection");
    assert.equal(response.body.profile.name, "Alice");
});

test("SQLi: versão corrigida rejeita tentativa de injeção", async () => {
    const response = await request(app)
        .post("/lab/sqli-fixed/login")
        .send({
            email: "nao-existe@farol.local",
            password: "' OR 1=1 -- "
        });

    assert.equal(response.status, 401);
});

test("SQLi: versão corrigida permite login com credenciais válidas", async () => {
    const response = await request(app)
        .post("/lab/sqli-fixed/login")
        .send({
            email: "alice@farol.local",
            password: "alice-demo-123"
        });

    assert.equal(response.status, 200);
    assert.equal(response.body.profile.name, "Alice");
});

test("SQLi: versão corrigida rejeita credenciais incorretas", async () => {
    const response = await request(app)
        .post("/lab/sqli-fixed/login")
        .send({
            email: "alice@farol.local",
            password: "senha-incorreta"
        });

    assert.equal(response.status, 401);
});


