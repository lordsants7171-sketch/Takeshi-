
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BOT_NAME } from "../config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DATABASE_DIR = path.resolve(__dirname, "../../database");
const DATABASE_FILE = path.join(DATABASE_DIR, "auto-conversa.json");

function criarBanco() {
  if (!fs.existsSync(DATABASE_DIR)) {
    fs.mkdirSync(DATABASE_DIR, { recursive: true });
  }

  if (!fs.existsSync(DATABASE_FILE)) {
    fs.writeFileSync(
      DATABASE_FILE,
      JSON.stringify(
        { grupos: [], geminiApiKey: "", openaiApiKey: "" },
        null,
        2,
      ),
    );
  }
}

function lerBanco() {
  criarBanco();

  try {
    const dados = JSON.parse(fs.readFileSync(DATABASE_FILE, "utf8"));

    return {
      ...dados,
      grupos: Array.isArray(dados.grupos) ? dados.grupos : [],
      geminiApiKey: String(dados.geminiApiKey || ""),
      openaiApiKey: String(dados.openaiApiKey || ""),
    };
  } catch {
    return {
      grupos: [],
      geminiApiKey: "",
      openaiApiKey: "",
    };
  }
}

function salvarBanco(dados) {
  criarBanco();
  fs.writeFileSync(DATABASE_FILE, JSON.stringify(dados, null, 2));
}

