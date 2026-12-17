
import { PREFIX } from "../../config.js";
import { localizar } from "../../utils/lista-negra.js";
import {
  ehDonoBot,
  idsDoRemetente,
  alvoDe,
} from "../../utils/donos.js";
import * as G from "../../utils/roubogp.js";

const nomeDe = (e) => e.numero || "LID " + e.lid;

const sem = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

export default {
  name: "roubogp",

  description:
    "Proteção contra roubo de administração do grupo",

  commands: [
    "roubogp",
    "anti-roubogp",
    "donogp",
    "rmv-donogp",
    "list-donogp",
  ],

  usage:
    `${PREFIX}roubogp 1/0 | ` +
    `${PREFIX}donogp @pessoa | ` +
    `${PREFIX}rmv-donogp 551896154439 | ` +
    `${PREFIX}list-donogp`,

  handle: async (c) => {
    const P = c.prefix || PREFIX;
    const jid = c.remoteJid;

    if (!jid || !jid.endsWith("@g.us")) {
      return c.sendReply(
        "🚫 Este comando só pode ser usado em grupos."
      );
    }

    const m = c.webMessage?.message || {};

    const texto = String(
      m.conversation ||
      m.extendedTextMessage?.text ||
      ""
    ).trim();

    const cmd = sem(
      c.commandName ||
      texto.slice(P.length).split(/\s+/)[0]
    );

    const resto = (
      texto
        ? texto.replace(/^\S+\s*/, "")
        : String(c.fullArgs || "")
    ).trim();

    const arg = sem(resto.split(/\s+/)[0]);

    // Identifica o remetente.
    let meta = null;

    try {
      meta = await c.socket.groupMetadata(jid);
    } catch {}

    const eu = idsDoRemetente(c);

    const achei = meta
      ? localizar(
          meta,
          [eu.lid, eu.numero].filter(Boolean)
        )
      : null;

    if (achei) {
      eu.lid ||= achei.lid;
      eu.numero ||= achei.numero;
    }

    const donoBot = ehDonoBot(eu);

    const autoridade =
      donoBot ||
      G.ehDonoGp(jid, eu) ||
      (meta ? G.ehCriador(meta, eu) : false);

    // Liga ou desliga a proteção.
    if (
      cmd === "roubogp" ||
      cmd === "antiroubogp"
    ) {
      if (!autoridade) {
        return c.sendReply(
          "🚫 Você não tem autorização para alterar a proteção."
        );
      }

      if (["1", "on", "ligar"].includes(arg)) {
        G.ligar(jid, true);

        return c.sendReply(
          "🟢 *ANTI-ROUBO DE GRUPO ATIVADO!*\n\n" +
          "Somente o dono do bot e as pessoas cadastradas em donogp " +
          "poderão promover ou rebaixar administradores sem serem bloqueados.\n\n" +
          "⚠️ O bot precisa ser administrador do grupo."
        );
      }

      if (["0", "off", "desligar"].includes(arg)) {
        G.ligar(jid, false);

        return c.sendReply(
          "🔴 *Anti-roubo de grupo desligado.*"
        );
      }

      return c.sendReply(
        `🛡️ *ANTI-ROUBO DE GRUPO*\n\n` +
        `Estado: ${G.cfg(jid).on ? "🟢 Ligado" : "🔴 Desligado"}\n` +
        `Pessoas autorizadas: ${G.donosGp(jid).length}\n\n` +
        `Use ${P}roubogp 1 para ligar.\n` +
        `Use ${P}roubogp 0 para desligar.`
      );
    }

    // Lista de pessoas autorizadas.
    if (cmd === "listdonogp") {
      const lista = G.donosGp(jid);

      const linhas = [
        "👑 *PESSOAS AUTORIZADAS A ADMINISTRAR*",
        "",
      ];

      if (!lista.length) {
        linhas.push("Nenhuma pessoa cadastrada.");
      }

      lista.forEach((e, i) => {
        linhas.push(`${i + 1}. ${nomeDe(e)}`);
      });

      return c.sendReply(linhas.join("\n"));
    }

    // Somente o dono do bot pode alterar a lista.
    if (!donoBot) {
      return c.sendReply(
        "🚫 *Acesso negado!*\n\n" +
        "Somente o dono do bot pode adicionar ou remover pessoas da lista donogp."
      );
    }

    const alvo = alvoDe(c, resto);

    if (!alvo) {
      return c.sendReply(
        `Use:\n` +
        `${P}donogp @pessoa\n` +
        `${P}rmv-donogp @pessoa\n\n` +
        "Você também pode responder à mensagem da pessoa."
      );
    }

    // Completa os dados do participante.
    const p = meta
      ? localizar(
          meta,
          [alvo.lid, alvo.numero].filter(Boolean)
        )
      : null;

    if (p) {
      alvo.lid ||= p.lid;
      alvo.numero ||= p.numero;
    }

    // Adiciona pessoa autorizada.
    if (cmd === "donogp") {
      const r = G.addDonoGp(jid, alvo);

      if (r.erro) {
        return c.sendReply(
          "ℹ️ Essa pessoa já está cadastrada."
        );
      }

      return c.sendReply(
        `👑 *Pessoa autorizada cadastrada!*\n\n` +
        `${nomeDe(alvo)} agora pode promover e rebaixar administradores sem ser bloqueada pelo anti-roubo.`
      );
    }

    // Remove pessoa autorizada.
    if (cmd === "rmvdonogp") {
      const removido = G.rmvDonoGp(jid, alvo);

      if (!removido) {
        return c.sendReply(
          "❌ Essa pessoa não está na lista donogp."
        );
      }

      return c.sendReply(
        `✅ ${nomeDe(removido)} foi removido da lista de autorizados.`
      );
    }
  },
};
