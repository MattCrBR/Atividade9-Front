const BASE_URL = 'https://notas-api-express.onrender.com';

let notes = [];
let currentNoteId = null;
let formMode = 'create';

function showView(name) {
  ['welcome', 'detail', 'form'].forEach(v => {
    document.getElementById('view-' + v).style.display = 'none';
  });
  document.getElementById('view-' + name).style.display = 'flex';
}

function showLoading(on) {
  document.getElementById('loading-overlay').classList.toggle('active', on);
}

function showToast(msg, duration = 2800) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), duration);
}

function showError(elementId, msg) {
  const el = document.getElementById(elementId);
  el.textContent = msg;
  el.classList.add('visible');
}

function clearError(elementId) {
  const el = document.getElementById(elementId);
  el.textContent = '';
  el.classList.remove('visible');
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function renderList(data) {
  const list = document.getElementById('notes-list');
  list.innerHTML = '';

  if (!data || data.length === 0) {
    list.innerHTML = '<div class="empty-list">Nenhuma nota encontrada.</div>';
    return;
  }

  data.forEach(note => {
    const item = document.createElement('div');
    item.className = 'note-item' + (note.id == currentNoteId ? ' active' : '');
    item.setAttribute('data-id', note.id);
    item.innerHTML = `
      <div class="note-item-title">${escapeHtml(note.title || 'Sem título')}</div>
      <div class="note-item-preview">${escapeHtml((note.content || '').substring(0, 60))}</div>
      <div class="note-item-date">${formatDate(note.updatedAt || note.createdAt)}</div>
    `;
    item.onclick = () => openNote(note.id);
    list.appendChild(item);
  });
}

function escapeHtml(str) {
  const d = document.createElement('div');
  d.appendChild(document.createTextNode(str));
  return d.innerHTML;
}

async function fetchNotes(query = '') {
  showLoading(true);
  try {
    const url = query ? `${BASE_URL}/notas?q=${encodeURIComponent(query)}` : `${BASE_URL}/notas`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Erro ao buscar notas');
    notes = await res.json();
    renderList(notes);
  } catch (err) {
    showToast('Erro ao carregar notas: ' + err.message);
  } finally {
    showLoading(false);
  }
}

async function openNote(id) {
  currentNoteId = id;
  document.querySelectorAll('.note-item').forEach(el => {
    el.classList.toggle('active', el.getAttribute('data-id') == id);
  });
  clearError('detail-error');
  showLoading(true);

  try {
    const res = await fetch(`${BASE_URL}/notas/${id}`);
    if (!res.ok) throw new Error('Nota não encontrada');
    const note = await res.json();

    document.getElementById('detail-title').textContent = note.title || 'Sem título';
    document.getElementById('detail-content').textContent = note.content || '';
    document.getElementById('detail-meta').textContent =
      'Criada em ' + formatDate(note.createdAt) + (note.updatedAt ? ' · Editada em ' + formatDate(note.updatedAt) : '');

    showView('detail');
  } catch (err) {
    showError('detail-error', 'Erro ao abrir nota: ' + err.message);
    showView('detail');
  } finally {
    showLoading(false);
  }
}

function showForm(mode) {
  formMode = mode;
  clearError('form-error');
  document.getElementById('form-mode-label').textContent = mode === 'create' ? 'Nova nota' : 'Editar nota';
  document.getElementById('btn-save').textContent = mode === 'create' ? 'Salvar nota' : 'Atualizar nota';

  if (mode === 'edit' && currentNoteId) {
    const note = notes.find(n => n.id == currentNoteId);
    if (note) {
      document.getElementById('input-title').value = note.title || '';
      document.getElementById('input-content').value = note.content || '';
    }
  } else {
    document.getElementById('input-title').value = '';
    document.getElementById('input-content').value = '';
  }

  showView('form');
  document.getElementById('input-title').focus();
}

function cancelForm() {
  if (currentNoteId) {
    openNote(currentNoteId);
  } else {
    showView('welcome');
  }
}

function handleSave() {
  if (formMode === 'create') {
    createNote();
  } else {
    updateNote();
  }
}

async function createNote() {
  const title   = document.getElementById('input-title').value.trim();
  const content = document.getElementById('input-content').value.trim();

  if (!title) { showError('form-error', 'O título é obrigatório.'); return; }
  clearError('form-error');

  const btn = document.getElementById('btn-save');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Salvando...';
  showLoading(true);

  try {
    const res = await fetch(`${BASE_URL}/notas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, content })
    });
    if (!res.ok) throw new Error('Erro ao criar nota');
    const newNote = await res.json();

    notes.unshift(newNote);
    currentNoteId = newNote.id;
    renderList(notes);
    await openNote(newNote.id);
    showToast('Nota criada com sucesso!');
  } catch (err) {
    showError('form-error', 'Erro ao salvar: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = formMode === 'create' ? 'Salvar nota' : 'Atualizar nota';
    showLoading(false);
  }
}

async function updateNote() {
  const title   = document.getElementById('input-title').value.trim();
  const content = document.getElementById('input-content').value.trim();

  if (!title) { showError('form-error', 'O título é obrigatório.'); return; }
  clearError('form-error');

  const btn = document.getElementById('btn-save');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Salvando...';
  showLoading(true);

  try {
    const res = await fetch(`${BASE_URL}/notas/${currentNoteId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, content })
    });
    if (!res.ok) throw new Error('Erro ao atualizar nota');
    const updated = await res.json();

    const idx = notes.findIndex(n => n.id == currentNoteId);
    if (idx > -1) notes[idx] = updated;

    renderList(notes);
    await openNote(currentNoteId);
    showToast('Nota atualizada!');
  } catch (err) {
    showError('form-error', 'Erro ao atualizar: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Atualizar nota';
    showLoading(false);
  }
}

function openDeleteModal() {
  document.getElementById('delete-modal').classList.add('open');
}

function closeDeleteModal() {
  document.getElementById('delete-modal').classList.remove('open');
}

async function confirmDelete() {
  closeDeleteModal();
  showLoading(true);

  try {
    const res = await fetch(`${BASE_URL}/notas/${currentNoteId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Erro ao excluir nota');

    notes = notes.filter(n => n.id != currentNoteId);
    currentNoteId = null;
    renderList(notes);
    showView('welcome');
    showToast('Nota excluída.');
  } catch (err) {
    showToast('Erro ao excluir: ' + err.message);
  } finally {
    showLoading(false);
  }
}

let searchTimeout;
function handleSearch(value) {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    fetchNotes(value);
  }, 300);
}

document.addEventListener('DOMContentLoaded', () => {
  fetchNotes();
});

document.getElementById('delete-modal').addEventListener('click', function(e) {
  if (e.target === this) closeDeleteModal();
});