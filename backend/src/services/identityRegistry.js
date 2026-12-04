const fs = require("node:fs");
const path = require("node:path");
const db = require("./database");
const { signData } = require("./signatures");

const privateKeyPath = fs.existsSync("/etc/secrets/private.pem") ? "/etc/secrets/private.pem" : path.join(__dirname, "../../secrets/private.pem");
const publicKeyPath = fs.existsSync("/etc/secrets/public.pem") ? "/etc/secrets/public.pem" : path.join(__dirname, "../../secrets/public.pem");

function loadPrivateKey() {
    if (!fs.existsSync(privateKeyPath)) {
        throw new Error("Chave privada da autoridade não encontrada.");
    }

    return fs.readFileSync(privateKeyPath, "utf8");
}

function registerIdentity({ name, domain }) {
    if (
        typeof name !== "string" ||
        typeof domain !== "string" ||
        !name.trim() ||
        !domain.trim()
    ) {
        throw new Error("Nome e domínio são obrigatórios.");
    }

    const normalizedName = name.trim();
    const normalizedDomain = domain.trim().toLowerCase();

    if (
        normalizedName.length > 120 ||
        normalizedDomain.length > 253
    ) {
        throw new Error("Nome ou domínio excede o tamanho permitido.");
    }

    const validDomain =
        /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*$/;

    if (!validDomain.test(normalizedDomain)) {
        throw new Error("Domínio inválido.");
    }

    if (!fs.existsSync(publicKeyPath)) {
        throw new Error("Chave pública da autoridade não encontrada.");
    }

    const identityData = {
        name: normalizedName,
        domain: normalizedDomain
    };

    const privateKey = loadPrivateKey();
    const publicKey = fs.readFileSync(publicKeyPath, "utf8");
    const signature = signData(identityData, privateKey);

    db.exec("BEGIN IMMEDIATE");

    try {
        const result = db.prepare(`
            INSERT INTO identities (name, domain, public_key)
            VALUES (?, ?, ?)
        `).run(
            normalizedName,
            normalizedDomain,
            publicKey
        );

        const identityId = Number(result.lastInsertRowid);

        db.prepare(`
            INSERT INTO identity_signatures (identity_id, signature)
            VALUES (?, ?)
        `).run(
            identityId,
            signature
        );

        db.exec("COMMIT");

        return {
            id: identityId,
            name: normalizedName,
            domain: normalizedDomain,
            status: "active",
            signature_algorithm: "Ed25519",
            signature
        };
    } catch (error) {
        try {
            db.exec("ROLLBACK");
        } catch {
            // Preserva o erro original.
        }

        throw error;
    }
}

module.exports = {
    registerIdentity
};

