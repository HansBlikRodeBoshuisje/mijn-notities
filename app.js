'use strict';
(() => {
  const store = window.NoteStore;
  const $ = id => document.getElementById(id);
  const el = {
    list: $('list-view'), editor: $('editor-view'), notes: $('notes'), search: $('search'),
    empty: $('empty'), count: $('count'), text: $('note-text'), save: $('save-state'), pin: $('pin'),
    delete: $('delete'), storageError: $('storage-error'), toast: $('toast'), undo: $('undo')
  };
  let notes = [], editing = null, isNew = false, unreadable = false, failed = false;
  let undoNote = null, toastTimer = null, installPrompt = null;
  try { notes = store.load(localStorage); }
  catch {
    unreadable = true;
    el.storageError.hidden = false;
    el.storageError.textContent = 'De lokale opslag kan niet worden gelezen. Er is niets overschreven. Controleer je browseropslag.';
    $('new-note').disabled = true;
  }
  function persist(update) {
    if (unreadable) return false;
    try {
      const nextNotes = update(store.load(localStorage));
      store.save(localStorage, nextNotes);
      notes = nextNotes;
      el.storageError.hidden = true;
      return true;
    } catch {
      el.storageError.hidden = false;
      el.storageError.textContent = 'Opslaan lukt niet. Controleer of er ruimte is op dit toestel. Je bestaande notities zijn niet overschreven.';
      return false;
    }
  }
  function dateLabel(time) {
    const d = new Date(time), now = new Date();
    const clock = d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === now.toDateString() ? 'Vandaag, ' + clock :
      d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }) + ' · ' + clock;
  }
  function render() {
    const query = el.search.value;
    const visible = store.select(notes, query);
    el.notes.replaceChildren();
    el.count.textContent = visible.length + (visible.length === 1 ? ' notitie' : ' notities');
    for (const note of visible) {
      const card = document.createElement('button');
      card.type = 'button'; card.className = 'note-card';
      const summary = store.preview(note.text);
      const title = document.createElement('span');
      title.className = 'card-title'; title.textContent = summary.title;
      card.append(title);
      if (summary.body) {
        const body = document.createElement('span');
        body.className = 'card-preview'; body.textContent = summary.body;
        card.append(body);
      }
      const meta = document.createElement('span'); meta.className = 'card-meta';
      if (note.pinned) {
        const pin = document.createElement('span'); pin.className = 'pinned'; pin.textContent = 'Vastgezet';
        meta.append(pin);
      }
      const time = document.createElement('span'); time.textContent = dateLabel(note.updatedAt);
      meta.append(time); card.append(meta);
      card.addEventListener('click', () => openNote(note.id));
      el.notes.append(card);
    }
    el.empty.hidden = visible.length > 0 || unreadable;
    $('empty-title').textContent = query.trim() ? 'Geen notities gevonden' : 'Nog geen notities';
    $('empty-text').textContent = query.trim() ? 'Probeer een ander zoekwoord.' : 'Maak een notitie voor iets dat je niet wilt vergeten.';
  }
  function showEditor() {
    el.list.hidden = true; el.editor.hidden = false;
    el.text.value = editing.text;
    $('editor-date').textContent = isNew ? 'Nieuwe notitie' : dateLabel(editing.updatedAt);
    el.pin.setAttribute('aria-pressed', String(editing.pinned));
    el.pin.textContent = editing.pinned ? 'Losmaken' : 'Vastzetten';
    el.delete.hidden = isNew;
    el.save.textContent = isNew ? 'Nog niet opgeslagen' : 'Lokaal opgeslagen';
    el.save.classList.remove('failed');
    history.pushState({ editor: true }, '');
    el.text.focus();
  }
  function openNote(id) {
    const item = notes.find(n => n.id === id);
    if (!item) return;
    editing = { ...item }; isNew = false; failed = false; showEditor();
  }
  function createNote() {
    if (unreadable) return;
    editing = store.create(crypto.randomUUID ? crypto.randomUUID() :
      String(Date.now()) + '-' + Math.random().toString(36).slice(2));
    isNew = true; failed = false; showEditor();
  }
  function saveEditing() {
    if (!editing) return true;
    if (isNew && !editing.text.trim()) {
      failed = false;
      el.save.textContent = 'Nog niet opgeslagen';
      el.save.classList.remove('failed');
      return true;
    }
    if (!persist(current => store.upsert(current, editing))) {
      failed = true; el.save.textContent = 'Niet opgeslagen'; el.save.classList.add('failed');
      return false;
    }
    isNew = false; failed = false;
    el.delete.hidden = false;
    el.save.textContent = 'Lokaal opgeslagen'; el.save.classList.remove('failed');
    $('editor-date').textContent = dateLabel(editing.updatedAt);
    return true;
  }
  function showList() {
    editing = null; isNew = false; failed = false;
    el.editor.hidden = true; el.list.hidden = false;
    render();
  }
  function back() {
    if (failed && !saveEditing() && !confirm('Opslaan lukt niet. Teruggaan zonder de laatste wijziging?')) return;
    failed = false;
    if (history.state?.editor) history.back();
    else { showList(); history.replaceState(null, ''); }
  }
  function showToast(message, deleted) {
    clearTimeout(toastTimer);
    $('toast-text').textContent = message;
    undoNote = deleted || null; el.undo.hidden = !undoNote;
    el.toast.hidden = false;
    toastTimer = setTimeout(() => { el.toast.hidden = true; undoNote = null; }, 8000);
  }
  $('new-note').addEventListener('click', createNote);
  $('back').addEventListener('click', back);
  el.search.addEventListener('input', render);
  el.text.addEventListener('input', () => {
    if (!editing) return;
    editing = { ...editing, text: el.text.value, updatedAt: Date.now() };
    saveEditing();
  });
  el.pin.addEventListener('click', () => {
    if (!editing) return;
    editing = { ...editing, pinned: !editing.pinned, updatedAt: Date.now() };
    el.pin.setAttribute('aria-pressed', String(editing.pinned));
    el.pin.textContent = editing.pinned ? 'Losmaken' : 'Vastzetten';
    saveEditing();
  });
  const dialog = $('delete-dialog');
  el.delete.addEventListener('click', () => dialog.showModal());
  $('cancel-delete').addEventListener('click', () => dialog.close());
  $('confirm-delete').addEventListener('click', () => {
    dialog.close();
    if (!editing) return;
    const deleted = notes.find(n => n.id === editing.id);
    if (!deleted) return;
    if (persist(current => store.remove(current, deleted.id))) {
      showList();
      if (history.state?.editor) history.back();
      showToast('Notitie verwijderd', deleted);
    } else {
      el.save.textContent = 'Verwijderen lukt niet'; el.save.classList.add('failed');
    }
  });
  el.undo.addEventListener('click', () => {
    if (undoNote && persist(current => store.upsert(current, undoNote))) {
      undoNote = null; render(); showToast('Notitie teruggezet');
    }
  });
  history.replaceState(null, '');
  window.addEventListener('popstate', () => {
    if (!editing) return;
    if (failed && !saveEditing() && !confirm('Opslaan lukt niet. Teruggaan zonder de laatste wijziging?')) {
      history.pushState({ editor: true }, ''); return;
    }
    showList();
  });
  window.addEventListener('storage', event => {
    if (event.key !== store.KEY && event.key !== null) return;
    try {
      notes = store.load(localStorage);
      if (!editing) render();
    } catch { /* Leave existing notes untouched if another tab's data cannot be read. */ }
  });
  // No note data is ever transferred. All persistence uses this app's local key.
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); installPrompt = event; $('install').hidden = false;
  });
  $('install').addEventListener('click', async () => {
    if (!installPrompt) return;
    try { await installPrompt.prompt(); await installPrompt.userChoice; }
    finally { installPrompt = null; $('install').hidden = true; }
  });
  window.addEventListener('appinstalled', () => { $('install').hidden = true; });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistration('./')
      .then(registration => registration || navigator.serviceWorker.register('./sw.js', { scope: './' }))
      .then(() => navigator.serviceWorker.ready)
      .then(() => { $('offline-state').textContent = 'Offline beschikbaar'; })
      .catch(() => { $('offline-state').textContent = 'Offline nog niet beschikbaar'; });
  } else { $('offline-state').textContent = 'Offline niet ondersteund'; }
  render();
})();
