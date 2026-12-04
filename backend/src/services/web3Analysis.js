const { Interface, formatUnits, isAddress } = require("ethers");

const ERC20_INTERFACE = new Interface([
    "function approve(address spender, uint256 amount)",
    "function transfer(address to, uint256 amount)",
    "function transferFrom(address from, address to, uint256 amount)",
    "function permit(address owner, address spender, uint256 value, uint256 deadline, uint8 v, bytes32 r, bytes32 s)"
]);

const ERC721_INTERFACE = new Interface([
    "function setApprovalForAll(address operator, bool approved)"
]);

const MAX_UINT256 = (1n << 256n) - 1n;

function createSignal(code, title, description, severity) {
    return { code, title, description, severity };
}

function getRisk(score) {
    if (score >= 35) {
        return {
            risk_level: "high",
            risk_label: "Risco elevado"
        };
    }

    if (score >= 20) {
        return {
            risk_level: "attention",
            risk_label: "Atenção necessária"
        };
    }

    return {
        risk_level: "low",
        risk_label: "Baixo risco identificado"
    };
}

function analyzeTransaction(transaction) {
    if (!transaction || typeof transaction !== "object") {
        throw new Error("Dados de transação inválidos.");
    }

    const { to, data, value = "0" } = transaction;

    if (typeof to !== "string" || !isAddress(to)) {
        throw new Error("Informe um endereço de contrato válido.");
    }

    if (
        typeof data !== "string" ||
        !/^0x[0-9a-fA-F]*$/.test(data) ||
        (data !== "0x" && data.length < 10) ||
        data.length > 10000
    ) {
        throw new Error("Dados da transação inválidos.");
    }

    let nativeValue;

    try {
        nativeValue = BigInt(value);
    } catch {
        throw new Error("Valor nativo da transação inválido.");
    }

    if (nativeValue < 0n) {
        throw new Error("O valor da transação não pode ser negativo.");
    }

    const signals = [];
    let score = 0;
    let operation = "unknown";
    let operationLabel = "Operação não identificada";
    let explanation = "Não foi possível interpretar os dados da operação. Isso não significa que ela seja maliciosa.";
    let details = {};

    function addSignal(signal, points) {
        signals.push(signal);
        score += points;
    }

    if (nativeValue > 0n) {
        addSignal(
            createSignal(
                "native_transfer",
                "Transferência de ativo nativo",
                "A transação inclui envio de ETH ou outro ativo nativo da rede. Confira o valor e o destinatário.",
                "medium"
            ),
            20
        );
    }

    const selector = data.slice(0, 10).toLowerCase();

    try {
        if (data === "0x" && nativeValue > 0n) {
            operation = "native_transfer";
            operationLabel = "Transferência de ativo nativo";

            details = {
                recipient: to,
                amount: nativeValue.toString(),
                unit: "wei"
            };

            explanation = "Esta operação envia ETH ou outro ativo nativo para o endereço informado. Confira cuidadosamente o destinatário e o valor antes de confirmar.";
        } else if (ERC20_INTERFACE.getFunction("approve").selector.toLowerCase() === selector) {
            const decoded = ERC20_INTERFACE.decodeFunctionData("approve", data);
            const spender = decoded.spender;
            const amount = decoded.amount;

            operation = "approve";
            operationLabel = "Autorização de gasto de tokens";

            const unlimited = amount === MAX_UINT256;

            details = {
                spender,
                amount: amount.toString(),
                unlimited
            };

            if (!isAddress(spender)) {
                throw new Error("Endereço autorizado inválido.");
            }

            if (unlimited) {
                addSignal(
                    createSignal(
                        "unlimited_token_approval",
                        "Permissão ilimitada de tokens",
                        "O contrato autorizado poderá gastar quantidades ilimitadas deste token, conforme as regras do contrato.",
                        "high"
                    ),
                    70
                );
            } else if (amount > 0n) {
                addSignal(
                    createSignal(
                        "token_approval",
                        "Permissão de gasto concedida",
                        "A operação autoriza um endereço a gastar uma quantidade específica de tokens.",
                        "medium"
                    ),
                    35
                );
            }

            explanation = unlimited
                ? "Esta operação concede uma autorização ilimitada de gasto. Verifique cuidadosamente o contrato autorizado antes de aprovar."
                : "Esta operação concede uma autorização de gasto de tokens. Confira o endereço autorizado e a quantidade.";
        } else if (
            ERC721_INTERFACE.getFunction("setApprovalForAll").selector.toLowerCase() === selector
        ) {
            const decoded = ERC721_INTERFACE.decodeFunctionData("setApprovalForAll", data);

            operation = "setApprovalForAll";
            operationLabel = "Autorização de todos os NFTs";

            details = {
                operator: decoded.operator,
                approved: decoded.approved
            };

            if (!isAddress(decoded.operator)) {
                throw new Error("Endereço operador inválido.");
            }

            if (decoded.approved) {
                addSignal(
                    createSignal(
                        "all_nft_approval",
                        "Acesso a todos os NFTs",
                        "O operador autorizado poderá movimentar todos os NFTs abrangidos pela coleção e pelo contrato.",
                        "high"
                    ),
                    70
                );

                explanation = "Esta operação concede ao operador acesso amplo aos NFTs da coleção. Verifique a identidade e a confiabilidade do contrato autorizado.";
            } else {
                addSignal(
                    createSignal(
                        "nft_approval_revoked",
                        "Revogação de autorização",
                        "A operação desativa a autorização anteriormente concedida ao operador.",
                        "info"
                    ),
                    0
                );

                explanation = "Esta operação parece revogar uma autorização de NFTs.";
            }
        } else if (
            ERC20_INTERFACE.getFunction("transfer").selector.toLowerCase() === selector
        ) {
            const decoded = ERC20_INTERFACE.decodeFunctionData("transfer", data);

            operation = "transfer";
            operationLabel = "Transferência de tokens";

            details = {
                recipient: decoded.to,
                amount: decoded.amount.toString()
            };

            if (!isAddress(decoded.to)) {
                throw new Error("Endereço destinatário inválido.");
            }

            addSignal(
                createSignal(
                    "token_transfer",
                    "Transferência de tokens",
                    "A operação solicita a transferência de tokens para outro endereço.",
                    "medium"
                ),
                30
            );

            explanation = "Confira o destinatário e a quantidade de tokens antes de confirmar.";
        } else if (
            ERC20_INTERFACE.getFunction("transferFrom").selector.toLowerCase() === selector
        ) {
            const decoded = ERC20_INTERFACE.decodeFunctionData("transferFrom", data);

            operation = "transferFrom";
            operationLabel = "Transferência de tokens de terceiros";

            details = {
                from: decoded.from,
                recipient: decoded.to,
                amount: decoded.amount.toString()
            };

            if (!isAddress(decoded.from) || !isAddress(decoded.to)) {
                throw new Error("Endereço de origem ou destinatário inválido.");
            }

            addSignal(
                createSignal(
                    "third_party_transfer",
                    "Movimentação de ativos de outra carteira",
                    "A operação solicita movimentar tokens de um endereço de origem para outro destinatário. Sua execução depende das permissões disponíveis.",
                    "high"
                ),
                45
            );

            explanation = "Esta operação solicita movimentar tokens de outra carteira. Confira a origem, o destinatário e as permissões existentes.";
        } else if (
            ERC20_INTERFACE.getFunction("permit").selector.toLowerCase() === selector
        ) {
            const decoded = ERC20_INTERFACE.decodeFunctionData("permit", data);

            operation = "permit";
            operationLabel = "Autorização de tokens por assinatura";

            details = {
                owner: decoded.owner,
                spender: decoded.spender,
                amount: decoded.value.toString(),
                deadline: decoded.deadline.toString()
            };

            if (!isAddress(decoded.owner) || !isAddress(decoded.spender)) {
                throw new Error("Endereço da autorização inválido.");
            }

            const unlimited = decoded.value === MAX_UINT256;

            addSignal(
                createSignal(
                    unlimited ? "unlimited_permit" : "token_permit",
                    unlimited ? "Autorização ilimitada por assinatura" : "Autorização por assinatura",
                    unlimited
                        ? "A assinatura representa uma autorização de gasto ilimitada."
                        : "A assinatura representa uma autorização de gasto de quantidade definida.",
                    unlimited ? "high" : "medium"
                ),
                unlimited ? 70 : 35
            );

            explanation = unlimited
                ? "A assinatura representa uma autorização ilimitada. Não assine sem verificar cuidadosamente o contrato e o contexto."
                : "A assinatura representa uma autorização de tokens. Confira o proprietário, o endereço autorizado, a quantidade e o prazo.";
        } else {
            addSignal(
                createSignal(
                    "unknown_operation",
                    "Operação não reconhecida",
                    "O FAROL não possui um decodificador para esta operação. Não é possível determinar seu efeito com segurança.",
                    "unknown"
                ),
                0
            );
        }
    } catch (error) {
        if (error.message && error.message.includes("inválido")) {
            throw error;
        }

        operation = "invalid_or_unsupported";
        operationLabel = "Dados não interpretados";
        details = {};

        signals.push(
            createSignal(
                "decode_failed",
                "Não foi possível interpretar a operação",
                "Os dados não puderam ser decodificados com segurança. Não assine sem compreender o conteúdo.",
                "unknown"
            )
        );

        explanation = "A operação não pôde ser interpretada. Isso não comprova fraude, mas recomenda cautela.";
        score = Math.max(score, 20);
    }

    score = Math.min(100, score);

    const risk = getRisk(score);
    const isUnknown = operation === "unknown" || operation === "invalid_or_unsupported";

    if (isUnknown) {
        risk.risk_level = "unknown";
        risk.risk_label = "Risco indeterminado";
    }

    return {
        status: "analyzed",
        input: {
            type: "transaction",
            network: transaction.network || "Não informada",
            contract: to
        },
        operation: {
            code: operation,
            label: operationLabel,
            details
        },
        risk: {
            ...risk,
            risk_score: isUnknown ? null : score,
            signals
        },
        explanation,
        next_step: isUnknown
            ? "Não assine esta operação sem identificar sua função e compreender exatamente o que ela executa."
            : score >= 35
                ? "Não assine antes de verificar o contrato e compreender as permissões concedidas."
                : score >= 20
                    ? "Confira os endereços, valores e permissões antes de confirmar."
                    : "Nenhum sinal de risco elevado foi identificado, mas isso não garante que a operação seja segura.",
        disclaimer: "Esta análise é baseada nos dados fornecidos e em padrões conhecidos. Não verifica a reputação do contrato nem garante a segurança da transação."
    };
}

module.exports = { analyzeTransaction };







