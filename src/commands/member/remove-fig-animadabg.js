js
import fs from "node:fs";
import path from "node:path";
import { exec } from "child_process";

import {
  BOT_EMOJI,
  BOT_NAME,
  PREFIX,
  TEMP_DIR,
} from "../../config.js";

import { InvalidParameterError } from "../../errors/index.js";
import { removeBg } from "../../services/spider-x-api.js";

import {
  processAnimatedSticker,
  isAnimatedSticker,
} from "../../services/sticker.js";

import {
  getRandomName,
  getUserName,
  removeFileIfExists,
} from "../../utils/index.js";

function executarFFmpeg(command) {
  return new Promise((resolve, reject) => {
    exec(command, (error, stdout, stderr) => {
      if (error) {
        console.error("[REMOVE FIG ANIMADA BG] FFmpeg:", stderr);
        reject(new Error("Erro ao processar a animação com FFmpeg."));
        return;
      }

      resolve(stdout);
    });
  });
}

function escaparCaminho(caminho) {
  return `"${String(caminho).replace(/(["\\$`])/g, "\\$1")}"`;
}

export default {
  name: "remove-fig-animadabg",

  description: "Remove o fundo de figurinhas animadas.",

  commands: [
    "remove-fig-animadabg",
    "removefiganimadabg",
    "rmbg-animada",
  ],

  usage: `${PREFIX}remove-fig-animadabg (marque ou responda uma figurinha animada)`,

  handle: async ({
    isSticker,
    downloadSticker,
    sendStickerFromFile,
    sendWaitReact,
    sendSuccessReact,
    webMessage,
    userLid,
  }) => {
    if (!isSticker) {
      throw new InvalidParameterError(
        "Você precisa marcar ou responder uma figurinha animada!",
      );
    }

    await sendWaitReact();

    let inputPath = null;
    let outputPath = null;
    let finalStickerPath = null;
    let workDir = null;

    try {
      // Baixa a figurinha original.
      inputPath = await downloadSticker(webMessage, getRandomName());

      if (!inputPath || !fs.existsSync(inputPath)) {
        throw new Error("Não foi possível baixar a figurinha.");
      }

      // Confere se a figurinha realmente possui animação.
      const animated = await isAnimatedSticker(inputPath);

      if (!animated) {
        throw new InvalidParameterError(
          "Essa figurinha não é animada. Use o comando removebg para figurinhas estáticas.",
        );
      }

      // Cria uma pasta temporária exclusiva para esta operação.
      await fs.promises.mkdir(TEMP_DIR, { recursive: true });

      workDir = path.resolve(
        TEMP_DIR,
        `removebg-animada-${Date.now()}-${Math.floor(Math.random() * 99999)}`,
      );

      await fs.promises.mkdir(workDir, { recursive: true });

      const framePattern = path.join(workDir, "frame_%04d.png");

      // Extrai os quadros da animação.
      // São usados até 10 quadros por segundo, com limite de 100 quadros.
      const extractCommand =
        `ffmpeg -y -i ${escaparCaminho(inputPath)} ` +
        `-vf "fps=10,scale=512:512:force_original_aspect_ratio=decrease,` +
        `pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000" ` +
        `-frames:v 100 ${escaparCaminho(framePattern)}`;

      await executarFFmpeg(extractCommand);

      const files = (await fs.promises.readdir(workDir))
        .filter((file) => /^frame_\d+\.png$/i.test(file))
        .sort();

      if (files.length === 0) {
        throw new Error("Não foi possível extrair os quadros da figurinha.");
      }

      // Remove o fundo de cada quadro individualmente.
      for (let i = 0; i < files.length; i++) {
        const framePath = path.join(workDir, files[i]);

        const frameBuffer = await fs.promises.readFile(framePath);

        const processedBuffer = await removeBg(
          frameBuffer,
          "image/png",
          `frame-${i}.png`,
        );

        if (!Buffer.isBuffer(processedBuffer)) {
          throw new Error(
            `A remoção do fundo falhou no quadro ${i + 1}.`,
          );
        }

        await fs.promises.writeFile(framePath, processedBuffer);
      }

      // Reconstrói os quadros em uma única figurinha WebP animada.
      outputPath = path.join(workDir, "animacao-sem-fundo.webp");

      const buildCommand =
        `ffmpeg -y -framerate 10 ` +
        `-i ${escaparCaminho(framePattern)} ` +
        `-c:v libwebp -lossless 0 -q:v 75 ` +
        `-compression_level 6 -loop 0 -an ` +
        `-vsync 0 -f webp ${escaparCaminho(outputPath)}`;

      await executarFFmpeg(buildCommand);

      if (!fs.existsSync(outputPath)) {
        throw new Error("Não foi possível reconstruir a figurinha animada.");
      }

      // Adiciona os metadados da figurinha.
      finalStickerPath = await processAnimatedSticker(outputPath, {
        username: getUserName(webMessage, userLid),
        botName: `${BOT_EMOJI} ${BOT_NAME}`,
      });

      if (!finalStickerPath || !fs.existsSync(finalStickerPath)) {
        throw new Error("Não foi possível finalizar a figurinha.");
      }

      await sendSuccessReact();
      await sendStickerFromFile(finalStickerPath);
    } catch (error) {
      console.error(
        "[REMOVE FIG ANIMADA BG] Erro:",
        error,
      );

      throw error;
    } finally {
      removeFileIfExists(inputPath);
      removeFileIfExists(outputPath);
      removeFileIfExists(finalStickerPath);

      if (workDir && fs.existsSync(workDir)) {
        await fs.promises.rm(workDir, {
          recursive: true,
          force: true,
        });
      }
    }
  },
};
