(function (root) {
  'use strict';
  const KEY = 'nl.hansblik.mijn-notities.v1';
  const normalise = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function valid(note) {
    return note && typeof note.id === 'string' && typeof note.text === 'string' &&
      typeof note.pinned === 'boolean' && Number.isFinite(note.createdAt) && Number.isFinite(note.updatedAt);
  }
  function load(storage) {
    const raw = storage.getItem(KEY);
    if (raw === null) return [];
    const result = JSON.parse(raw);
    if (!result || result.version !== 1 || !Array.isArray(result.notes) ||
        !result.notes.every(valid) || new Set(result.notes.map(n => n.id)).size !== result.notes.length) {
      throw new Error('Onbekend opslagformaat');
    }
    return result.notes;
  }
  function save(storage, notes) {
    if (!notes.every(valid) || new Set(notes.map(n => n.id)).size !== notes.length) {
      throw new Error('Ongeldige notitie');
    }
    storage.setItem(KEY, JSON.stringify({ version: 1, notes }));
  }
  function select(notes, query = '') {
    const filter = normalise(query.trim());
    return notes.filter(n => normalise(n.text).includes(filter))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt || b.createdAt - a.createdAt);
  }
  function create(id, time = Date.now()) {
    return { id, text: '', pinned: false, createdAt: time, updatedAt: time };
  }
  function upsert(notes, note) {
    return [...notes.filter(n => n.id !== note.id), { ...note }];
  }
  function remove(notes, id) { return notes.filter(n => n.id !== id); }
  function preview(text) {
    const lines = text.trim().split(/\r?\n/);
    const first = lines.shift() || 'Lege notitie';
    return { title: first, body: lines.join('\n').trim() };
  }
  const api = { KEY, load, save, select, create, upsert, remove, preview };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NoteStore = api;
}(typeof globalThis === 'object' ? globalThis : this));
