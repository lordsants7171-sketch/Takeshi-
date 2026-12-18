import { PREFIX } from "../../config.js";
import { WarningError, InvalidParameterError } from "../../errors/index.js";
import {
  activateAutoConversaGroup,
  deactivateAutoConversaGroup,
  isActiveAutoConversaGroup,
} from "../../utils/autoConversa.js";
import {
  ehPrincipal,
  idsDoRemetente,
} from "../../utils/donos.js";

export default {
  name: "auto-conversa",
  description: "Ativa ou desativa a conversa automática com IA no grupo.",
  commands: ["auto-conversa", "autoconversa"],
  usage: `${PREFIX}auto-conversa (1/0)`,

  handle: async ({
    args,
    remoteJid,
    isGroup,
    userLid,
    webMessage,
    sendSuccessReply,
  }) => {
    if (!isGroup) {
      throw new WarningError(
        "Este comando só pode ser usado dentro de um grupo.",
      );
    }

    const remetente = idsDoRemetente({
      userLid,
      webMessage,
    });

    if (!ehPrincipal(remetente)) {
      throw new WarningError(
        "Somente o dono principal do bot pode controlar a auto-conversa.",
      );
    }

    if (!args.length) {
      throw new InvalidParameterError(
        `Use ${PREFIX}auto-conversa 1 para ativar ou ${PREFIX}auto-conversa 0 para desativar.`,
      );
    }

    const opcao = String(args[0]).trim();

    if (opcao !== "1" && opcao !== "0") {
      throw new InvalidParameterError(
        "Digite 1 para ativar ou 0 para desativar.",
      );
    }

    if (opcao === "1") {
      if (isActiveAutoConversaGroup(remoteJid)) {
        throw new WarningError(
          "A auto-conversa já está ativada neste grupo.",
        );
      }

      activateAutoConversaGroup(remoteJid);

      await sendSuccessReply(
        "Auto-conversa ativada! Agora vou conversar com os membros quando chamarem meu nome.",
      );

      return;
    }

    if (!isActiveAutoConversaGroup(remoteJid)) {
      throw new WarningError(
        "A auto-conversa já está desativada neste grupo.",
      );
    }

    deactivateAutoConversaGroup(remoteJid);

    await sendSuccessReply(
      "Auto-conversa desativada neste grupo.",
    );
  },
};