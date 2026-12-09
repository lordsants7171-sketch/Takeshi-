import * as CFG from "../config.js";
import { GROUP_PARTICIPANT_LEAVE } from "./index.js";
import { desembrulhar, ehInvisivel, ehPagamento, ehBypass } from "./deteccao.js";
import {
  obterGrupo, grupoCfg, dig, identidade, iguais,
  adicionarLista, localizar, acharParticipante,
} from "./lista-negra.js";

// os comandos do admin usam estas funções por aqui
export { estado, alternar, dig, adicionarLista, removerLista, textoLista, acharParticipante } from "./lista-negra.js";

// ----- ajustes -----
const PROTEGER_ADMINS = false; // true = admins só têm a mensagem apagada (não são banidos)
const IDADE_MAX_S = 120;       // ignora mensagens antigas (reconexão)

function protegido(q) {
  const donos = [CFG.OWNER_LID, CFG.BOT_LID, CFG.OWNER_NUMBER].map(dig).filter(Boolean);
  return donos.some((d) => d === q.lid || d === q.numero);
}
function tempo(ts) {
  if (ts && typeof ts === "object") return ts.toNumber ? ts.toNumber() : Number(ts.low);
  return Number(ts);
}

// ---------- punição ----------
const vistos = new Set();
async function executar(socket, webMessage, quem, tipo, opcoes) {
  const key = webMessage.key, grupo = key.remoteJid, alvo = key.participant;
  const ehLista = tipo === "lista";
  const metaP = ehLista ? null : socket.groupMetadata(grupo).catch(() => null); // pedido antes da remoção
  if (!ehLista) adicionarLista(grupo, quem, `${tipo} (automático)`);

  let baniVoce = true;
  if (PROTEGER_ADMINS) {
    try {
      const p = await acharParticipante(socket, grupo, [quem.lid, quem.numero].filter(Boolean));
      if (p && p.admin) baniVoce = false;
    } catch (e) { /* segue */ }
  }

  const tarefas = [["apagar", socket.sendMessage(grupo, { delete: { remoteJid: grupo, fromMe: false, id: key.id, participant: alvo } })]];
  if (baniVoce) tarefas.push(["banir", socket.groupParticipantsUpdate(grupo, [alvo], "remove")]);
  if (opcoes.fechar) tarefas.push(["fechar", socket.groupSettingUpdate(grupo, "announcement")]);
  const res = await Promise.allSettled(tarefas.map((t) => t[1]));
  const falhas = tarefas.filter((t, i) => res[i].status === "rejected").map((t) => t[0]);

  if (metaP) {
    const p = localizar(await metaP, [quem.lid, quem.numero].filter(Boolean));
    if (p) adicionarLista(grupo, { lid: p.lid || quem.lid, numero: p.numero || quem.numero }, `${tipo} (automático)`);
  }

  const nome = "@" + (alvo || "").split("@")[0].split(":")[0];
  const ok = (nome2) => (falhas.includes(nome2) ? "⚠️" : "✅");
  let aviso;
  if (ehLista) {
    aviso = `🚫 ${nome} está na *lista negra* e foi removido.`;
  } else {
    aviso = `🚨 *SEGURANÇA* — ${nome} enviou ${tipo}.`;
    aviso += `\n${ok("apagar")} Mensagem apagada`;
    aviso += baniVoce ? `\n${ok("banir")} Removido do grupo` : "\nℹ️ Admin protegido (não removido)";
    aviso += "\n✅ Adicionado à lista negra";
    if (opcoes.fechar) aviso += `\n${ok("fechar")} Grupo fechado (admin: use /abrir)`;
  }
  if (falhas.length) aviso += `\n\n⚠️ Falhou: ${falhas.join(", ")}. O bot precisa ser *admin* do grupo.`;
  await socket.sendMessage(grupo, { text: aviso, mentions: alvo ? [alvo] : [] }).catch(() => {});
}

async function removerListados(socket, grupo, digitos) {
  const g = grupoCfg(grupo);
  const p = await acharParticipante(socket, grupo, digitos);
  if (!p || !g.lista.some((e) => iguais(e, p))) return;
  await socket.groupParticipantsUpdate(grupo, [p.id], "remove");
  await socket.sendMessage(grupo, { text: `🚫 @${p.id.split("@")[0]} está na *lista negra* e foi removido.`, mentions: [p.id] }).catch(() => {});
}
export async function removerAgora(socket, grupo, digitos) { return removerListados(socket, grupo, digitos); }

// ---------- GANCHO: primeira coisa que o bot faz com cada mensagem ----------
// Retorna true se a mensagem foi bloqueada (o bot deve ignorá-la).
export function protegerGrupo(socket, webMessage) {
  try {
    const key = webMessage && webMessage.key;
    const grupo = key && key.remoteJid;
    if (!grupo || !grupo.endsWith("@g.us") || key.fromMe) return false;
    const g = obterGrupo(grupo);
    if (!g) return false;
    const temLista = g.lista.length > 0;
    if (!temLista && !g.invisivel && !g.pagamento && !g.bypass) return false;
    const ts = tempo(webMessage.messageTimestamp);
    if (ts && Date.now() / 1000 - ts > IDADE_MAX_S) return false;

    // pessoa da lista negra sendo adicionada ao grupo
    if (webMessage.messageStubType && temLista) {
      if (webMessage.messageStubType === GROUP_PARTICIPANT_LEAVE || webMessage.messageStubType === 28) return false;
      const params = webMessage.messageStubParameters || [];
      const nums = params.flatMap((p) => String(p).match(/\d{7,}/g) || []);
      if (nums.length) {
        removerListados(socket, grupo, nums).catch((e) => console.error("[seguranca]", e.message));
        return true;
      }
      return false;
    }
    if (!webMessage.message || !key.participant) return false;

    const quem = identidade(key);
    if (protegido(quem)) return false;
    if (key.id && vistos.has(key.id)) return true;

    let tipo = null, fechar = true;
    if (temLista && g.lista.some((e) => iguais(e, quem))) {
      tipo = "lista"; fechar = false;
    } else {
      const d = desembrulhar(webMessage.message);
      if (g.pagamento && ehPagamento(webMessage, d)) tipo = "uma mensagem de pagamento";
      else if (g.invisivel && ehInvisivel(d.textos)) tipo = "uma mensagem invisível";
      else if (g.bypass && ehBypass(d)) tipo = "uma mensagem de bypass";
    }
    if (!tipo) return false;

    if (key.id) {
      vistos.add(key.id);
      if (vistos.size > 500) vistos.delete(vistos.values().next().value);
    }
    executar(socket, webMessage, quem, tipo, { fechar: fechar }).catch((e) => console.error("[seguranca]", e.message));
    return true;
  } catch (e) {
    console.error("[seguranca]", e.message);
    return false;
  }
}
// FIM protecao.js