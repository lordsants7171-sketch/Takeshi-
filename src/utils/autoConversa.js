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
        { grupos: [], geminiApiKey: "" },
        null,
        2,
      ),
    );
  }
}

function lerBanco() {
  criarBanco();

  try {
    const dados = JSON.parse(
      fs.readFileSync(DATABASE_FILE, "utf8"),
    );

    return {
      ...dados,
      grupos: Array.isArray(dados.grupos) ? dados.grupos : [],
      geminiApiKey: String(dados.geminiApiKey || ""),
    };
  } catch {
    return {
      grupos: [],
      geminiApiKey: "",
    };
  }
}

function salvarBanco(dados) {
  criarBanco();

  fs.writeFileSync(
    DATABASE_FILE,
    JSON.stringify(dados, null, 2),
  );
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

  banco.grupos = banco.grupos.filter(
    (id) => id !== groupJid,
  );

  salvarBanco(banco);

  return quantidadeAnterior !== banco.grupos.length;
}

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
      `(^|[^a-z0-9])${escaparRegex(nome)}([^a-z0-9]|$)`,
      "i",
    );

    return regex.test(texto);
  });
}

/**
 * Consulta o Gemini.
 *
 * Recebe:
 * {
 *   mensagem: "mensagem do usuário",
 *   comandos: ["menu", "ping", ...]
 * }
 *
 * Retorna:
 * {
 *   tipo: "conversa",
 *   resposta: "..."
 * }
 *
 * OU:
 * {
 *   tipo: "comando",
 *   comando: "nome-do-comando",
 *   argumentos: []
 * }
 */
export async function consultarAutoConversa(entrada) {
  const apiKey = obterGeminiApiKey();

  if (!apiKey) {
    throw new Error(
      "API Gemini não configurada. Use /set-api-gemini SUA_CHAVE.",
    );
  }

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

  const nomeBot = BOT_NAME || "Takeshi";

  const instrucao = `
Você é ${nomeBot}, um assistente de WhatsApp que conversa naturalmente em português brasileiro.

Você deve interpretar a mensagem do usuário e escolher UMA das opções:

1. CONVERSA NORMAL:
Se o usuário estiver conversando, fazendo uma pergunta ou brincando, responda normalmente.

2. EXECUÇÃO DE COMANDO:
Se o usuário estiver pedindo claramente para executar uma função existente do bot, identifique o comando correto na lista fornecida.

REGRAS IMPORTANTES:
- Só escolha comandos que existam na lista.
- Nunca invente nomes de comandos.
- Nunca invente argumentos.
- Não execute comandos quando a pessoa estiver apenas mencionando uma função.
- Se não tiver certeza de qual comando usar, responda como conversa normal.
- Não diga que executou algo.
- Não invente resultados de comandos.
- Responda em português brasileiro.
- Seja natural, educado e objetivo.
- Para conversa normal, use o tipo "conversa".
- Para pedidos claros de comandos, use o tipo "comando".

LISTA DE COMANDOS DISPONÍVEIS:
${JSON.stringify(comandos)}

MENSAGEM DO USUÁRIO:
${mensagem}

RETORNE SOMENTE UM JSON VÁLIDO, SEM MARKDOWN E SEM BLOCO DE CÓDIGO.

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

  const modelo =
    process.env.GEMINI_MODEL || "gemini-2.5-flash";

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`;

  const resposta = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: instrucao,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 700,
        responseMimeType: "application/json",
      },
    }),
  });

  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    const erro =
      dados?.error?.message ||
      `Erro HTTP ${resposta.status}`;

    throw new Error(`Gemini: ${erro}`);
  }

  const texto = dados?.candidates?.[0]?.content?.parts
    ?.map((parte) => parte.text || "")
    .join("")
    .trim();

  if (!texto) {
    throw new Error(
      "O Gemini retornou uma resposta vazia.",
    );
  }

  let resultado;

  try {
    resultado = JSON.parse(
      texto
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim(),
    );
  } catch {
    // Se o modelo devolver texto fora do JSON,
    // trata como conversa normal.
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
        resposta: "Não consegui identificar essa função. Pode explicar de outra maneira?",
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
