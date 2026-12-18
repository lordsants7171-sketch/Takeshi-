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
        {
          grupos: [],
          geminiApiKey: "",
        },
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

/**
 * Verifica se a auto-conversa está ativada no grupo.
 */
export function isActiveAutoConversaGroup(groupJid) {
  if (!groupJid || !String(groupJid).endsWith("@g.us")) {
    return false;
  }

  const banco = lerBanco();

  return banco.grupos.includes(groupJid);
}

/**
 * Ativa a auto-conversa no grupo.
 */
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

/**
 * Desativa a auto-conversa no grupo.
 */
export function deactivateAutoConversaGroup(groupJid) {
  if (!groupJid) {
    return false;
  }

  const banco = lerBanco();
  const quantidadeAnterior = banco.grupos.length;

  banco.grupos = banco.grupos.filter(
    (id) => id !== groupJid,
  );

  salvarBanco(banco);

  return quantidadeAnterior !== banco.grupos.length;
}

/**
 * Salva a chave da API Gemini.
 */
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

/**
 * Recupera a chave salva.
 */
export function obterGeminiApiKey() {
  const banco = lerBanco();

  return (
    banco.geminiApiKey ||
    process.env.GEMINI_API_KEY ||
    ""
  );
}

/**
 * Verifica se existe uma chave configurada.
 */
export function temGeminiApiKey() {
  return Boolean(obterGeminiApiKey());
}

/**
 * Verifica se a mensagem menciona o bot.
 */
export function chamouOBot(mensagem) {
  const texto = normalizar(mensagem);

  const nomes = [
    BOT_NAME,
    "takeshi",
    "yuta",
  ]
    .filter(Boolean)
    .map((nome) => normalizar(nome))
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
 * Consulta o Gemini e retorna a resposta em texto.
 */
export async function consultarAutoConversa(mensagem) {
  const apiKey = obterGeminiApiKey();

  if (!apiKey) {
    throw new Error(
      "A API do Gemini não está configurada. Use /set-api-gemini SUA_CHAVE.",
    );
  }

  const nomeBot = BOT_NAME || "Takeshi";

  const instrucao = `
Você é ${nomeBot}, um assistente de WhatsApp.
Responda em português brasileiro, de maneira natural, educada e objetiva.

REGRAS:
- Responda somente ao conteúdo da mensagem recebida.
- Não invente informações sobre o grupo ou seus participantes.
- Não afirme que executou comandos.
- Não solicite senhas, códigos de verificação ou informações privadas.
- Se a pessoa pedir uma função do bot, explique que ela pode usar o comando correspondente.
- Não execute comandos por conta própria.
- Não responda como se fosse uma pessoa real.
- Evite respostas muito longas.

Mensagem recebida:
${String(mensagem || "").slice(0, 4000)}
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
        temperature: 0.8,
        maxOutputTokens: 500,
      },
    }),
  });

  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    const erro =
      dados?.error?.message ||
      `Erro HTTP ${resposta.status}`;

    throw new Error(`Erro na API Gemini: ${erro}`);
  }

  const texto = dados?.candidates?.[0]?.content?.parts
    ?.map((parte) => parte.text || "")
    .join("")
    .trim();

  if (!texto) {
    throw new Error(
      "O Gemini não retornou uma resposta válida.",
    );
  }

  return texto;
}
