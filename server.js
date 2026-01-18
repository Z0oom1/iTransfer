const express = require('express')
const multer = require('multer')
const cors = require('cors')
const fs = require('fs')
const path = require('path')
const AdmZip = require('adm-zip')

const app = express()
const PORT = 3000
const ROOT = path.join(__dirname, 'uploads')
const TRASH = path.join(ROOT, '.Trash')

app.use(cors())
app.use(express.json())
app.use(express.static('public'))
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))

if (!fs.existsSync(ROOT)) fs.mkdirSync(ROOT)
if (!fs.existsSync(TRASH)) fs.mkdirSync(TRASH)

function getIconType(filename, isDir) {
  if (isDir) return 'folder';
  const ext = path.extname(filename).toLowerCase();
  if (['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'].includes(ext)) return 'image';
  if (['.zip', '.rar', '.7z'].includes(ext)) return 'archive';
  if (['.pdf'].includes(ext)) return 'pdf';
  if (['.js', '.html', '.css', '.json', '.py'].includes(ext)) return 'code';
  return 'file';
}

app.get('/api/list', (req, res) => {
  const reqPath = req.query.path || '';
  const p = path.join(ROOT, reqPath)
  if (!fs.existsSync(p)) return res.json([])
  
  const items = fs.readdirSync(p, { withFileTypes: true })
    .filter(d => {
        if (reqPath.includes('.Trash')) return true;
        return !d.name.startsWith('.'); 
    })
    .map(d => ({
        name: d.name,
        type: d.isDirectory() ? 'folder' : 'file',
        iconType: getIconType(d.name, d.isDirectory())
    }))
  
  items.sort((a, b) => {
    if (a.type === b.type) return a.name.localeCompare(b.name);
    return a.type === 'folder' ? -1 : 1;
  });
  res.json(items)
})

// === NOVO ENDPOINT DE DOWNLOAD ===
app.get('/api/download', (req, res) => {
    const relativePath = req.query.path;
    const fullPath = path.join(ROOT, relativePath);

    if (!fs.existsSync(fullPath)) return res.status(404).send('Arquivo não encontrado');

    if (fs.lstatSync(fullPath).isDirectory()) {
        // Se for pasta, cria um ZIP
        const zip = new AdmZip();
        zip.addLocalFolder(fullPath);
        const zipName = path.basename(fullPath) + '.zip';
        const buffer = zip.toBuffer();

        res.set('Content-Type', 'application/octet-stream');
        res.set('Content-Disposition', `attachment; filename=${zipName}`);
        res.set('Content-Length', buffer.length);
        res.send(buffer);
    } else {
        // Se for arquivo, baixa direto
        res.download(fullPath);
    }
});

app.post('/api/folder', (req, res) => {
  const p = path.join(ROOT, req.body.path, req.body.name)
  if (!fs.existsSync(p)) fs.mkdirSync(p)
  res.sendStatus(200)
})

app.post('/api/delete', (req, res) => {
  const itemPath = req.body.path; 
  const fullPath = path.join(ROOT, itemPath);
  const fileName = path.basename(itemPath);
  const trashPath = path.join(TRASH, fileName);

  if (itemPath.startsWith('.Trash')) {
      if (fs.existsSync(fullPath)) fs.rmSync(fullPath, { recursive: true, force: true });
  } else {
      if (fs.existsSync(fullPath)) {
          if(fs.existsSync(trashPath)) fs.rmSync(trashPath, { recursive: true, force: true }); 
          fs.renameSync(fullPath, trashPath);
      }
  }
  res.sendStatus(200)
})

app.post('/api/rename', (req, res) => {
  const oldPath = path.join(ROOT, req.body.oldPath)
  const newPath = path.join(ROOT, req.body.newPath)
  if (fs.existsSync(oldPath)) fs.renameSync(oldPath, newPath)
  res.sendStatus(200)
})

app.post('/api/move', (req, res) => {
    const oldPath = path.join(ROOT, req.body.oldPath);
    const newPath = path.join(ROOT, req.body.newFolder, path.basename(oldPath));
    if (fs.existsSync(oldPath)) {
        fs.renameSync(oldPath, newPath);
        res.sendStatus(200);
    } else {
        res.status(400).send('Erro');
    }
});

app.post('/api/extract', (req, res) => {
    const filePath = path.join(ROOT, req.body.path);
    const targetDir = path.dirname(filePath);
    try {
        const zip = new AdmZip(filePath);
        zip.extractAllTo(targetDir, true);
        res.sendStatus(200);
    } catch (e) {
        res.status(500).send('Erro');
    }
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const folder = req.body.path || '';
    const dir = path.join(ROOT, folder);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => cb(null, Buffer.from(file.originalname, 'latin1').toString('utf8'))
})

const upload = multer({ storage })

app.post('/api/upload', upload.single('file'), (req, res) => {
  res.sendStatus(200)
})

app.listen(PORT, () => {
  console.log(`iTransfer 4.0 rodando em http://localhost:${PORT}`)
})