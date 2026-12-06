import { spawn } from 'node:child_process';

/** Converte qualquer áudio (webm/mp4/mp3 gravado no navegador) para OGG/Opus — o formato de "mensagem de voz" do WhatsApp. */
export function toOggOpus(input: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const ff = spawn(process.env.FFMPEG_BIN || 'ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-vn', '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '32k', '-f', 'ogg', 'pipe:1']);
    const out: Buffer[] = [];
    let err = '';
    const timer = setTimeout(() => ff.kill('SIGKILL'), 60000);
    ff.stdout.on('data', (d) => out.push(d));
    ff.stderr.on('data', (d) => (err += d));
    ff.on('error', (e) => { clearTimeout(timer); reject(new Error(`ffmpeg indisponível: ${e.message}`)); });
    ff.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0 && out.length) resolve(Buffer.concat(out));
      else reject(new Error(`falha ao converter áudio: ${err.slice(0, 200) || `código ${code}`}`));
    });
    ff.stdin.on('error', () => {});
    ff.stdin.end(input);
  });
}

/** Converte imagem (png/jpg/gif/webp) em figurinha 512×512 WebP com fundo transparente. */
export async function toStickerWebp(input: Buffer, mime: string): Promise<Buffer> {
  const sharp = (await import('sharp')).default;
  const animated = mime === 'image/gif' || mime === 'image/webp';
  return sharp(input, { animated })
    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 80 })
    .toBuffer();
}
