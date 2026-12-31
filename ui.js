
function injectPngPhysicalSize(dataUrl, widthMm, heightMm, pxW, pxH) {
  const bin = atob(dataUrl.split(',')[1]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const ppmX = Math.round((pxW / widthMm) * 1000);
  const ppmY = Math.round((pxH / heightMm) * 1000);
  const chunk = new Uint8Array(21);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9);
  chunk.set([112, 72, 89, 115], 4);
  dv.setUint32(8, ppmX);
  dv.setUint32(12, ppmY);
  chunk[16] = 1;
  let crc = 0xffffffff;
  for (let i = 4; i < 17; i++) {
    crc ^= chunk[i];
    for (let k = 0; k < 8; k++) crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1);
  }
  dv.setUint32(17, (crc ^ 0xffffffff) >>> 0);
  const out = new Uint8Array(bytes.length + 21);
  out.set(bytes.slice(0, 33), 0);
  out.set(chunk, 33);
  out.set(bytes.slice(33), 54);
  return URL.createObjectURL(new Blob([out], {type: 'image/png'}));
}
function syncBoardRatio() {
  const mw = parseFloat(window.printW?.value) || 85.6;
  const mh = parseFloat(window.printH?.value) || 54;
  document.querySelectorAll('.artboard').forEach(b => {
    const h = 328;
    const w = Math.round(h * (mw / mh));
    b.style.width = w + 'px';
    b.style.minWidth = w + 'px';
    b.style.maxWidth = w + 'px';
  });
}
const s = document.createElement('style');
s.textContent = `
:root{--bg-dark:#1e1e1e;--bg-panel:#252526;--bg-bar:#2d2d30;--border:#3e3e42;--accent:#0078d4;--txt-ui:#cccccc}
*{box-sizing:border-box;margin:0;padding:0;user-select:none}
body{background:var(--bg-dark);color:var(--txt-ui);font-family:Tahoma,sans-serif;height:100vh;display:flex;flex-direction:column;overflow:hidden}
.ps-menu{background:#181818;border-bottom:1px solid var(--border);padding:4px 12px;display:flex;align-items:center;gap:10px;font-size:12px}
.ps-logo{background:#001e36;color:#31a8ff;border:1px solid #31a8ff;padding:2px 6px;border-radius:3px;font-weight:bold;font-size:11px}
.ps-optbar{background:var(--bg-bar);border-bottom:1px solid var(--border);padding:6px 12px;display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.ps-sep{width:1px;height:24px;background:var(--border)}
.ps-lbl{font-size:11px;color:#9d9d9d}
.ps-btn,.ps-in,input[type=number]{height:28px;background:#3c3c3c;color:#f0f0f0;border:1px solid #555;border-radius:3px;padding:0 8px;font-size:12px}
.ps-btn{cursor:pointer;display:inline-flex;align-items:center;gap:4px}
.ps-btn:hover{background:#505050}.ps-btn.on{background:var(--accent);border-color:#31a8ff;color:#fff}
.ps-main{flex:1;display:flex;overflow:hidden}
.ps-canvas-area{flex:1;background:#141414;display:flex;flex-direction:column;align-items:center;gap:8px;padding:6px;overflow:auto}
.board-wrap{background:#222225;border:2px solid #475569;border-radius:16px;padding:8px;display:flex;flex-direction:column;gap:6px;width:fit-content}
.board-wrap.active-board{border-color:#31a8ff}
.board-bar{display:flex;justify-content:space-between;align-items:center;gap:8px;border-bottom:1px solid #383838;padding-bottom:6px;font-size:12px}
.artboard{position:relative;width:100%;height:328px;min-height:328px;max-height:328px;background:#2b2b2f;border:2px solid #31a8ff;border-radius:14px;overflow:hidden;display:block;cursor:text}
.artboard.has-img{border-style:solid;border-color:#555}
.bg-photo{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;pointer-events:none}
.ps-layer{position:absolute;cursor:move;outline:none}
.ps-layer.sel{outline:1.5px dashed #31a8ff}
.txt-layer{user-select:text;-webkit-user-select:text;padding:0;margin:0;line-height:1;white-space:pre;width:fit-content;height:fit-content}
.txt-layer:focus{cursor:text;background:rgba(0,0,0,.65)}
.ps-dock{width:340px;background:var(--bg-panel);border-right:1px solid var(--border);display:flex;flex-direction:column;overflow-y:auto}
.dock-sec{border-bottom:1px solid var(--border);padding:10px}
.dock-hdr{font-size:12px;font-weight:bold;color:#fff;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center}
.layers-box{max-height:200px;overflow-y:auto;display:flex;flex-direction:column;gap:4px}
.layer-row{display:flex;align-items:center;justify-content:space-between;background:#1e1e1e;border:1px solid #383838;padding:4px 6px;border-radius:3px;font-size:11px;cursor:pointer}
.layer-row.sel{background:#094771;border-color:#31a8ff;color:#fff}
.l-btn{background:#333;border:1px solid #555;color:#eee;padding:1px 5px;border-radius:2px;cursor:pointer;font-size:10px}
.fg{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.fb{display:flex;flex-direction:column;gap:2px}.fb.full{grid-column:1/-1}.fb label{font-size:11px;color:#aaa}
.fb input,.fb textarea{background:#1e1e1e;color:#fff;border:1px solid #444;border-radius:3px;padding:5px;font-size:12px;width:fit-content}
.ps-primary{background:var(--accent);color:#fff;border:none;padding:8px;border-radius:3px;font-size:13px;font-weight:bold;cursor:pointer;width:100%;margin-top:8px}
.ps-status{background:#0078d4;color:#fff;font-size:11px;padding:3px 12px;display:flex;justify-content:space-between}
.ps-status.err{background:#a1260d}
.hide{display:none!important}`;
document.head.appendChild(s);

