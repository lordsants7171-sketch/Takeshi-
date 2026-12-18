import fs from "node:fs";
import {
  PREFIX,
} from "../../config.js";

import {
  DangerError,
  InvalidParameterError,
  WarningError,
} from "../../errors/index.js";

import {
  getViewOnceMessage,
  unwrapMessageContent,
} from "../../utils/viewOnceCache.js";

/**
 * Procura o contextInfo dentro da mensagem.
 * Isso permite localizar a mensagem que o usuário citou.
 */
function encontrarContextInfo(mensagem) {
  if (!mensagem || typeof mensagem !== "object") {
    return null;
  }

  const pendentes = [mensagem];
  const visitados = new Set();

  while (pendentes.length) {
    const atual = pendentes.shift();

    if (!atual || typeof atual !== "object") {
      continue;
    }

    if (visitados.has(atual)) {
      continue;
    }

    visitados.add(atual);

    if (atual.contextInfo) {
      return atual.contextInfo;
    }

    for (const valor of Object.values(atual)) {
      if (valor && typeof valor === "object") {
        pendentes.push(valor);
      }
    }
  }

  return null;
}

/**
 * Desembrulha mensagens temporárias e de visualização única.
 */
function extrairConteudo(mensagem) {
  if (!mensagem || typeof mensagem !== "object") {
    return {};
  }

  let atual = mensagem;

  for (let i = 0; i < 10; i++) {
    let proximo = null;

    try {
      const resultado = unwrapMessageContent(atual);

      if (resultado?.message) {
        proximo = resultado.message;
      } else if (
        resultado &&
        typeof resultado === "object" &&
        resultado !== atual
      ) {
        proximo = resultado;
      }
    } catch {
      // Continua tentando os formatos conhecidos.
    }

    if (!proximo || proximo === atual) {
      proximo =
        atual.ephemeralMessage?.message ||
        atual.viewOnceMessage?.message ||
        atual.viewOnceMessageV2?.message ||
        atual.viewOnceMessageV2Extension?.message ||
        atual.documentWithCaptionMessage?.message ||
        null;
    }

    if (!proximo || proximo === atual) {
      break;
    }

    atual = proximo;
  }

  return atual || {};
}

/**
 * Identifica o tipo de conteúdo da mensagem citada.
 */
function identificarTipo(conteudo) {
  if (conteudo?.imageMessage) {
    return "imagem";
  }

  if (conteudo?.videoMessage) {
    return "video";
  }

  if (conteudo?.audioMessage) {
    return "audio";
  }

  if (
    conteudo?.conversation ||
    conteudo?.extendedTextMessage?.text
  ) {
    return "texto";
  }

  return null;
}

/**
 * Recupera texto de uma mensagem citada.
 */
function extrairTexto(conteudo, contextInfo, webMessage) {
  const texto =
    conteudo?.conversation ||
    conteudo?.extendedTextMessage?.text;

  if (texto) {
    return texto;
  }

  const mensagemEmCache = getViewOnceMessage({
    chatJid: webMessage?.key?.remoteJid,
    id: contextInfo?.stanzaId,
    type: "extendedTextMessage",
  });

  return mensagemEmCache?.text || null;
}

