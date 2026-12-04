const net = require("node:net");
const { domainToUnicode } = require("node:url");

const knownBrands = [
    { name: "PayPal", domain: "paypal.com" },
    { name: "Google", domain: "google.com" },
    { name: "Microsoft", domain: "microsoft.com" },
    { name: "Apple", domain: "apple.com" },
    { name: "Amazon", domain: "amazon.com" },
    { name: "Facebook", domain: "facebook.com" },
    { name: "Instagram", domain: "instagram.com" },
    { name: "WhatsApp", domain: "whatsapp.com" },
    { name: "Binance", domain: "binance.com" },
    { name: "MetaMask", domain: "metamask.io" },
    { name: "Nubank", domain: "nubank.com.br" },
    { name: "Itaú", domain: "itau.com.br" },
    { name: "Caixa", domain: "caixa.gov.br" }
];

function normalizeLookalikes(value) {
    const replacements = {
        "а": "a",
        "е": "e",
        "о": "o",
        "р": "p",
        "с": "c",
        "х": "x",
        "і": "i",
        "ј": "j",
        "у": "y",
        "к": "k",
        "м": "m",
        "т": "t",
        "в": "b",
        "н": "h",
        "ѕ": "s",
        "0": "o",
        "1": "l",
        "3": "e",
        "4": "a",
        "5": "s",
        "7": "t"
    };

    return [...value.toLowerCase()]
        .map(character => replacements[character] || character)
        .join("");
}

function levenshteinDistance(first, second) {
    const matrix = Array.from(
        { length: first.length + 1 },
        () => Array(second.length + 1).fill(0)
    );

    for (let i = 0; i <= first.length; i++) {
        matrix[i][0] = i;
    }

    for (let j = 0; j <= second.length; j++) {
        matrix[0][j] = j;
    }

    for (let i = 1; i <= first.length; i++) {
        for (let j = 1; j <= second.length; j++) {
            const cost = first[i - 1] === second[j - 1] ? 0 : 1;

            matrix[i][j] = Math.min(
                matrix[i - 1][j] + 1,
                matrix[i][j - 1] + 1,
                matrix[i - 1][j - 1] + cost
            );
        }
    }

    return matrix[first.length][second.length];
}

function detectBrandImitation(hostname) {
    let unicodeHostname;

    try {
        unicodeHostname = domainToUnicode(hostname) || hostname;
    } catch {
        unicodeHostname = hostname;
    }

    const rawLabels = unicodeHostname.toLowerCase().split(".");
    const normalizedLabels = rawLabels.map(normalizeLookalikes);

    for (const brand of knownBrands) {
        const officialDomain = brand.domain.toLowerCase();
        const officialLabel = officialDomain.split(".")[0];

        if (
            hostname === officialDomain ||
            hostname.endsWith(`.${officialDomain}`)
        ) {
            continue;
        }

        for (let index = 0; index < rawLabels.length; index++) {
            const rawLabel = rawLabels[index];
            const normalizedLabel = normalizedLabels[index];
            const compactLabel = normalizedLabel.replace(/-/g, "");

            if (rawLabel === officialLabel) {
                return {
                    brand,
                    type: "brand_in_domain"
                };
            }

            if (
                compactLabel === officialLabel &&
                rawLabel !== officialLabel
            ) {
                return {
                    brand,
                    type: "similar_spelling"
                };
            }

            if (
                compactLabel.startsWith(`${officialLabel}secure`) ||
                compactLabel.startsWith(`${officialLabel}login`) ||
                compactLabel.startsWith(`${officialLabel}support`) ||
                compactLabel.startsWith(`${officialLabel}verify`) ||
                compactLabel.startsWith(`${officialLabel}account`)
            ) {
                return {
                    brand,
                    type: "brand_keyword"
                };
            }

            if (compactLabel.length < 5) {
                continue;
            }

            const distance = levenshteinDistance(
                compactLabel,
                officialLabel
            );

            const allowedDistance = officialLabel.length >= 8 ? 2 : 1;

            if (
                distance > 0 &&
                distance <= allowedDistance
            ) {
                return {
                    brand,
                    type: "similar_spelling"
                };
            }
        }
    }

    return null;
}