let activeObj = null, activeBoardObj = null;
const st = {ff:'Tahoma', fs:18, fc:'#ffffff', fw:'normal', fst:'normal', td:'none', op:100, br:100, ct:100};
const el = (t, p={}, c=[]) => { const n = document.createElement(t); Object.assign(n, p); c.forEach(x => n.append(typeof x==='string'?document.createTextNode(x):x)); return n; };

function refreshLayersPanel() {
  layersBox.replaceChildren();
  if (!activeBoardObj) return;
  [...activeBoardObj.layers].reverse().forEach(item => {
    const row = el('div', {
      className: 'layer-row' + (activeObj === item.node ? ' sel' : ''),
      onclick: () => selectObj(item.node, activeBoardObj)
    }, [
      el('span', {style:'overflow:hidden;text-overflow:ellipsis;white-space:pre;max-width:165px'}, [item.label]),
      el('div', {style:'display:flex;gap:3px'}, [
        el('button', {className:'l-btn', onclick:e=>{ e.stopPropagation(); item.node.classList.toggle('hide'); }}, ['👁']),
        el('button', {className:'l-btn', onclick:e=>{ e.stopPropagation(); moveLayerOrder(activeBoardObj, item, 1); }}, ['▲']),
        el('button', {className:'l-btn', onclick:e=>{ e.stopPropagation(); moveLayerOrder(activeBoardObj, item, -1); }}, ['▼']),
        el('button', {className:'l-btn', onclick:e=>{ e.stopPropagation(); removeLayer(activeBoardObj, item); }}, ['✖'])
      ])
    ]);
    layersBox.appendChild(row);
  });
}
function moveLayerOrder(bObj, item, dir) {
  const idx = bObj.layers.indexOf(item), nIdx = idx + dir;
  if (nIdx < 0 || nIdx >= bObj.layers.length) return;
  bObj.layers.splice(idx, 1); bObj.layers.splice(nIdx, 0, item);
  bObj.layers.forEach((l, i) => { l.node.style.zIndex = String(i + 2); });
  refreshLayersPanel();
}
function removeLayer(bObj, item) {
  item.node.remove(); bObj.layers = bObj.layers.filter(x => x !== item);
  if (activeObj === item.node) activeObj = null;
  refreshLayersPanel();
}
function applyProps() {
  if (!activeObj) return;
  activeObj.style.opacity = String(st.op / 100);
  activeObj.style.filter = `brightness(${st.br}%) contrast(${st.ct}%)`;
  if (activeObj.dataset.kind === 'text') {
    Object.assign(activeObj.style, { fontFamily: st.ff, fontSize: st.fs + 'px', color: st.fc, fontWeight: st.fw, fontStyle: st.fst, textDecoration: st.td });
    activeObj.dataset.hex = st.fc;
  }
}
function selectObj(node, bObj = null) {
  document.querySelectorAll('.ps-layer').forEach(x => x.classList.remove('sel'));
  activeObj = node;
  if (bObj) {
    activeBoardObj = bObj;
    document.querySelectorAll('.board-wrap').forEach(w => w.classList.remove('active-board'));
    bObj.wrap.classList.add('active-board');
  }
  if (!node) { refreshLayersPanel(); return; }
  node.classList.add('sel');
  opS.value = Math.round(parseFloat(node.style.opacity || 1) * 100);
  if (node.dataset.kind === 'image' && window.wInp && window.hInp) {
    window.wInp.value = Math.round(node.offsetWidth);
    window.hInp.value = Math.round(node.offsetHeight);
  }
  if (node.dataset.kind === 'text') {
    ffInp.value = node.style.fontFamily.replace(/['"]/g, '') || 'Tahoma';
    fsInp.value = parseInt(node.style.fontSize || 18, 10);
    setCol(node.dataset.hex || '#ffffff', false);
    bBtn.classList.toggle('on', node.style.fontWeight === 'bold');
    iBtn.classList.toggle('on', node.style.fontStyle === 'italic');
    uBtn.classList.toggle('on', node.style.textDecoration === 'underline');
  }
  refreshLayersPanel();
}
const dlF = el('datalist', {id:'flist'}, ['Tahoma','Cairo','Amiri','Tajawal','Almarai','Arial','Courier New'].map(f => el('option', {value:f})));
document.body.appendChild(dlF);
const ffInp = el('input', {type:'text', className:'ps-in', value:'Tahoma', style:'width:125px', oninput:e => { st.ff = e.target.value || 'Tahoma'; applyProps(); }});
ffInp.setAttribute('list', 'flist');
const fFile = el('input', {type:'file', accept:'.ttf,.otf,.woff,.woff2', className:'hide', onchange: async () => {
  const f = fFile.files[0]; if (!f) return;
  const face = new FontFace('PSFont_' + Date.now(), await f.arrayBuffer()); await face.load(); document.fonts.add(face);
  st.ff = face.family; ffInp.value = f.name; applyProps(); setStatus('تم تحميل الخط: ' + f.name, false);
}});
const fsInp = el('input', {type:'number', value:18, min:8, max:96, style:'width:50px;text-align:center', oninput:e => { st.fs = +e.target.value || 18; applyProps(); }});
const stepSize = d => { fsInp.value = Math.min(96, Math.max(8, (+fsInp.value || 18) + d)); st.fs = +fsInp.value; applyProps(); };
const bBtn = el('button', {className:'ps-btn', onclick:()=>{ st.fw = st.fw==='bold'?'normal':'bold'; bBtn.classList.toggle('on', st.fw==='bold'); applyProps(); }}, ['ع']);
const iBtn = el('button', {className:'ps-btn', onclick:()=>{ st.fst = st.fst==='italic'?'normal':'italic'; iBtn.classList.toggle('on', st.fst==='italic'); applyProps(); }}, ['م']);
const uBtn = el('button', {className:'ps-btn', onclick:()=>{ st.td = st.td==='underline'?'none':'underline'; uBtn.classList.toggle('on', st.td==='underline'); applyProps(); }}, ['ت']);
const hexB = el('input', {type:'text', className:'ps-in', value:'#ffffff', dir:'ltr', style:'width:70px;text-align:center', oninput:e => { if(/^#[0-9a-fA-F]{6}$/.test(e.target.value)) setCol(e.target.value); }});
const colP = el('input', {type:'color', value:'#ffffff', style:'width:28px;height:28px;border:1px solid #555;background:#3c3c3c;cursor:pointer', oninput:e => setCol(e.target.value)});
const opS = el('input', {type:'number', className:'ps-in', min:0, max:100, value:100, style:'width:54px;text-align:center', oninput:e => { st.op = Math.min(100, Math.max(0, +e.target.value || 0)); applyProps(); }});
const brS = el('input', {type:'number', className:'ps-in', min:30, max:180, value:100, style:'width:54px;text-align:center', oninput:e => { st.br = Math.min(180, Math.max(30, +e.target.value || 100)); applyProps(); }});
const ctS = el('input', {type:'number', className:'ps-in', min:30, max:180, value:100, style:'width:54px;text-align:center', oninput:e => { st.ct = Math.min(180, Math.max(30, +e.target.value || 100)); applyProps(); }});
function setCol(hx, apply = true) { colP.value = hx; hexB.value = hx; st.fc = hx; if (apply) applyProps(); }
const statusBar = el('div', {className:'ps-status'}), statusTxt = el('span', {}, ['جاهز — أي كلمة تكتبها في الإدخال تُطبّق كطبقة مستقلة فوراً']);
statusBar.append(statusTxt, el('span', {}, ['Photoshop Layers UI']));
function setStatus(msg, isErr = false) { statusTxt.textContent = msg; statusBar.className = 'ps-status' + (isErr ? ' err' : ''); }
function makeLayerDraggable(node, bObj) {
  let ox = 0, oy = 0, startX = 0, startY = 0, drag = false, moved = false;
  node.addEventListener('mousedown', e => {
    selectObj(node, bObj);
    startX = e.clientX; startY = e.clientY;
    ox = e.clientX - node.offsetLeft; oy = e.clientY - node.offsetTop;
    drag = true; moved = false;
    e.stopPropagation();
  });
  window.addEventListener('mousemove', e => {
    if (!drag) return; if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) < 5) return; moved = true; if (document.activeElement === node) node.blur();
    node.style.right = 'auto'; node.style.left = Math.max(0, Math.min(bObj.board.clientWidth - 20, e.clientX - ox)) + 'px';
    node.style.top = Math.max(0, Math.min(bObj.board.clientHeight - 20, e.clientY - oy)) + 'px';
  });
  window.addEventListener('mouseup', () => { drag = false; });
}
function addTextLayer(bObj, x = 40, y = 40, initialText = '', customLabel = null) {
  bObj.hint.classList.add('hide');
  const t = el('div', { className: 'ps-layer txt-layer', contentEditable: 'true', tabIndex: 0, textContent: initialText,
    style: `left:${x}px;top:${y}px;font-family:${st.ff};font-size:${st.fs}px;color:${st.fc};font-weight:${st.fw};font-style:${st.fst};text-decoration:${st.td}` });
  t.dataset.kind = 'text'; t.dataset.hex = st.fc;
  const item = { node: t, label: customLabel || ('طبقة: ' + (initialText || 'نص')) };
  bObj.layers.push(item); t.style.zIndex = String(bObj.layers.length + 1);
  t.addEventListener('input', () => {
    item.label = 'طبقة: ' + (t.textContent.trim().slice(0, 18) || 'فارغ');
    refreshLayersPanel();
  });
  t.addEventListener('blur', () => {
    if (!t.textContent.trim()) {
      if (t.dataset.fieldIdx !== undefined) {
        const fi = +t.dataset.fieldIdx;
        if (inps[fi]) inps[fi].value = '';
        delete autoLayers[fi];
      }
      removeLayer(bObj, item);
      scheduleSave();
    }
  });
  t.addEventListener('click', e => { e.stopPropagation(); selectObj(t, bObj); });
  t.addEventListener('focus', () => selectObj(t, bObj));
  t.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); const ny = Math.min(bObj.board.clientHeight - 26, t.offsetTop + t.offsetHeight + 6), nx = t.offsetLeft; t.blur(); addTextLayer(bObj, nx, ny, ''); }
    if (e.key === 'Escape') { e.preventDefault(); t.blur(); selectObj(t, bObj); }
  });
  makeLayerDraggable(t, bObj); bObj.board.appendChild(t); selectObj(t, bObj);
  if (!initialText && !customLabel) t.focus();
  return item;
}
function addImageLayer(bObj, src, label = 'طبقة صورة') {
  bObj.hint.classList.add('hide');
  const img = el('img', {src, draggable: false, className: 'ps-layer', style: 'left:40px;top:40px;max-width:300px'});
  img.dataset.kind = 'image'; img.addEventListener('click', e => { e.stopPropagation(); selectObj(img, bObj); });
  makeLayerDraggable(img, bObj); bObj.board.appendChild(img);
  const item = { node: img, label }; bObj.layers.push(item); img.style.zIndex = String(bObj.layers.length + 1); selectObj(img, bObj);
}
function exportBoardPNG(bObj, filename) {
  const scale = 10; const w = bObj.board.clientWidth, h = bObj.board.clientHeight, c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale;
  const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.scale(scale, scale); ctx.fillStyle = '#2b2b2f'; ctx.fillRect(0, 0, w, h);
  if (!bObj.bgImg.classList.contains('hide') && bObj.bgImg.src) { ctx.save(); ctx.filter = bObj.bgImg.style.filter || 'none'; ctx.globalAlpha = parseFloat(bObj.bgImg.style.opacity || 1); ctx.drawImage(bObj.bgImg, 0, 0, w, h); ctx.restore(); }
  bObj.layers.forEach(item => {
    const node = item.node; if (node.classList.contains('hide')) return;
    ctx.save(); ctx.filter = node.style.filter || 'none'; ctx.globalAlpha = parseFloat(node.style.opacity || 1);
    if (node.dataset.kind === 'image') ctx.drawImage(node, node.offsetLeft, node.offsetTop, node.offsetWidth, node.offsetHeight);
    else if (node.dataset.kind === 'text') { const cs = getComputedStyle(node); ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; ctx.fillStyle = cs.color; ctx.textBaseline = 'top'; ctx.fillText(node.innerText, node.offsetLeft, node.offsetTop); }
    ctx.restore();
  });
  const mw = parseFloat(window.printW?.value) || 85.6; const mh = parseFloat(window.printH?.value) || 54; const blobUrl = injectPngPhysicalSize(c.toDataURL('image/png', 1.0), mw, mh, c.width, c.height); const a = document.createElement('a'); a.href = blobUrl; a.download = filename.replace(/\.png$/i, '_3000px.png'); a.click(); setStatus('تم حفظ الصورة: ' + filename, false);
}
function createBoardBox(title, outName) {
  const board = el('div', {className:'artboard'}), bgImg = el('img', {className:'bg-photo hide'}); bgImg.dataset.kind = 'bg';
  const hint = el('span', {style:'color:#888;font-size:12px;pointer-events:none'}, ['اكتب في حقول الإدخال باليمين لتظهر كطبقات هنا تلقائياً']); board.append(hint, bgImg);
  const bObj = { title, board, bgImg, hint, layers: [], wrap: null };
  board.addEventListener('click', e => { selectObj(null, bObj); if (e.target === board) { const r = board.getBoundingClientRect(); addTextLayer(bObj, e.clientX - r.left - 20, e.clientY - r.top - 10, ''); } });
  const upIn = el('input', {type:'file', accept:'image/*', className:'hide', onchange: () => { const f = upIn.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { bgImg.src = rd.result; bgImg.classList.remove('hide'); hint.classList.add('hide'); board.classList.add('has-img'); selectObj(bgImg, bObj); }; rd.readAsDataURL(f); }});
  const bar = el('div', {className:'board-bar'}, [el('strong', {style:'color:#fff'}, [title]), el('div', {style:'display:flex;gap:5px'}, [upIn,
    el('button', {className:'ps-btn', onclick:()=>upIn.click()}, ['📂 خلفية']),
    (() => {
      const lyrIn = el('input', {type:'file', accept:'image/*', className:'hide', onchange: () => {
        const f = lyrIn.files[0]; if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          addImageLayer(bObj, rd.result, 'طبقة صورة: ' + f.name);
          if (activeObj) { activeObj.style.maxWidth = '140px'; activeObj.style.resize = 'both'; }
          setStatus('تمت إضافة الصورة كطبقة مستقلة فوق اللوحة!', false);
        };
        rd.readAsDataURL(f);
      }});
      bObj.board.appendChild(lyrIn);
      return el('button', {className:'ps-btn', onclick:()=>lyrIn.click()}, ['🖼 طبقة صورة/شعار']);
    })(),
    el('button', {className:'ps-btn', onclick:()=>addTextLayer(bObj, 40, 40, '')}, ['T نص']),
    el('button', {className:'ps-btn', onclick:()=>{ if (!lastBarcodeData) return setStatus('ولّد باركود أولاً.', true); addImageLayer(bObj, lastBarcodeData, 'طبقة باركود PDF417'); }}, ['▦ باركود']),
    el('button', {className:'ps-btn', onclick:()=>exportBoardPNG(bObj, outName)}, ['💾 حفظ PNG'])
  ])]);
  bObj.wrap = el('div', {className:'board-wrap'}, [bar, board]); return bObj;
}
let lastBarcodeData = null;
const board1 = createBoardBox('لوحة العمل 1', 'layer_export_1.png'), board2 = createBoardBox('لوحة العمل 2', 'layer_export_2.png');
const layersBox = el('div', {className:'layers-box'});
activeBoardObj = board1; board1.wrap.classList.add('active-board');

