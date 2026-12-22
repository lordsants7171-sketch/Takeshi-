function aguardar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function obterContextInfo(message) {
  if (!message || typeof message !== "object") {
    return [];
  }

  const encontrados = [];

  function percorrer(obj, profundidade = 0) {
    if (!obj || typeof obj !== "object" || profundidade > 30) {
      return;
    }

    if (obj.contextInfo) {
      encontrados.push(obj.contextInfo);
    }

    for (const [chave, valor] of Object.entries(obj)) {
      if (
        chave === "contextInfo" ||
        !valor ||
        typeof valor !== "object"
      ) {
        continue;
      }

      percorrer(valor, profundidade + 1);
    }
  }

  percorrer(message);

  return encontrados;
}

function normalizarJid(jid) {
  return String(jid || "").replace(/:\d+@/, "@").trim();
}

export default {
  name: "bam",

  description: "Faz uma brincadeira de falso banimento.",

  commands: ["bam"],

  usage: "/bam (marque ou responda alguém)",

  handle: async ({ socket, webMessage, sendReply }) => {
    const grupo = webMessage?.key?.remoteJid;

    if (!grupo || !grupo.endsWith("@g.us")) {
      return sendReply("❌ Esse comando só pode ser usado em grupos!");
    }

    const contextos = obterContextInfo(webMessage.message);

    let alvo = null;

    // Primeiro tenta encontrar uma pessoa mencionada.
    for (const contexto of contextos) {
      if (Array.isArray(contexto.mentionedJid)) {
        const mencionado = contexto.mentionedJid.find(Boolean);

        if (mencionado) {
          alvo = mencionado;
          break;
        }
      }
    }

    // Se não houver menção, tenta encontrar a pessoa respondida.
    if (!alvo) {
      for (const contexto of contextos) {
        if (contexto.participant) {
          alvo = contexto.participant;
          break;
        }
      }
    }

    alvo = normalizarJid(alvo);

    if (!alvo) {
      return sendReply(
        "❌ Marque alguém ou responda à mensagem da pessoa que você quer trollar!"
      );
    }

    if (alvo === normalizarJid(socket.user?.id)) {
      return sendReply("😂 Não vou aplicar essa brincadeira em mim mesmo!");
    }

    await socket.sendMessage(grupo, {
      text:
        `🚨 *AVISO DE BANIMENTO* 🚨\n\n` +
        `@${alvo.split("@")[0].split(":")[0]}, você acaba de receber uma punição e será banido do grupo!\n\n` +
        `⏳ Você tem *30 segundos* para falar suas últimas palavras antes de ser removido!\n\n` +
        `🕐 O tempo começou...`,
      mentions: [alvo],
    });

    await aguardar(30000);

    await socket.sendMessage(grupo, {
      text:
        `😂😂 *CALMA, FOI BRINCADEIRA!* 😜\n\n` +
        `@${alvo.split("@")[0].split(":")[0]}, você não foi banido!\n\n` +
        `🤣 O Takeshi só queria ouvir suas últimas palavras!\n\n` +
        `💚 Pode continuar no grupo!`,
      mentions: [alvo],
    });
  },
};
