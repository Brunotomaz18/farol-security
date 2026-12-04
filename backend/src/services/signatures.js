const crypto = require("node:crypto");

function generateKeyPair() {
    return crypto.generateKeyPairSync("ed25519");
}

function signData(data, privateKey) {
    const content = Buffer.from(JSON.stringify(data), "utf8");

    return crypto.sign(null, content, privateKey).toString("base64");
}

function verifySignature(data, signature, publicKey) {
    try {
        const content = Buffer.from(JSON.stringify(data), "utf8");
        const signatureBuffer = Buffer.from(signature, "base64");

        return crypto.verify(
            null,
            content,
            publicKey,
            signatureBuffer
        );
    } catch {
        return false;
    }
}

module.exports = {
    generateKeyPair,
    signData,
    verifySignature
};