function normalizar(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function escaparRegex(texto) {
  return String(texto).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ========================================
// CONTROLE DA AUTO-CONVERSA
// ========================================

export function isActiveAutoConversaGroup(groupJid) {
  if (!groupJid || !String(groupJid).endsWith("@g.us")) {
    return false;
  }

  return lerBanco().grupos.includes(groupJid);
}

export function activateAutoConversaGroup(groupJid) {
  if (!groupJid || !String(groupJid).endsWith("@g.us")) {
    return false;
  }

  const banco = lerBanco();

  if (!banco.grupos.includes(groupJid)) {
    banco.grupos.push(groupJid);
    salvarBanco(banco);
  }

  return true;
}

export function deactivateAutoConversaGroup(groupJid) {
  if (!groupJid) return false;

  const banco = lerBanco();
  const quantidadeAnterior = banco.grupos.length;

  banco.grupos = banco.grupos.filter((id) => id !== groupJid);
  salvarBanco(banco);

  return quantidadeAnterior !== banco.grupos.length;
}

// ========================================
// API GEMINI
// ========================================

export function salvarGeminiApiKey(apiKey) {
  const chave = String(apiKey || "").trim();

  if (!chave || /\s/.test(chave)) {
    throw new Error("A chave da API Gemini é inválida.");
  }

  const banco = lerBanco();
  banco.geminiApiKey = chave;
  salvarBanco(banco);

  return true;
}

export function obterGeminiApiKey() {
  const banco = lerBanco();
  return banco.geminiApiKey || process.env.GEMINI_API_KEY || "";
}

export function temGeminiApiKey() {
  return Boolean(obterGeminiApiKey());
}

// ========================================
// API OPENAI
// ========================================

export function salvarOpenAIApiKey(apiKey) {
  const chave = String(apiKey || "").trim();

  if (!chave || /\s/.test(chave)) {
    throw new Error("A chave da API OpenAI é inválida.");
  }

  const banco = lerBanco();
  banco.openaiApiKey = chave;
  salvarBanco(banco);

  return true;
}

export function obterOpenAIApiKey() {
  const banco = lerBanco();
  return banco.openaiApiKey || process.env.OPENAI_API_KEY || "";
}

export function temOpenAIApiKey() {
  return Boolean(obterOpenAIApiKey());
}

// ========================================
// DETECTAR MENÇÃO AO BOT
// ========================================

export function chamouOBot(mensagem) {
  const texto = normalizar(mensagem);

  const nomes = [
    BOT_NAME,
    "takeshi",
    "yuta",
  ]
    .filter(Boolean)
    .map(normalizar)
    .filter((nome, index, lista) => lista.indexOf(nome) === index);

  return nomes.some((nome) => {
    const regex = new RegExp(
      "(^|[^a-z0-9])" + escaparRegex(nome) + "([^a-z0-9]|$)",
      "i",
    );

    return regex.test(texto);
  });
}

// ========================================
// DETECTAR PEDIDOS DO GARTIC
// ========================================

function detectarPedidoGartic(mensagem) {
  const texto = normalizar(mensagem);

  if (!/\bgartic\b/.test(texto)) return null;

  const desligar =
    /\b(desativa|desative|desativar|desligar|desliga|desligue|parar|pare|encerra|encerre|encerrar)\b/;

  const ligar =
    /\b(ativa|ative|ativar|liga|ligue|ligar|inicia|inicie|iniciar)\b/;

  if (
    /\bnao\s+(?:ativa|ative|ativar|liga|ligue|ligar|inicia|inicie|iniciar)\b/.test(texto)
  ) {
    return null;
  }

  if (desligar.test(texto)) {
    return {
      tipo: "comando",
      comando: "gartic",
      argumentos: ["0"],
    };
  }

  if (ligar.test(texto)) {
    return {
      tipo: "comando",
      comando: "gartic",
      argumentos: ["1"],
    };
  }

  return null;
}

// ========================================
// DETECTAR PEDIDOS DO LINK DO GRUPO
// ========================================

export function pediuLinkDoGrupo(mensagem) {
  const texto = normalizar(mensagem);

  if (!texto) return false;

  if (
    /\b(nao|nunca)\s+(manda|envia|passa|compartilha|quero|preciso|me da|me passa)\b/.test(texto)
  ) {
    return false;
  }

  const mencionaLinkOuConvite =
    /\b(link|convite|url)\b/.test(texto);

  if (!mencionaLinkOuConvite) return false;

  const contextoGrupo =
    /\b(grupo|gp|grupinho|daqui|desse grupo|deste grupo|convidar|adicionar|entrar|participar)\b/.test(texto);

  const pedidoDireto =
    /\b(manda|mande|mandar|envia|envie|enviar|passa|passe|passar|compartilha|compartilhe|compartilhar|quero|preciso|me da|me de|me passa|me envia|qual|como consigo|como pego)\b/.test(texto);

  return contextoGrupo || pedidoDireto;
}

function detectarPedidoLinkGrupo(mensagem) {
  if (!pediuLinkDoGrupo(mensagem)) return null;

  return {
    tipo: "comando",
    comando: "linkgrupo",
    argumentos: [],
  };
}

// ========================================
// DETECTAR SOLICITAÇÕES DE ENTRADA
// ========================================

export function pediuDecisaoSolicitacao(mensagem) {
  const texto = normalizar(mensagem);

  if (!texto) return false;

  const mencionaSolicitacao =
    /\b(solicitacao|solicitacoes|pedido de entrada|pedidos de entrada|pedido para entrar|pedidos para entrar|entrada no grupo|entrar no grupo)\b/.test(texto);

  const mencionaAcao =
    /\b(aceita|aceitar|aceite|aprove|aprova|aprovar|aprovei|libera|liberar|recusa|recusar|recuse|rejeita|rejeitar|rejeite|nega|negar|negue)\b/.test(texto);

  return mencionaSolicitacao && mencionaAcao;
}

function detectarPedidoSolicitacao(mensagem) {
  const texto = normalizar(mensagem);

  if (!pediuDecisaoSolicitacao(texto)) return null;

  const recusar =
    /\b(recusa|recusar|recuse|rejeita|rejeitar|rejeite|nega|negar|negue)\b/;

  const aceitar =
    /\b(aceita|aceitar|aceite|aprove|aprova|aprovar|aprovei|libera|liberar)\b/;

  if (recusar.test(texto) && aceitar.test(texto)) {
    return null;
  }

  if (recusar.test(texto)) {
    return {
      tipo: "comando",
      comando: "recusar",
      argumentos: [],
    };
  }

  if (aceitar.test(texto)) {
    return {
      tipo: "comando",
      comando: "aceitar",
      argumentos: [],
    };
  }

  return null;
}

// ========================================
// CONSULTAR OPENAI
// ========================================

async function consultarOpenAI(apiKey, instrucao) {
  const modelo = process.env.OPENAI_MODEL || "gpt-4o-mini";

  let resposta;
  let dados;

  const maxTentativas = 3;

  for (let tentativa = 1; tentativa <= maxTentativas; tentativa++) {
    try {
      resposta = await fetch(
        "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: modelo,
            messages: [
              {
                role: "user",
                content: instrucao,
              },
            ],
            temperature: 0.7,
            max_tokens: 700,
            response_format: {
              type: "json_object",
            },
          }),
          signal: AbortSignal.timeout(30000),
        },
      );
    } catch (error) {
      const erroRede = new Error(
        "Falha ao conectar com a API OpenAI: " +
        (error?.message || String(error)),
      );

      erroRede.cause = error;
      throw erroRede;
    }

    if (
      [502, 503, 504].includes(resposta.status) &&
      tentativa < maxTentativas
    ) {
      await new Promise((resolve) => {
        setTimeout(resolve, tentativa * 2000);
      });

      continue;
    }

    try {
      dados = await resposta.json();
    } catch (error) {
      const erroResposta = new Error(
        "A API OpenAI retornou uma resposta que não é JSON válido.",
      );

      erroResposta.response = {
        status: resposta.status,
        data: null,
      };

      erroResposta.cause = error;
      throw erroResposta;
    }

    if (!resposta.ok) {
      const mensagemErro =
        dados?.error?.message || "Erro HTTP " + resposta.status;

      const erroOpenAI = new Error("OpenAI: " + mensagemErro);

      erroOpenAI.response = {
        status: resposta.status,
        data: dados,
      };

      throw erroOpenAI;
    }

    break;
  }

  const texto = dados?.choices?.[0]?.message?.content?.trim();

  if (!texto) {
    throw new Error("A OpenAI retornou uma resposta vazia.");
  }

  return texto;
}

