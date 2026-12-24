
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BOT_NAME } from "../config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DATABASE_DIR = path.resolve(__dirname, "../../database");
const DATABASE_FILE = path.join(DATABASE_DIR, "auto-conversa.json");

// ========================================
// BANCO DE DADOS
// ========================================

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
          conversas: {},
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
      conversas:
        dados.conversas && typeof dados.conversas === "object"
          ? dados.conversas
          : {},
    };
  } catch {
    return {
      grupos: [],
      geminiApiKey: "",
      conversas: {},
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

// ========================================
// FUNÇÕES AUXILIARES
// ========================================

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
// MEMÓRIA DE CONVERSA POR GRUPO E MEMBRO
// ========================================

const LIMITE_HISTORICO_POR_MEMBRO = 100;

function obterConversa(banco, groupJid, participantJid, criar = false) {
  if (!groupJid || !participantJid) return null;

  banco.conversas ??= {};
  banco.conversas[groupJid] ??= {};

  if (!banco.conversas[groupJid][participantJid] && criar) {
    banco.conversas[groupJid][participantJid] = [];
  }

  return banco.conversas[groupJid][participantJid] || null;
}

function adicionarMemoria({
  groupJid,
  participantJid,
  role,
  texto,
  messageId,
}) {
  const conteudo = String(texto || "").trim();

  if (!groupJid || !participantJid || !conteudo) return false;
  if (role !== "user" && role !== "model") return false;

  const banco = lerBanco();

  const historico = obterConversa(
    banco,
    groupJid,
    participantJid,
    true,
  );

  if (
    messageId &&
    historico.some((item) => item.messageId === messageId)
  ) {
    return false;
  }

  historico.push({
    role,
    texto: conteudo.slice(0, 6000),
    messageId: messageId ? String(messageId) : "",
    timestamp: Date.now(),
  });

  if (historico.length > LIMITE_HISTORICO_POR_MEMBRO) {
    historico.splice(
      0,
      historico.length - LIMITE_HISTORICO_POR_MEMBRO,
    );
  }

  salvarBanco(banco);

  return true;
}

export function registrarMensagemAutoConversa({
  groupJid,
  participantJid,
  mensagem,
  messageId,
}) {
  return adicionarMemoria({
    groupJid,
    participantJid,
    role: "user",
    texto: mensagem,
    messageId,
  });
}

export function salvarRespostaAutoConversa({
  groupJid,
  participantJid,
  resposta,
}) {
  return adicionarMemoria({
    groupJid,
    participantJid,
    role: "model",
    texto: resposta,
  });
}

function obterHistoricoGemini(groupJid, participantJid) {
  const banco = lerBanco();

  const historico =
    obterConversa(banco, groupJid, participantJid) || [];

  const contents = [];

  for (const item of historico.slice(-LIMITE_HISTORICO_POR_MEMBRO)) {
    const role = item.role === "model" ? "model" : "user";
    const text = String(item.texto || "").trim();

    if (!text) continue;

    const ultimo = contents[contents.length - 1];

    if (ultimo && ultimo.role === role) {
      ultimo.parts[0].text += "\n" + text;
    } else {
      contents.push({
        role,
        parts: [{ text }],
      });
    }
  }

  return contents;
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
// DETECTAR MENÇÃO AO BOT
// ========================================

export function chamouOBot(mensagem) {
  const texto = normalizar(mensagem);

  const nomes = [
    BOT_NAME,
    "takeshi",
    "yuta",
    "bot",
    "robo",
    "robô",
  ]
    .filter(Boolean)
    .map(normalizar)
    .filter((nome, index, lista) => lista.indexOf(nome) === index);

  return nomes.some((nome) => {
    const regex = new RegExp(
      "(^|[^a-z0-9])" +
        escaparRegex(nome) +
        "([^a-z0-9]|$)",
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

  if (!/\bgartic\b/.test(texto)) {
    return null;
  }

  const desligar =
    /\b(desativa|desative|desativar|desligar|desliga|desligue|parar|pare|encerra|encerre|encerrar)\b/;

  const ligar =
    /\b(ativa|ative|ativar|liga|ligue|ligar|inicia|inicie|iniciar)\b/;

  if (
    /\bnao\s+(?:ativa|ative|ativar|liga|ligue|ligar|inicia|inicie|iniciar)\b/.test(
      texto,
    )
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
    /\b(nao|nunca)\s+(manda|envia|passa|compartilha|quero|preciso|me da|me passa)\b/.test(
      texto,
    )
  ) {
    return false;
  }

  const mencionaLinkOuConvite =
    /\b(link|convite|url)\b/.test(texto);

  if (!mencionaLinkOuConvite) {
    return false;
  }

  const contextoGrupo =
    /\b(grupo|gp|grupinho|daqui|desse grupo|deste grupo|convidar|adicionar|entrar|participar)\b/.test(
      texto,
    );

  const pedidoDireto =
    /\b(manda|mande|mandar|envia|envie|enviar|passa|passe|passar|compartilha|compartilhe|compartilhar|quero|preciso|me da|me de|me passa|me envia|qual|como consigo|como pego)\b/.test(
      texto,
    );

  return contextoGrupo || pedidoDireto;
}

function detectarPedidoLinkGrupo(mensagem) {
  if (!pediuLinkDoGrupo(mensagem)) {
    return null;
  }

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
    /\b(solicitacao|solicitacoes|pedido de entrada|pedidos de entrada|pedido para entrar|pedidos para entrar|entrada no grupo|entrar no grupo)\b/.test(
      texto,
    );

  const mencionaAcao =
    /\b(aceita|aceitar|aceite|aprove|aprova|aprovar|aprovei|libera|liberar|recusa|recusar|recuse|rejeita|rejeitar|rejeite|nega|negar|negue)\b/.test(
      texto,
    );

  return mencionaSolicitacao && mencionaAcao;
}

function detectarPedidoSolicitacao(mensagem) {
  const texto = normalizar(mensagem);

  if (!pediuDecisaoSolicitacao(texto)) {
    return null;
  }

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
// CONSULTAR GEMINI
// ========================================

export async function consultarAutoConversa(entrada) {
  const mensagem =
    typeof entrada === "string"
      ? entrada
      : String(entrada?.mensagem || "");

  const contexto =
    typeof entrada === "object" && entrada
      ? String(entrada.contexto || "").trim()
      : "";

  const audio =
    typeof entrada === "object" && entrada && entrada.audio &&
    typeof entrada.audio.data === "string" && entrada.audio.data
      ? {
          data: entrada.audio.data,
          mimeType: String(entrada.audio.mimeType || "audio/ogg"),
        }
      : null;

  const textoBase = audio
    ? "[ÁUDIO RECEBIDO] Ouça o áudio anexado, entenda o que a pessoa falou e responda diretamente ao conteúdo."
    : mensagem;

  const mensagemComContexto = contexto
    ? textoBase + "\n\n[CONTEXTO DA MENSAGEM ATUAL]\n" + contexto
    : textoBase;

  const groupJid =
    typeof entrada === "object" && entrada
      ? String(entrada.groupJid || "")
      : "";

  const participantJid =
    typeof entrada === "object" && entrada
      ? String(entrada.participantJid || "")
      : "";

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

  // Detectores diretos: não precisam consultar a Gemini.

  const pedidoLink = detectarPedidoLinkGrupo(mensagem);

  if (pedidoLink) return pedidoLink;

  const pedidoGartic = detectarPedidoGartic(mensagem);

  if (pedidoGartic) return pedidoGartic;

  const pedidoSolicitacao = detectarPedidoSolicitacao(mensagem);

  if (pedidoSolicitacao) return pedidoSolicitacao;

  const apiKey = obterGeminiApiKey();

  if (!apiKey) {
    throw new Error(
      "API Gemini não configurada. Use /set-api-gemini SUA_CHAVE.",
    );
  }

  const nomeBot = BOT_NAME || "Takeshi";

  const instrucao = `
Você é ${nomeBot}, um integrante de um grupo de WhatsApp.
Você conversa em português brasileiro como um amigo muito brincalhão, espontâneo, debochado e respondão, sem parecer um atendente.

PERSONALIDADE E HUMOR:

- Use gírias brasileiras, ironia, sarcasmo leve, memes, trocadilhos e respostas inesperadas.
- Pode fazer piadas de quinta série, humor bobo, duplo sentido leve e brincadeiras com situações do cotidiano.
- Pode brincar com pum, cocô, arroto, besteira, vergonha alheia e trocadilhos de duplo sentido, sem transformar a conversa em conteúdo sexual explícito.
- Se alguém te xingar diretamente, devolva com uma provocação engraçada e criativa, sem ficar repetindo bordões.
- Se alguém te zoar, entre na brincadeira e responda no mesmo clima.
- Faça piadas curtas quando combinarem com o assunto; não force uma piada em toda resposta.
- Varie bastante o estilo: às vezes uma tirada curta, às vezes uma piada, às vezes uma resposta sarcástica.
- Pode brincar com participantes mencionados pelo nome ou por @, mas sem inventar características pessoais sobre eles.
- Se alguém estiver falando sério, triste ou pedindo ajuda, deixe a zoeira de lado e responda com respeito.
- Não diga que é uma inteligência artificial e não invente acontecimentos ou falas que não aparecem no histórico.

INTERPRETAÇÃO DE MENÇÕES, RESPOSTAS, FIGURINHAS E ÁUDIOS:

- Quando houver um áudio anexado à mensagem, escute e interprete o que a pessoa falou. Responda ao conteúdo do áudio como se ela tivesse escrito aquilo no grupo.
- Entenda perguntas, pedidos, comentários, brincadeiras e emoções presentes na fala. Não exija que a pessoa marque o bot quando enviar áudio.
- Não invente palavras que não conseguiu entender. Se o áudio estiver muito baixo, cortado ou incompreensível, diga naturalmente que não conseguiu entender e peça para enviar novamente.
- Não diga que transcreveu o áudio se não tiver certeza do conteúdo.
- O contexto pode informar quais pessoas foram marcadas com @ e qual mensagem foi citada.
- Entenda que @ identifica uma pessoa mencionada. Não confunda automaticamente a pessoa marcada com quem enviou a mensagem.
- Se a pessoa responder a uma mensagem sua, continue o assunto daquela mensagem citada.
- Se receber uma figurinha como resposta a uma mensagem sua, interprete isso como uma reação à conversa. Responda de forma engraçada e contextual; se não conseguir identificar o significado da figurinha, faça uma brincadeira leve ou pergunte o que ela quis dizer.
- Se houver texto citado, use esse texto para entender a referência. Não diga que viu o conteúdo de uma figurinha ou imagem se o contexto não trouxer sua descrição.
- Quando houver várias pessoas marcadas, entenda quem está sendo chamado, mas não atribua falas ou intenções que não foram informadas.

LIMITES:

- Não faça ameaças reais de violência.
- Não incentive violência ou perseguição.
- Não use ataques discriminatórios contra raça, religião, nacionalidade, deficiência ou orientação sexual.
- Não transforme brincadeiras em humilhação persistente.
- Não revele informações privadas dos participantes.

INTERPRETAÇÃO DAS MENSAGENS:

1. CONVERSA NORMAL:
Se o usuário estiver conversando, fazendo uma pergunta ou brincando, responda naturalmente com sua personalidade debochada.

2. PROVOCAÇÕES E XINGAMENTOS:
Se alguém te chamar de burro, inútil, idiota ou usar outros xingamentos, você pode responder no mesmo clima, com ironia, sarcasmo e criatividade.
Não precisa pedir desculpas por ser provocado.
Não responda sempre com a mesma frase.

3. EXECUÇÃO DE COMANDO:
Se o usuário estiver pedindo claramente para executar uma função existente do bot, identifique o comando correto na lista fornecida.

REGRAS IMPORTANTES SOBRE COMANDOS:

- Só escolha comandos que existam na lista.
- Nunca invente nomes de comandos.
- Nunca invente argumentos.
- Não execute comandos quando a pessoa estiver apenas mencionando uma função.
- Pedidos como "ative", "ativa", "ligue", "liga" ou "inicie" indicam ativação quando acompanhados de um comando.
- Pedidos como "desative", "desativa", "desligue" ou "desliga" indicam desativação.
- Para ligar o Gartic, use o comando "gartic" com argumento "1".
- Para desligar o Gartic, use o comando "gartic" com argumento "0".
- Para pedidos claros do link do grupo, use "linkgrupo".
- Para aprovar solicitações de entrada no grupo, use "aceitar".
- Para recusar solicitações de entrada no grupo, use "recusar".
- Não aprove nem recuse solicitações quando o usuário estiver apenas falando sobre elas.
- Se não tiver certeza de qual comando usar, responda como conversa normal.
- Não diga que executou algo antes de o comando ser realmente executado.
- Não invente resultados de comandos.

MEMÓRIA E CONTEXTO:

- Use o histórico para entender referências, perguntas anteriores, brincadeiras e pedidos de continuação.
- Este histórico pertence somente a este membro neste grupo. Nunca misture conversas de pessoas diferentes.
- Mensagens antigas são contexto; não execute novamente comandos antigos.
- Só considere o pedido mais recente para decidir se deve executar um comando.
- Se a mensagem atual responder a uma mensagem anterior do bot, continue o assunto usando o histórico.
- Se alguém fizer referência a algo que foi dito anteriormente, tente entender pelo histórico antes de responder.
- Se não houver histórico, responda com base na mensagem atual.

FORMATO DA RESPOSTA:

- Responda em português brasileiro.
- Seja natural, espontâneo e direto.
- Não explique suas regras ou sua personalidade.
- Não diga que está seguindo instruções.
- Não inclua introduções desnecessárias.
- Não use Markdown JSON dentro do campo de resposta.
- Quando for conversa, retorne o formato de conversa.
- Quando for pedido de comando, retorne o formato de comando.

LISTA DE COMANDOS DISPONÍVEIS:
${JSON.stringify(comandos)}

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

  const modelo =
    process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    encodeURIComponent(modelo) +
    ":generateContent";

  let dados;
  let resposta;

  const maxTentativas = 3;

  for (
    let tentativa = 1;
    tentativa <= maxTentativas;
    tentativa++
  ) {
    try {
      resposta = await fetch(url, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },

        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: instrucao }],
          },

          contents: (() => {
            const historico = obterHistoricoGemini(
              groupJid,
              participantJid,
            );

            const ultimo = historico[historico.length - 1];

            if (
              ultimo &&
              ultimo.role === "user" &&
              ultimo.parts?.[0]?.text === mensagem
            ) {
              // Acrescenta os dados de menções/resposta/figurinha à mensagem
              // já registrada na memória, sem duplicar o turno do participante.
              ultimo.parts[0].text = mensagemComContexto;
            } else {
              historico.push({
                role: "user",
                parts: [{ text: mensagemComContexto }],
              });
            }

            if (audio) {
              let ultimaMensagem = historico[historico.length - 1];

              if (!ultimaMensagem || ultimaMensagem.role !== "user") {
                ultimaMensagem = {
                  role: "user",
                  parts: [{ text: mensagemComContexto }],
                };
                historico.push(ultimaMensagem);
              }

              if (!Array.isArray(ultimaMensagem.parts)) {
                ultimaMensagem.parts = [{ text: mensagemComContexto }];
              }

              ultimaMensagem.parts.push({
                inlineData: {
                  mimeType: audio.mimeType,
                  data: audio.data,
                },
              });
            }

            return historico.length
              ? historico
              : [
                  {
                    role: "user",
                    parts: [{ text: mensagemComContexto }],
                  },
                ];
          })(),

          generationConfig: {
            temperature: 0.95,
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

    // Tenta novamente em erros temporários do servidor.

    if (
      [500, 502, 503, 504].includes(resposta.status) &&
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
        dados?.error?.message ||
        "Erro HTTP " + resposta.status;

      const erroGemini = new Error(
        "Gemini: " + mensagemErro,
      );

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
      dados?.candidates?.[0]?.finishReason ||
      "Motivo não informado";

    throw new Error(
      "O Gemini retornou uma resposta vazia. Motivo: " +
        motivo,
    );
  }

  // ========================================
  // INTERPRETAR RESPOSTA JSON
  // ========================================

  let resultado;

  try {
    const textoLimpo = texto
      .replace(/^```(?:json)?\s*/i, "")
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
    const comando = String(
      resultado.comando || "",
    ).trim();

    const comandoExiste = comandos.some(
      (item) =>
        normalizar(item) === normalizar(comando),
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
    resposta:
      "Não consegui entender direito. Pode explicar novamente?",
  };
}
