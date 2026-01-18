// Variáveis Globais
let currentPath = ''
let selectedItem = null
let historyStack = [''] 
let historyIndex = 0    
let zIndexCounter = 100; // Começa alto para as janelas

// Elementos
const filesDiv = document.getElementById('files')
const filesContainer = document.getElementById('files-container')
const finderWindow = document.getElementById('finder-window')
const safariWindow = document.getElementById('safari-window')
const contextMenu = document.getElementById('contextMenu')
const contextMenuEmpty = document.getElementById('contextMenuEmpty')
const fileInput = document.getElementById('fileInput')
const statusCount = document.getElementById('item-count')
const btnBack = document.getElementById('btn-back')
const btnFwd = document.getElementById('btn-fwd')

document.addEventListener('DOMContentLoaded', () => {
    load()
    setupGlobalEvents()
    updateHistoryButtons()
    document.getElementById('safari-frame').src = 'https://www.google.com'
    
    // Inicializa janelas arrastáveis
    dragElement(document.getElementById("finder-window"), document.getElementById("finder-header"));
    dragElement(document.getElementById("finder-window"), document.getElementById("toolbar")); // Permite arrastar pela toolbar também
    dragElement(document.getElementById("safari-window"), document.getElementById("safari-header"));
})

// === DRAGGABLE WINDOW LOGIC ===
function dragElement(elmnt, handle) {
  let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
  if (handle) {
    handle.onmousedown = dragMouseDown;
  } else {
    elmnt.onmousedown = dragMouseDown;
  }

  function dragMouseDown(e) {
    e = e || window.event;
    // Pára se clicar nos botões de controle (bolinhas)
    if(e.target.classList.contains('dot') || e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT') return;
    
    e.preventDefault();
    pos3 = e.clientX;
    pos4 = e.clientY;
    document.onmouseup = closeDragElement;
    document.onmousemove = elementDrag;
    bringToFront(elmnt.id.replace('-window',''));
  }

  function elementDrag(e) {
    e = e || window.event;
    e.preventDefault();
    pos1 = pos3 - e.clientX;
    pos2 = pos4 - e.clientY;
    pos3 = e.clientX;
    pos4 = e.clientY;
    
    // Define a nova posição
    elmnt.style.top = (elmnt.offsetTop - pos2) + "px";
    elmnt.style.left = (elmnt.offsetLeft - pos1) + "px";
  }

  function closeDragElement() {
    document.onmouseup = null;
    document.onmousemove = null;
  }
}

function bringToFront(app) {
    zIndexCounter++;
    document.getElementById(app + '-window').style.zIndex = zIndexCounter;
}

// === FILE SYSTEM LOGIC ===
function load() {
    statusCount.innerText = "Carregando..."
    fetch(`/api/list?path=${currentPath}`)
        .then(r => r.json())
        .then(data => {
            renderFiles(data)
            updateBreadcrumbs()
            updateStatusBar(data)
        })
        .catch(() => statusCount.innerText = "Erro")
}

function updateStatusBar(items) {
    const count = items.length
    const text = count === 0 ? '0 itens' : `${count} item${count > 1 ? 's' : ''}`
    statusCount.innerText = `${text}, 240 GB livres`
}

function navigateTo(path) {
    if (path === currentPath) return
    historyStack = historyStack.slice(0, historyIndex + 1)
    historyStack.push(path)
    historyIndex++
    currentPath = path
    load()
    updateHistoryButtons()
}

function goBack() {
    if (historyIndex > 0) {
        historyIndex--
        currentPath = historyStack[historyIndex]
        load()
        updateHistoryButtons()
    }
}

function goForward() {
    if (historyIndex < historyStack.length - 1) {
        historyIndex++
        currentPath = historyStack[historyIndex]
        load()
        updateHistoryButtons()
    }
}

function updateHistoryButtons() {
    btnBack.disabled = historyIndex === 0
    btnFwd.disabled = historyIndex === historyStack.length - 1
}

function renderFiles(items) {
    filesDiv.innerHTML = ''
    items.forEach(item => {
        const div = document.createElement('div')
        div.className = 'item'
        div.draggable = true 
        
        let iconUrl = getIcon(item.iconType)
        div.innerHTML = `<img src="${iconUrl}" draggable="false"><span>${item.name}</span>`

        div.onclick = (e) => { e.stopPropagation(); selectItem(div, item) }

        div.ondblclick = (e) => {
            e.stopPropagation()
            if (item.type === 'folder') {
                const separator = currentPath && !currentPath.endsWith('/') ? '/' : ''
                navigateTo(currentPath + separator + item.name)
            } else if (item.iconType === 'image') {
                openPreview(item)
            }
        }

        div.oncontextmenu = e => {
            e.preventDefault(); e.stopPropagation();
            selectItem(div, item); showContextMenu(e, item)
        }

        div.ondragstart = (e) => {
            e.dataTransfer.setData('application/json', JSON.stringify({
                path: (currentPath ? currentPath + '/' : '') + item.name
            }));
            div.style.opacity = '0.5';
        }
        div.ondragend = () => div.style.opacity = '1';

        if (item.type === 'folder') {
            div.ondragover = e => { e.preventDefault(); div.classList.add('selected'); }
            div.ondragleave = () => div.classList.remove('selected');
            div.ondrop = e => {
                e.preventDefault(); div.classList.remove('selected');
                const data = JSON.parse(e.dataTransfer.getData('application/json'));
                moveFile(data.path, (currentPath ? currentPath + '/' : '') + item.name)
            }
        }
        filesDiv.appendChild(div)
    })
}

function getIcon(type) {
    switch(type) {
        case 'folder': return 'https://img.icons8.com/color/96/mac-folder.png';
        case 'image': return 'https://img.icons8.com/color/96/image-file.png';
        case 'archive': return 'https://img.icons8.com/color/96/winrar.png';
        case 'code': return 'https://img.icons8.com/color/96/code-file.png';
        default: return 'https://img.icons8.com/color/96/file.png';
    }
}

// === WINDOW MANAGEMENT ===
function closeWindow(app) {
    const win = document.getElementById(app + '-window')
    win.classList.remove('window-open-anim')
    win.classList.add('window-close-anim')
    document.getElementById('dot-' + app)?.classList.remove('active')
    setTimeout(() => { win.style.display = 'none' }, 250)
}

function minimizeWindow(app) {
    closeWindow(app); // Simplificado para demo
}

function openWindow(app) {
    const win = document.getElementById(app + '-window')
    bringToFront(app)
    win.style.display = 'flex'
    win.classList.remove('window-close-anim')
    win.classList.add('window-open-anim')
    document.getElementById('dot-' + app)?.classList.add('active')
}

function toggleFullScreen(app) {
    document.getElementById(app + '-window').classList.toggle('fullscreen')
}

// === SAFARI ===
function handleSafariSearch(e) {
    if (e.key === 'Enter') {
        let val = e.target.value;
        if (!val.startsWith('http')) {
            document.getElementById('safari-frame').src = `https://www.bing.com/search?q=${val}`
        } else {
            document.getElementById('safari-frame').src = val
        }
    }
}

// === UTILS & ACTIONS ===
function openPreview(item) {
    const overlay = document.getElementById('quickLookOverlay')
    const title = document.getElementById('previewTitle')
    const content = document.getElementById('previewContent')

    title.innerText = item.name
    let relativePath = currentPath ? currentPath + '/' + item.name : item.name;
    const src = `/uploads/${relativePath}`;
    content.innerHTML = `<img src="${src}" alt="Preview">`
    overlay.style.display = 'flex'
    hideMenus()
}

function closePreview(e) {
    if (e.target.id === 'quickLookOverlay') document.getElementById('quickLookOverlay').style.display = 'none'
}

function downloadItem() {
    if (!selectedItem) return;
    const path = (currentPath ? currentPath + '/' : '') + selectedItem.name;
    const a = document.createElement('a');
    a.href = `/api/download?path=${encodeURIComponent(path)}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    hideMenus();
}

function showContextMenu(e, item) {
    contextMenuEmpty.style.display = 'none'
    contextMenu.style.display = 'block'
    positionMenu(contextMenu, e)
    document.getElementById('ctx-extract').style.display = item.iconType === 'archive' ? 'block' : 'none'
}
function showEmptyContextMenu(e) {
    contextMenu.style.display = 'none'
    contextMenuEmpty.style.display = 'block'
    positionMenu(contextMenuEmpty, e)
}
function positionMenu(menu, e) {
    let x = e.pageX; let y = e.pageY;
    if (x + 200 > window.innerWidth) x -= 200
    if (y + 150 > window.innerHeight) y -= 150
    menu.style.left = x + 'px'; menu.style.top = y + 'px'
}
function hideMenus() {
    contextMenu.style.display = 'none'
    contextMenuEmpty.style.display = 'none'
}

fileInput.onchange = () => {
    const form = new FormData()
    form.append('file', fileInput.files[0])
    form.append('path', currentPath)
    statusCount.innerText = "Enviando..."
    fetch('/api/upload', { method: 'POST', body: form }).then(load)
}

function newFolder() {
    const name = prompt('Nome da Pasta:')
    if(name) fetch('/api/folder', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ path: currentPath, name }) }).then(load)
    hideMenus()
}

function deleteItem() {
    if(selectedItem) fetch('/api/delete', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ path: (currentPath ? currentPath + '/' : '') + selectedItem.name }) }).then(load)
    hideMenus()
}

function renameItem() {
    if (!selectedItem) return
    const name = prompt('Novo nome:', selectedItem.name)
    if(name) {
        const oldP = (currentPath ? currentPath + '/' : '') + selectedItem.name
        const newP = (currentPath ? currentPath + '/' : '') + name
        fetch('/api/rename', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ oldPath: oldP, newPath: newP }) }).then(load)
    }
    hideMenus()
}

function extractZip() {
    if(selectedItem) {
        statusCount.innerText = "Extraindo..."
        fetch('/api/extract', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ path: (currentPath ? currentPath + '/' : '') + selectedItem.name }) }).then(load)
    }
    hideMenus()
}

function moveFile(oldPath, newFolder) {
    fetch('/api/move', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ oldPath, newFolder }) }).then(load)
}

function selectItem(elem, item) {
    document.querySelectorAll('.item').forEach(i => i.classList.remove('selected'))
    elem.classList.add('selected')
    selectedItem = item
}

function setupGlobalEvents() {
    document.onclick = () => { hideMenus(); document.querySelectorAll('.item').forEach(i => i.classList.remove('selected')); selectedItem = null }
    filesContainer.oncontextmenu = (e) => {
        if (e.target === filesContainer || e.target === filesDiv) {
            e.preventDefault(); showEmptyContextMenu(e)
        }
    }
}

function toggleTheme() { document.body.classList.toggle('light-theme') }
function updateBreadcrumbs() {
    const p = currentPath ? currentPath.split('/') : []
    document.getElementById('currentPathName').innerText = p.length > 0 ? p[p.length - 1] : (currentPath === '' ? 'Início' : 'Lixeira')
    document.getElementById('breadcrumbs').innerHTML = `<span class="crumb" onclick="navigateTo('')">Início</span>` + p.map((part, i) => ` <span style="opacity:0.5">></span> <span class="crumb" onclick="navigateTo('${p.slice(0, i+1).join('/')}')">${part}</span>`).join('')
}