const defs = ['', '', '', '', '', ''], lbls = ['الاسم الأول', 'الكنية', 'اسم الأب', 'اسم الأم', 'مكان وتاريخ الولادة', 'الرقم الوطني'];
const autoLayers = {};
const inps = defs.map((v, idx) => el('input', {type:'text', placeholder:lbls[idx], onkeydown: e => {
  if (e.key === 'Enter') { e.preventDefault(); (inps[idx + 1] || secInp).focus(); }
}, oninput: e => {
  const val = e.target.value;
  if (!val.trim()) {
    if (autoLayers[idx]) { removeLayer(activeBoardObj, autoLayers[idx]); delete autoLayers[idx]; }
    return;
  }
  if (!autoLayers[idx]) {
    autoLayers[idx] = addTextLayer(activeBoardObj, 0, 0, val, `${lbls[idx]}: ${val}`); autoLayers[idx].node.style.left = "auto"; autoLayers[idx].node.style.right = "2mm"; autoLayers[idx].node.style.top = `calc(2mm + ${idx * 24}px)`; autoLayers[idx].node.style.textAlign = "right";
  } else {
    autoLayers[idx].node.textContent = val;
    autoLayers[idx].label = `${lbls[idx]}: ${val}`;
    refreshLayersPanel();
  }
}}));