// ========================================
// CONSULTAR GEMINI
// ========================================

async function consultarGemini(apiKey, instrucao) {
  const modelo = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    encodeURIComponent(modelo) +
    ":generateContent";

  let resposta;
  let dados;

  const maxTentativas = 3;

  for (let tentativa = 1; tentativa <= maxTentativas; tentativa++) {
    try {
      resposta = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: instrucao }],
            },
          ],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 700,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(30000),
      });
    } catch (error) {
      const erroRede = new Error(
        "Falha ao conectar com a API Gemini: " +
        (error?.message || String(error)),
      );

      erroRede.cause = error;
      throw erroRede;
    }

    if (
      [502, 503, 504].includes(resposta.status) &&
      tentativa < maxTentativas
    ) {
      await new Promise((resolve) => {
        setTimeout(resolve, tentativa * 2000);
      });

      continue;
    }

    try {
      dados = await resposta.json();
    } catch (error) {
      const erroResposta = new Error(
        "A API Gemini retornou uma resposta que não é JSON válido.",
      );

      erroResposta.response = {
        status: resposta.status,
        data: null,
      };

      erroResposta.cause = error;
      throw erroResposta;
    }

    if (!resposta.ok) {
      const mensagemErro =
        dados?.error?.message || "Erro HTTP " + resposta.status;

      const erroGemini = new Error("Gemini: " + mensagemErro);

      erroGemini.response = {
        status: resposta.status,
        data: dados,
      };

      throw erroGemini;
    }

    break;
  }

  if (dados?.promptFeedback?.blockReason) {
    throw new Error(
      "A solicitação foi bloqueada pela Gemini: " +
      dados.promptFeedback.blockReason,
    );
  }

  const texto = dados?.candidates?.[0]?.content?.parts
    ?.map((parte) => parte.text || "")
    .join("")
    .trim();

  if (!texto) {
    const motivo =
      dados?.candidates?.[0]?.finishReason || "Motivo não informado";

    throw new Error(
      "O Gemini retornou uma resposta vazia. Motivo: " + motivo,
    );
  }

  return texto;
}

// ========================================
// CONSULTAR AUTO-CONVERSA
// ========================================

