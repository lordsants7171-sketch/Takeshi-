```js
/**
 * Evento chamado quando uma mensagem
 * é enviada para o grupo do WhatsApp.
 *
 * @author Dev Gui
 */

import { WAMessageStubType } from "baileys";

import { DEVELOPER_MODE } from "../config.js";
import { badMacHandler } from "../utils/badMacHandler.js";
import { checkIfMemberIsMuted } from "../utils/database.js";
import { dynamicCommand } from "../utils/dynamicCommand.js";
import { isAtLeastMinutesInPast } from "../utils/index.js";
import { loadCommonFunctions } from "../utils/loadCommonFunctions.js";
import { errorLog, infoLog } from "../utils/logger.js";

import { customMiddleware } from "./customMiddleware.js";
import { messageHandler } from "./messageHandler.js";

import { recordMessageEnvelope } from "../utils/messageEnvelopeRegistry.js";
import { hasPaymentMessage } from "../utils/paymentMessage.js";
import { handleAfkReferences } from "./afkHandler.js";
import { onGroupParticipantsUpdate } from "./onGroupParticipantsUpdate.js";
import { aplicarSemPrefixo } from "../utils/noprefix.js";
import { protegerGrupo } from "../utils/guarda.js";

// 🛡️ Sistema anti-roubo de grupo
import { vigiarAdmins } from "../utils/roubogp.js";

const GROUP_PARTICIPANT_ADD =
  WAMessageStubType.GROUP_PARTICIPANT_ADD;

const GROUP_PARTICIPANT_LEAVE =
  WAMessageStubType.GROUP_PARTICIPANT_LEAVE;

const isAddOrLeave = [
  GROUP_PARTICIPANT_ADD,
  GROUP_PARTICIPANT_LEAVE,
];

export async function onMessagesUpsert({
  socket,
  messages,
  startProcess,
}) {
  if (!messages?.length) {
    return;
  }

  // Primeira passagem pelas mensagens
  for (const m of messages) {
    // 🛡️ Registra e monitora promoções e rebaixamentos
    // de administradores para o sistema roubogp.
    vigiarAdmins(socket, m);

    // Proteção dos grupos
    if (protegerGrupo(socket, m)) {
      m.__bloqueada = true;
    }

    aplicarSemPrefixo(m);
  }

  // Segunda passagem pelas mensagens
  for (const webMessage of messages) {
    if (webMessage.__bloqueada) continue;

    if (DEVELOPER_MODE) {
      infoLog(
        `\n\n⪨========== [ MENSAGEM RECEBIDA ] ==========⪩ \n\n${JSON.stringify(
          messages,
          null,
          2,
        )}`,
      );
    }

    try {
      if (!webMessage?.key?.remoteJid?.endsWith("@g.us")) {
        continue;
      }

      const timestamp = webMessage.messageTimestamp;

      recordMessageEnvelope(
        webMessage,
        hasPaymentMessage(webMessage),
      );

      if (webMessage?.message) {
        messageHandler(socket, webMessage);
      }

      if (isAtLeastMinutesInPast(timestamp)) {
        continue;
      }

      if (
        isAddOrLeave.includes(webMessage.messageStubType)
      ) {
        let action = "";

        if (
          webMessage.messageStubType === GROUP_PARTICIPANT_ADD
        ) {
          action = "add";
        } else if (
          webMessage.messageStubType === GROUP_PARTICIPANT_LEAVE
        ) {
          action = "remove";
        }

        const participant =
          webMessage.messageStubParameters?.[0];

        if (!participant) {
          continue;
        }

        await customMiddleware({
          socket,
          webMessage,
          type: "participant",
          action,
          data: participant,
          commonFunctions: null,
        });

        await onGroupParticipantsUpdate({
          data: participant,
          remoteJid: webMessage.key.remoteJid,
          socket,
          action,
        });

        continue;
      }

      if (
        checkIfMemberIsMuted(
          webMessage?.key?.remoteJid,
          webMessage?.key?.participant?.replace(
            /:[0-9][0-9]|:[0-9]/g,
            "",
          ),
        )
      ) {
        try {
          const {
            id,
            remoteJid,
            participant,
          } = webMessage.key;

          const deleteKey = {
            remoteJid,
            fromMe: false,
            id,
            participant,
          };

          await socket.sendMessage(remoteJid, {
            delete: deleteKey,
          });
        } catch (error) {
          errorLog(
            `Erro ao deletar mensagem de membro silenciado, provavelmente eu não sou administrador do grupo! ${error.message}`,
          );
        }

        continue;
      }

      const commonFunctions = loadCommonFunctions({
        socket,
        webMessage,
      });

      if (!commonFunctions) {
        continue;
      }

      await customMiddleware({
        socket,
        webMessage,
        type: "message",
        commonFunctions,
      });

      await handleAfkReferences({
        webMessage,
        commonFunctions,
      });

      await dynamicCommand(
        commonFunctions,
        startProcess,
      );

    } catch (error) {
      if (
        badMacHandler.handleError(
          error,
          "message-processing",
        )
      ) {
        continue;
      }

      if (badMacHandler.isSessionError(error)) {
        errorLog(
          `Erro de sessão ao processar mensagem: ${error.message}`,
        );
        continue;
      }

      errorLog(
        `Erro ao processar mensagem: ${error.message} | Stack: ${error.stack}`,
      );

      continue;
    }
  }
}

// Compatibilidade com o import usado em middlewares/index.js
export {
  onMessagesUpsert as onMessage,
};
```