export default {
  name: "revelar",

  description:
    "Revela texto, imagem, vídeo ou áudio de visualização única",

  commands: ["revelar", "rv", "reveal"],

  usage: `${PREFIX}revelar (responda à mensagem de visualização única).`,

  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    webMessage,
    socket,
    sendSuccessReact,
    sendWaitReact,
    sendImageFromFile,
    sendVideoFromFile,
    sendAudioFromFile,
    sendReply,
    downloadImage,
    downloadVideo,
    downloadAudio,
  }) => {
    const contextInfo = encontrarContextInfo(
      webMessage?.message
    );

    if (!contextInfo?.quotedMessage) {
      throw new InvalidParameterError(
        "Você precisa responder diretamente à mensagem de visualização única usando /revelar."
      );
    }

    const mensagemCitada = contextInfo.quotedMessage;

    const conteudo = extrairConteudo(mensagemCitada);

    const tipo = identificarTipo(conteudo);

    // =====================================
    // REVELAR TEXTO
    // =====================================

    if (tipo === "texto") {
      const texto = extrairTexto(
        conteudo,
        contextInfo,
        webMessage
      );

      if (!texto) {
        throw new WarningError(
          "Não consegui recuperar o texto dessa mensagem. Ele pode não estar mais disponível no cache."
        );
      }

      await sendReply(
        `📝 *Mensagem revelada:*\n\n${texto}`
      );

      await sendSuccessReact();
      return;
    }

    // =====================================
    // VERIFICAR MÍDIA
    // =====================================

    if (!["imagem", "video", "audio"].includes(tipo)) {
      throw new InvalidParameterError(
        "A mensagem citada não contém texto, imagem, vídeo ou áudio compatível."
      );
    }

    await sendWaitReact();

    /*
     * Reconstrói a mensagem citada.
     *
     * O comando /revelar não deve tentar baixar a própria
     * mensagem do comando. Ele precisa baixar a mensagem
     * original que foi citada pelo usuário.
     */
    const mensagemParaBaixar = {
      key: {
        ...webMessage.key,
        remoteJid: webMessage?.key?.remoteJid,
        id: contextInfo.stanzaId,
        participant:
          contextInfo.participant ||
          webMessage?.key?.participant,
        fromMe: false,
      },

      message: conteudo,

      messageTimestamp:
        webMessage?.messageTimestamp,

      pushName:
        webMessage?.pushName,
    };

    let arquivoBaixado = null;

    try {
      // =====================================
      // IMAGEM
      // =====================================

      if (tipo === "imagem") {
        if (typeof downloadImage !== "function") {
          throw new Error(
            "A função de download de imagem não está disponível."
          );
        }

        arquivoBaixado = await downloadImage(
          mensagemParaBaixar,
          "revelar"
        );

        if (
          !arquivoBaixado ||
          !fs.existsSync(arquivoBaixado)
        ) {
          throw new WarningError(
            "Não consegui obter a imagem. O WhatsApp pode não ter entregado o conteúdo dessa visualização única ao dispositivo conectado."
          );
        }

        await sendImageFromFile(
          arquivoBaixado,
          "🖼️ *Imagem revelada!*"
        );
      }

      // =====================================
      // VÍDEO
      // =====================================

      if (tipo === "video") {
        if (typeof downloadVideo !== "function") {
          throw new Error(
            "A função de download de vídeo não está disponível."
          );
        }

        arquivoBaixado = await downloadVideo(
          mensagemParaBaixar,
          "revelar"
        );

        if (
          !arquivoBaixado ||
          !fs.existsSync(arquivoBaixado)
        ) {
          throw new WarningError(
            "Não consegui obter o vídeo. O WhatsApp pode não ter entregado o conteúdo dessa visualização única ao dispositivo conectado."
          );
        }

        await sendVideoFromFile(
          arquivoBaixado,
          "🎥 *Vídeo revelado!*"
        );
      }

      // =====================================
      // ÁUDIO
      // =====================================

      if (tipo === "audio") {
        if (typeof downloadAudio !== "function") {
          throw new Error(
            "A função de download de áudio não está disponível."
          );
        }

        arquivoBaixado = await downloadAudio(
          mensagemParaBaixar,
          "revelar"
        );

        if (
          !arquivoBaixado ||
          !fs.existsSync(arquivoBaixado)
        ) {
          throw new WarningError(
            "Não consegui obter o áudio. O WhatsApp pode não ter entregado o conteúdo dessa visualização única ao dispositivo conectado."
          );
        }

        await sendAudioFromFile(arquivoBaixado);
      }

      await sendSuccessReact();

    } catch (error) {
      if (
        error instanceof WarningError ||
        error instanceof InvalidParameterError
      ) {
        throw error;
      }

      console.error(
        "[REVELAR] Erro ao processar mídia:",
        error?.stack || error
      );

      throw new DangerError(
        "Ocorreu um erro ao revelar a mídia. Verifique se o WhatsApp entregou o conteúdo ao bot e tente novamente."
      );

    } finally {
      if (
        arquivoBaixado &&
        fs.existsSync(arquivoBaixado)
      ) {
        try {
          fs.unlinkSync(arquivoBaixado);
        } catch (erroLimpeza) {
          console.error(
            "[REVELAR] Erro ao apagar arquivo temporário:",
            erroLimpeza
          );
        }
      }
    }
  },
};