const secInp = el('textarea', {rows:2, placeholder:'البيانات السرية المشفرة...'}), fileInp = el('input', {type:'text', value:'barcode_out.png', dir:'ltr'});
const bcPrev = el('img', {className:'hide', style:'max-width:100%;background:transparent;padding:6px;margin-top:8px;border-radius:3px'});
const genBtn = el('button', {className:'ps-primary', onclick: async () => { const d = await(await fetch('/api/gen', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({fields:inps.map(x=>x.value), secret:secInp.value, file:fileInp.value})})).json(); if (!d.ok) return setStatus(d.err, true); lastBarcodeData = d.img; bcPrev.src = d.img; bcPrev.classList.remove('hide'); setStatus('تم توليد الباركود بنجاح.', false); }}, ['⚡ توليد باركود PDF417']);
const scanOut = el('div', {style:'background:#1e1e1e;border:1px solid #444;padding:8px;border-radius:3px;font-size:12px;margin-top:8px;line-height:1.6', className:'hide'});
const scanInp = el('input', {type:'file', accept:'image/*', style:'font-size:11px;color:#ccc', onchange: () => { const f = scanInp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = async () => { const d = await(await fetch('/api/scan', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({img:rd.result})})).json(); if (!d.ok) { scanOut.classList.add('hide'); return setStatus(d.err, true); } scanOut.replaceChildren(el('strong', {style:'color:#31a8ff'}, ['الظاهرة:']), el('br')); d.pub.forEach(l => scanOut.append(document.createTextNode(l), el('br'))); scanOut.append(el('br'), el('strong', {style:'color:#31a8ff'}, ['السرية:']), el('br'), document.createTextNode(d.sec)); scanOut.classList.remove('hide'); }; rd.readAsDataURL(f); }});
const topMenu = el('div', {className:'ps-menu'}, [el('span', {className:'ps-logo'}, ['Ps']), el('strong', {}, ['محرر الطبقات المتكامل + PDF417']), el('button', {className:'ps-btn', onclick:async()=>{ const d=await(await fetch('/api/key',{method:'POST'})).json(); setStatus(d.ok?d.msg:d.err,!d.ok); }}, ['🔑 توليد مفتاح']), el('button', {className:'ps-btn', onclick:async()=>{ const d=await(await fetch('/api/open-output',{method:'POST'})).json(); setStatus(d.ok?d.msg:d.err,!d.ok); }}, ['📁 مجلد المخرجات'])]);
const optBar = el('div', {className:'ps-optbar'}, [el('span', {className:'ps-lbl'}, ['الخط:']), ffInp, fFile, el('button', {className:'ps-btn', onclick:()=>fFile.click()}, ['📂 خط خاص']), el('span', {className:'ps-lbl'}, ['الحجم:']), el('button', {className:'ps-btn', onclick:()=>stepSize(-1)}, ['أ-']), fsInp, el('button', {className:'ps-btn', onclick:()=>stepSize(1)}, ['أ+']), bBtn, iBtn, uBtn, el('div', {className:'ps-sep'}), el('span', {className:'ps-lbl'}, ['اللون:']), colP, hexB,
  (() => {
    let mode = 'RGB';
    const modeBtn = el('button', {className:'ps-btn', title:'تبديل بين RGB و CMYK للطباعة'}, ['📱 تواصل (RGB)']);
    const chInputs = [0,1,2,3].map(i => el('input', {type:'number', className:'ps-in', min:0, max:255, value:255, style:'width:46px;text-align:center;padding:0 2px', title:['R / C','G / M','B / Y','K (أسود الطباعة)'][i]}));
    chInputs[3].classList.add('hide');
    function updateFromChannels() {
      if (mode === 'RGB') {
        const [r, g, b] = chInputs.slice(0,3).map(x => Math.min(255, Math.max(0, +x.value || 0)));
        setCol('#' + [r,g,b].map(v => v.toString(16).padStart(2,'0')).join(''));
      } else {
        const [c, m, y, k] = chInputs.map(x => Math.min(100, Math.max(0, +x.value || 0)) / 100);
        const r = Math.round(255 * (1 - c) * (1 - k));
        const g = Math.round(255 * (1 - m) * (1 - k));
        const b = Math.round(255 * (1 - y) * (1 - k));
        setCol('#' + [r,g,b].map(v => v.toString(16).padStart(2,'0')).join(''));
      }
    }
    chInputs.forEach(inp => inp.addEventListener('input', updateFromChannels));
    modeBtn.addEventListener('click', () => {
      mode = mode === 'RGB' ? 'CMYK' : 'RGB';
      modeBtn.textContent = mode === 'RGB' ? '📱 تواصل (RGB)' : '🖨 طباعة (CMYK)';
      const hx = st.fc || '#ffffff';
      const r = parseInt(hx.slice(1,3),16), g = parseInt(hx.slice(3,5),16), b = parseInt(hx.slice(5,7),16);
      if (mode === 'RGB') {
        chInputs[3].classList.add('hide');
        [r,g,b].forEach((v,i) => { chInputs[i].max = 255; chInputs[i].value = v; });
      } else {
        chInputs[3].classList.remove('hide');
        const r1=r/255, g1=g/255, b1=b/255, k=1-Math.max(r1,g1,b1);
        const c = k===1?0:Math.round(((1-r1-k)/(1-k))*100);
        const m = k===1?0:Math.round(((1-g1-k)/(1-k))*100);
        const y = k===1?0:Math.round(((1-b1-k)/(1-k))*100);
        [c,m,y,Math.round(k*100)].forEach((v,i) => { chInputs[i].max = 100; chInputs[i].value = v; });
      }
    });
    return el('span', {style:'display:inline-flex;align-items:center;gap:3px'}, [modeBtn, ...chInputs]);
  })(), el('div', {className:'ps-sep'}), el('span', {className:'ps-lbl'}, ['الشفافية:']), opS, el('span', {className:'ps-lbl'}, ['السطوع:']), brS, el('span', {className:'ps-lbl'}, ['التباين:']), ctS,
  el('div', {className:'ps-sep'}),
  el('span', {className:'ps-lbl'}, ['العرض:']),
  (() => {
    window.wInp = el('input', {type:'number', className:'ps-in', min:10, max:1200, value:140, style:'width:58px;text-align:center', title:'عرض الصورة أو العنصر المحدد (px)', oninput:e=>{
      if(activeObj && activeObj.dataset.kind==='image'){ activeObj.style.maxWidth='none'; activeObj.style.width=(+e.target.value||10)+'px'; }
    }});
    return window.wInp;
  })(),
  el('span', {className:'ps-lbl'}, ['الارتفاع:']),
  (() => {
    window.hInp = el('input', {type:'number', className:'ps-in', min:10, max:1200, value:140, style:'width:58px;text-align:center', title:'ارتفاع الصورة أو العنصر المحدد (px)', oninput:e=>{
      if(activeObj && activeObj.dataset.kind==='image'){ activeObj.style.maxHeight='none'; activeObj.style.height=(+e.target.value||10)+'px'; }
    }});
    return window.hInp;
  })(),
  el('div', {className:'ps-sep'}),
  el('span', {className:'ps-lbl'}, ['تباعد الأسماء:']),
  el('input', {type:'number', className:'ps-in', value:24, min:10, max:120, style:'width:52px;text-align:center', oninput:e=>{
    const gap = +e.target.value || 24;
    Object.keys(autoLayers).forEach(k => { autoLayers[k].node.style.top = (+k * gap) + 'px'; });
  }}),
  el('button', {className:'ps-btn', title:'رفع الاسم المحدد للأعلى', onclick:()=>{ if(activeObj && activeObj.dataset.kind!=='bg') activeObj.style.top = (activeObj.offsetTop - 2) + 'px'; }}, ['▲']),
  el('button', {className:'ps-btn', title:'إنزال الاسم المحدد للأسفل', onclick:()=>{ if(activeObj && activeObj.dataset.kind!=='bg') activeObj.style.top = (activeObj.offsetTop + 2) + 'px'; }}, ['▼'])
]);
const fg = el('div', {className:'fg'}, [...inps.map((x, i) => el('div', {className:'fb'}, [el('label', {}, [lbls[i]]), x])), el('div', {className:'fb full'}, [el('label', {}, ['البيانات السرية']), secInp]), el('div', {className:'fb full'}, [el('label', {}, ['اسم الملف']), fileInp])]);

