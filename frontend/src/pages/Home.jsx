import { useState } from "react";
import {
    ShieldCheck,
    Search,
    Link2,
    AlertTriangle,
    CheckCircle2,
    Info,
    LoaderCircle,
    LockKeyhole,
    Globe2,
    Activity,
    ShieldAlert,
    MessageSquareText,
    FileText,
    Wallet,
    Code2,
    Coins,
    Network
} from "lucide-react";

import {
    verifyAddress,
    analyzeMessage,
    analyzeTransaction
} from "../services/api";

function Home() {
    const [mode, setMode] = useState("link");
    const [address, setAddress] = useState("");
    const [message, setMessage] = useState("");

    const [contractAddress, setContractAddress] = useState("");
    const [calldata, setCalldata] = useState("");
    const [transactionValue, setTransactionValue] = useState("0");
    const [network, setNetwork] = useState("Ethereum");

    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    function changeMode(nextMode) {
        setMode(nextMode);
        setResult(null);
        setError("");
    }

    async function handleSubmit(event) {
        event.preventDefault();

        setResult(null);
        setError("");

        if (mode === "link" && !address.trim()) {
            setError("Digite um endereço para iniciar a verificação.");
            return;
        }

        if (mode === "message" && !message.trim()) {
            setError("Cole uma mensagem para iniciar a análise.");
            return;
        }

        if (mode === "web3") {
            if (!contractAddress.trim()) {
                setError("Informe o endereço do contrato ou destinatário.");
                return;
            }

            if (!calldata.trim()) {
                setError("Informe os dados da transação (calldata).");
                return;
            }

            if (!/^\d+$/.test(transactionValue.trim())) {
                setError("O valor deve conter apenas números inteiros não negativos.");
                return;
            }

            if (calldata.trim().length > 10000) {
                setError("Os dados da transação excedem o limite permitido.");
                return;
            }
        }

        setLoading(true);

        try {
            let data;

            if (mode === "link") {
                data = await verifyAddress(address.trim());
            } else if (mode === "message") {
                data = await analyzeMessage(message.trim());
            } else {
                data = await analyzeTransaction({
                    to: contractAddress.trim(),
                    data: calldata.trim(),
                    value: transactionValue.trim(),
                    network: network.trim() || "Não informada"
                });
            }

            setResult(data);
        } catch (err) {
            const apiMessage = err.response?.data?.message;

            setError(
                apiMessage ||
                "Não foi possível conectar ao serviço. Verifique se o servidor está funcionando."
            );
        } finally {
            setLoading(false);
        }
    }

    function getIdentityPresentation() {
        switch (result?.status) {
            case "recognized":
                return {
                    className: "recognized",
                    eyebrow: "IDENTIDADE RECONHECIDA",
                    title: "Identidade reconhecida",
                    icon: <ShieldCheck size={25} />,
                    description:
                        "Este domínio possui um registro na autoridade de demonstração do FAROL e sua assinatura digital foi validada."
                };

            case "unrecognized":
                return {
                    className: "unrecognized",
                    eyebrow: "IDENTIDADE NÃO RECONHECIDA",
                    title: "Nenhum registro encontrado",
                    icon: <Info size={25} />,
                    description:
                        "Não encontramos um registro para este domínio na autoridade de demonstração do FAROL. Isso não significa que o endereço seja fraudulento."
                };

            default:
                return {
                    className: "unverified",
                    eyebrow: "AUTENTICIDADE NÃO CONFIRMADA",
                    title: "Não foi possível verificar",
                    icon: <AlertTriangle size={25} />,
                    description:
                        result?.explanation ||
                        "Não foi possível concluir a validação deste registro."
                };
        }
    }

    function getRiskPresentation(riskData) {
        if (!riskData) {
            return {
                className: "unverified",
                label: "Análise indisponível",
                score: null,
                signals: []
            };
        }

        const presentations = {
            low: {
                className: "low",
                label: "Poucos sinais suspeitos",
                icon: <CheckCircle2 size={22} />
            },
            attention: {
                className: "attention",
                label: "Atenção recomendada",
                icon: <Info size={22} />
            },
            high: {
                className: "high",
                label: "Risco elevado",
                icon: <ShieldAlert size={22} />
            },
            unknown: {
                className: "unknown",
                label: "Risco indeterminado",
                icon: <AlertTriangle size={22} />
            }
        };

        const isUnknown =
            riskData.risk_level === "unknown" ||
            riskData.risk_score === null ||
            riskData.risk_score === undefined;

        const presentation = isUnknown
            ? presentations.unknown
            : presentations[riskData.risk_level] || presentations.unknown;

        return {
            ...presentation,
            score: isUnknown
                ? null
                : Math.max(0, Math.min(100, Number(riskData.risk_score) || 0)),
            signals: Array.isArray(riskData.signals) ? riskData.signals : []
        };
    }

    function getHostname() {
        return result?.input?.hostname || result?.domain || "";
    }

    function formatWeiToEth(value) {
        try {
            const wei = BigInt(value);
            const base = 10n ** 18n;

            const whole = wei / base;
            const remainder = wei % base;

            const fraction = remainder
                .toString()
                .padStart(18, "0")
                .replace(/0+$/, "");

            return `${whole}${fraction ? `.${fraction}` : ""} ETH`;
        } catch {
            return `${value} wei`;
        }
    }

    function renderRiskPanel(riskData, title = "ANÁLISE TÉCNICA DE RISCO") {
        const risk = getRiskPresentation(riskData);
        const isUnknown = risk.score === null;

        return (
            <div className={`risk-panel risk-panel--${risk.className}`}>
                <div className="risk-heading">
                    <div className="section-label">
                        <Activity size={16} />
                        {title}
                    </div>

                    <span className={`risk-badge risk-badge--${risk.className}`}>
                        {risk.label}
                    </span>
                </div>

                <div className="risk-score-area">
                    <div className="risk-score">
                        <strong>{isUnknown ? "—" : risk.score}</strong>
                        {!isUnknown && <span>/ 100</span>}
                    </div>

                    <div className="risk-score-description">
                        <span>
                            {isUnknown ? "PONTUAÇÃO NÃO DISPONÍVEL" : "PONTUAÇÃO DE RISCO"}
                        </span>
                        <p>
                            {isUnknown
                                ? "Não foi possível determinar o risco desta operação com os dados disponíveis. Isso não significa que ela seja segura."
                                : risk.className === "high"
                                    ? "Foram encontrados sinais que exigem atenção elevada."
                                    : risk.className === "attention"
                                        ? "Algumas características merecem uma verificação adicional."
                                        : "Poucas características suspeitas foram identificadas nas verificações realizadas."}
                        </p>
                    </div>
                </div>

                {!isUnknown && (
                    <>
                        <div
                            className="risk-progress"
                            role="progressbar"
                            aria-label="Pontuação de risco"
                            aria-valuenow={risk.score}
                            aria-valuemin={0}
                            aria-valuemax={100}
                        >
                            <div
                                className={`risk-progress-fill risk-progress-fill--${risk.className}`}
                                style={{ width: `${risk.score}%` }}
                            ></div>
                        </div>

                        <div className="risk-scale">
                            <span>0 · Baixo</span>
                            <span>20 · Atenção</span>
                            <span>35 · Elevado</span>
                        </div>
                    </>
                )}

                <div className="signals-heading">
                    <strong>Sinais identificados</strong>
                    <span>{risk.signals.length}</span>
                </div>

                <div className="risk-signals">
                    {risk.signals.length === 0 ? (
                        <p className="empty-signals">
                            Nenhum sinal foi retornado nesta análise.
                        </p>
                    ) : (
                        risk.signals.map((signal, index) => (
                            <div
                                className={`risk-signal risk-signal--${signal.severity || "info"}`}
                                key={`${signal.code || "signal"}-${index}`}
                            >
                                <div className="signal-icon">
                                    {signal.severity === "high" ? (
                                        <AlertTriangle size={19} />
                                    ) : signal.severity === "medium" ? (
                                        <Info size={19} />
                                    ) : (
                                        <CheckCircle2 size={19} />
                                    )}
                                </div>

                                <div className="signal-content">
                                    <div className="signal-title">
                                        <strong>{signal.title}</strong>
                                        <span className={`signal-severity signal-severity--${signal.severity || "info"}`}>
                                            {signal.severity === "high"
                                                ? "ALTO"
                                                : signal.severity === "medium"
                                                    ? "MODERADO"
                                                    : signal.severity === "low"
                                                        ? "BAIXO"
                                                        : "INFORMATIVO"}
                                        </span>
                                    </div>

                                    <p>{signal.description}</p>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        );
    }

    function renderWeb3Result() {
        const operation = result.operation || {};
        const details = operation.details || {};
        const isNativeTransfer = operation.code === "native_transfer";

        const detailLabels = {
            recipient: "Destinatário",
            spender: "Endereço autorizado",
            owner: "Proprietário",
            operator: "Operador autorizado",
            amount: isNativeTransfer ? "Valor enviado" : "Quantidade informada",
            value: "Valor informado",
            deadline: "Prazo",
            approved: "Permissão aprovada"
        };

        return (
            <>
                <div className="web3-operation">
                    <div className="section-label">
                        <Code2 size={16} />
                        OPERAÇÃO IDENTIFICADA
                    </div>

                    <div className="web3-operation-title">
                        <div className="web3-operation-icon">
                            <Wallet size={23} />
                        </div>
                        <div>
                            <h3>{operation.label || "Operação não identificada"}</h3>
                            <span>{operation.code || "Código indisponível"}</span>
                        </div>
                    </div>

                    {Object.keys(details).length > 0 && (
                        <div className="web3-details">
                            {Object.entries(details)
                                .filter(([key]) => !(isNativeTransfer && key === "unit"))
                                .map(([key, value]) => (
                                    <div className="web3-detail" key={key}>
                                        <span>{detailLabels[key] || key}</span>

                                        {isNativeTransfer && key === "amount" ? (
                                            <div className="web3-amount">
                                                <strong>{formatWeiToEth(value)}</strong>
                                                <small>
                                                    Valor original: {String(value)} wei
                                                </small>
                                            </div>
                                        ) : (
                                            <strong>
                                                {typeof value === "boolean"
                                                    ? value ? "Sim" : "Não"
                                                    : String(value)}
                                            </strong>
                                        )}
                                    </div>
                                ))}
                        </div>
                    )}

                    <div className="web3-network">
                        <Network size={16} />
                        <span>Rede: {result.input?.network || network}</span>
                    </div>
                </div>

                {renderRiskPanel(result.risk, "ANÁLISE DE RISCO DA TRANSAÇÃO")}

                {result.explanation && (
                    <div className="web3-explanation">
                        <div className="section-label">
                            <Info size={16} />
                            INTERPRETAÇÃO
                        </div>
                        <p>{result.explanation}</p>
                    </div>
                )}

                {result.next_step && (
                    <div className="next-step">
                        <CheckCircle2 size={19} />
                        <p>{result.next_step}</p>
                    </div>
                )}

                <div className="result-disclaimer">
                    {result.disclaimer ||
                        "Esta análise interpreta os dados fornecidos e padrões conhecidos. Ela não representa uma auditoria completa do contrato, não verifica sua reputação e não garante a segurança da operação. Não assine uma transação sem compreender seus efeitos."}
                </div>
            </>
        );
    }

    const identity = mode === "link" && result ? getIdentityPresentation() : null;

    return (
        <main className="app-shell">
            <header className="topbar">
                <a href="/" className="brand">
                    <span className="brand-icon">
    <svg width="29" height="29" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
        <linearGradient id="farolTower" x1="12" y1="7" x2="28" y2="35" gradientUnits="userSpaceOnUse">
            <stop stopColor="#D7E9FF"/>
            <stop offset="1" stopColor="#5487FF"/>
        </linearGradient>
        <linearGradient id="farolBeam" x1="23" y1="8" x2="37" y2="20" gradientUnits="userSpaceOnUse">
            <stop stopColor="#8DC5FF" stopOpacity=".85"/>
            <stop offset="1" stopColor="#5684FF" stopOpacity=".08"/>
        </linearGradient>
    </defs>

    <path d="M23 9L37 4V21L23 15V9Z" fill="url(#farolBeam)"/>

    <path d="M14 12H26L24.5 16H15.5L14 12Z" fill="#A9D2FF"/>
    <path d="M16 7H24V12H16V7Z" fill="url(#farolTower)"/>
    <path d="M14 6L20 3L26 6V8H14V6Z" fill="#D7E9FF"/>

    <path d="M15.5 16H24.5L28 34H12L15.5 16Z" fill="url(#farolTower)"/>
    <path d="M18 19H22L23.5 29H16.5L18 19Z" fill="#263A68"/>

    <path d="M10 35H30" stroke="#A9D2FF" strokeWidth="2.5" strokeLinecap="round"/>
</svg>
</span>
                    <span className="brand-name">FAROL</span>
                </a>

                <div className="topbar-status">
                    <span className="status-dot"></span>
                    Plataforma de proteção digital
                </div>
            </header>

            <section className="hero">
                <div className="hero-label">
                    <LockKeyhole size={15} />
                    SEGURANÇA DIGITAL E CONFIANÇA
                </div>

                <h1>
                    Antes de confiar,
                    <span> verifique.</span>
                </h1>

                <p className="hero-description">
                    Analise endereços, mensagens e transações Web3, identifique
                    possíveis ameaças e obtenha informações para decidir com segurança.
                </p>

                <section className="verification-card">
                    <div className="card-heading">
                        <div className="card-icon">
                            {mode === "link" ? (
                                <Search size={21} />
                            ) : mode === "message" ? (
                                <MessageSquareText size={21} />
                            ) : (
                                <Wallet size={21} />
                            )}
                        </div>

                        <div>
                            <h2>Verificação inteligente</h2>
                            <p>Escolha o que deseja analisar.</p>
                        </div>
                    </div>

                    <div className="analysis-tabs">
                        <button
                            type="button"
                            className={`analysis-tab ${mode === "link" ? "analysis-tab--active" : ""}`}
                            onClick={() => changeMode("link")}
                            disabled={loading}
                        >
                            <Link2 size={18} />
                            Analisar link
                        </button>

                        <button
                            type="button"
                            className={`analysis-tab ${mode === "message" ? "analysis-tab--active" : ""}`}
                            onClick={() => changeMode("message")}
                            disabled={loading}
                        >
                            <MessageSquareText size={18} />
                            Analisar mensagem
                        </button>

                        <button
                            type="button"
                            className={`analysis-tab ${mode === "web3" ? "analysis-tab--active" : ""}`}
                            onClick={() => changeMode("web3")}
                            disabled={loading}
                        >
                            <Wallet size={18} />
                            Transação Web3
                        </button>
                    </div>

                    <form onSubmit={handleSubmit}>
                        {mode === "link" && (
                            <>
                                <label htmlFor="address">LINK OU ENDEREÇO</label>

                                <div className="input-wrapper">
                                    <Link2 size={19} />
                                    <input
                                        id="address"
                                        type="text"
                                        placeholder="https://exemplo.com"
                                        value={address}
                                        onChange={(event) => {
                                            setAddress(event.target.value);
                                            setError("");
                                            setResult(null);
                                        }}
                                        maxLength={2048}
                                        autoComplete="url"
                                    />
                                </div>
                            </>
                        )}

                        {mode === "message" && (
                            <>
                                <label htmlFor="message">MENSAGEM SUSPEITA</label>

                                <div className="message-input-wrapper">
                                    <textarea
                                        id="message"
                                        placeholder="Cole aqui o texto recebido por SMS, WhatsApp, e-mail ou outra plataforma..."
                                        value={message}
                                        onChange={(event) => {
                                            setMessage(event.target.value);
                                            setError("");
                                            setResult(null);
                                        }}
                                        maxLength={5000}
                                        rows={6}
                                    />
                                    <span className="character-counter">
                                        {message.length}/5000 caracteres
                                    </span>
                                </div>
                            </>
                        )}

                        {mode === "web3" && (
                            <div className="web3-form">
                                <div className="web3-form-intro">
                                    <Coins size={19} />
                                    <p>
                                        Informe os dados da transação para verificar
                                        permissões e possíveis operações de risco.
                                    </p>
                                </div>

                                <label htmlFor="contractAddress">
                                    CONTRATO OU DESTINATÁRIO
                                </label>

                                <div className="input-wrapper">
                                    <Wallet size={19} />
                                    <input
                                        id="contractAddress"
                                        type="text"
                                        placeholder="0x..."
                                        value={contractAddress}
                                        onChange={(event) => {
                                            setContractAddress(event.target.value);
                                            setError("");
                                            setResult(null);
                                        }}
                                        autoComplete="off"
                                        spellCheck="false"
                                    />
                                </div>

                                <label htmlFor="network">REDE BLOCKCHAIN</label>

                                <div className="input-wrapper">
                                    <Network size={19} />
                                    <input
                                        id="network"
                                        type="text"
                                        placeholder="Ethereum"
                                        value={network}
                                        onChange={(event) => {
                                            setNetwork(event.target.value);
                                            setError("");
                                            setResult(null);
                                        }}
                                        maxLength={100}
                                    />
                                </div>

                                <label htmlFor="calldata">
                                    DADOS DA TRANSAÇÃO (CALLDATA)
                                </label>

                                <div className="message-input-wrapper">
                                    <textarea
                                        id="calldata"
                                        placeholder="0x..."
                                        value={calldata}
                                        onChange={(event) => {
                                            setCalldata(event.target.value);
                                            setError("");
                                            setResult(null);
                                        }}
                                        maxLength={10000}
                                        rows={5}
                                        spellCheck="false"
                                    />
                                    <span className="character-counter">
                                        {calldata.length}/10000 caracteres
                                    </span>
                                </div>

                                <label htmlFor="transactionValue">
                                    VALOR NATIVO DA TRANSAÇÃO
                                </label>

                                <div className="input-wrapper">
                                    <Coins size={19} />
                                    <input
                                        id="transactionValue"
                                        type="text"
                                        inputMode="numeric"
                                        placeholder="0"
                                        value={transactionValue}
                                        onChange={(event) => {
                                            setTransactionValue(event.target.value);
                                            setError("");
                                            setResult(null);
                                        }}
                                    />
                                </div>

                                <p className="web3-field-hint">
                                    Informe o valor em unidades mínimas: wei para ETH.
                                    Se não houver transferência de moeda nativa, mantenha 0.
                                </p>
                            </div>
                        )}

                        <button
                            className="verify-button"
                            type="submit"
                            disabled={loading}
                        >
                            {loading ? (
                                <>
                                    <LoaderCircle className="spin" size={19} />
                                    Analisando...
                                </>
                            ) : (
                                <>
                                    {mode === "link"
                                        ? "Verificar agora"
                                        : mode === "message"
                                            ? "Analisar mensagem"
                                            : "Analisar transação"}
                                    <Search size={18} />
                                </>
                            )}
                        </button>
                    </form>

                    {error && (
                        <div className="error-result" role="alert">
                            <AlertTriangle size={20} />
                            <span>{error}</span>
                        </div>
                    )}

                    {result && (
                        <div className="result-panel" aria-live="polite">
                            <div className="result-heading">
                                <Activity size={20} />
                                <span>RELATÓRIO DE VERIFICAÇÃO</span>
                            </div>

                            {mode === "link" && (
                                <>
                                    <div className={`identity-panel identity-panel--${identity.className}`}>
                                        <div className="section-label">
                                            <ShieldCheck size={16} />
                                            AUTENTICIDADE DA IDENTIDADE
                                        </div>

                                        <div className="result-status">
                                            <div className={`result-status-icon result-status-icon--${identity.className}`}>
                                                {identity.icon}
                                            </div>

                                            <div>
                                                <span className={`result-eyebrow result-eyebrow--${identity.className}`}>
                                                    {identity.eyebrow}
                                                </span>
                                                <h3>{identity.title}</h3>
                                            </div>
                                        </div>

                                        <div className="result-address">
                                            <Globe2 size={17} />
                                            <span>{getHostname()}</span>
                                        </div>

                                        <p className="result-message">
                                            {result.message}
                                        </p>

                                        <p className="identity-description">
                                            {identity.description}
                                        </p>

                                        {result.status === "recognized" && (
                                            <div className="identity-details">
                                                <div>
                                                    <span>IDENTIDADE CADASTRADA</span>
                                                    <strong>
                                                        {result.identity?.name || "Não informada"}
                                                    </strong>
                                                </div>

                                                <div>
                                                    <span>AUTORIDADE</span>
                                                    <strong>
                                                        {result.authority || "Não informada"}
                                                    </strong>
                                                </div>

                                                <div>
                                                    <span>ASSINATURA DIGITAL</span>
                                                    <strong className="signature-valid">
                                                        {result.signature?.valid
                                                            ? `Válida · ${result.signature.algorithm || "Ed25519"}`
                                                            : "Não confirmada"}
                                                    </strong>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {renderRiskPanel(result.risk)}
                                </>
                            )}

                            {mode === "message" && (
                                <>
                                    <div className="message-summary">
                                        <div className="section-label">
                                            <FileText size={16} />
                                            RESUMO DA ANÁLISE DA MENSAGEM
                                        </div>

                                        <div className="message-summary-grid">
                                            <div>
                                                <strong>{result.analysis?.message_length || 0}</strong>
                                                <span>CARACTERES</span>
                                            </div>

                                            <div>
                                                <strong>{result.analysis?.links_found || 0}</strong>
                                                <span>LINKS ENCONTRADOS</span>
                                            </div>

                                            <div>
                                                <strong>{result.analysis?.links_analyzed || 0}</strong>
                                                <span>LINKS ANALISADOS</span>
                                            </div>
                                        </div>
                                    </div>

                                    {renderRiskPanel(result.risk, "ANÁLISE DE RISCO DA MENSAGEM")}

                                    {Array.isArray(result.links) && result.links.length > 0 && (
                                        <div className="extracted-links">
                                            <div className="section-label">
                                                <Link2 size={16} />
                                                LINKS EXTRAÍDOS DA MENSAGEM
                                            </div>

                                            {result.links.map((link, index) => (
                                                <div className="extracted-link" key={`${link.url}-${index}`}>
                                                    <div className="extracted-link-heading">
                                                        <Globe2 size={17} />
                                                        <strong>{link.hostname || link.url}</strong>
                                                    </div>

                                                    <p className="extracted-link-url">{link.url}</p>

                                                    {link.status === "analyzed" ? (
                                                        renderRiskPanel(
                                                            link.risk,
                                                            "ANÁLISE INDIVIDUAL DO LINK"
                                                        )
                                                    ) : (
                                                        <p className="link-analysis-error">
                                                            {link.message || "Não foi possível analisar este endereço."}
                                                        </p>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    <div className="next-step">
                                        <CheckCircle2 size={19} />
                                        <p>
                                            {result.next_step ||
                                                "Confirme a origem da mensagem por um canal oficial independente antes de prosseguir."}
                                        </p>
                                    </div>

                                    <div className="result-disclaimer">
                                        A análise identifica padrões e características técnicas suspeitas.
                                        Uma pontuação baixa não garante que a mensagem seja legítima,
                                        e os sinais encontrados não comprovam fraude.
                                    </div>
                                </>
                            )}

                            {mode === "web3" && renderWeb3Result()}
                        </div>
                    )}
                </section>

                <div className="trust-note">
                    <LockKeyhole size={15} />
                    Sua consulta é processada pelo serviço de verificação.
                </div>
            </section>

            <section className="features">
                <div className="feature-item">
                    <div className="feature-icon">
                        <ShieldCheck size={21} />
                    </div>
                    <div>
                        <h3>Autenticidade</h3>
                        <p>Verificação de identidade e assinatura digital.</p>
                    </div>
                </div>

                <div className="feature-item">
                    <div className="feature-icon">
                        <Activity size={21} />
                    </div>
                    <div>
                        <h3>Análise de risco</h3>
                        <p>Identificação de características suspeitas em links, mensagens e transações.</p>
                    </div>
                </div>

                <div className="feature-item">
                    <div className="feature-icon">
                        <LockKeyhole size={21} />
                    </div>
                    <div>
                        <h3>Transparência</h3>
                        <p>Resultados explicados sem falsas certezas.</p>
                    </div>
                </div>
            </section>

            <footer className="footer">
                <span>FAROL · Plataforma de Proteção Digital</span>
                <span>Segurança antes de confiar.</span>
            </footer>
        </main>
    );
}

export default Home;