function analyzePathAndQuery(parsedUrl, addSignal) {
    const suspiciousPathWords = [
        "login",
        "signin",
        "verify",
        "verification",
        "wallet",
        "claim",
        "bonus",
        "password",
        "reset",
        "secure",
        "account",
        "payment",
        "authenticate"
    ];

    let decodedPath = parsedUrl.pathname;

    try {
        decodedPath = decodeURIComponent(decodedPath);
    } catch {
        // Mantém o caminho original se a codificação for inválida.
    }

    const pathSegments = decodedPath
        .toLowerCase()
        .split("/")
        .filter(Boolean);

    const detectedPathWords = suspiciousPathWords.filter(word =>
        pathSegments.some(segment => segment.includes(word))
    );

    if (detectedPathWords.length > 0) {
        addSignal(
            "sensitive_path",
            "Caminho associado a ações sensíveis",
            `O caminho da URL contém termos como ${detectedPathWords.join(", ")}. Esses termos aparecem em páginas de autenticação, pagamentos e carteiras, mas também são utilizados por serviços legítimos.`,
            5,
            "low"
        );
    }

    const redirectParameters = [
        "redirect",
        "redirect_url",
        "redirect_uri",
        "return",
        "returnurl",
        "return_url",
        "continue",
        "next",
        "url",
        "dest",
        "destination",
        "callback",
        "target"
    ];

    const redirectEntries = [];

    for (const [key, value] of parsedUrl.searchParams.entries()) {
        if (redirectParameters.includes(key.toLowerCase())) {
            redirectEntries.push({
                key,
                value
            });
        }
    }

    if (redirectEntries.length === 0) {
        return;
    }

    const externalDestinations = [];

    for (const entry of redirectEntries) {
        if (!entry.value || entry.value.length > 2048) {
            continue;
        }

        try {
            let destination;

            if (/^[a-z][a-z0-9+.-]*:\/\//i.test(entry.value)) {
                destination = new URL(entry.value);
            } else if (entry.value.startsWith("//")) {
                destination = new URL(
                    `${parsedUrl.protocol}${entry.value}`
                );
            } else if (/^[a-z0-9.-]+\.[a-z]{2,}(?::\d+)?(?:\/|$)/i.test(entry.value)) {
                destination = new URL(`https://${entry.value}`);
            } else {
                destination = new URL(entry.value, parsedUrl.origin);
            }

            if (
                !["http:", "https:"].includes(destination.protocol) ||
                destination.username ||
                destination.password
            ) {
                continue;
            }

            if (
                destination.hostname.toLowerCase() !==
                parsedUrl.hostname.toLowerCase()
            ) {
                externalDestinations.push({
                    hostname: destination.hostname,
                    parameter: entry.key
                });
            }
        } catch {
            // Destinos que não podem ser interpretados não são seguidos.
        }
    }

    if (externalDestinations.length > 0) {
        const destinations = [
            ...new Set(externalDestinations.map(item => item.hostname))
        ];

        addSignal(
            "external_redirect",
            "Redirecionamento para domínio externo",
            `A URL contém parâmetros de redirecionamento que apontam para outro domínio: ${destinations.join(", ")}. Confira o destino antes de prosseguir. O FAROL apenas analisou o endereço informado e não acessou esses destinos.`,
            20,
            "medium"
        );
    } else {
        addSignal(
            "redirect_parameter",
            "Parâmetro de redirecionamento identificado",
            "A URL utiliza um parâmetro que pode controlar o destino de navegação. Não foi identificado um domínio externo nesse parâmetro, mas vale conferir seu conteúdo.",
            0,
            "info"
        );
    }
}