const rightDock = el('div', {className:'ps-dock'}, [el('div', {className:'dock-sec'}, [el('div', {className:'dock-hdr'}, ['الطبقات (Layers)']), layersBox]), el('div', {className:'dock-sec'}, [el('div', {className:'dock-hdr'}, ['إدخال البيانات (تُطبّق كطبقات تلقائياً)']), fg, genBtn, bcPrev]), el('div', {className:'dock-sec'}, [el('div', {className:'dock-hdr'}, ['فحص باركود']), scanInp, scanOut])]);
document.body.append(topMenu, optBar, el('div', {className:'ps-main'}, [rightDock, el('div', {className:'ps-canvas-area'}, [board1.wrap, board2.wrap])]), statusBar);
fetch('/api/status').then(r => r.json()).then(d => { if (!d.has_key) setStatus('تنبيه: اضغط على "🔑 توليد مفتاح" أولاً.', true); });

window.addEventListener('keydown', e => {
  if(e.key === 'Delete' && activeObj && activeObj.dataset.kind !== 'bg' && !activeObj.isContentEditable) {
    const item = activeBoardObj.layers.find(x => x.node === activeObj);
    if(item) removeLayer(activeBoardObj, item);
  }
});

window.addEventListener('keydown', e => {
  if (!activeObj || activeObj.dataset.kind === 'bg') return;
  if (document.activeElement === activeObj && !e.altKey) return;
  const step = e.shiftKey ? 10 : 1;
  if (e.key === 'ArrowUp') { e.preventDefault(); activeObj.style.top = (activeObj.offsetTop - step) + 'px'; }
  else if (e.key === 'ArrowDown') { e.preventDefault(); activeObj.style.top = (activeObj.offsetTop + step) + 'px'; }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); activeObj.style.right = 'auto'; activeObj.style.left = (activeObj.offsetLeft - step) + 'px'; }
  else if (e.key === 'ArrowRight') { e.preventDefault(); activeObj.style.right = 'auto'; activeObj.style.left = (activeObj.offsetLeft + step) + 'px'; }
});


