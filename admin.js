const title = document.getElementById("title");
const content = document.getElementById("content");

function load(page) {
  title.innerText = page.charAt(0).toUpperCase() + page.slice(1);
  content.innerHTML = "";

  if (page === "dashboard") {
    stats("Total Users", 120);
    stats("Posts", 45);
    stats("Messages", 18);
    stats("Notifications", 6);
  }

  if (page === "users") {
    stats("Active Users", 95);
    stats("Blocked Users", 5);
  }

  if (page === "media") {
    renderMediaLibrary();
  }
  if (page === 'clients') {
    renderClients();
  }

  if (page === "messages") {
    stats("New Messages", 8);
    stats("Read Messages", 40);
  }

  if (page === "settings") {
    stats("Theme", "Dark");
    stats("Language", "English");
  }

  if (page === "analytics") {
    stats("Page Views", "12,430");
    stats("User Growth", "+18%");
  }
}

function stats(label, value) {
  content.innerHTML += `
    <div class="card">
      <h3>${label}</h3>
      <p>${value}</p>
    </div>`;
}

function logout() {
  alert("Logged out");
}

load("dashboard");

// --- Gallery / Works management (client-side, localStorage) ---
const WORKS_KEY = 'dm_works';
const MEDIA_KEY = 'dm_media';
const CLIENTS_KEY = 'dm_clients';
let works = [];
let editingId = null;

function getMedia(){ try{ return JSON.parse(localStorage.getItem(MEDIA_KEY)||'[]'); }catch(e){ return []; } }
function saveMedia(arr){ try{ localStorage.setItem(MEDIA_KEY, JSON.stringify(arr)); }catch(e){ console.error('saveMedia', e); } }

function getClients(){ try{ return JSON.parse(localStorage.getItem(CLIENTS_KEY)||'[]'); }catch(e){ return []; } }
function saveClients(arr){ try{ localStorage.setItem(CLIENTS_KEY, JSON.stringify(arr)); }catch(e){ console.error('saveClients', e); } }

