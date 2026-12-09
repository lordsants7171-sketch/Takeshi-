import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(__dirname, "../../database");
const ARQUIVO = path.join(DIR, "menubot-audio.bin");
const INFO = path.join(DIR, "menubot-audio.json");

export const MAX_SEGUNDOS = 60;
export const MAX_BYTES = 16 * 1024 * 1024;

export function temAudio() { return fs.existsSync(ARQUIVO) && fs.existsSync(INFO); }
export function infoDoAudio() {
  try { return JSON.parse(fs.readFileSync(INFO, "utf8")); } catch (e) { return null; }
}
export function salvarAudio(buffer, info) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(ARQUIVO + ".tmp", buffer);
  fs.renameSync(ARQUIVO + ".tmp", ARQUIVO);
  fs.writeFileSync(INFO, JSON.stringify(info));
}
export function removerAudio() {
  let tinha = false;
  for (const f of [ARQUIVO, INFO]) if (fs.existsSync(f)) { fs.unlinkSync(f); tinha = true; }
  return tinha;
}
// manda o áudio do menu (mensagem de voz ou arquivo de áudio, igual ao original). Devolve false se não há áudio.
export async function tocarAudio(socket, jid, citada) {
  if (!temAudio()) return false;
  const info = infoDoAudio();
  if (!info) return false;
  const audio = fs.readFileSync(ARQUIVO);
  await socket.sendMessage(jid, { audio: audio, mimetype: info.mimetype, ptt: !!info.ptt }, citada ? { quoted: citada } : {});
  return true;
}
// FIM menu-audio.js
