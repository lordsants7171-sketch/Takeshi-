import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(__dirname, "../../database");
const ARQUIVO = path.join(DIR, "menubot-video.mp4");

export const MAX_SEGUNDOS = 15;
export const MAX_BYTES = 20 * 1024 * 1024;

let cache = null; // { marca, t, videoMessage }: GIF já enviado ao WhatsApp, para não subir de novo a cada /menubot

export function temVideo() { return fs.existsSync(ARQUIVO); }
export function salvarVideo(buffer) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(ARQUIVO + ".tmp", buffer);
  fs.renameSync(ARQUIVO + ".tmp", ARQUIVO);
  cache = null;
}
export function removerVideo() {
  cache = null;
  if (!temVideo()) return false;
  fs.unlinkSync(ARQUIVO);
  return true;
}
// devolve o "videoMessage" pronto para o cabeçalho do menu, marcado como GIF (loop, sem som) — ou null se não há arquivo
export async function videoDoMenu(socket, W) {
  if (!temVideo()) return null;
  const marca = fs.statSync(ARQUIVO).mtimeMs;
  if (cache && cache.marca === marca && Date.now() - cache.t < 6 * 3600 * 1000) return cache.videoMessage;
  const buffer = fs.readFileSync(ARQUIVO);
  const media = await W.prepareWAMessageMedia({ video: buffer, gifPlayback: true }, { upload: socket.waUploadToServer });
  const videoMessage = media.videoMessage;
  videoMessage.gifPlayback = true; // GIF no WhatsApp = vídeo mp4 com esta marca
  cache = { marca: marca, t: Date.now(), videoMessage: videoMessage };
  return videoMessage;
}
// FIM menu-video.js