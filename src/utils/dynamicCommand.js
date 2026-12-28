/**
 * Direcionador de comandos.
 * Integração com auto-conversa Gemini.
 * @author Dev Gui
 */

import { BOT_EMOJI, ONLY_GROUP_ID } from "../config.js";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";

import {
  DangerError,
  InvalidParameterError,
  WarningError,
} from "../errors/index.js";

import {
  checkPermission,
  hasTypeAndCommand,
  isAdmin,
  isBotOwner,
  isLink,
  verifyPrefix,
} from "../middlewares/index.js";

import { processAutoSticker } from "../services/sticker.js";
import { badMacHandler } from "./badMacHandler.js";

import {
  getAutoResponderResponse,
  getPrefix,
  isActiveAntiLinkGroup,
  isActiveAutoResponderGroup,
  isActiveAutoStickerGroup,
  isActiveGroup,
  isActiveOnlyAdmins,
} from "./database.js";

import {
  findCommandImport,
  readCommandImports,
  formatCommand,
} from "./index.js";

import {
  chamouOBot,
  consultarAutoConversa,
  isActiveAutoConversaGroup,
  pediuLinkDoGrupo,
  pediuDecisaoSolicitacao,
  registrarMensagemAutoConversa,
  salvarRespostaAutoConversa,
} from "./autoConversa.js";

import { errorLog } from "./logger.js";
import { consumirEscolhaNick } from "./nickPendentes.js";

// ========================================
// DETECÇÃO DE PERGUNTAS SOBRE O PREFIXO
// ========================================

