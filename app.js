'use strict';

// ─── Storage ───────────────────────────────────────────────────────────────
const DB = {
  get(key) {
    try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; }
  },
  set(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  }
};

// ─── State ─────────────────────────────────────────────────────────────────
let currentPage = 'notlar';
let financeType = 'income';
let mediaRecorder = null;
let audioChunks = [];
let recTimer = null;
let recSeconds = 0;
let currentPhotoB64 = null;
let detailPhotoId = null;

// ─── Navigation ────────────────────────────────────────────────────────────
const pageTitles = { notlar: 'Notlar', finans: 'Finans', ses: 'Ses Kayıtları', foto: 'Fotoğraflar' };

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    currentPage = btn.dataset.page;
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-' + currentPage).classList.add('active');
    document.querySelectorAll('.tab-btn').forEach(b => {
      b.classList.toggle('text-indigo-400', b.dataset.page === currentPage);
      b.classList.toggle('text-slate-400', b.dataset.page !== currentPage);
    });
    document.getElementById('page-title').textContent = pageTitles[currentPage];
    if (currentPage === 'notlar') renderNotes();
    if (currentPage === 'finans') renderFinance();
    if (currentPage === 'ses') renderAudio();
    if (currentPage === 'foto') renderPhotos();
  });
});

document.getElementById('add-btn').addEventListener('click', () => {
  if (currentPage === 'notlar') openModal('modal-note');
  if (currentPage === 'finans') openModal('modal-finance');
  if (currentPage === 'foto') openModal('modal-photo');
});

// ─── Modal helpers ─────────────────────────────────────────────────────────
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// ─── NOTLAR ────────────────────────────────────────────────────────────────
function renderNotes() {
  const notes = DB.get('notes');
  const list = document.getElementById('notes-list');
  const empty = document.getElementById('notes-empty');
  list.innerHTML = '';
  if (!notes.length) { list.appendChild(empty); empty.style.display = 'block'; return; }
  empty.style.display = 'none';
  notes.slice().reverse().forEach(n => {
    const el = document.createElement('div');
    el.className = 'card p-4 space-y-2';
    el.innerHTML = `
      <div class="flex justify-between items-start gap-2">
        <div class="flex-1 min-w-0">
          <div class="font-semibold text-slate-100 truncate">${esc(n.title || 'Başlıksız')}</div>
          <div class="text-slate-400 text-sm mt-1 whitespace-pre-wrap break-words">${esc(n.body)}</div>
        </div>
        <button class="text-slate-600 hover:text-red-400 shrink-0 pl-2" data-del-note="${n.id}">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
        </button>
      </div>
      <div class="text-xs text-slate-600">${formatDate(n.date)}</div>
    `;
    list.appendChild(el);
  });
  list.querySelectorAll('[data-del-note]').forEach(btn => {
    btn.addEventListener('click', () => deleteNote(btn.dataset.delNote));
  });
}

function deleteNote(id) {
  if (!confirm('Notu sil?')) return;
  DB.set('notes', DB.get('notes').filter(n => n.id !== id));
  renderNotes();
}

document.getElementById('save-note').addEventListener('click', () => {
  const title = document.getElementById('note-title').value.trim();
  const body = document.getElementById('note-body').value.trim();
  if (!body && !title) return;
  const notes = DB.get('notes');
  notes.push({ id: uid(), title, body, date: Date.now() });
  DB.set('notes', notes);
  document.getElementById('note-title').value = '';
  document.getElementById('note-body').value = '';
  closeModal('modal-note');
  renderNotes();
});

document.getElementById('cancel-note').addEventListener('click', () => closeModal('modal-note'));

// ─── FİNANS ────────────────────────────────────────────────────────────────
document.getElementById('type-income').addEventListener('click', () => setFinanceType('income'));
document.getElementById('type-expense').addEventListener('click', () => setFinanceType('expense'));

function setFinanceType(t) {
  financeType = t;
  const incBtn = document.getElementById('type-income');
  const expBtn = document.getElementById('type-expense');
  if (t === 'income') {
    incBtn.className = 'flex-1 py-2 rounded-xl font-semibold border-2 border-green-500 text-green-400';
    expBtn.className = 'flex-1 py-2 rounded-xl font-semibold border-2 border-slate-600 text-slate-400';
  } else {
    expBtn.className = 'flex-1 py-2 rounded-xl font-semibold border-2 border-red-500 text-red-400';
    incBtn.className = 'flex-1 py-2 rounded-xl font-semibold border-2 border-slate-600 text-slate-400';
  }
}

