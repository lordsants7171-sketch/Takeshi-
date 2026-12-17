
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as CFG from "../config.js";
import {
  dig,
  identidade,
  iguais,
  localizar,
} from "./lista-negra.js";
import { ehDonoBot } from "./donos.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(__dirname, "../../database");
const FILE = path.join(DIR, "roubogp.json");

const IDADE_MAX_S = 120;

let db = { groups: {} };

try {
  db = JSON.parse(fs.readFileSync(FILE, "utf8"));
} catch {
  db = { groups: {} };
}

if (!db.groups) db.groups = {};

function salvar() {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FILE + ".tmp", JSON.stringify(db, null, 2));
  fs.renameSync(FILE + ".tmp", FILE);
}

// ---------- configuração ----------

export function cfg(jid) {
  if (!db.groups[jid]) {
    db.groups[jid] = {
      on: false,
      donos: [],
    };
  }

  return db.groups[jid];
}

export function ligar(jid, valor) {
  cfg(jid).on = Boolean(valor);
  salvar();
}

export function donosGp(jid) {
  return cfg(jid).donos;
}

export function ehDonoGp(jid, q) {
  return cfg(jid).donos.some((e) => iguais(e, q));
}

export function addDonoGp(jid, q) {
  const g = cfg(jid);

  if (g.donos.some((e) => iguais(e, q))) {
    return { erro: "ja" };
  }

  g.donos.push({
    lid: q.lid || "",
    numero: q.numero || "",
    quando: Date.now(),
  });

  salvar();

  return { ok: true };
}

export function rmvDonoGp(jid, q) {
  const g = cfg(jid);

  const i = g.donos.findIndex((e) => iguais(e, q));

  if (i < 0) return null;

  const removido = g.donos.splice(i, 1)[0];

  salvar();

  return removido;
}

// ---------- identificação ----------

function log(...args) {
  console.log("[anti-roubogp]", ...args);
}

function idsDoBot(socket) {
  const u = socket?.user || {};

  return [
    u.id,
    u.lid,
    CFG.BOT_LID,
  ].map(dig).filter(Boolean);
}

function tempo(ts) {
  if (ts && typeof ts === "object") {
    return ts.toNumber
      ? ts.toNumber()
      : Number(ts.low);
  }

  return Number(ts);
}

function pessoa(meta, digitos) {
  const p = localizar(meta, digitos);

  if (!p) return null;

  return {
    id: p.id,
    admin: p.admin,
    q: {
      lid: p.lid,
      numero: p.numero,
    },
  };
}

function lidOuNumero(lista) {
  const r = {
    lid: "",
    numero: "",
  };

  for (const v of lista) {
    const s = String(v || "");
    const d = dig(s);

    if (d.length < 5) continue;

    if (s.endsWith("@lid")) {
      r.lid ||= d;
    } else {
      r.numero ||= d;
    }
  }

  return r;
}

// ---------- identificação do criador original ----------

export function ehCriador(meta, q) {
  if (!meta || !q) return false;

  const criadores = [
    meta.owner,
    meta.ownerPn,
    meta.ownerLid,
  ].map(dig).filter(Boolean);

  const identificadores = [
    q.lid,
    q.numero,
  ].filter(Boolean);

  return identificadores.some(
    (id) => criadores.includes(id)
  );
}

// ---------- autorização ----------

function autorizado(socket, grupo, q, g, meta) {
  const identificadores = [
    q.lid,
    q.numero,
  ].filter(Boolean);

  // Dono principal do bot.
  if (ehDonoBot(q)) return true;

  // Conta do próprio bot.
  const bots = idsDoBot(socket);

  if (
    identificadores.some((id) => bots.includes(id))
  ) {
    return true;
  }

  // Criador original do grupo.
  if (ehCriador(meta, q)) return true;

  // Pessoas cadastradas pelo dono do bot.
  return g.donos.some((e) => iguais(e, q));
}

// ---------- execução segura das alterações ----------

