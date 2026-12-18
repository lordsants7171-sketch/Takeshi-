/**
 * Direcionador
 * de comandos.
 *
 * @author Dev Gui
 */

import { BOT_EMOJI, ONLY_GROUP_ID } from "../config.js";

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

import { errorLog } from "./logger.js";

// Cache dos comandos disponíveis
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
        errorLog("Erro ao carregar catálogo de comandos:", error);
        return [];
      });
  }

  return catalogoComandos;
}

// Calcula a diferença entre duas palavras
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

// Procura comandos parecidos
async function encontrarComandosParecidos(nomeDigitado) {
  const procurado = formatCommand(nomeDigitado);

  if (!procurado || procurado.length < 2) {
    return [];
  }

  const catalogo = await obterCatalogoComandos();

  const limite =
    procurado.length <= 4 ? 1 :
    procurado.length <= 8 ? 2 : 3;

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
    .filter((item) =>
      item.distancia <= limite || item.comecaIgual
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

// Resposta para comandos inexistentes
async function responderComandoInexistente({
  commandName,
  groupPrefix,
  sendWarningReply,
}) {
  const prefixo = groupPrefix || "/";
  const similares = await encontrarComandosParecidos(commandName);

  let mensagem =
    `❌ *Comando não encontrado!*\n\n` +
    `Você digitou: *${prefixo}${commandName}*`;

  if (similares.length) {
    mensagem += "\n\n🔎 *Você quis dizer?*\n";

    similares.forEach((item, index) => {
      mensagem += `${index + 1}. *${prefixo}${item.nome}*\n`;
    });
  } else {
    mensagem +=
      "\n\nNão encontrei comandos parecidos com o que você digitou.";
  }

  mensagem +=
    `\n\n📜 Use *${prefixo}menubot* para ver os comandos disponíveis.`;

  await sendWarningReply(mensagem);
}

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

  if (activeGroup) {
    if (!verifyPrefix(prefix, remoteJid)) {
      if (isActiveAutoResponderGroup(remoteJid)) {
        const response = getAutoResponderResponse(fullMessage);

        if (response) {
          await sendReply(response);
        }
      }

      if (fullMessage.toLocaleLowerCase().includes("prefixo")) {
        await sendReact(BOT_EMOJI);

        await sendReply(
          `*O padrão é:* ${groupPrefix}\nUse *${groupPrefix}menubot para abrir o menu interativo e ver os comandos disponíveis!*`,
        );
      }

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

  if (!verifyPrefix(prefix, remoteJid)) {
    return;
  }

  if (fullMessage === groupPrefix) {
    await sendReact(BOT_EMOJI);

    await sendReply(
      `*Este é meu prefixo!* Use\n*${groupPrefix}menubot para abrir o menu interativo e ver os comandos disponíveis!*`,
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
        `command:${command?.name}`,
      )
    ) {
      await sendWarningReply(
        "*Erro temporário de sincronização.* Tente novamente em alguns segundos.",
      );

      return;
    }

    if (badMacHandler.isSessionError(error)) {
      errorLog(
        `Erro de sessão durante execução de comando ${command?.name}: ${error.message}`,
      );

      await sendWarningReply(
        "*Erro de comunicação.* Tente executar o comando novamente.",
      );

      return;
    }

    if (error instanceof InvalidParameterError) {
      await sendWarningReply(
        `*Parâmetros inválidos!* ${error.message}`,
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
        `*Ocorreu um erro ao executar uma chamada remota para ${
          isSpiderAPIError ? "a Spider X API" : url
        } no comando ${command.name}!\n\n` +
        `📄 *Detalhes:* ${messageText}`,
      );
    } else {
      errorLog("*Erro ao executar comando*", error);

      await sendErrorReply(
        `*Ocorreu um erro ao executar o comando ${command.name}!\n\n` +
        `📄 *Detalhes:* ${error.message}`,
      );
    }
  }
}