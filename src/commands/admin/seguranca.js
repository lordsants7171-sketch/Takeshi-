
import { PREFIX } from "../../config.js";
import * as S from "../../utils/protecao.js";

const NOMES = {
  antiinvisivel: ["invisivel", "Anti-invisível", "anti-invisivel"],
  antipayment: ["pagamento", "Anti-payment", "anti-payment"],
  antibypass: ["bypass", "Anti-bypass", "anti-bypass"],
};

const norm = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const chave = (s) => norm(s).replace(/[^a-z0-9]/g, "");

function status(jid, P) {
  const g = S.estado(jid);
  const f = (v) => (v ? "🟢 ligado" : "🔴 desligado");

  return (
    `🛡️ *SEGURANÇA DO GRUPO*\n\n` +
    `• Anti-invisível: ${f(g.invisivel)}\n` +
    `• Anti-payment: ${f(g.pagamento)}\n` +
    `• Anti-bypass: ${f(g.bypass)}\n` +
    `• Lista negra: ${g.lista.length} pessoa(s)\n\n` +
    `${P}anti-invisivel 1/0\n` +
    `${P}anti-payment 1/0\n` +
    `${P}anti-bypass 1/0\n` +
    `${P}add-lista-negra | ${P}rmv-lista-negra | ${P}list-lista-negra`
  );
}

export default {
  name: "seguranca",

  description: "Anti-invisível, anti-payment, anti-bypass e lista negra",

  commands: [
    "seguranca",
    "anti-invisivel",
    "anti-payment",
    "anti-bypass",
    "add-lista-negra",
    "rmv-lista-negra",
    "list-lista-negra",
    "lista-negra",
  ],

  usage:
    `${PREFIX}anti-invisivel 1 | ` +
    `${PREFIX}anti-payment 1 | ` +
    `${PREFIX}anti-bypass 1 | ` +
    `${PREFIX}add-lista-negra | ` +
    `${PREFIX}rmv-lista-negra 5518999999999 | ` +
    `${PREFIX}list-lista-negra`,

  handle: async (c) => {
    const P = c.prefix || PREFIX;
    const jid = c.remoteJid;

    const m = c.webMessage?.message || {};

    const texto = String(
      m.conversation ||
        m.extendedTextMessage?.text ||
        m.imageMessage?.caption ||
        m.videoMessage?.caption ||
        ""
    ).trim();

    const cmd = chave(
      c.commandName || texto.slice(P.length).split(/\s+/)[0]
    );

    const resto = (
      texto
        ? texto.replace(/^\S+\s*/, "")
        : String(c.fullArgs || "")
    ).trim();

    const arg = norm(resto.split(/\s+/)[0]);

    if (cmd === "seguranca") {
      return c.sendReply(status(jid, P));
    }

    if (NOMES[cmd]) {
      const [campo, nome, original] = NOMES[cmd];

      if (["1", "on", "ligar"].includes(arg)) {
        S.alternar(jid, campo, true);

        return c.sendReply(
          `🟢 *${nome} ligado.*\n` +
          `⚠️ O bot precisa ser *admin* do grupo para apagar, banir e fechar.`
        );
      }

      if (["0", "off", "desligar"].includes(arg)) {
        S.alternar(jid, campo, false);

        return c.sendReply(`🔴 *${nome} desligado.*`);
      }

      return c.sendReply(
        `${nome}: ${S.estado(jid)[campo] ? "🟢 ligado" : "🔴 desligado"}\n` +
        `Use ${P}${original} 1 (ligar) ou ${P}${original} 0 (desligar).`
      );
    }

    if (cmd === "listlistanegra" || cmd === "listanegra") {
      return c.sendReply(S.textoLista(jid));
    }

    if (cmd === "rmvlistanegra") {
      if (!arg) {
        return c.sendReply(
          `➖ Use: ${P}rmv-lista-negra 551893546778\n\n` +
          S.textoLista(jid)
        );
      }

      const e = S.removerLista(jid, arg);

      if (!e) {
        return c.sendReply(
          `❌ Não achei "${arg}" na lista.\n\n` +
          S.textoLista(jid)
        );
      }

      return c.sendReply(
        `✅ Removido da lista negra: ${e.numero || "LID " + e.lid}`
      );
    }

    if (cmd !== "addlistanegra") return;

    const info = m.extendedTextMessage?.contextInfo || {};

    const candidatos = [
      info.mentionedJid?.[0],
      c.replyLid,
      c.replyJid,
      info.participant,
    ].filter(Boolean);

    const numeroDigitado = S.dig(resto.split(/\s+/)[0]);

    const quem = {
      lid: "",
      numero: "",
    };

    for (const v of candidatos.slice(0, 1)) {
      const d = S.dig(v);

      if (String(v).endsWith("@lid")) {
        quem.lid = d;
      } else {
        quem.numero = d;
      }
    }

    if (!quem.lid && !quem.numero && numeroDigitado.length >= 7) {
      quem.numero = numeroDigitado;
    }

    if (!quem.lid && !quem.numero) {
      return c.sendReply(
        `➕ Use: ${P}add-lista-negra 551893546778\n` +
        `ou responda a mensagem da pessoa / marque ela com @.`
      );
    }

    let removido = false;

    try {
      const p = await S.acharParticipante(
        c.socket,
        jid,
        [quem.lid, quem.numero].filter(Boolean)
      );

      if (p) {
        quem.lid ||= p.lid;
        quem.numero ||= p.numero;
      }
    } catch {}

    const e = S.adicionarLista(
      jid,
      quem,
      "adicionado por admin"
    );

    try {
      await S.removerAgora(
        c.socket,
        jid,
        [e.lid, e.numero].filter(Boolean)
      );

      removido = true;
    } catch {}

    return c.sendReply(
      `✅ ${e.numero || "LID " + e.lid} entrou na *lista negra*.` +
      (removido
        ? ""
        : "\nSe a pessoa estiver no grupo e o bot for admin, ela será removida na próxima mensagem.")
    );
  },
};
