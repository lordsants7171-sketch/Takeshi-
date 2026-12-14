import { falar, embaralhar, norm, tag, jogador, tempo } from "./jogos.js";

// Jogos em rodadas com tempo (Gartic, Adivinhe a música): acertou, errou ou acabou o tempo -> próxima.
const ativos = new Map();
const chave = (tipo, jid) => tipo + "|" + jid;

function distancia(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
export function bate(respostas, texto) {
  const t = norm(texto);
  if (!t) return false;
  return respostas.some((r) => {
    const x = norm(r);
    if (t === x) return true;
    if (t.length >= 5 && x.includes(t)) return true;      // parte do nome
    if (x.length >= 4 && t.includes(x)) return true;      // resposta com palavras a mais
    const tol = x.length >= 8 ? 2 : x.length >= 5 ? 1 : 0; // erro de digitação
    return tol > 0 && distancia(t, x) <= tol;
  });
}

export function ativo(tipo, jid) { return ativos.has(chave(tipo, jid)); }

async function proxima(est) {
  if (ativos.get(chave(est.tipo, est.jid)) !== est) return;
  clearTimeout(est.timer);
  if (!est.fila.length) est.fila = embaralhar(est.itens);
  est.atual = est.fila.pop(); est.n++; est.resolvendo = false;
  await falar(est.socket, est.jid, est.montar(est.atual, est.n)).catch(() => {});
  est.timer = setTimeout(() => esgotou(est), est.tempoMs * tempo.escala);
  if (est.timer.unref) est.timer.unref();
}
async function esgotou(est) {
  if (ativos.get(chave(est.tipo, est.jid)) !== est || est.resolvendo) return;
  est.resolvendo = true;
  await falar(est.socket, est.jid, `⏰ *Tempo esgotado!* A resposta era: *${est.atual.resp[0]}*`).catch(() => {});
  setTimeout(() => proxima(est), 1500 * tempo.escala);
}

// cfg = { tipo, socket, jid, itens, tempoMs, montar(item, n) }
export async function iniciar(cfg) {
  const est = { ...cfg, fila: embaralhar(cfg.itens), n: 0, atual: null, placar: new Map(), timer: null, resolvendo: false };
  ativos.set(chave(cfg.tipo, cfg.jid), est);
  await proxima(est);
}
export async function responder(c, tipo, texto) {
  const est = ativos.get(chave(tipo, c.remoteJid));
  if (!est) return false;
  if (est.resolvendo) return true;
  est.resolvendo = true;
  clearTimeout(est.timer);
  const eu = jogador(c), id = eu.lid || eu.numero || eu.jid;
  if (bate(est.atual.resp, texto)) {
    const p = est.placar.get(id) || { jid: eu.jid, pts: 0 };
    p.pts++; est.placar.set(id, p);
    await falar(est.socket, est.jid, `✅ ${tag(eu)} acertou! Era *${est.atual.resp[0]}*  (+1 ponto, total: ${p.pts})`, [eu.jid]);
  } else {
    await falar(est.socket, est.jid, `❌ ${tag(eu)} errou! A resposta era *${est.atual.resp[0]}*`, [eu.jid]);
  }
  setTimeout(() => proxima(est), 1500 * tempo.escala);
  return true;
}
export function parar(tipo, jid) {
  const est = ativos.get(chave(tipo, jid));
  if (!est) return null;
  clearTimeout(est.timer);
  ativos.delete(chave(tipo, jid));
  const lista = [...est.placar.values()].sort((a, b) => b.pts - a.pts);
  const medalhas = ["🥇", "🥈", "🥉"];
  const linhas = lista.map((p, i) => `${medalhas[i] || "🔹"} ${tag(p)} — ${p.pts} ponto(s)`);
  return { texto: lista.length ? linhas.join("\n") : "Ninguém pontuou.", mencoes: lista.map((p) => p.jid), rodadas: est.n };
}
// FIM rodadas.js
