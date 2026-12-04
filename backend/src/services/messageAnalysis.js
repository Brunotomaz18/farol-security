const { analyzeUrl } = require("./urlRiskAnalysis");

function containsAny(text, patterns) {
    return patterns.some(pattern => pattern.test(text));
}

function extractUrls(message) {
    const matches = message.match(/https?:\/\/[^\s<>"']+/gi) || [];

    return [...new Set(
        matches
            .map(value => value.replace(/[.,;:!?)}\]]+$/g, ""))
            .filter(Boolean)
    )].slice(0, 10);
}

function analyzeMessage(message) {
    if (typeof message !== "string" || !message.trim()) {
        throw new Error("Informe uma mensagem para análise.");
    }

    if (message.length > 5000) {
        throw new Error("A mensagem excede o limite de 5000 caracteres.");
    }

    const normalizedMessage = message.toLowerCase();
    const signals = [];

    let textScore = 0;

    function addSignal(code, title, description, points, severity) {
        textScore += points;

        signals.push({
            code,
            title,
            description,
            severity,
            points
        });
    }

    const urgencyPatterns = [
        /\burgente\b/i,
        /\bimediatamente\b/i,
        /\bagora mesmo\b/i,
        /\bultimas? horas?\b/i,
        /\bexpira(?:r|ndo)? hoje\b/i,
        /\bconta (?:sera|será) bloqueada\b/i,
        /\bconta suspensa\b/i,
        /\bevitar bloqueio\b/i,
        /\bacao imediata\b/i,
        /\b24 horas\b/i
    ];

    if (containsAny(normalizedMessage, urgencyPatterns)) {
        addSignal(
            "message_urgency",
            "Pressão para agir rapidamente",
            "A mensagem utiliza expressões de urgência ou ameaça de bloqueio para incentivar uma ação rápida. Essa estratégia pode ser utilizada em tentativas de golpe.",
            15,
            "medium"
        );
    }

    const credentialPatterns = [
        /\bsenha\b/i,
        /\bpassword\b/i,
        /\btoken\b/i,
        /\bcodigo(?:\s+de)?\s+(?:seguranca|verificacao|sms)\b/i,
        /\bcodigo enviado por sms\b/i,
        /\bfrase(?:\s+de)? recuperacao\b/i,
        /\bseed phrase\b/i,
        /\bchave privada\b/i,
        /\bpalavra[s]?\s+de\s+recuperacao\b/i
    ];

    if (containsAny(normalizedMessage, credentialPatterns)) {
        addSignal(
            "credential_request",
            "Possível solicitação de credenciais",
            "A mensagem menciona senhas, códigos de autenticação, tokens ou informações que podem dar acesso a contas e carteiras. Nunca compartilhe esses dados por mensagens ou links recebidos.",
            35,
            "high"
        );
    }

    const financialPatterns = [
        /\bpix\b/i,
        /\btransferencia\b/i,
        /\bpagamento\b/i,
        /\btaxa de liberacao\b/i,
        /\btaxa de liberação\b/i,
        /\bdeposito\b/i,
        /\binvestimento\b/i,
        /\brendimento garantido\b/i,
        /\benviar dinheiro\b/i,
        /\brealizar pagamento\b/i
    ];

    if (containsAny(normalizedMessage, financialPatterns)) {
        addSignal(
            "financial_request",
            "Solicitação ou promessa financeira",
            "A mensagem menciona pagamentos, transferências, depósitos ou investimentos. Verifique cuidadosamente a origem e a finalidade antes de movimentar dinheiro.",
            20,
            "medium"
        );
    }

    const prizePatterns = [
        /\bvoce ganhou\b/i,
        /\bvoce foi selecionado\b/i,
        /\bpremio\b/i,
        /\bbonus\b/i,
        /\brecompensa\b/i,
        /\bsorteio\b/i,
        /\bsaque liberado\b/i,
        /\bcashback\b/i,
        /\bganho garantido\b/i
    ];

    if (containsAny(normalizedMessage, prizePatterns)) {
        addSignal(
            "prize_promise",
            "Promessa de prêmio ou benefício",
            "A mensagem apresenta uma promessa de prêmio, bônus ou benefício. Confirme a campanha diretamente nos canais oficiais da organização.",
            15,
            "medium"
        );
    }

    const extractedUrls = extractUrls(message);

    const analyzedLinks = extractedUrls.map(value => {
        try {
            const parsedUrl = new URL(value);

            if (
                !["http:", "https:"].includes(parsedUrl.protocol) ||
                parsedUrl.username ||
                parsedUrl.password
            ) {
                return {
                    url: value,
                    status: "invalid",
                    message: "O endereço não pôde ser analisado com segurança."
                };
            }

            const risk = analyzeUrl(parsedUrl);

            return {
                url: value,
                hostname: parsedUrl.hostname,
                status: "analyzed",
                risk
            };
        } catch {
            return {
                url: value,
                status: "invalid",
                message: "Não foi possível interpretar este endereço."
            };
        }
    });

    const highestLinkScore = analyzedLinks.reduce((highest, link) => {
        if (link.status !== "analyzed") {
            return highest;
        }

        return Math.max(highest, link.risk.risk_score);
    }, 0);

    const linkContribution = Math.round(highestLinkScore * 0.5);

    const finalScore = Math.min(
        100,
        textScore + linkContribution
    );

    let riskLevel;
    let riskLabel;

    if (finalScore >= 35) {
        riskLevel = "high";
        riskLabel = "Risco elevado";
    } else if (finalScore >= 20) {
        riskLevel = "attention";
        riskLabel = "Atenção recomendada";
    } else {
        riskLevel = "low";
        riskLabel = "Poucos sinais suspeitos";
    }

    if (analyzedLinks.length > 0) {
        signals.push({
            code: "message_links_found",
            title: "Links encontrados na mensagem",
            description: `${analyzedLinks.length} endereço(s) foram extraídos e analisados individualmente. O FAROL não abriu os links nem acessou os sites.`,
            severity: "info",
            points: 0
        });
    }

    if (signals.length === 0) {
        signals.push({
            code: "no_message_signals",
            title: "Nenhum sinal suspeito identificado",
            description: "As verificações realizadas não encontraram os padrões analisados. Isso não garante que a mensagem seja legítima ou segura.",
            severity: "info",
            points: 0
        });
    }

    return {
        risk: {
            risk_level: riskLevel,
            risk_label: riskLabel,
            risk_score: finalScore,
            text_score: textScore,
            link_contribution: linkContribution,
            signals
        },
        links: analyzedLinks,
        analysis: {
            message_length: message.length,
            links_found: analyzedLinks.length,
            links_analyzed: analyzedLinks.filter(
                link => link.status === "analyzed"
            ).length
        },
        next_step:
            finalScore >= 35
                ? "Não compartilhe dados, não realize pagamentos e confirme a mensagem por um canal oficial independente."
                : finalScore >= 20
                    ? "Tenha cautela. Verifique a origem da mensagem e os endereços apresentados antes de tomar qualquer decisão."
                    : "Nenhum sinal relevante foi identificado nas verificações realizadas. Ainda assim, confirme a origem da mensagem antes de confiar."
    };
}

module.exports = {
    analyzeMessage
};