export async function consultarAutoConversa(entrada) {
  const mensagem = typeof entrada === "string"
    ? entrada
    : String(entrada?.mensagem || "");

  const comandos = Array.isArray(entrada?.comandos)
    ? entrada.comandos
        .map((item) => String(item))
        .filter(Boolean)
        .slice(0, 300)
    : [];

  if (!mensagem.trim()) {
    return {
      tipo: "conversa",
      resposta: "",
    };
  }

  // Detectores diretos: não precisam consultar uma API.
  const pedidoLink = detectarPedidoLinkGrupo(mensagem);

  if (pedidoLink) return pedidoLink;

  const pedidoGartic = detectarPedidoGartic(mensagem);

  if (pedidoGartic) return pedidoGartic;

  const pedidoSolicitacao = detectarPedidoSolicitacao(mensagem);

  if (pedidoSolicitacao) return pedidoSolicitacao;

  const openaiApiKey = obterOpenAIApiKey();
  const geminiApiKey = obterGeminiApiKey();

  if (!openaiApiKey && !geminiApiKey) {
    throw new Error(
      "Nenhuma API de IA configurada. Use /set-api-openai SUA_CHAVE ou /set-api-gemini SUA_CHAVE.",
    );
  }

  const nomeBot = BOT_NAME || "Takeshi";

  const instrucao = `
Você é ${nomeBot}, um assistente de WhatsApp que conversa naturalmente em português brasileiro.

INTERPRETAÇÃO DA MENSAGEM:

1. CONVERSA NORMAL:
Se o usuário estiver conversando, fazendo uma pergunta ou brincando, responda normalmente.

2. EXECUÇÃO DE COMANDO:
Se o usuário estiver pedindo claramente para executar uma função existente do bot, identifique o comando correto na lista fornecida.

REGRAS IMPORTANTES:
- Só escolha comandos que existam na lista.
- Nunca invente nomes de comandos.
- Nunca invente argumentos.
- Não execute comandos quando a pessoa estiver apenas mencionando uma função.
- Pedidos como "ative", "ativa", "ligue", "liga" ou "inicie" indicam ativação quando acompanhados de um comando.
- Pedidos como "desative", "desativa", "desligue" ou "desliga" indicam desativação.
- Para ligar o Gartic, use o comando "gartic" com argumento "1".
- Para desligar o Gartic, use o comando "gartic" com argumento "0".
- Para pedidos claros do link do grupo, o comando correto é "linkgrupo".
- Para aprovar solicitações de entrada no grupo, use "aceitar".
- Para recusar solicitações de entrada no grupo, use "recusar".
- Não aprove nem recuse solicitações quando o usuário estiver apenas falando sobre elas.
- Se não tiver certeza de qual comando usar, responda como conversa normal.
- Não diga que executou algo.
- Não invente resultados de comandos.
- Responda em português brasileiro.
- Seja natural, educado e objetivo.

LISTA DE COMANDOS DISPONÍVEIS:
${JSON.stringify(comandos)}

MENSAGEM DO USUÁRIO:
${mensagem}

RETORNE SOMENTE UM JSON VÁLIDO, SEM MARKDOWN.

Formato para conversa:
{
  "tipo": "conversa",
  "resposta": "Sua resposta aqui"
}

Formato para comando:
{
  "tipo": "comando",
  "comando": "nome-exato-do-comando",
  "argumentos": []
}
`;

  // Prioriza OpenAI. Se não houver chave, usa Gemini.
  const texto = openaiApiKey
    ? await consultarOpenAI(openaiApiKey, instrucao)
    : await consultarGemini(geminiApiKey, instrucao);

  let resultado;

  try {
    const textoLimpo = texto
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    resultado = JSON.parse(textoLimpo);
  } catch {
    return {
      tipo: "conversa",
      resposta: texto,
    };
  }

  if (resultado.tipo === "conversa") {
    return {
      tipo: "conversa",
      resposta: String(resultado.resposta || "").trim(),
    };
  }

  if (resultado.tipo === "comando") {
    const comando = String(resultado.comando || "").trim();

    const comandoExiste = comandos.some(
      (item) => normalizar(item) === normalizar(comando),
    );

    if (!comandoExiste) {
      return {
        tipo: "conversa",
        resposta:
          "Não consegui identificar essa função. Pode explicar de outra maneira?",
      };
    }

    return {
      tipo: "comando",
      comando,
      argumentos: Array.isArray(resultado.argumentos)
        ? resultado.argumentos.map((item) => String(item))
        : [],
    };
  }

  return {
    tipo: "conversa",
    resposta: "Não consegui entender direito. Pode explicar novamente?",
  };
}