function renderFinance() {
  const items = DB.get('finance');
  const list = document.getElementById('finance-list');
  const empty = document.getElementById('finance-empty');
  let income = 0, expense = 0;
  items.forEach(i => { if (i.type === 'income') income += i.amount; else expense += i.amount; });
  document.getElementById('total-income').textContent = '₺' + fmt(income);
  document.getElementById('total-expense').textContent = '₺' + fmt(expense);
  const bal = document.getElementById('total-balance');
  const diff = income - expense;
  bal.textContent = (diff < 0 ? '-₺' : '₺') + fmt(Math.abs(diff));
  bal.className = 'text-xl font-bold ' + (diff >= 0 ? 'income' : 'expense');

  list.innerHTML = '';
  if (!items.length) { list.appendChild(empty); empty.style.display = 'block'; return; }
  empty.style.display = 'none';
  items.slice().reverse().forEach(item => {
    const el = document.createElement('div');
    el.className = 'card p-3 flex items-center gap-3';
    const sign = item.type === 'income' ? '+' : '-';
    const cls = item.type === 'income' ? 'income' : 'expense';
    el.innerHTML = `
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2">
          <span class="font-semibold text-slate-100 truncate">${esc(item.desc || item.category)}</span>
          <span class="tag bg-slate-700 text-slate-300">${esc(item.category)}</span>
        </div>
        <div class="text-xs text-slate-500 mt-0.5">${formatDate(item.date)}</div>
      </div>
      <div class="flex items-center gap-2">
        <span class="font-bold ${cls}">${sign}₺${fmt(item.amount)}</span>
        <button class="text-slate-600 hover:text-red-400" data-del-fin="${item.id}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M9 6V4h6v2"/></svg>
        </button>
      </div>
    `;
    list.appendChild(el);
  });
  list.querySelectorAll('[data-del-fin]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!confirm('İşlemi sil?')) return;
      DB.set('finance', DB.get('finance').filter(i => i.id !== btn.dataset.delFin));
      renderFinance();
    });
  });
}

document.getElementById('save-finance').addEventListener('click', () => {
  const desc = document.getElementById('finance-desc').value.trim();
  const amount = parseFloat(document.getElementById('finance-amount').value);
  const category = document.getElementById('finance-category').value;
  if (!amount || isNaN(amount) || amount <= 0) { alert('Geçerli bir tutar girin.'); return; }
  const items = DB.get('finance');
  items.push({ id: uid(), type: financeType, desc, amount, category, date: Date.now() });
  DB.set('finance', items);
  document.getElementById('finance-desc').value = '';
  document.getElementById('finance-amount').value = '';
  closeModal('modal-finance');
  renderFinance();
});
document.getElementById('cancel-finance').addEventListener('click', () => closeModal('modal-finance'));

// ─── SES KAYDI ─────────────────────────────────────────────────────────────
const recordBtn = document.getElementById('record-btn');
recordBtn.addEventListener('click', toggleRecording);

async function toggleRecording() {
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    mediaRecorder.stop();
    clearInterval(recTimer);
    recordBtn.classList.remove('recording');
    document.getElementById('rec-status').textContent = 'Kaydediliyor...';
  } else {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunks = [];
      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
      mediaRecorder.onstop = saveAudio;
      mediaRecorder.start();
      recSeconds = 0;
      document.getElementById('rec-timer').textContent = '00:00';
      recTimer = setInterval(() => {
        recSeconds++;
        const m = String(Math.floor(recSeconds / 60)).padStart(2, '0');
        const s = String(recSeconds % 60).padStart(2, '0');
        document.getElementById('rec-timer').textContent = `${m}:${s}`;
      }, 1000);
      recordBtn.classList.add('recording');
      document.getElementById('rec-status').textContent = 'Kayıt yapılıyor... Durdurmak için tekrar bas.';
    } catch {
      alert('Mikrofon izni gerekli.');
    }
  }
}

function saveAudio() {
  const blob = new Blob(audioChunks, { type: 'audio/webm' });
  const reader = new FileReader();
  reader.onload = () => {
    const title = document.getElementById('rec-title').value.trim() || `Kayıt ${formatDate(Date.now())}`;
    const audios = DB.get('audios');
    audios.push({ id: uid(), title, data: reader.result, date: Date.now(), duration: recSeconds });
    DB.set('audios', audios);
    document.getElementById('rec-title').value = '';
    document.getElementById('rec-status').textContent = 'Kayıt kaydedildi!';
    document.getElementById('rec-timer').textContent = '00:00';
    renderAudio();
  };
  reader.readAsDataURL(blob);
}