// --- Helpers: image resize and video thumbnail generation (global) ---
function resizeImage(file, maxWidth, quality = 0.85){
  return new Promise((resolve, reject)=>{
    const img = new Image();
    const reader = new FileReader();
    reader.onload = function(e){
      img.onload = function(){
        const canvas = document.createElement('canvas');
        const ratio = img.width / img.height || 1;
        let width = img.width;
        let height = img.height;
        if (width > maxWidth){ width = maxWidth; height = Math.round(width / ratio); }
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const out = canvas.toDataURL('image/jpeg', quality);
        resolve(out);
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function generateVideoThumbnail(file, seekTo = 0.5) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    let cleaned = false;
    function cleanup(){ if(!cleaned){ cleaned = true; try{ URL.revokeObjectURL(url); }catch(e){} } }
    video.preload = 'metadata';
    video.src = url;
    video.muted = true;
    video.playsInline = true;

    const onError = (e) => { cleanup(); reject(new Error('Video element error')); };
    video.addEventListener('error', onError);

    const onLoaded = () => {
      const duration = video.duration || 0;
      const target = Math.min(Math.max(0, seekTo) * duration, Math.max(0, duration - 0.1));
      const handleSeeked = () => {
        try{
          const canvas = document.createElement('canvas');
          const ratio = (video.videoWidth && video.videoHeight) ? (video.videoWidth / video.videoHeight) : (16/9);
          const width = Math.min(1200, video.videoWidth || 800);
          const height = Math.max(1, Math.round(width / ratio));
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(video, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          video.removeEventListener('seeked', handleSeeked);
          video.removeEventListener('error', onError);
          cleanup();
          resolve(dataUrl);
        }catch(err){ video.removeEventListener('seeked', handleSeeked); video.removeEventListener('error', onError); cleanup(); reject(err); }
      };
      video.addEventListener('seeked', handleSeeked);
      try{ video.currentTime = target; }catch(err){ setTimeout(()=>{ try{ video.currentTime = target; }catch(e){} }, 200); }

      const to = setTimeout(()=>{
        try{
          const canvas = document.createElement('canvas');
          const ratio = (video.videoWidth && video.videoHeight) ? (video.videoWidth / video.videoHeight) : (16/9);
          const width = Math.min(1200, video.videoWidth || 800);
          const height = Math.max(1, Math.round(width / ratio));
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(video, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          video.removeEventListener('seeked', handleSeeked);
          video.removeEventListener('error', onError);
          cleanup();
          resolve(dataUrl);
        }catch(err){ video.removeEventListener('seeked', handleSeeked); video.removeEventListener('error', onError); cleanup(); reject(err); }
      }, 3000);
    };

    video.addEventListener('loadedmetadata', onLoaded);
  });
}

function getWorks() {
  try { works = JSON.parse(localStorage.getItem(WORKS_KEY) || '[]'); } catch(e){ works = []; }
  return works;
}

function saveWorks() { localStorage.setItem(WORKS_KEY, JSON.stringify(works)); }

function openModal(editId=null) {
  // ensure we have latest works
  getWorks();
  populateWorkMediaSelect();
  const modal = document.getElementById('workModal');
  const form = document.getElementById('workForm');
  modal.setAttribute('aria-hidden','false');
  document.getElementById('previewWrap').style.display = 'none';
  form.reset();
  editingId = null;
  document.getElementById('modalTitle').innerText = editId ? 'Edit Work' : 'Upload Work';
  if (editId) {
    const w = works.find(x=>x.id===editId);
      if (w) {
      editingId = editId;
      document.getElementById('previewWrap').style.display = 'block';
      const previewImg = document.getElementById('previewImg');
      const previewVideo = document.getElementById('previewVideo');
      previewImg.style.display = 'none'; previewVideo.style.display = 'none';
      if (w.type === 'video'){
        previewVideo.src = w.dataUrl || '';
        previewVideo.style.display = 'block';
      } else {
        previewImg.src = w.thumbUrl || w.dataUrl || '';
        previewImg.style.display = 'block';
      }
      document.getElementById('workFullVideo').value = w.fullVideoLink || '';
      document.getElementById('workTitle').value = w.title;
      document.getElementById('workCategory').value = w.category;
      document.getElementById('workDesc').value = w.description || '';
      document.getElementById('workPublished').checked = !!w.published;
    }
  }
}

function closeModal() {
  const modal = document.getElementById('workModal');
  modal.setAttribute('aria-hidden','true');
}

function renderWorksList() {
  getWorks();
  const container = document.getElementById('content');
  container.innerHTML = '';
  if (!works.length) {
    container.innerHTML = '<div class="card"><h3>No works yet</h3><p>Use "Upload Work" to add portfolio items.</p></div>';
    return;
  }

  works.slice().reverse().forEach(w => {
    const div = document.createElement('div');
    div.className = 'card work-row';
    div.innerHTML = `
      <img class="work-thumb" src="${w.dataUrl}" alt="${w.title}" />
      <div style="min-width:140px;"><strong style="color:var(--text-light)">${w.title}</strong><div style="color:var(--text-muted); font-size:13px">${w.category}</div></div>
      <div style="color:var(--text-muted); font-size:12px">${w.published?'<span style="color:#7bd389">Published</span>':'<span style="color:#d18b8b">Unpublished</span>'}</div>
      <div class="work-actions">
        <button onclick="togglePublish('${w.id}')" class="btn-secondary">${w.published? 'Unpublish':'Publish'}</button>
        <button onclick="editWork('${w.id}')" class="btn-primary">Edit</button>
        <button onclick="deleteWork('${w.id}')" class="btn-secondary">Delete</button>
      </div>
    `;
    container.appendChild(div);
  });
}

function togglePublish(id){
  const i = works.findIndex(x=>x.id===id); if(i===-1) return;
  works[i].published = !works[i].published; saveWorks(); renderWorksList();
}

// ---------- Media Library UI ----------
function renderMediaLibrary(){
  const media = getMedia();
  content.innerHTML = `
    <div style="display:flex; gap:12px; align-items:center; margin-bottom:12px;">
      <input id="mediaSearch" placeholder="Search media by title or category" style="flex:1; padding:8px; border-radius:8px; border:1px solid rgba(255,255,255,0.04); background:#0b0d0e; color:var(--text-light);" />
      <select id="mediaFilter" style="padding:8px; border-radius:8px; background:#0b0d0e; color:var(--text-light); border:1px solid rgba(255,255,255,0.04);">
        <option value="all">All Categories</option>
        <option value="Wedding">Wedding</option>
        <option value="Street">Street</option>
        <option value="Portrait">Portrait</option>
        <option value="Nature">Nature</option>
        <option value="Event">Event</option>
      </select>
      <button id="createClientLinkBtn" class="btn-primary" style="padding:9px 12px;">Create Client Link</button>
    </div>
    <div style="display:flex; gap:12px; align-items:center; margin-bottom:12px;">
      <label style="flex:1;">Upload media — drag files onto the grid or browse</label>
      <input id="libraryUpload" type="file" accept="image/*,video/*" multiple />
      <div style="color:var(--text-muted); font-size:13px;">Total: ${media.length}</div>
    </div>
    <div id="mediaStatus" style="color:var(--text-muted); font-size:13px; margin-bottom:8px;"></div>
    <div id="mediaGrid" style="display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:16px; min-height:160px; padding:12px; border:1px dashed rgba(255,255,255,0.03); border-radius:8px; background:transparent;"></div>
  `;
  const grid = document.getElementById('mediaGrid');
  media.slice().reverse().forEach(m=>{
    const item = document.createElement('div'); item.className = 'media-tile card';
    item.dataset.id = m.id;
    item.innerHTML = `
      <div class="tile-media" style="position:relative; height:160px; overflow:hidden; border-radius:8px; background:#0b0d0e; display:flex; align-items:center; justify-content:center;">
        <label style="position:absolute; left:8px; top:8px; z-index:5;"><input type="checkbox" class="media-select" value="${m.id}" /></label>
        ${m.type==='video'? `<video src="${m.dataUrl}" poster="${m.thumbUrl||''}" style="width:100%; height:100%; object-fit:cover;" muted playsinline loop></video>` : `<img src="${m.thumbUrl||m.dataUrl}" style="width:100%; height:100%; object-fit:cover;">`}
        <div class="tile-actions" style="position:absolute; right:8px; bottom:8px; display:flex; gap:6px; z-index:6;">
          <button class="btn btn-secondary" data-action="use">Use</button>
          <button class="btn btn-primary" data-action="open">Open</button>
          <button class="btn btn-secondary" data-action="delete">Delete</button>
        </div>
      </div>
      <div style="margin-top:8px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <div style="flex:1;"><strong style="color:var(--text-light)">${m.title||'Untitled'}</strong><div style="color:var(--text-muted); font-size:12px">${m.type} • ${m.category||''}</div></div>
      </div>
    `;
    grid.appendChild(item);
  });

  // wire tile actions
  grid.querySelectorAll('.media-tile').forEach(tile => {
    const id = tile.dataset.id;
    tile.querySelectorAll('[data-action]').forEach(btn => btn.addEventListener('click', (e)=>{
      const act = btn.getAttribute('data-action'); e.stopPropagation();
      if (act === 'use') return addWorkFromMedia(id);
      if (act === 'open') return window.open(getMedia().find(x=>x.id===id).dataUrl,'_blank');
      if (act === 'delete') return deleteMedia(id);
    }));
  });
  const upload = document.getElementById('libraryUpload');
  async function handleFilesList(fileList){
    const files = Array.from(fileList || []);
    const status = document.getElementById('mediaStatus'); if (status) status.textContent = `Processing ${files.length} file(s)...`;
    console.log('handleFilesList: files count=', files.length);
    for (const file of files){
      try{
        console.log('processing file', file.name, file.type, file.size);
        if (file.type && file.type.startsWith('image/')){
          const full = await resizeImage(file, 1400, 0.9);
          const thumb = await resizeImage(file, 800, 0.8);
          const mediaArr = getMedia(); const mobj = { id:'m_'+Date.now() + Math.floor(Math.random()*999), title:'', category:'', dataUrl:full, thumbUrl:thumb, type:'image', createdAt:Date.now() }; mediaArr.push(mobj); saveMedia(mediaArr);
        } else if (file.type && file.type.startsWith('video/')){
          // duration check
          const tmp = URL.createObjectURL(file); const v = document.createElement('video'); v.preload='metadata'; v.src=tmp;
          await new Promise((resolve, reject)=>{
            const onErr = ()=>{ try{ URL.revokeObjectURL(tmp); }catch(e){} v.remove(); reject(new Error('Cannot read video metadata')); };
            v.addEventListener('loadedmetadata', async ()=>{ try{ const dur = v.duration||0; URL.revokeObjectURL(tmp); v.remove(); if(dur>30){ alert('Video too long (>30s). Skipping file: '+file.name); return resolve(); } const reader = new FileReader(); reader.onload = async function(ev){ try{ const full = ev.target.result; const thumb = await generateVideoThumbnail(file,0.5); const mediaArr = getMedia(); const mobj = { id:'m_'+Date.now() + Math.floor(Math.random()*999), title:'', category:'', dataUrl:full, thumbUrl:thumb, type:'video', createdAt:Date.now() }; mediaArr.push(mobj); saveMedia(mediaArr); resolve(); }catch(err){ console.error(err); resolve(); } }; reader.onerror = function(){ resolve(); }; reader.readAsDataURL(file);}catch(err){ console.error(err); resolve(); } });
            v.addEventListener('error', onErr);
          });
        } else {
          console.warn('Unsupported file type for library upload:', file.type);
        }
      }catch(err){ console.error('Error processing file', file.name, err); }
    }
    renderMediaLibrary(); populateWorkMediaSelect();
    if (status) status.textContent = `Uploaded ${files.length} file(s)`;
  }
  if (upload) try{ upload.addEventListener('change', async function(e){ console.log('libraryUpload change', e.target.files && e.target.files.length); await handleFilesList(e.target.files); upload.value = ''; }); }catch(err){ console.error('attach upload listener failed', err); }

  // drag and drop support on the media grid
  const gridEl = document.getElementById('mediaGrid');
  if (gridEl){
    gridEl.addEventListener('dragover', (ev)=>{ ev.preventDefault(); try{ if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy'; }catch(e){} gridEl.style.borderColor = 'rgba(30,202,211,0.6)'; });
    gridEl.addEventListener('dragleave', (ev)=>{ ev.preventDefault(); gridEl.style.borderColor = 'rgba(255,255,255,0.03)'; });
    gridEl.addEventListener('drop', async (ev)=>{ ev.preventDefault(); ev.stopPropagation(); gridEl.style.borderColor = 'rgba(255,255,255,0.03)'; const dt = ev.dataTransfer; if (!dt) return; const files = dt.files; await handleFilesList(files); });
    // make the grid clickable to open file browser as a fallback
    gridEl.addEventListener('click', ()=>{ try{ if (upload) upload.click(); }catch(e){ /* ignore */ } });
  }

  // search and filter behavior
  const search = document.getElementById('mediaSearch');
  const filter = document.getElementById('mediaFilter');
  function applyFilters(){
    const q = (search && search.value||'').toLowerCase();
    const cat = (filter && filter.value) || 'all';
    grid.querySelectorAll('.media-tile').forEach(t=>{
      const mid = t.dataset.id; const m = getMedia().find(x=>x.id===mid); if(!m) return;
      const matchQ = !q || ((m.title||'').toLowerCase().includes(q) || (m.category||'').toLowerCase().includes(q));
      const matchCat = (cat==='all') || (m.category === cat);
      t.style.display = (matchQ && matchCat) ? '' : 'none';
    });
  }
  if (search) search.addEventListener('input', applyFilters);
  if (filter) filter.addEventListener('change', applyFilters);

  // Create client link from selected media
  const createBtn = document.getElementById('createClientLinkBtn');
  if (createBtn){
    createBtn.addEventListener('click', ()=>{
      const selected = Array.from(grid.querySelectorAll('.media-select:checked')).map(i=>i.value);
      if (!selected.length) return alert('Select one or more media items first');
      const name = prompt('Client name'); if (!name) return alert('Client name required');
      const email = prompt('Client email (optional)');
      const token = generateToken(28);
      const clients = getClients(); const obj = { id:'c_'+Date.now(), name, email, mediaIds:selected, token, createdAt:Date.now() }; clients.push(obj); saveClients(clients);
      // show link and copy
      const link = window.location.origin + '/client_view.html?token=' + token;
      try{ navigator.clipboard && navigator.clipboard.writeText(link); alert('Client link created and copied to clipboard:\n' + link); }catch(e){ alert('Client link: ' + link); }
      renderClients();
    });
  }
}

function deleteMedia(id){ if(!confirm('Delete this media?')) return; const arr = getMedia().filter(m=>m.id!==id); saveMedia(arr); // remove references from works
  works = getWorks(); let changed=false; works.forEach(w=>{ if (w.mediaId === id){ delete w.mediaId; changed=true; } }); if (changed) saveWorks(); renderMediaLibrary(); populateWorkMediaSelect(); }

function populateWorkMediaSelect(){ const sel = document.getElementById('workMediaSelect'); if(!sel) return; const media = getMedia(); sel.innerHTML = '<option value="__upload__">Upload new media</option>'; media.forEach(m=>{ const opt = document.createElement('option'); opt.value = m.id; opt.textContent = (m.title||m.type||'media') + ' — ' + (m.category||''); sel.appendChild(opt); }); }

function addWorkFromMedia(mediaId){ const m = getMedia().find(x=>x.id===mediaId); if(!m) return alert('Media not found'); const title = m.title || 'Untitled'; // create simple work referencing media
  works = getWorks(); const wobj = { id:'w_'+Date.now(), title, category:m.category||'Unknown', description:'', dataUrl:m.dataUrl, thumbUrl:m.thumbUrl, type:m.type, mediaId:m.id, published:true, createdAt:Date.now() }; works.push(wobj); saveWorks(); renderWorksList(); alert('Work added from library'); }

// ---------- Clients (galleries) ----------
function renderClients(){
  const clients = getClients();
  const media = getMedia();
  content.innerHTML = `
    <div style="display:flex; gap:16px; align-items:flex-start;">
      <div style="flex:1; min-width:320px;">
        <div style="display:flex; gap:8px; align-items:center; margin-bottom:12px;">
          <select id="existingClientSelect" style="flex:1; padding:8px;"></select>
          <button id="newClientBtn" class="btn-secondary">New</button>
        </div>

        <div id="clientEditor" style="background:transparent;">
          <div id="clientDetails" style="display:none; margin-bottom:12px;">
            <input id="editClientName" placeholder="Client name" style="width:100%; padding:8px; margin-bottom:8px;" />
            <input id="editClientEmail" placeholder="Client email (optional)" style="width:100%; padding:8px;" />
            <div style="margin-top:8px; display:flex; gap:8px; justify-content:flex-end;"><button id="saveClientBtn" class="btn-primary">Save</button><button id="deleteClientBtn" class="btn-secondary">Delete</button></div>
          </div>

          <div id="clientAssign" style="">
            <h4 style="margin-bottom:8px;">Assign / Remove Media</h4>
            <div id="clientMediaGrid" style="display:grid; grid-template-columns:repeat(auto-fit,minmax(120px,1fr)); gap:8px; max-height:420px; overflow:auto;"></div>
            <div style="margin-top:10px; text-align:right;"><button id="applyAssignments" class="btn-primary">Apply Changes</button></div>
          </div>
        </div>
      </div>

      <div style="width:420px;">
        <h4>All Media</h4>
        <div id="clientsMediaList" style="display:grid; grid-template-columns:repeat(auto-fit,minmax(120px,1fr)); gap:8px; max-height:520px; overflow:auto;"></div>
      </div>
    </div>
  `;

  // populate client select
  const sel = document.getElementById('existingClientSelect'); sel.innerHTML = '<option value="__new__">-- Select client --</option>';
  clients.forEach(c=>{ const o = document.createElement('option'); o.value = c.id; o.textContent = c.name + (c.email ? (' — ' + c.email) : ''); sel.appendChild(o); });

  // populate all media grid (right column)
  const clientsMediaList = document.getElementById('clientsMediaList'); clientsMediaList.innerHTML = '';
  media.slice().reverse().forEach(m=>{ const tile = document.createElement('div'); tile.className='card'; tile.style.padding='8px'; tile.innerHTML = `<div style="height:110px; overflow:hidden; border-radius:6px; display:flex; align-items:center; justify-content:center; background:#0b0d0e">${m.type==='video'?`<video src="${m.dataUrl}" poster="${m.thumbUrl||''}" style="max-width:100%; max-height:100%;" muted></video>`:`<img src="${m.thumbUrl||m.dataUrl}" style="max-width:100%; max-height:100%;">`}</div><div style="margin-top:8px; font-size:13px; color:var(--text-light)">${m.title||'Untitled'}</div>`; clientsMediaList.appendChild(tile); });

  // helper to render client editor media checkboxes
  function renderClientMediaEditor(clientId){
    const grid = document.getElementById('clientMediaGrid'); grid.innerHTML = '';
    const client = clients.find(cc=>cc.id===clientId) || {mediaIds:[]};
    media.forEach(m=>{
      const ch = document.createElement('label'); ch.style.display='block'; ch.style.cursor='pointer'; ch.style.fontSize='13px';
      const checked = client.mediaIds && client.mediaIds.indexOf(m.id) !== -1;
      ch.innerHTML = `<input type="checkbox" value="${m.id}" ${checked? 'checked' : ''} style="margin-right:6px;"> ${m.title||m.type||m.id}`;
      grid.appendChild(ch);
    });
  }

  // events
  document.getElementById('newClientBtn').addEventListener('click', ()=>{
    sel.value = '__new__'; showNewClientForm();
  });

  sel.addEventListener('change', ()=>{
    const val = sel.value;
    if (val === '__new__'){ showNewClientForm(); return; }
    // selected existing client
    const client = clients.find(c=>c.id===val);
    if (!client) return;
    document.getElementById('clientDetails').style.display = 'block';
    document.getElementById('editClientName').value = client.name;
    document.getElementById('editClientEmail').value = client.email || '';
    renderClientMediaEditor(client.id);
    document.getElementById('deleteClientBtn').onclick = ()=>{ if(!confirm('Delete client?')) return; deleteClient(client.id); };
    document.getElementById('saveClientBtn').onclick = ()=>{ client.name = document.getElementById('editClientName').value.trim(); client.email = document.getElementById('editClientEmail').value.trim(); const all = getClients(); const idx = all.findIndex(x=>x.id===client.id); if(idx!==-1){ all[idx]=client; saveClients(all); renderClients(); alert('Client saved'); } };
  });

  function showNewClientForm(){
    document.getElementById('clientDetails').style.display = 'block';
    document.getElementById('editClientName').value = '';
    document.getElementById('editClientEmail').value = '';
    renderClientMediaEditor(null);
    document.getElementById('saveClientBtn').onclick = ()=>{
      const name = document.getElementById('editClientName').value.trim(); const email = document.getElementById('editClientEmail').value.trim(); if(!name) return alert('Provide client name'); const checks = Array.from(document.querySelectorAll('#clientMediaGrid input[type="checkbox"]:checked')).map(i=>i.value); const token = generateToken(24); const all = getClients(); const obj = { id:'c_'+Date.now(), name, email, mediaIds:checks, token, createdAt:Date.now() }; all.push(obj); saveClients(all); renderClients(); alert('Client created — share client link'); };
    document.getElementById('deleteClientBtn').onclick = ()=>{ document.getElementById('clientDetails').style.display='none'; };
  }

  // apply assignments button: updates selected client's mediaIds
  document.getElementById('applyAssignments').addEventListener('click', ()=>{
    const val = sel.value; if (val === '__new__' || !val) return alert('Select an existing client to apply changes');
    const checked = Array.from(document.querySelectorAll('#clientMediaGrid input[type="checkbox"]:checked')).map(i=>i.value);
    const all = getClients(); const idx = all.findIndex(x=>x.id===val); if (idx===-1) return alert('Client not found'); all[idx].mediaIds = checked; saveClients(all); alert('Assignments updated'); renderClients();
  });
}

function deleteClient(id){ if(!confirm('Delete client and their link?')) return; const arr = getClients().filter(c=>c.id!==id); saveClients(arr); renderClients(); }

function generateToken(len=24){ const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; let s=''; for(let i=0;i<len;i++) s += chars[Math.floor(Math.random()*chars.length)]; return s; }

function editWork(id){ openModal(id); }

function deleteWork(id){ if(!confirm('Delete this work?')) return; works = works.filter(x=>x.id!==id); saveWorks(); renderWorksList(); }

// File preview handling
document.addEventListener('DOMContentLoaded', ()=>{
  try{
  getWorks();
  renderWorksList();

  const uploadBtn = document.getElementById('uploadWorkBtn');
  if (uploadBtn) uploadBtn.addEventListener('click', ()=> openModal());
  const cancelBtn = document.getElementById('cancelWork');
  if (cancelBtn) cancelBtn.addEventListener('click', ()=> closeModal());

  // Resize image helper (returns dataURL)
  function resizeImage(file, maxWidth, quality = 0.85){
    return new Promise((resolve, reject)=>{
      const img = new Image();
      const reader = new FileReader();
      reader.onload = function(e){
        img.onload = function(){
          const canvas = document.createElement('canvas');
          const ratio = img.width / img.height;
          let width = img.width;
          let height = img.height;
          if (width > maxWidth){ width = maxWidth; height = Math.round(width / ratio); }
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const out = canvas.toDataURL('image/jpeg', quality);
          resolve(out);
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // Generate a thumbnail for a video file by drawing a frame to canvas
  function generateVideoThumbnail(file, seekTo = 0.5) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const video = document.createElement('video');
      let cleaned = false;
      function cleanup(){ if(!cleaned){ cleaned = true; try{ URL.revokeObjectURL(url); }catch(e){} } }
      video.preload = 'metadata';
      video.src = url;
      video.muted = true;
      video.playsInline = true;

      const onError = (e) => { cleanup(); reject(new Error('Video element error')); };
      video.addEventListener('error', onError);

      const onLoaded = () => {
        // compute target time: use fraction of duration
        const duration = video.duration || 0;
        const target = Math.min(Math.max(0, seekTo) * duration, Math.max(0, duration - 0.1));
        const handleSeeked = () => {
          try{
            const canvas = document.createElement('canvas');
            const ratio = (video.videoWidth && video.videoHeight) ? (video.videoWidth / video.videoHeight) : (16/9);
            const width = Math.min(1200, video.videoWidth || 800);
            const height = Math.max(1, Math.round(width / ratio));
            canvas.width = width; canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(video, 0, 0, width, height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
            video.removeEventListener('seeked', handleSeeked);
            video.removeEventListener('error', onError);
            cleanup();
            resolve(dataUrl);
          }catch(err){ video.removeEventListener('seeked', handleSeeked); video.removeEventListener('error', onError); cleanup(); reject(err); }
        };
        video.addEventListener('seeked', handleSeeked);
        // try seeking; some browsers require a small delay
        try{ video.currentTime = target; }catch(err){ setTimeout(()=>{ try{ video.currentTime = target; }catch(e){ /* ignore */ } }, 200); }

        // safety timeout: if seeked doesn't fire within 3s, try to capture current frame
        const to = setTimeout(()=>{
          try{
            const canvas = document.createElement('canvas');
            const ratio = (video.videoWidth && video.videoHeight) ? (video.videoWidth / video.videoHeight) : (16/9);
            const width = Math.min(1200, video.videoWidth || 800);
            const height = Math.max(1, Math.round(width / ratio));
            canvas.width = width; canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(video, 0, 0, width, height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
            video.removeEventListener('seeked', handleSeeked);
            video.removeEventListener('error', onError);
            cleanup();
            resolve(dataUrl);
          }catch(err){ video.removeEventListener('seeked', handleSeeked); video.removeEventListener('error', onError); cleanup(); reject(err); }
        }, 3000);
      };

      video.addEventListener('loadedmetadata', onLoaded);
    });
  }

  document.getElementById('workImage').addEventListener('change', async function(e){
      try{
      const file = e.target.files[0];
      const previewWrap = document.getElementById('previewWrap');
      const previewImg = document.getElementById('previewImg');
      const previewVideo = document.getElementById('previewVideo');
      if (!file) return;
      previewImg.style.display = 'none'; previewVideo.style.display = 'none';
      // handle image preview
      if (file.type && file.type.startsWith('image/')){
        try{
          const thumb = await resizeImage(file, 800, 0.8);
          previewImg.src = thumb; previewImg.style.display = 'block'; previewVideo.src = '';
          previewWrap.style.display = 'block';
        }catch(err){ console.error('Preview image error', err); }
      } else if (file.type && file.type.startsWith('video/')){
        try{
          // show native video preview (short clip)
          const url = URL.createObjectURL(file);
          previewVideo.src = url; previewVideo.style.display = 'block'; previewImg.src = '';
          previewWrap.style.display = 'block';
        }catch(err){ console.error('Preview video error', err); }
      } else {
        console.warn('Unsupported file type for preview');
      }
      }catch(err){ console.error('workImage change handler failed', err); }
    });

  document.getElementById('workForm').addEventListener('submit', async function(e){
    try{
    e.preventDefault();
    const title = document.getElementById('workTitle').value.trim();
    const category = document.getElementById('workCategory').value;
    const description = document.getElementById('workDesc').value.trim();
    const published = document.getElementById('workPublished').checked;

    async function finalizeWithUrls(fullUrl, thumbUrl, type, fullVideoLink, mediaId){
      if (editingId) {
        const idx = works.findIndex(x=>x.id===editingId);
        if (idx!==-1){
          works[idx].title = title;
          works[idx].category = category;
          works[idx].description = description;
          works[idx].published = published;
          works[idx].dataUrl = fullUrl || works[idx].dataUrl;
          works[idx].thumbUrl = thumbUrl || works[idx].thumbUrl || works[idx].dataUrl;
          works[idx].type = type || works[idx].type || 'image';
          works[idx].fullVideoLink = fullVideoLink || works[idx].fullVideoLink || '';
          if (mediaId) works[idx].mediaId = mediaId;
          works[idx].updatedAt = Date.now();
        }
      } else {
        const wobj = { id: 'w_' + Date.now(), title, category, description, dataUrl: fullUrl, thumbUrl: thumbUrl || fullUrl, published: !!published, createdAt: Date.now(), type: type || 'image', fullVideoLink: fullVideoLink || '' };
        if (mediaId) wobj.mediaId = mediaId;
        works.push(wobj);
      }
      saveWorks(); renderWorksList(); closeModal();
    }

    const fileInput = document.getElementById('workImage');
    const fullVideoLink = (document.getElementById('workFullVideo')||{}).value || '';
    const mediaSelect = document.getElementById('workMediaSelect');
    if (mediaSelect && mediaSelect.value && mediaSelect.value !== '__upload__'){
      // use selected media from library
      const mediaId = mediaSelect.value;
      const allMedia = getMedia();
      const m = allMedia.find(x=>x.id===mediaId);
      if (m){ await finalizeWithUrls(m.dataUrl, m.thumbUrl, m.type, m.fullVideoLink||'', m.id); return; }
    }

    if (fileInput.files && fileInput.files[0]) {
      const file = fileInput.files[0];
      try{
        if (file.type && file.type.startsWith('image/')){
          // produce full and thumb versions for image
          const full = await resizeImage(file, 1400, 0.9);
          const thumb = await resizeImage(file, 800, 0.8);
          // save into media library first
          const media = getMedia();
          const mobj = { id: 'm_' + Date.now(), title, category, dataUrl: full, thumbUrl: thumb, type: 'image', createdAt: Date.now() };
          media.push(mobj); saveMedia(media);
          // ensure work references mediaId
          await finalizeWithUrls(full, thumb, 'image', '', mobj.id);
        } else if (file.type && file.type.startsWith('video/')){
          // validate duration (reject >30s) and then read as dataURL
          const tmpUrl = URL.createObjectURL(file);
          const vcheck = document.createElement('video');
          vcheck.preload = 'metadata'; vcheck.src = tmpUrl;
          const cleanupCheck = ()=>{ try{ URL.revokeObjectURL(tmpUrl); }catch(e){} vcheck.remove(); };
          vcheck.addEventListener('loadedmetadata', async function(){
            try{
              const dur = vcheck.duration || 0;
              if (dur > 30){ cleanupCheck(); return alert('Video too long — please upload a short clip (<= 30 seconds).'); }
              cleanupCheck();
              // now read file as dataURL and generate thumbnail
              const reader = new FileReader();
              reader.onload = async function(ev){
                try{
                  const fullVideoDataUrl = ev.target.result;
                  const thumb = await generateVideoThumbnail(file, 0.5);
                  // save media to library
                  const media = getMedia();
                  const mobj = { id: 'm_' + Date.now(), title, category, dataUrl: fullVideoDataUrl, thumbUrl: thumb, type: 'video', fullVideoLink: fullVideoLink||'', createdAt: Date.now() };
                  media.push(mobj); saveMedia(media);
                  await finalizeWithUrls(fullVideoDataUrl, thumb, 'video', fullVideoLink, mobj.id);
                }catch(err){ console.error('Video processing error', err); alert('Failed to process video.'); }
              };
              reader.onerror = function(err){ console.error('Video read error', err); alert('Failed to read video file.'); };
              reader.readAsDataURL(file);
            }catch(err){ cleanupCheck(); console.error('Video duration check failed', err); alert('Failed to inspect video.'); }
          });
          vcheck.addEventListener('error', function(){ cleanupCheck(); alert('Cannot read video metadata.'); });
        } else {
          alert('Unsupported file type');
        }
      }catch(err){ console.error('Media processing error', err); alert('Failed to process media.'); }
    } else if (editingId) {
      // keep existing image
      const w = works.find(x=>x.id===editingId);
      finalizeWithUrls(w ? w.dataUrl : '', w ? w.thumbUrl : '', w ? w.type : 'image', w ? w.fullVideoLink : '');
    } else {
      alert('Please select an image file');
    }
    }catch(err){ console.error('workForm submit failed', err); alert('An error occurred: '+err.message); }
  });
  }catch(err){ console.error('admin.js initialization failed', err); alert('Admin script initialization error: '+err.message); }
});
