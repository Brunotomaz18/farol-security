const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
require("dotenv").config();

const { verifyIdentity } = require("./services/identityVerification");
const { analyzeUrl } = require("./services/urlRiskAnalysis");
const { analyzeMessage } = require("./services/messageAnalysis");
const { analyzeTransaction } = require("./services/web3Analysis");
const db = require("./services/database");
const { registerIdentity } = require("./services/identityRegistry");

const app = express();

app.use(helmet());

app.use(cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173"
}));

app.use(express.json({ limit: "20kb" }));

app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "online",
        message: "API funcionando corretamente",
        project: "FAROL"
    });
});

const verifyLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        status: "rate_limited",
        message: "Muitas tentativas. Aguarde antes de tentar novamente."
    }
});

const messageLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        status: "rate_limited",
        message: "Muitas análises. Aguarde antes de tentar novamente."
    }
});

const web3Limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        status: "rate_limited",
        message: "Muitas análises de transações. Aguarde antes de tentar novamente."
    }
});

app.post("/api/verify", verifyLimiter, (req, res) => {
    const { value } = req.body || {};

    if (typeof value !== "string" || !value.trim()) {
        return res.status(400).json({
            status: "invalid_input",
            message: "Informe um endereço para verificar."
        });
    }

    if (value.length > 2048) {
        return res.status(400).json({
            status: "invalid_input",
            message: "O endereço excede o tamanho permitido."
        });
    }

    let parsedUrl;

    try {
        parsedUrl = new URL(value.trim());
    } catch {
        return res.status(400).json({
            status: "invalid_input",
            message: "Informe um endereço completo, incluindo https://."
        });
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        return res.status(400).json({
            status: "invalid_input",
            message: "Somente endereços HTTP ou HTTPS podem ser analisados."
        });
    }

    if (parsedUrl.username || parsedUrl.password) {
        return res.status(400).json({
            status: "invalid_input",
            message: "Endereços com credenciais embutidas não são aceitos."
        });
    }

    try {
        const identity = verifyIdentity(parsedUrl.hostname);
        const risk = analyzeUrl(parsedUrl);

        return res.status(200).json({
            status: identity.status,
            identity: identity.identity || null,
            signature: identity.signature || null,
            authority: identity.authority || null,
            message: identity.message,
            explanation: identity.explanation || null,

            input: {
                type: "url",
                hostname: parsedUrl.hostname
            },

            risk,

            next_step:
                identity.status === "recognized" && risk.risk_level === "low"
                    ? "A identidade foi reconhecida e poucos sinais técnicos suspeitos foram encontrados. Ainda assim, confira o conteúdo e o contexto antes de prosseguir."
                    : "Tenha cautela. Confira os sinais apresentados e confirme a identidade por um canal oficial independente antes de prosseguir."
        });
    } catch (error) {
        console.error("Erro durante a verificacao:", error.message);

        return res.status(500).json({
            status: "unverified",
            message: "Nao foi possivel concluir a verificacao neste momento.",
            explanation: "O servico encontrou uma falha interna. Isso nao significa que o endereco seja fraudulento."
        });
    }
});

app.post("/api/analyze-message", messageLimiter, (req, res) => {
    const { message } = req.body || {};

    if (typeof message !== "string" || !message.trim()) {
        return res.status(400).json({
            status: "invalid_input",
            message: "Informe uma mensagem para análise."
        });
    }

    if (message.length > 5000) {
        return res.status(400).json({
            status: "invalid_input",
            message: "A mensagem excede o limite de 5000 caracteres."
        });
    }

    try {
        const result = analyzeMessage(message);

        return res.status(200).json({
            status: "analyzed",
            input: {
                type: "message"
            },
            ...result
        });
    } catch (error) {
        console.error("Erro durante a análise da mensagem:", error.message);

        return res.status(500).json({
            status: "analysis_error",
            message: "Não foi possível analisar a mensagem neste momento."
        });
    }
});

app.post("/api/analyze-transaction", web3Limiter, (req, res) => {
    const { to, data, value = "0", network } = req.body || {};

    if (typeof to !== "string" || !to.trim()) {
        return res.status(400).json({
            status: "invalid_input",
            message: "Informe o endereço do contrato ou destinatário."
        });
    }

    if (typeof data !== "string" || !data.trim()) {
        return res.status(400).json({
            status: "invalid_input",
            message: "Informe os dados da transação."
        });
    }

    if (data.length > 10000) {
        return res.status(400).json({
            status: "invalid_input",
            message: "Os dados da transação excedem o tamanho permitido."
        });
    }

    if (typeof value !== "string" || !/^\d+$/.test(value)) {
        return res.status(400).json({
            status: "invalid_input",
            message: "O valor da transação deve ser informado como uma string numérica não negativa."
        });
    }

    if (
        network !== undefined &&
        (typeof network !== "string" || network.length > 100)
    ) {
        return res.status(400).json({
            status: "invalid_input",
            message: "O nome da rede informado é inválido."
        });
    }

    try {
        const result = analyzeTransaction({
            to: to.trim(),
            data: data.trim(),
            value,
            network: network || "Não informada"
        });

        return res.status(200).json(result);
    } catch (error) {
        console.error("Erro durante a análise da transação:", error.message);

        return res.status(400).json({
            status: "analysis_error",
            message: "Não foi possível analisar os dados da transação.",
            explanation: error.message
        });
    }
});

function ensureDemoIdentity() {
    const existing = db.prepare("SELECT id FROM identities WHERE domain = ?").get("empresa.example");
    if (!existing) {
        registerIdentity({ name: "Empresa Demonstração", domain: "empresa.example" });
        console.log("Identidade de demonstração empresa.example registrada.");
    }
}
try {
    ensureDemoIdentity();
} catch (error) {
    console.error("Não foi possível registrar a identidade de demonstração:", error.message);
}

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Servidor iniciado em http://localhost:${PORT}`);
});

