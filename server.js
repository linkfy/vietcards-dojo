const express = require('express');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const PUBLIC_DIR = path.join(__dirname, 'public');

// Serve pre-generated WebP artwork and neural MP3 audio with crisp caching
app.use('/assets/audio', express.static(path.join(PUBLIC_DIR, 'assets/audio'), {
  maxAge: '7d',
  setHeaders: (res) => {
    res.setHeader('Accept-Ranges', 'bytes');
  },
}));

app.use('/assets/images', express.static(path.join(PUBLIC_DIR, 'assets/images'), {
  maxAge: '7d',
}));

app.use(express.static(PUBLIC_DIR, {
  maxAge: '5m',
}));

app.get('/healthz', (_req, res) => {
  res.json({ ok: true });
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`VietCards Dojo listening at http://localhost:${PORT}`);
});
