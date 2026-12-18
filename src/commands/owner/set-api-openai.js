import { PREFIX } from "../../config.js";
import {
  WarningError,
  InvalidParameterError,
} from "../../errors/index.js";
import {
  salvarOpenAIApiKey,
} from "../../utils/autoConversa.js";
import {
  ehPrincipal,
  idsDoRemetente,
} from "../../utils/donos.js";

export default {
  name: "set-api-openai",
  description: "Configura a chave da API OpenAI da auto-conversa.",
  commands: [
    "set-api-openai",
    "setapiopenai",
  ],
  usage: `${PREFIX}set-api-openai SUA_API_KEY`,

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
        "Somente o dono principal pode configurar a API OpenAI.",
      );
    }

    const apiKey = args.join("").trim();

    if (!apiKey) {
      throw new InvalidParameterError(
        `Informe sua chave. Exemplo: ${PREFIX}set-api-openai SUA_CHAVE`,
      );
    }

    if (/\s/.test(apiKey)) {
      throw new InvalidParameterError(
        "A chave da API não pode conter espaços.",
      );
    }

    salvarOpenAIApiKey(apiKey);

    await sendSuccessReply(
      "API OpenAI configurada com sucesso! A auto-conversa já pode utilizá-la.",
    );
  },
};
