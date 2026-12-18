
import { PREFIX } from "../../config.js";

export default {
  name: "aceitar",
  description: "Aprova solicitações de entrada no grupo.",
  commands: ["aceitar"],
  usage: `${PREFIX}aceitar (marque a pessoa, se houver várias solicitações)`,

  handle: async ({ socket, remoteJid, webMessage, sendReply }) => {
    if (!remoteJid?.endsWith("@g.us")) {
      await sendReply("Este comando só pode ser usado em grupos.");
      return;
    }

    const solicitacoes = await socket.groupRequestParticipantsList(remoteJid);

    if (!Array.isArray(solicitacoes) || solicitacoes.length === 0) {
      await sendReply("Não existem solicitações de entrada pendentes.");
      return;
    }

    const mencionados = [];
    const visitados = new Set();
    const pendentes = [webMessage?.message];

    while (pendentes.length) {
      const atual = pendentes.pop();

      if (!atual || typeof atual !== "object" || visitados.has(atual)) {
        continue;
      }

      visitados.add(atual);

      const contexto = atual.contextInfo;

      if (Array.isArray(contexto?.mentionedJid)) {
        mencionados.push(...contexto.mentionedJid);
      }

      for (const valor of Object.values(atual)) {
        if (valor && typeof valor === "object") pendentes.push(valor);
      }
    }

    let selecionadas;

    if (mencionados.length) {
      selecionadas = solicitacoes.filter((solicitacao) =>
        mencionados.includes(solicitacao.jid)
      );

      if (!selecionadas.length) {
        await sendReply(
          "A pessoa marcada não possui uma solicitação de entrada pendente."
        );
        return;
      }
    } else if (solicitacoes.length === 1) {
      selecionadas = solicitacoes;
    } else {
      const lista = solicitacoes
        .map((item, index) => `${index + 1}. ${item.jid}`)
        .join("\n");

      await sendReply(
        `Existem ${solicitacoes.length} solicitações pendentes.\n\n${lista}\n\nMarque a pessoa que deseja aceitar usando /aceitar @pessoa.`
      );
      return;
    }

    const participantes = selecionadas.map((item) => item.jid);

    await socket.groupRequestParticipantsUpdate(
      remoteJid,
      participantes,
      "approve"
    );

    await sendReply(
      selecionadas.length === 1
        ? "✅ Solicitação de entrada aprovada com sucesso!"
        : `✅ ${selecionadas.length} solicitações de entrada aprovadas com sucesso!`
    );
  },
};
