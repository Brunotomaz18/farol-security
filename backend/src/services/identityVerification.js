const fs = require("node:fs");
const path = require("node:path");
const db = require("./database");
const { verifySignature } = require("./signatures");

const publicKeyPath = fs.existsSync("/etc/secrets/public.pem") ? "/etc/secrets/public.pem" : path.join(__dirname, "../../secrets/public.pem");

function verifyIdentity(domain) {
    if (typeof domain !== "string" || !domain.trim()) {
        return {
            status: "unverified",
            message: "Informe um domínio válido."
        };
    }

    const normalizedDomain = domain.trim().toLowerCase().replace(/\.$/, "");

    const validDomain =
        /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*$/;

    if (!validDomain.test(normalizedDomain)) {
        return {
            status: "unverified",
            message: "O domínio informado é inválido."
        };
    }

    const identity = db.prepare(`
        SELECT id, name, domain, status
        FROM identities
        WHERE domain = ?
    `).get(normalizedDomain);

    if (!identity) {
        return {
            status: "unrecognized",
            domain: normalizedDomain,
            message: "Esta identidade não possui registro na autoridade de demonstração do FAROL.",
            explanation: "A ausência de registro não significa que o endereço seja fraudulento."
        };
    }

    if (identity.status !== "active") {
        return {
            status: "unverified",
            domain: normalizedDomain,
            message: "O registro desta identidade não está ativo."
        };
    }

    if (!fs.existsSync(publicKeyPath)) {
        return {
            status: "unverified",
            domain: normalizedDomain,
            message: "A chave pública confiável da autoridade não está disponível."
        };
    }

    const signatureRecord = db.prepare(`
        SELECT signature, algorithm
        FROM identity_signatures
        WHERE identity_id = ?
        ORDER BY id DESC
        LIMIT 1
    `).get(identity.id);

    if (!signatureRecord || signatureRecord.algorithm !== "Ed25519") {
        return {
            status: "unverified",
            domain: normalizedDomain,
            message: "Não existe uma assinatura digital válida disponível para este registro."
        };
    }

    const publicKey = fs.readFileSync(publicKeyPath, "utf8");

    const identityData = {
        name: identity.name,
        domain: identity.domain
    };

    const validSignature = verifySignature(
        identityData,
        signatureRecord.signature,
        publicKey
    );

    if (!validSignature) {
        return {
            status: "unverified",
            domain: normalizedDomain,
            message: "A assinatura digital não confere com os dados cadastrados.",
            explanation: "Os dados podem ter sido alterados ou a assinatura pode estar inválida."
        };
    }

    return {
        status: "recognized",
        identity: {
            name: identity.name,
            domain: identity.domain
        },
        signature: {
            valid: true,
            algorithm: "Ed25519"
        },
        authority: "FAROL Demo Authority",
        message: "Identidade reconhecida e assinatura digital válida."
    };
}

module.exports = {
    verifyIdentity
};