function renderAudio() {
  const audios = DB.get('audios');
  const list = document.getElementById('audio-list');
  const empty = document.getElementById('audio-empty');
  list.innerHTML = '';
  if (!audios.length) { list.appendChild(empty); empty.style.display = 'block'; return; }
  empty.style.display = 'none';
  audios.slice().reverse().forEach(a => {
    const el = document.createElement('div');
    el.className = 'card p-4 space-y-2';
    const dur = String(Math.floor(a.duration / 60)).padStart(2, '0') + ':' + String(a.duration % 60).padStart(2, '0');
    el.innerHTML = `
      <div class="flex justify-between items-center">
        <div class="font-semibold text-slate-100 truncate flex-1">${esc(a.title)}</div>
        <div class="flex items-center gap-2 ml-2">
          <span class="text-xs text-slate-500">${dur}</span>
          <button class="text-slate-600 hover:text-red-400" data-del-audio="${a.id}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M9 6V4h6v2"/></svg>
          </button>
        </div>
      </div>
      <audio controls src="${a.data}" class="w-full" style="height:36px"></audio>
      <div class="text-xs text-slate-600">${formatDate(a.date)}</div>
    `;
    list.appendChild(el);
  });
  list.querySelectorAll('[data-del-audio]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!confirm('Kaydı sil?')) return;
      DB.set('audios', DB.get('audios').filter(a => a.id !== btn.dataset.delAudio));
      renderAudio();
    });
  });
}

// ─── FOTOĞRAF ──────────────────────────────────────────────────────────────
document.getElementById('photo-input').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    currentPhotoB64 = reader.result;
    const prev = document.getElementById('photo-preview');
    prev.src = reader.result;
    prev.classList.remove('hidden');
  };
  reader.readAsDataURL(file);
});

document.getElementById('save-photo').addEventListener('click', () => {
  if (!currentPhotoB64) { alert('Önce bir fotoğraf seçin.'); return; }
  const note = document.getElementById('photo-note').value.trim();
  const photos = DB.get('photos');
  photos.push({ id: uid(), data: currentPhotoB64, note, date: Date.now() });
  DB.set('photos', photos);
  document.getElementById('photo-note').value = '';
  document.getElementById('photo-preview').classList.add('hidden');
  document.getElementById('photo-input').value = '';
  currentPhotoB64 = null;
  closeModal('modal-photo');
  renderPhotos();
});
document.getElementById('cancel-photo').addEventListener('click', () => {
  closeModal('modal-photo');
  currentPhotoB64 = null;
  document.getElementById('photo-preview').classList.add('hidden');
  document.getElementById('photo-input').value = '';
});

function renderPhotos() {
  const photos = DB.get('photos');
  const grid = document.getElementById('photo-grid');
  const empty = document.getElementById('photo-empty');
  // clear all but empty
  while (grid.firstChild) grid.removeChild(grid.firstChild);
  if (!photos.length) {
    empty.style.display = 'block';
    grid.style.display = 'block';
    grid.appendChild(empty);
    return;
  }
  grid.style.display = 'grid';
  photos.slice().reverse().forEach(p => {
    const el = document.createElement('div');
    el.className = 'photo-container rounded-xl overflow-hidden cursor-pointer';
    el.style.aspectRatio = '1';
    el.innerHTML = `
      <img src="${p.data}" class="w-full h-full object-cover" />
      ${p.note ? `<div class="photo-overlay-text">${esc(p.note)}</div>` : ''}
    `;
    el.addEventListener('click', () => openPhotoDetail(p.id));
    grid.appendChild(el);
  });
}

function openPhotoDetail(id) {
  const photos = DB.get('photos');
  const p = photos.find(x => x.id === id);
  if (!p) return;
  detailPhotoId = id;
  document.getElementById('detail-img').src = p.data;
  const noteEl = document.getElementById('detail-note');
  if (p.note) { noteEl.textContent = p.note; noteEl.style.display = 'block'; }
  else noteEl.style.display = 'none';
  openModal('modal-photo-detail');
}

document.getElementById('close-photo-detail').addEventListener('click', () => closeModal('modal-photo-detail'));
document.getElementById('delete-photo-detail').addEventListener('click', () => {
  if (!confirm('Fotoğrafı sil?')) return;
  DB.set('photos', DB.get('photos').filter(p => p.id !== detailPhotoId));
  closeModal('modal-photo-detail');
  renderPhotos();
});

// ─── Helpers ───────────────────────────────────────────────────────────────
function uid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }
function esc(s) { return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function fmt(n) { return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function formatDate(ts) {
  return new Date(ts).toLocaleString('tr-TR', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
}

// ─── Boot ──────────────────────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
renderNotes();