async function executarAcao(socket, grupo, acao, id) {
  try {
    await socket.groupParticipantsUpdate(
      grupo,
      [id],
      acao
    );

    log(`${acao} realizado em ${id}`);

    return true;
  } catch (erro) {
    log(
      `Falha em ${acao} para ${id}:`,
      erro.message
    );

    return false;
  }
}

// ---------- proteção principal ----------

async function tratar(socket, ev) {
  const grupo = ev.grupo;
  const g = db.groups[grupo];

  if (!g || !g.on) return;

  const meta = await socket.groupMetadata(grupo);

  const pa = pessoa(
    meta,
    [
      ev.autor.lid,
      ev.autor.numero,
    ].filter(Boolean)
  );

  const autor = {
    lid: pa?.q.lid || ev.autor.lid || "",
    numero: pa?.q.numero || ev.autor.numero || "",
  };

  const alvos = ev.alvos
    .map((d) => pessoa(meta, d))
    .filter(Boolean);

  const autAutorizado = autorizado(
    socket,
    grupo,
    autor,
    g,
    meta
  );

  log(
    `${ev.origem}: ${ev.promocao ? "PROMOÇÃO" : "REBAIXAMENTO"} | ` +
    `autor=${autor.numero || autor.lid || "desconhecido"} | ` +
    `autorizado=${autAutorizado}`
  );

  // O criador original, o dono do bot e os cadastrados podem agir.
  if (autAutorizado) {
    log("Ação autorizada. Nenhuma punição.");
    return;
  }

  const acoes = [];

  if (ev.promocao) {
    // Alguém não autorizado promoveu uma pessoa.
    // Desfazemos a promoção.
    for (const alvo of alvos) {
      if (alvo.admin) {
        acoes.push({
          acao: "demote",
          id: alvo.id,
          motivo: "promoção não autorizada desfeita",
        });
      }
    }
  } else {
    // Alguém não autorizado rebaixou uma pessoa.
    // Devolvemos o administrador de TODAS as vítimas encontradas.
    for (const alvo of alvos) {
      if (!alvo.admin) {
        acoes.push({
          acao: "promote",
          id: alvo.id,
          motivo: "cargo de administrador restaurado",
        });
      }
    }
  }

  // O administrador que tentou fazer a alteração perde o cargo.
  if (pa?.admin) {
    acoes.push({
      acao: "demote",
      id: pa.id,
      motivo: "administrador não autorizado rebaixado",
    });
  }

  if (!acoes.length) {
    log("Não foi possível identificar os participantes para corrigir.");
    return;
  }

  // Executa em sequência para evitar conflitos de atualização.
  const resultados = [];

  for (const item of acoes) {
    const ok = await executarAcao(
      socket,
      grupo,
      item.acao,
      item.id
    );

    resultados.push({
      ...item,
      ok,
    });
  }

  const tag = (id) =>
    "@" + String(id).split("@")[0].split(":")[0];

  const linhas = resultados.map((r) =>
    `${r.ok ? "✅" : "⚠️"} ${tag(r.id)}: ${r.motivo}`
  );

  const quemJid = ev.autorJid || pa?.id;
  const quem = quemJid ? tag(quemJid) : "Uma pessoa";

  let texto =
    `🛡️ *ANTI-ROUBO DE GRUPO*\n\n` +
    `${quem} tentou alterar administradores sem autorização.\n\n` +
    linhas.join("\n");

  if (resultados.some((r) => !r.ok)) {
    texto +=
      "\n\n⚠️ Não foi possível concluir todas as correções. " +
      "Confira se o bot continua sendo administrador.";
  }

  const mencoes = [
    ...new Set([
      quemJid,
      ...acoes.map((a) => a.id),
    ].filter(Boolean)),
  ];

  await socket.sendMessage(grupo, {
    text: texto,
    mentions: mencoes,
  }).catch(() => {});
}

// ---------- proteção contra eventos duplicados ----------