function analyzeUrl(parsedUrl) {
    const hostname = parsedUrl.hostname
        .toLowerCase()
        .replace(/^\[|\]$/g, "")
        .replace(/\.$/, "");

    let score = 0;
    const signals = [];

    function addSignal(code, title, description, points, severity) {
        score += points;

        signals.push({
            code,
            title,
            description,
            severity
        });
    }

    if (net.isIP(hostname)) {
        addSignal(
            "ip_address",
            "Endereço baseado em IP",
            "O endereço utiliza um IP diretamente em vez de um nome de domínio. Isso merece atenção, embora também possa ocorrer em serviços legítimos.",
            35,
            "high"
        );
    }

    if (hostname.split(".").some(label => label.startsWith("xn--"))) {
        addSignal(
            "punycode",
            "Domínio com codificação internacional",
            "O endereço contém caracteres representados em Punycode. Essa técnica é legítima, mas pode ser utilizada para imitar visualmente outros domínios.",
            30,
            "high"
        );
    }

    const brandMatch = detectBrandImitation(hostname);

    if (brandMatch) {
        const { brand, type } = brandMatch;

        if (type === "similar_spelling") {
            addSignal(
                "brand_lookalike",
                "Possível imitação de marca conhecida",
                `O domínio apresenta uma grafia semelhante à marca ${brand.name}. O endereço oficial de referência é ${brand.domain}. Isso pode indicar uma tentativa de imitação, mas não comprova fraude.`,
                35,
                "high"
            );
        } else if (type === "brand_in_domain") {
            addSignal(
                "brand_in_unofficial_domain",
                "Nome de marca em domínio não oficial",
                `O endereço contém o nome ${brand.name}, mas não corresponde ao domínio oficial de referência ${brand.domain}. Verifique a origem antes de prosseguir.`,
                25,
                "medium"
            );
        } else {
            addSignal(
                "brand_keyword_imitation",
                "Possível domínio de imitação",
                `O endereço combina o nome ${brand.name} com termos associados a login, segurança ou suporte, sem utilizar o domínio oficial ${brand.domain}.`,
                30,
                "high"
            );
        }
    }

    if (hostname.length > 100) {
        addSignal(
            "very_long_hostname",
            "Domínio muito extenso",
            "O nome do domínio possui mais de 100 caracteres, característica que pode dificultar a identificação do endereço real.",
            20,
            "medium"
        );
    } else if (hostname.length > 50) {
        addSignal(
            "long_hostname",
            "Domínio extenso",
            "O nome do domínio possui mais de 50 caracteres. Endereços muito extensos podem dificultar a identificação do domínio verdadeiro.",
            10,
            "low"
        );
    }

    const labels = hostname.split(".");
    const subdomainCount = Math.max(0, labels.length - 2);

    if (subdomainCount >= 5) {
        addSignal(
            "many_subdomains",
            "Quantidade elevada de subdomínios",
            "O endereço possui cinco ou mais níveis de subdomínio. Isso pode dificultar a identificação do domínio principal.",
            25,
            "high"
        );
    } else if (subdomainCount >= 3) {
        addSignal(
            "multiple_subdomains",
            "Múltiplos subdomínios",
            "O endereço possui vários níveis de subdomínio. Verifique cuidadosamente qual é o domínio principal.",
            15,
            "medium"
        );
    }

    if (!net.isIP(hostname) && labels.some(label => /^\d+$/.test(label))) {
        addSignal(
            "numeric_label",
            "Componente numérico no domínio",
            "Uma parte do nome do domínio é composta apenas por números. Isso não comprova fraude, mas merece conferência.",
            15,
            "medium"
        );
    }

    const hyphenCount = (hostname.match(/-/g) || []).length;

    if (hyphenCount >= 3) {
        addSignal(
            "multiple_hyphens",
            "Uso repetido de hífens",
            "O domínio utiliza três ou mais hífens, característica que pode aparecer em endereços criados para imitar outros nomes.",
            10,
            "low"
        );
    }

    const actionWords = [
        "login",
        "verify",
        "verification",
        "secure",
        "account",
        "wallet",
        "support",
        "update",
        "bonus",
        "claim",
        "auth",
        "payment",
        "password"
    ];

    const hasActionWord = labels.some(label =>
        actionWords.some(word => label.includes(word))
    );

    if (hasActionWord) {
        addSignal(
            "action_keyword",
            "Palavra associada a ações sensíveis",
            "O domínio contém termos frequentemente utilizados em páginas de login, verificação de contas, carteiras ou pagamentos. Esses termos também podem aparecer em serviços legítimos.",
            8,
            "low"
        );
    }

    if (parsedUrl.port) {
        addSignal(
            "unusual_port",
            "Porta não padrão",
            "O endereço utiliza uma porta diferente das portas padrão de HTTP e HTTPS. Confirme se esse serviço é esperado.",
            10,
            "low"
        );
    }

    analyzePathAndQuery(parsedUrl, addSignal);

    const reservedDomains = [
        "example",
        "test",
        "invalid",
        "localhost"
    ];

    const isReservedDomain =
        reservedDomains.includes(hostname) ||
        reservedDomains.some(domain => hostname.endsWith(`.${domain}`));

    if (isReservedDomain) {
        signals.push({
            code: "reserved_domain",
            title: "Domínio reservado para demonstração",
            description: "Este endereço utiliza um domínio reservado para testes ou documentação. Ele não deve ser tratado como um domínio público real.",
            severity: "info"
        });
    }

    score = Math.min(score, 100);

    let riskLevel;
    let riskLabel;

    if (score >= 35) {
        riskLevel = "high";
        riskLabel = "Risco elevado";
    } else if (score >= 20) {
        riskLevel = "attention";
        riskLabel = "Atenção recomendada";
    } else {
        riskLevel = "low";
        riskLabel = "Poucos sinais suspeitos";
    }

    if (signals.length === 0) {
        signals.push({
            code: "no_obvious_signals",
            title: "Nenhum sinal técnico identificado",
            description: "As verificações básicas não identificaram características suspeitas. Isso não garante que o endereço seja seguro.",
            severity: "info"
        });
    }

    return {
        risk_level: riskLevel,
        risk_label: riskLabel,
        risk_score: score,
        signals
    };
}

module.exports = {
    analyzeUrl
};
