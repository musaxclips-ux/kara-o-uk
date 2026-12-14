const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const SEVIYELER = [
  [
    { soru: '2, 4, 6, 8, ?', cevap: '10' },
    { soru: 'Üçgen, daire, üçgen, daire, üçgen, ? (daire ya da ucgen yaz)', cevap: 'daire' },
    { soru: 'K _ P I  (evlerde bulunur, eksik harfle birlikte yaz)', cevap: 'kapi' }
  ],
  [
    { soru: '5, 10, 15, 20, ?', cevap: '25' },
    { soru: 'Kırmızı, mavi, kırmızı, mavi, ? (renk yaz)', cevap: 'kirmizi' },
    { soru: 'A _ A C  (meyve verir, eksik harfle birlikte yaz)', cevap: 'agac' }
  ],
  [
    { soru: '1, 2, 4, 8, ?', cevap: '16' },
    { soru: 'Kare, daire, kare, daire, ? (kare ya da daire yaz)', cevap: 'kare' },
    { soru: 'D E N _ Z  (suyu tuzludur, tamamını yaz)', cevap: 'deniz' }
  ]
];

const oyuncular = {};
let seviye = 0;
let cozulen = {};

const sunucu = http.createServer((req, res) => {
  const dosya = path.join(__dirname, 'index.html');
  fs.readFile(dosya, (hata, veri) => {
    if (hata) { res.writeHead(500); res.end('Hata'); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(veri);
  });
});

const wss = new WebSocketServer({ server: sunucu });

function herkeseGonder(mesaj) {
  const metin = JSON.stringify(mesaj);
  wss.clients.forEach(c => { if (c.readyState === 1) c.send(metin); });
}

function soruGonder() {
  wss.clients.forEach(c => {
    if (c.no !== undefined && c.readyState === 1) {
      c.send(JSON.stringify({
        tur: 'soru',
        seviye: seviye + 1,
        oyuncu: c.no + 1,
        soru: SEVIYELER[seviye][c.no].soru
      }));
    }
  });
}

wss.on('connection', ws => {
  const bos = [0, 1, 2].find(n => !Object.values(oyuncular).includes(n));
  if (bos === undefined) {
    ws.send(JSON.stringify({ tur: 'dolu' }));
    ws.close();
    return;
  }
  ws.no = bos;
  oyuncular[bos] = bos;
  herkeseGonder({ tur: 'durum', bagli: Object.keys(oyuncular).length });
  if (Object.keys(oyuncular).length === 3) { cozulen = {}; soruGonder(); }

  ws.on('message', veri => {
    const m = JSON.parse(veri);
    if (m.tur !== 'cevap') return;
    const dogru = SEVIYELER[seviye][ws.no].cevap;
    if (m.cevap.trim().toLowerCase() === dogru) {
      cozulen[ws.no] = true;
      ws.send(JSON.stringify({ tur: 'dogru' }));
      herkeseGonder({ tur: 'ilerleme', cozulen: Object.keys(cozulen).length });
      if (Object.keys(cozulen).length === 3) {
        herkeseGonder({ tur: 'kapi' });
        setTimeout(() => {
          seviye++;
          cozulen = {};
          if (seviye >= SEVIYELER.length) { herkeseGonder({ tur: 'bitti' }); seviye = 0; }
          else soruGonder();
        }, 3000);
      }
    } else {
      ws.send(JSON.stringify({ tur: 'yanlis' }));
    }
  });

  ws.on('close', () => {
    delete oyuncular[ws.no];
    herkeseGonder({ tur: 'durum', bagli: Object.keys(oyuncular).length });
  });
});

const PORT = process.env.PORT || 3000;
sunucu.listen(PORT, () => console.log('Sunucu calisiyor: ' + PORT));