const recentes = [];

function processar(socket, ev) {
  const g = db.groups[ev.grupo];

  if (!g || !g.on) return;

  const agora = Date.now();

  while (
    recentes.length &&
    agora - recentes[0].t > 5000
  ) {
    recentes.shift();
  }

  const digs = ev.alvos.flat();

  if (!digs.length) return;

  const autorDigs = [
    ev.autor.lid,
    ev.autor.numero,
  ].filter(Boolean);

  const repetido = recentes.some((r) =>
    r.grupo === ev.grupo &&
    r.promocao === ev.promocao &&
    digs.some((d) => r.digs.has(d)) &&
    (
      !autorDigs.length ||
      !r.autor.size ||
      autorDigs.some((d) => r.autor.has(d))
    )
  );

  if (repetido) return;

  recentes.push({
    grupo: ev.grupo,
    promocao: ev.promocao,
    digs: new Set(digs),
    autor: new Set(autorDigs),
    t: agora,
  });

  tratar(socket, ev).catch((erro) => {
    console.error(
      "[anti-roubogp]",
      erro.message
    );
  });
}

export function reiniciarVigia() {
  recentes.length = 0;
}

// ---------- eventos de promoção e rebaixamento ----------

const PROMOVER = [
  29,
  "GROUP_PARTICIPANT_PROMOTE",
];

const REBAIXAR = [
  30,
  "GROUP_PARTICIPANT_DEMOTE",
];

// Fonte 1: mensagem de sistema.
export function vigiarAdmins(socket, webMessage) {
  try {
    registrarEvento(socket);

    const key = webMessage?.key;

    if (
      !key?.remoteJid?.endsWith("@g.us") ||
      !key.participant
    ) {
      return;
    }

    const tipo = webMessage.messageStubType;

    const promocao = PROMOVER.includes(tipo);
    const rebaixa = REBAIXAR.includes(tipo);

    if (!promocao && !rebaixa) return;

    const ts = tempo(webMessage.messageTimestamp);

    if (
      ts &&
      Date.now() / 1000 - ts > IDADE_MAX_S
    ) {
      return;
    }

    const params =
      webMessage.messageStubParameters || [];

    const alvos = params
      .flatMap((p) =>
        String(p).match(/\d{5,}/g) || []
      )
      .map((n) => [n]);

    processar(socket, {
      grupo: key.remoteJid,
      autor: identidade(key),
      autorJid: key.participant,
      alvos,
      promocao,
      origem: "mensagem de sistema",
    });
  } catch (erro) {
    console.error(
      "[anti-roubogp]",
      erro.message
    );
  }
}

// Fonte 2: evento group-participants.update.
function vigiarEvento(socket, u) {
  try {
    const acao = u?.action;

    if (
      acao !== "promote" &&
      acao !== "demote"
    ) {
      return;
    }

    if (
      !u.id?.endsWith("@g.us") ||
      !u.author
    ) {
      return;
    }

    const alvos = (u.participants || [])
      .map((p) => {
        if (typeof p === "string") {
          const d = dig(p);
          return d ? [d] : [];
        }

        return [
          p.id,
          p.lid,
          p.phoneNumber,
          p.jid,
        ].map(dig).filter(Boolean);
      })
      .filter((a) => a.length);

    processar(socket, {
      grupo: u.id,
      autor: lidOuNumero([
        u.author,
        u.authorPn,
      ]),
      autorJid: u.author,
      alvos,
      promocao: acao === "promote",
      origem: "evento do grupo",
    });
  } catch (erro) {
    console.error(
      "[anti-roubogp]",
      erro.message
    );
  }
}

function registrarEvento(socket) {
  if (
    !socket?.ev ||
    socket.__roubogpEv
  ) {
    return;
  }

  socket.__roubogpEv = true;

  socket.ev.on(
    "group-participants.update",
    (u) => vigiarEvento(socket, u)
  );

  log("Vigia anti-roubo ativado.");
}