function normalizarTexto(texto) {
  return String(texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[!?.,;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pediuPrefixo(texto) {
  const t = normalizarTexto(texto);

  const padroes = [
    /^prefixo$/,
    /^qual (e )?(o )?prefixo( do bot)?$/,
    /^qual prefixo (eu )?(uso|utilizo)$/,
    /^me (diz|fala|informa|passa|manda|mostra) (qual e )?(o )?prefixo$/,
    /^(diz|fala|informa|passa|manda|mostra) (pra mim )?(qual e )?(o )?prefixo$/,
    /^alguem sabe (qual e )?(o )?prefixo$/,
    /^como (descubro|vejo|sei) (qual e )?(o )?prefixo$/,
    /^qual e o prefixo que o bot usa$/,
    /^qual prefixo do bot$/,
  ];

  return padroes.some((regex) => regex.test(t));
}

// ========================================
// DETECTAR RESPOSTA A UMA MENSAGEM DO BOT
// ========================================

function respondeuMensagemDoBot(webMessage, socket) {
  const idsBot = obterIdsBot(socket);
  if (!idsBot.length) return false;

  let respondeu = false;
  percorrerMensagem(webMessage?.message, (atual) => {
    const participante = normalizarJidAuto(atual.contextInfo?.participant);
    if (participante && idsBot.includes(participante)) respondeu = true;
  });

  return respondeu;
}

// Só considera a figurinha uma resposta válida quando o contexto dela
// aponta diretamente para uma mensagem enviada pelo próprio bot.
function figurinhaRespondeuMensagemDoBot(webMessage, socket) {
  const idsBot = obterIdsBot(socket);
  if (!idsBot.length) return false;

  let respondeu = false;

  percorrerMensagem(webMessage?.message, (atual) => {
    if (!atual.stickerMessage) return;

    const participanteCitado = normalizarJidAuto(
      atual.stickerMessage.contextInfo?.participant ||
      atual.contextInfo?.participant,
    );

    if (participanteCitado && idsBot.includes(participanteCitado)) {
      respondeu = true;
    }
  });

  return respondeu;
}

// ========================================
// CONTEXTO DE MENÇÕES, RESPOSTAS E FIGURINHAS
// ========================================

function normalizarJidAuto(jid) {
  return String(jid || "").replace(/:\d+@/, "@").trim().toLowerCase();
}

function obterIdsBot(socket) {
  return [
    socket?.user?.id,
    socket?.user?.lid,
  ].filter(Boolean).map(normalizarJidAuto);
}

function percorrerMensagem(mensagem, callback) {
  const pendentes = [mensagem];
  const visitados = new Set();

  while (pendentes.length) {
    const atual = pendentes.pop();
    if (!atual || typeof atual !== "object" || visitados.has(atual)) continue;
    visitados.add(atual);
    callback(atual);

    for (const [chave, valor] of Object.entries(atual)) {
      if (chave === "contextInfo" || chave === "messageContextInfo") continue;
      if (valor && typeof valor === "object") pendentes.push(valor);
    }
  }
}

function extrairTextoDeMensagem(mensagem) {
  if (!mensagem || typeof mensagem !== "object") return "";
  const partes = [];

  percorrerMensagem(mensagem, (atual) => {
    for (const chave of ["conversation", "text", "caption", "title"]) {
      if (typeof atual[chave] === "string" && atual[chave].trim()) {
        partes.push(atual[chave].trim());
      }
    }
  });

  return [...new Set(partes)].join(" ").slice(0, 2500);
}

function obterContextoInteracao(webMessage, socket, textoOriginal) {
  const raiz = webMessage?.message || {};
  const contextos = [];
  const mencoes = new Set();
  let mensagemCitada = "";
  let participanteCitado = "";
  let temFigurinha = false;
  let temAudio = false;
  let temImagem = false;
  let temVideo = false;

  percorrerMensagem(raiz, (atual) => {
    if (atual.contextInfo && typeof atual.contextInfo === "object") {
      contextos.push(atual.contextInfo);
    }
    if (atual.messageContextInfo && typeof atual.messageContextInfo === "object") {
      contextos.push(atual.messageContextInfo);
    }
    if (atual.stickerMessage) temFigurinha = true;
    if (atual.audioMessage) temAudio = true;
    if (atual.imageMessage) temImagem = true;
    if (atual.videoMessage) temVideo = true;
  });

  for (const contexto of contextos) {
    const lista = contexto.mentionedJid || contexto.mentionedJids || [];
    for (const jid of Array.isArray(lista) ? lista : []) {
      if (jid) mencoes.add(String(jid));
    }

    if (!mensagemCitada && contexto.quotedMessage) {
      mensagemCitada = extrairTextoDeMensagem(contexto.quotedMessage);
      participanteCitado = String(contexto.participant || "");
      if (!mensagemCitada) {
        if (contexto.quotedMessage.stickerMessage) {
          mensagemCitada = "[figurinha enviada anteriormente]";
        } else if (contexto.quotedMessage.imageMessage) {
          mensagemCitada = "[imagem enviada anteriormente]";
        } else if (contexto.quotedMessage.videoMessage) {
          mensagemCitada = "[vídeo enviado anteriormente]";
        }
      }
    }
  }

  const idsBot = obterIdsBot(socket);
  const marcouBot = [...mencoes].some((jid) => idsBot.includes(normalizarJidAuto(jid)));
  const respondeuBot = respondeuMensagemDoBot(webMessage, socket) ||
    (participanteCitado && idsBot.includes(normalizarJidAuto(participanteCitado)));
  const figurinhaRespondeuBot = temFigurinha &&
    figurinhaRespondeuMensagemDoBot(webMessage, socket);

  const detalhes = [];
  if (mensagemCitada) {
    detalhes.push("Mensagem citada: " + mensagemCitada);
  }
  if (participanteCitado) {
    detalhes.push("Autor da mensagem citada: " + participanteCitado);
  }
  if (mencoes.size) {
    detalhes.push(
      "Pessoas marcadas nesta mensagem: " +
      [...mencoes].map((jid) => "@" + String(jid).split("@")[0]).join(", ")
    );
  }
  if (temFigurinha) detalhes.push("A mensagem atual contém uma figurinha.");
  if (figurinhaRespondeuBot) detalhes.push("A figurinha foi enviada como resposta direta a uma mensagem do bot.");
  if (temAudio) detalhes.push("A mensagem atual contém um áudio.");
  if (temImagem) detalhes.push("A mensagem atual contém uma imagem.");
  if (temVideo) detalhes.push("A mensagem atual contém um vídeo.");
  if (textoOriginal) detalhes.push("Texto recebido: " + textoOriginal);

  return {
    marcouBot,
    respondeuBot,
    figurinhaRespondeuBot,
    temFigurinha,
    temAudio,
    mencoes: [...mencoes],
    mensagemCitada,
    textoContexto: detalhes.join("\n"),
  };
}

function obterTextoParaAutoConversa(fullMessage, contexto) {
  const texto = String(fullMessage || "").trim();
  if (texto && texto !== "#auto-command") return texto;
  if (contexto?.temAudio) return "[A pessoa enviou um áudio]";
  if (contexto?.temFigurinha) return "[A pessoa enviou uma figurinha]";
  return "[A pessoa enviou uma mensagem de mídia]";
}

function obterAudioMessage(webMessage) {
  let audio = null;
  percorrerMensagem(webMessage?.message, (atual) => {
    if (!audio && atual.audioMessage) audio = atual.audioMessage;
  });
  return audio;
}

// ========================================
// DETALHAMENTO DE ERROS
// ========================================

function detalharErroAutoConversa(error) {
  const partes = [];

  partes.push(
    "Mensagem: " +
      (error?.message || String(error)),
  );

  if (error?.response?.status) {
    partes.push("HTTP: " + error.response.status);
  }

  if (error?.response?.data) {
    try {
      partes.push(
        "Resposta da API: " +
          JSON.stringify(error.response.data, null, 2),
      );
    } catch {
      partes.push(
        "Resposta da API: " +
          String(error.response.data),
      );
    }
  }

  if (error?.cause) {
    partes.push(
      "Causa: " +
        (error.cause.stack ||
          error.cause.message ||
          String(error.cause)),
    );
  }

  if (error?.stack) {
    partes.push("Stack: " + error.stack);
  }

  return partes.join("\n");
}

// ========================================
// CATÁLOGO DE COMANDOS
// ========================================

let catalogoComandos = null;

async function obterCatalogoComandos() {
  if (!catalogoComandos) {
    catalogoComandos = readCommandImports()
      .then((categorias) => {
        const lista = [];

        for (const comandos of Object.values(categorias)) {
          for (const comando of comandos || []) {
            if (!comando || !Array.isArray(comando.commands)) {
              continue;
            }

            for (const nome of comando.commands) {
              const normalizado = formatCommand(nome);

              if (!normalizado) continue;

              lista.push({
                nome,
                normalizado,
                comando: comando.name,
              });
            }
          }
        }

        return lista;
      })
      .catch((error) => {
        catalogoComandos = null;

        errorLog(
          "Erro ao carregar catálogo de comandos: " +
            (error?.stack || error?.message || String(error)),
        );

        return [];
      });
  }

  return catalogoComandos;
}

// ========================================
// DISTÂNCIA ENTRE PALAVRAS
// ========================================

function distanciaTexto(a, b) {
  const matriz = Array.from(
    { length: a.length + 1 },
    () => [],
  );

  for (let i = 0; i <= a.length; i++) {
    matriz[i][0] = i;
  }

  for (let j = 0; j <= b.length; j++) {
    matriz[0][j] = j;
  }

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;

      matriz[i][j] = Math.min(
        matriz[i - 1][j] + 1,
        matriz[i][j - 1] + 1,
        matriz[i - 1][j - 1] + custo,
      );
    }
  }

  return matriz[a.length][b.length];
}

// ========================================
// COMANDOS SEMELHANTES
// ========================================

async function encontrarComandosParecidos(nomeDigitado) {
  const procurado = formatCommand(nomeDigitado);

  if (!procurado || procurado.length < 2) {
    return [];
  }

  const catalogo = await obterCatalogoComandos();

  const limite =
    procurado.length <= 4
      ? 1
      : procurado.length <= 8
        ? 2
        : 3;

  const resultados = catalogo
    .filter((item) => item.normalizado !== procurado)
    .map((item) => {
      const distancia = distanciaTexto(
        procurado,
        item.normalizado,
      );

      const comecaIgual =
        item.normalizado.startsWith(procurado) ||
        procurado.startsWith(item.normalizado);

      return {
        ...item,
        distancia,
        comecaIgual,
      };
    })
    .filter(
      (item) =>
        item.distancia <= limite || item.comecaIgual,
    )
    .sort((a, b) => {
      if (a.distancia !== b.distancia) {
        return a.distancia - b.distancia;
      }

      return Number(b.comecaIgual) - Number(a.comecaIgual);
    });

  const unicos = [];
  const vistos = new Set();

  for (const item of resultados) {
    const chave = item.comando || item.normalizado;

    if (vistos.has(chave)) continue;

    vistos.add(chave);
    unicos.push(item);

    if (unicos.length >= 3) break;
  }

  return unicos;
}

// ========================================
// COMANDO NÃO ENCONTRADO
// ========================================

async function responderComandoInexistente({
  commandName,
  groupPrefix,
  sendWarningReply,
}) {
  const prefixo = groupPrefix || "/";
  const similares = await encontrarComandosParecidos(commandName);

  let mensagem =
    "❌ *Comando não encontrado!*\n\n" +
    "Você digitou: *" + prefixo + commandName + "*";

  if (similares.length) {
    mensagem += "\n\n🔎 *Você quis dizer?*\n";

    similares.forEach((item, index) => {
      mensagem +=
        index + 1 + ". *" + prefixo + item.nome + "*\n";
    });
  } else {
    mensagem +=
      "\n\nNão encontrei comandos parecidos com o que você digitou.";
  }

  mensagem +=
    "\n\n📜 Use *" +
    prefixo +
    "menubot* para ver os comandos disponíveis.";

  await sendWarningReply(mensagem);
}

// ========================================
// EXECUÇÃO DE COMANDO PELA IA
// ========================================

async function executarComandoPelaIA({
  resultado,
  paramsHandler,
  startProcess,
  groupPrefix,
}) {
  const {
    remoteJid,
    userLid,
    socket,
    sendReply,
  } = paramsHandler;

  const catalogo = await obterCatalogoComandos();

  const aliasSolicitado = formatCommand(resultado.comando);

  const aliasEncontrado = catalogo.find(
    (item) => item.normalizado === aliasSolicitado,
  );

  if (!aliasEncontrado) {
    await sendReply(
      "Não encontrei esse comando no meu sistema. Confira o menu de comandos.",
    );
    return;
  }

  const comandoIA = await findCommandImport(
    aliasEncontrado.nome,
  );

  const tipoIA = comandoIA?.type;
  const comandoEncontrado = comandoIA?.command;

  if (
    !hasTypeAndCommand({
      type: tipoIA,
      command: comandoEncontrado,
    })
  ) {
    await sendReply(
      "Não consegui localizar esse comando para executar.",
    );
    return;
  }

  const argumentosIA = Array.isArray(resultado.argumentos)
    ? resultado.argumentos.map((item) => String(item))
    : [];

  const podeExecutar = await checkPermission({
    ...paramsHandler,
    commandName: aliasEncontrado.nome,
    type: tipoIA,
  });

  if (!podeExecutar) {
    await sendReply(
      "Você não tem permissão para executar esse comando.",
    );
    return;
  }

  if (
    isActiveOnlyAdmins(remoteJid) &&
    !(await isAdmin({ remoteJid, userLid, socket }))
  ) {
    await sendReply(
      "Neste grupo, somente administradores podem executar comandos.",
    );
    return;
  }

  if (!isActiveGroup(remoteJid)) {
    await sendReply(
      "Este grupo está desativado. Ative o bot antes de usar comandos.",
    );
    return;
  }

  const mensagemComando =
    groupPrefix +
    aliasEncontrado.nome +
    (argumentosIA.length
      ? " " + argumentosIA.join(" ")
      : "");

  try {
    await comandoEncontrado.handle({
      ...paramsHandler,
      commandName: aliasEncontrado.nome,
      args: argumentosIA,
      fullArgs: argumentosIA.join(" "),
      fullMessage: mensagemComando,
      prefix: groupPrefix,
      type: tipoIA,
      startProcess,
    });
  } catch (error) {
    if (
      error instanceof InvalidParameterError ||
      error instanceof WarningError ||
      error instanceof DangerError
    ) {
      await sendReply(error.message);
      return;
    }

    if (
      badMacHandler.handleError(
        error,
        "command:" + comandoEncontrado.name,
      )
    ) {
      await sendReply(
        "Erro temporário de sincronização. Tente novamente em alguns segundos.",
      );
      return;
    }

    if (badMacHandler.isSessionError(error)) {
      errorLog(
        "Erro de sessão durante comando pela IA: " +
          (error.stack || error.message),
      );

      await sendReply(
        "Erro de comunicação. Tente novamente em alguns segundos.",
      );
      return;
    }

    errorLog(
      "Erro ao executar comando pela auto-conversa (" +
        comandoEncontrado.name +
        "): " +
        (error?.stack || error?.message || String(error)),
    );

    await sendReply(
      "Tentei executar o comando, mas ocorreu um erro. Use o comando normalmente com o prefixo para conferir.",
    );
  }
}

// ========================================
// DIRECIONADOR PRINCIPAL
// ========================================

/**
 * @param {CommandHandleProps} paramsHandler
 * @param {number} startProcess
 */
export async function dynamicCommand(paramsHandler, startProcess) {
  const {
    commandName,
    fullMessage,
    prefix,
    remoteJid,
    sendErrorReply,
    sendReact,
    sendReply,
    sendWarningReply,
    socket,
    userLid,
    webMessage,
  } = paramsHandler;

  const activeGroup = isActiveGroup(remoteJid);

  // ========================================
  // ANTI-LINK
  // ========================================

  if (
    activeGroup &&
    isActiveAntiLinkGroup(remoteJid) &&
    isLink(fullMessage)
  ) {
    if (!userLid) return;

    if (!(await isAdmin({ remoteJid, userLid, socket }))) {
      await socket.groupParticipantsUpdate(
        remoteJid,
        [userLid],
        "remove",
      );

      await sendReply(
        "Anti-link ativado! Você foi removido por enviar um link!",
      );

      await socket.sendMessage(remoteJid, {
        delete: {
          remoteJid,
          fromMe: false,
          id: webMessage.key.id,
          participant: webMessage.key.participant,
        },
      });

      return;
    }
  }

  let resolvedCommand;

  // ========================================
  // FIGURINHA AUTOMÁTICA
  // ========================================

  if (
    activeGroup &&
    isActiveAutoStickerGroup(remoteJid)
  ) {
    if (
      (webMessage.message?.imageMessage ||
        webMessage.message?.videoMessage) &&
      verifyPrefix(prefix, remoteJid)
    ) {
      resolvedCommand = await findCommandImport(commandName);
    }

    if (
      resolvedCommand?.command?.name !== "sticker-audio" &&
      await processAutoSticker(paramsHandler)
    ) {
      return;
    }
  }

  const { type, command } =
    resolvedCommand ?? await findCommandImport(commandName);

  if (ONLY_GROUP_ID && ONLY_GROUP_ID !== remoteJid) {
    return;
  }

  const groupPrefix = getPrefix(remoteJid);

  // ========================================
  // SELEÇÃO DE NICK (1 A 20)
  // A escolha só vale para quem solicitou o /nick neste grupo.
  // É processada antes da memória e da IA para não virar conversa.
  // ========================================

  if (
    paramsHandler.isGroup &&
    !verifyPrefix(prefix, remoteJid) &&
    /^\s*(?:[1-9]|1\d|20)\s*$/.test(String(fullMessage || ""))
  ) {
    const participanteNick =
      userLid ||
      webMessage?.key?.participant ||
      webMessage?.key?.remoteJid;

    if (participanteNick) {
      const escolhaNick = consumirEscolhaNick({
        groupJid: remoteJid,
        participantJid: participanteNick,
        numero: Number(String(fullMessage).trim()),
      });

      if (escolhaNick) {
        await sendReply(
          "✨ *Seu nick estilizado:*\n\n" +
            escolhaNick +
            "\n\nUse /nick palavra para criar outra lista."
        );

        return;
      }
    }
  }

  // Registra texto e mídias relevantes para que a IA tenha contexto.
  const textoRecebido = fullMessage === "#auto-command" ? "" : fullMessage;
  const contextoInteracao = obterContextoInteracao(webMessage, socket, textoRecebido);
  const mensagemAutoConversa = obterTextoParaAutoConversa(
    fullMessage,
    contextoInteracao,
  );

  if (
    paramsHandler.isGroup &&
    isActiveAutoConversaGroup(remoteJid) &&
    !webMessage?.key?.fromMe
  ) {
    const participante = userLid || webMessage?.key?.participant;

    if (participante && mensagemAutoConversa) {
      try {
        registrarMensagemAutoConversa({
          groupJid: remoteJid,
          participantJid: participante,
          mensagem: mensagemAutoConversa,
          messageId: webMessage?.key?.id,
        });
      } catch (error) {
        errorLog(
          "[AUTO-CONVERSA MEMÓRIA] " +
            (error?.stack || error?.message || String(error)),
        );
      }
    }
  }

  // ========================================
  // GRUPOS ATIVOS
  // ========================================

  if (activeGroup) {
    if (!verifyPrefix(prefix, remoteJid)) {
      // AUTO-RESPOSTA NORMAL

      if (isActiveAutoResponderGroup(remoteJid)) {
        const response = getAutoResponderResponse(fullMessage);

        if (response) {
          await sendReply(response);
        }
      }

      // PERGUNTA DIRETA SOBRE O PREFIXO

      if (pediuPrefixo(fullMessage)) {
        await sendReact(BOT_EMOJI);

        await sendReply(
          "🤖 *PREFIXO DO BOT*\n\n" +
            "Meu prefixo atual é: *" +
            groupPrefix +
            "*\n\n" +
            "Use *" +
            groupPrefix +
            "menubot* para abrir o menu de comandos.",
        );

        return;
      }

      // ========================================
      // AUTO-CONVERSA GEMINI
      // ========================================

      // Áudios continuam acionando a IA automaticamente.
      // Figurinha só aciona quando é uma resposta direta a uma mensagem do bot.
      // Os demais gatilhos (menção, resposta em texto e pedidos específicos)
      // continuam funcionando normalmente para mensagens que não são figurinhas.
      const gatilhoAutoConversa = contextoInteracao.temAudio ||
        (contextoInteracao.temFigurinha
          ? contextoInteracao.figurinhaRespondeuBot
          : (
              chamouOBot(mensagemAutoConversa) ||
              contextoInteracao.marcouBot ||
              contextoInteracao.respondeuBot ||
              pediuLinkDoGrupo(mensagemAutoConversa) ||
              pediuDecisaoSolicitacao(mensagemAutoConversa)
            ));

      if (
        paramsHandler.isGroup &&
        isActiveAutoConversaGroup(remoteJid) &&
        gatilhoAutoConversa
      ) {
        try {
          const catalogo = await obterCatalogoComandos();

          const participante = userLid || webMessage?.key?.participant;
          let audioParaGemini = null;

          if (contextoInteracao.temAudio) {
            if (typeof paramsHandler.downloadAudio !== "function") {
              throw new Error("A função de baixar áudio não está disponível no carregamento do bot.");
            }

            const caminhoAudio = await paramsHandler.downloadAudio(
              webMessage,
              "takeshi_auto_audio_" + randomUUID(),
            );

            if (!caminhoAudio) {
              throw new Error("Não foi possível baixar o áudio enviado no WhatsApp.");
            }

            try {
              const bufferAudio = await fs.readFile(caminhoAudio);
              if (!bufferAudio.length) {
                throw new Error("O áudio baixado está vazio.");
              }
              if (bufferAudio.length > 20 * 1024 * 1024) {
                throw new Error("O áudio é maior que 20 MB e não será enviado à Gemini.");
              }

              const audioMessage = obterAudioMessage(webMessage);
              const mimeType = String(audioMessage?.mimetype || "audio/ogg")
                .split(";")[0]
                .trim()
                .toLowerCase();

              audioParaGemini = {
                data: bufferAudio.toString("base64"),
                mimeType: mimeType.startsWith("audio/") ? mimeType : "audio/ogg",
              };
            } finally {
              await fs.unlink(caminhoAudio).catch(() => {});
            }
          }

          const resultado = await consultarAutoConversa({
            mensagem: mensagemAutoConversa,
            contexto: contextoInteracao.textoContexto,
            audio: audioParaGemini,
            groupJid: remoteJid,
            participantJid: participante,
            comandos: catalogo
              .map((item) => item.nome)
              .filter(Boolean)
              .slice(0, 300),
          });

          if (!resultado || typeof resultado !== "object") {
            throw new Error(
              "A auto-conversa retornou uma resposta vazia ou inválida.",
            );
          }

          if (resultado.tipo === "conversa") {
            if (resultado.resposta) {
              await sendReply(resultado.resposta);

              if (participante) {
                salvarRespostaAutoConversa({
                  groupJid: remoteJid,
                  participantJid: participante,
                  resposta: resultado.resposta,
                });
              }
            }

            return;
          }

          if (resultado.tipo === "comando") {
            await executarComandoPelaIA({
              resultado,
              paramsHandler,
              startProcess,
              groupPrefix,
            });

            return;
          }

          throw new Error(
            "Tipo de resposta desconhecido da Gemini: " +
              String(resultado.tipo),
          );
        } catch (error) {
          const detalhes = detalharErroAutoConversa(error);

          console.error(
            "\n========== ERRO COMPLETO GEMINI ==========\n" +
              detalhes +
              "\n==========================================\n",
          );

          errorLog("[AUTO-CONVERSA GEMINI] " + detalhes);

          let mensagem =
            "Tive um problema ao consultar a Gemini.";

          const status = error?.response?.status;

          if (status === 400) {
            mensagem =
              "A Gemini recusou a solicitação. Verifique o modelo e a configuração da API.";
          } else if (status === 401 || status === 403) {
            mensagem =
              "A chave da API Gemini parece inválida ou sem permissão. Peça ao dono para configurá-la novamente.";
          } else if (status === 429) {
            mensagem =
              "A API Gemini atingiu o limite de solicitações. Tente novamente mais tarde.";
          } else if (
            status === 502 ||
            status === 503 ||
            status === 504
          ) {
            mensagem =
              "A Gemini está temporariamente sobrecarregada. Tente novamente em alguns instantes.";
          } else if (
            error?.name === "TimeoutError" ||
            error?.name === "AbortError" ||
            error?.cause?.code === "ENOTFOUND" ||
            error?.cause?.code === "ECONNRESET"
          ) {
            mensagem =
              "Não consegui conectar à API Gemini. Verifique sua internet e tente novamente.";
          }

          await sendReply(mensagem);
          return;
        }
      }

      return;
    }

    // ========================================
    // COMANDOS COM PREFIXO
    // ========================================

    if (!hasTypeAndCommand({ type, command })) {
      await responderComandoInexistente({
        commandName,
        groupPrefix,
        sendWarningReply,
      });

      return;
    }

    if (!(await checkPermission({ type, ...paramsHandler }))) {
      await sendErrorReply(
        "*Você não tem permissão para executar este comando!*",
      );

      return;
    }

    if (
      isActiveOnlyAdmins(remoteJid) &&
      !(await isAdmin({ remoteJid, userLid, socket }))
    ) {
      await sendWarningReply(
        "*Somente administradores podem executar comandos!*",
      );

      return;
    }
  }

  // ========================================
  // GRUPOS DESATIVADOS
  // ========================================

  if (!isBotOwner({ userLid }) && !activeGroup) {
    if (
      verifyPrefix(prefix, remoteJid) &&
      hasTypeAndCommand({ type, command })
    ) {
      if (command.name !== "on") {
        await sendWarningReply(
          "*Este grupo está desativado!* Peça para o dono do grupo ativar o bot!",
        );

        return;
      }

      if (!(await checkPermission({ type, ...paramsHandler }))) {
        await sendErrorReply(
          "*Você não tem permissão para executar este comando!*",
        );

        return;
      }
    } else if (verifyPrefix(prefix, remoteJid)) {
      await responderComandoInexistente({
        commandName,
        groupPrefix,
        sendWarningReply,
      });

      return;
    } else {
      return;
    }
  }

  // ========================================
  // VERIFICAR PREFIXO
  // ========================================

  if (!verifyPrefix(prefix, remoteJid)) {
    return;
  }

  if (fullMessage === groupPrefix) {
    await sendReact(BOT_EMOJI);

    await sendReply(
      "*Este é meu prefixo!* Use\n*" +
        groupPrefix +
        "menubot* para abrir o menu interativo e ver os comandos disponíveis!",
    );

    return;
  }

  if (!hasTypeAndCommand({ type, command })) {
    await responderComandoInexistente({
      commandName,
      groupPrefix,
      sendWarningReply,
    });

    return;
  }

  // ========================================
  // EXECUÇÃO NORMAL DO COMANDO
  // ========================================

  try {
    await command.handle({
      ...paramsHandler,
      type,
      startProcess,
    });
  } catch (error) {
    if (
      badMacHandler.handleError(
        error,
        "command:" + command?.name,
      )
    ) {
      await sendWarningReply(
        "*Erro temporário de sincronização.* Tente novamente em alguns segundos.",
      );

      return;
    }

    if (badMacHandler.isSessionError(error)) {
      errorLog(
        "Erro de sessão durante execução de comando " +
          command?.name +
          ": " +
          (error.stack || error.message),
      );

      await sendWarningReply(
        "*Erro de comunicação.* Tente executar o comando novamente.",
      );

      return;
    }

    if (error instanceof InvalidParameterError) {
      await sendWarningReply(
        "*Parâmetros inválidos!* " + error.message,
      );
    } else if (error instanceof WarningError) {
      await sendWarningReply(error.message);
    } else if (error instanceof DangerError) {
      await sendErrorReply(error.message);
    } else if (error.isAxiosError) {
      const messageText =
        error.response?.data?.message || error.message;

      const url =
        error.config?.url || "URL não disponível";

      const isSpiderAPIError =
        url.includes("api.spiderx.com.br");

      await sendErrorReply(
        "*Ocorreu um erro ao executar uma chamada remota para " +
          (isSpiderAPIError ? "a Spider X API" : url) +
          " no comando " +
          command.name +
          "!\n\n" +
          "📄 *Detalhes:* " +
          messageText,
      );
    } else {
      errorLog(
        "*Erro ao executar comando*: " +
          (error?.stack || error?.message || String(error)),
      );

      await sendErrorReply(
        "*Ocorreu um erro ao executar o comando " +
          command.name +
          "!\n\n" +
          "📄 *Detalhes:* " +
          error.message,
      );
    }
  }
}
