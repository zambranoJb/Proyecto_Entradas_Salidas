// Descargar qrcode.min.js a vendor/ desde varios mirrors con validación
const https = require('https');
const fs = require('fs');
const path = require('path');

const mirrors = [
  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js',
  'https://raw.githubusercontent.com/davidshimjs/qrcodejs/master/qrcode.min.js'
];

const outDir = path.join(__dirname, '..', 'vendor');
const outFile = path.join(outDir, 'qrcode.min.js');

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function download(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout: 15000 }, (res) => {
      // Seguir redirecciones simples
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve(download(res.headers.location));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error('HTTP ' + res.statusCode + ' en ' + url));
      }
      const tmp = outFile + '.tmp';
      const file = fs.createWriteStream(tmp);
      res.pipe(file);
      file.on('finish', () => {
        file.close(() => {
          try {
            const size = fs.statSync(tmp).size;
            if (size < 1024) {
              fs.unlinkSync(tmp);
              return reject(new Error('Archivo demasiado pequeño (' + size + ' bytes)'));
            }
            fs.renameSync(tmp, outFile);
            resolve({ url, size });
          } catch (e) {
            reject(e);
          }
        });
      });
    });
    req.on('timeout', () => { req.destroy(new Error('Timeout')); });
    req.on('error', reject);
  });
}

(async () => {
  try {
    ensureDir(outDir);
    if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
    let lastErr;
    for (const m of mirrors) {
      try {
        const r = await download(m);
        console.log('Descargado desde:', r.url, '-', r.size, 'bytes');
        process.exit(0);
      } catch (e) {
        lastErr = e;
        continue;
      }
    }
    console.error('No se pudo descargar qrcode.min.js:', lastErr?.message || lastErr);
    process.exit(1);
  } catch (e) {
    console.error('Error:', e.message || e);
    process.exit(1);
  }
})();