let saveTimer = null;
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveWorkspaceNow, 500);
}
function serializeBoard(bObj) {
  return {
    bg: (!bObj.bgImg.classList.contains('hide') && bObj.bgImg.src) ? bObj.bgImg.src : '',
    bgStyle: bObj.bgImg.getAttribute('style') || '',
    layers: bObj.layers.map(item => ({
      label: item.label,
      kind: item.node.dataset.kind,
      fieldIdx: item.node.dataset.fieldIdx ?? -1,
      hex: item.node.dataset.hex || '#ffffff',
      text: item.node.textContent || '',
      src: item.node.tagName === 'IMG' ? item.node.src : '',
      style: item.node.getAttribute('style') || '',
      hidden: item.node.classList.contains('hide')
    }))
  };
}
function saveWorkspaceNow() {
  const payload = { st };
  try { localStorage.setItem('p417_ws', JSON.stringify(payload)); } catch(e){}
  fetch('/api/state', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)}).catch(()=>{});
}
function restoreBoard(bObj, data) {
  if (!data) return;
  if (data.bg) {
    bObj.bgImg.src = data.bg; bObj.bgImg.setAttribute('style', data.bgStyle || '');
    bObj.bgImg.classList.remove('hide'); bObj.hint.classList.add('hide'); bObj.board.classList.add('has-img');
  }
  (data.layers || []).forEach(l => {
    let item;
    if (l.kind === 'text') {
      item = addTextLayer(bObj, 0, 0, l.text, l.label, +l.fieldIdx);
      if (+l.fieldIdx >= 0) autoLayers[+l.fieldIdx] = item;
    } else if (l.kind === 'image' && l.src) {
      addImageLayer(bObj, l.src, l.label);
      item = bObj.layers[bObj.layers.length - 1];
    }
    if (item) {
      item.node.setAttribute('style', l.style);
      item.node.dataset.hex = l.hex;
      if (l.hidden) item.node.classList.add('hide');
    }
  });
}
async function loadWorkspace() {
  let data = null;
  try {
    const r = await fetch('/api/state');
    data = await r.json();
  } catch(e){}
  if (!data || !data.st) {
    try { data = JSON.parse(localStorage.getItem('p417_ws') || 'null'); } catch(e){}
  }
  if (!data || !data.st) return;
  Object.assign(st, data.st);
  ffInp.value = st.ff; fsInp.value = st.fs; setCol(st.fc, false);
  opS.value = st.op; brS.value = st.br; ctS.value = st.ct;
  
  
  
  
  
  refreshLayersPanel();
}
document.addEventListener('input', scheduleSave);
document.addEventListener('mouseup', scheduleSave);
document.addEventListener('keyup', scheduleSave);
topMenu.appendChild(el('button', {className:'ps-btn', onclick:async()=>{
  localStorage.removeItem('p417_ws');
  await fetch('/api/state', {method:'POST', headers:{'Content-Type':'application/json'}, body:'{}'});
  location.reload();
}}, ['🔄 تصفير الجلسة']));
loadWorkspace();


setTimeout(() => {
  if (typeof syncBoardRatio === "function") syncBoardRatio();
  if (window.printW && window.printW.parentElement) {
    window.printW.parentElement.style.display = "inline-flex";
  }
}, 100);
