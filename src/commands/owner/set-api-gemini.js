import { PREFIX } from "../../config.js";
import { WarningError, InvalidParameterError } from "../../errors/index.js";
import {
  salvarGeminiApiKey,
  temGeminiApiKey,
} from "../../utils/autoConversa.js";
import {
  ehPrincipal,
  idsDoRemetente,
} from "../../utils/donos.js";

export default {
  name: "set-api-gemini",
  description: "Configura a chave da API Gemini da auto-conversa.",
  commands: ["set-api-gemini", "setapigemini"],
  usage: `${PREFIX}set-api-gemini SUA_API_KEY`,

  handle: async ({
    args,
    userLid,
    webMessage,
    sendSuccessReply,
  }) => {
    const remetente = idsDoRemetente({
      userLid,
      webMessage,
    });

    if (!ehPrincipal(remetente)) {
      throw new WarningError(
        "Somente o dono principal pode configurar a API do Gemini.",
      );
    }

    const apiKey = args.join("").trim();

    if (!apiKey) {
      throw new InvalidParameterError(
        `Informe a chave da API. Exemplo: ${PREFIX}set-api-gemini SUA_CHAVE`,
      );
    }

    if (/\s/.test(apiKey)) {
      throw new InvalidParameterError(
        "A chave da API não pode conter espaços.",
      );
    }

    salvarGeminiApiKey(apiKey);

    await sendSuccessReply(
      "API do Gemini configurada com sucesso! A auto-conversa já pode utilizá-la.",
    );
  },
};