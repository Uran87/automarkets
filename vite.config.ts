import { defineConfig, type Plugin } from 'vite';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';

const presentationDir = resolve(process.cwd(), 'presentation');
const previewFile = resolve(presentationDir, '_preview.html');
const deckFile = resolve(presentationDir, 'deck-editable-new.pptx');
const preziFile = resolve(presentationDir, 'prezi.pptx');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.pptx':
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

function preparePreview(): string {
  return readFileSync(previewFile, 'utf8')
    .replace(/assets\\/g, 'assets/')
    .replace('</head>', '<style>body{zoom:0.8;}</style></head>');
}

/** Отдаёт презентацию из каталога presentation и в dev, и в собранной статике. */
function presentationPlugin(): Plugin {
  return {
    name: 'presentation-assets',
    configureServer(server) {
      server.middlewares.use('/presentation', (req, res, next) => {
        const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/');

        if (urlPath === '/' || urlPath === '/index.html') {
          res.setHeader('Content-Type', MIME['.html']!);
          res.end(preparePreview());
          return;
        }

        if (urlPath === '/deck-editable-new.pptx') {
          if (!existsSync(deckFile)) {
            next();
            return;
          }
          res.setHeader('Content-Type', MIME['.pptx']!);
          res.setHeader(
            'Content-Disposition',
            'attachment; filename="deck-editable-new.pptx"',
          );
          res.end(readFileSync(deckFile));
          return;
        }

        if (urlPath === '/prezi.pptx') {
          if (!existsSync(preziFile)) {
            next();
            return;
          }
          res.setHeader('Content-Type', MIME['.pptx']!);
          res.setHeader('Content-Disposition', 'attachment; filename="prezi.pptx"');
          res.end(readFileSync(preziFile));
          return;
        }

        const file = resolve(presentationDir, urlPath.replace(/^\//, ''));
        if (!file.startsWith(presentationDir + sep) || !existsSync(file)) {
          next();
          return;
        }

        res.setHeader(
          'Content-Type',
          MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
        );
        res.end(readFileSync(file));
      });
    },
    closeBundle() {
      const outDir = resolve(process.cwd(), 'dist/presentation');
      mkdirSync(outDir, { recursive: true });

      cpSync(resolve(presentationDir, 'assets'), resolve(outDir, 'assets'), {
        recursive: true,
      });
      writeFileSync(resolve(outDir, 'index.html'), preparePreview());

      if (existsSync(deckFile)) {
        cpSync(deckFile, resolve(outDir, 'deck-editable-new.pptx'));
      }
      if (existsSync(preziFile)) {
        cpSync(preziFile, resolve(outDir, 'prezi.pptx'));
      }
      cpSync(resolve(presentationDir, 'prezi.html'), resolve(outDir, 'prezi.html'));
      cpSync(resolve(presentationDir, 'prezi-slides'), resolve(outDir, 'prezi-slides'), {
        recursive: true,
      });
    },
  };
}

export default defineConfig(({ command }) => ({
  // В сборке используем относительные пути, чтобы приложение работало
  // и на корне, и на вложенном пути (HOME_PAGE задаётся в Docker).
  base: command === 'build' ? './' : '/',
  plugins: [presentationPlugin()],
  server: {
    port: 5173,
    open: false,
  },
  build: {
    target: 'es2022',
  },
}));
