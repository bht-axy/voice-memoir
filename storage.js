
const Storage = {
  PROFILES_KEY: 'memoir_profiles',
  CURRENT_USER_KEY: 'memoir_current_user',
  CURRENT_MODE_KEY: 'memoir_current_mode',

  // ========== Profile Management ==========

  getProfiles() {
    try { return JSON.parse(localStorage.getItem(this.PROFILES_KEY)) || []; }
    catch { return []; }
  },

  saveProfile(name) {
    const profiles = this.getProfiles();
    if (!profiles.find(p => p.name === name)) {
      profiles.push({ name, createdAt: Date.now() });
      localStorage.setItem(this.PROFILES_KEY, JSON.stringify(profiles));
    }
  },

  deleteProfile(name) {
    const profiles = this.getProfiles().filter(p => p.name !== name);
    localStorage.setItem(this.PROFILES_KEY, JSON.stringify(profiles));
    localStorage.removeItem('memoir_memoirs_' + name);
    localStorage.removeItem('memoir_session_' + name);
    localStorage.removeItem('organized_memoir_' + name);
    localStorage.removeItem('organized_ids_' + name);
    localStorage.removeItem('last_organize_time_' + name);
  },

  setCurrentUser(name, mode) {
    if (name) {
      localStorage.setItem(this.CURRENT_USER_KEY, name);
      if (mode) localStorage.setItem(this.CURRENT_MODE_KEY, mode);
    } else {
      localStorage.removeItem(this.CURRENT_USER_KEY);
      localStorage.removeItem(this.CURRENT_MODE_KEY);
    }
  },

  getCurrentUser() {
    return localStorage.getItem(this.CURRENT_USER_KEY);
  },

  getCurrentMode() {
    return localStorage.getItem(this.CURRENT_MODE_KEY);
  },

  // ========== Per-user Memoirs ==========

  getMemoirs(userName) {
    const key = 'memoir_memoirs_' + (userName || 'default');
    try { return JSON.parse(localStorage.getItem(key)) || []; }
    catch { return []; }
  },

  saveMemoir(title, content, rawTranscript, userName) {
    const key = 'memoir_memoirs_' + (userName || 'default');
    const memoirs = this.getMemoirs(userName);
    const entry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      title: title || '回忆片段 ' + (memoirs.length + 1),
      content: content,
      rawTranscript: rawTranscript || '',
      date: new Date().toISOString(),
      wordCount: content.length
    };
    memoirs.unshift(entry);
    localStorage.setItem(key, JSON.stringify(memoirs));
    return entry;
  },

  deleteMemoir(id, userName) {
    const memoirs = this.getMemoirs(userName).filter(m => m.id !== id);
    localStorage.setItem('memoir_memoirs_' + (userName || 'default'), JSON.stringify(memoirs));
  },

  // ========== Per-user Session ==========

  getSession(userName) {
    const key = 'memoir_session_' + (userName || 'default');
    try { return JSON.parse(localStorage.getItem(key)) || null; }
    catch { return null; }
  },

  saveSession(userName, data) {
    localStorage.setItem('memoir_session_' + (userName || 'default'), JSON.stringify(data));
  },

  clearSession(userName) {
    localStorage.removeItem('memoir_session_' + (userName || 'default'));
  },

  // ========== Organized Memoir (Incremental) ==========

  getOrganizedMemoir(userName) {
    const key = 'organized_memoir_' + (userName || 'default');
    try { return localStorage.getItem(key) || ''; }
    catch { return ''; }
  },

  getOrganizedIds(userName) {
    const key = 'organized_ids_' + (userName || 'default');
    try { return JSON.parse(localStorage.getItem(key)) || []; }
    catch { return []; }
  },

  getLastOrganizeTime(userName) {
    const key = 'last_organize_time_' + (userName || 'default');
    try { return parseInt(localStorage.getItem(key)) || 0; }
    catch { return 0; }
  },

  saveOrganizedMemoir(userName, content, organizedIds) {
    const memoirKey = 'organized_memoir_' + (userName || 'default');
    const idsKey = 'organized_ids_' + (userName || 'default');
    const timeKey = 'last_organize_time_' + (userName || 'default');
    localStorage.setItem(memoirKey, content);
    localStorage.setItem(idsKey, JSON.stringify(organizedIds));
    localStorage.setItem(timeKey, Date.now().toString());
  },

  // ========== Auto-save (update in place) ==========

  autoSave(sessionId, title, content, rawTranscript, userName) {
    if (!sessionId || !content) return;
    const key = 'memoir_memoirs_' + (userName || 'default');
    const memoirs = this.getMemoirs(userName);
    const existing = memoirs.find(m => m.id === sessionId);
    if (existing) {
      existing.content = content;
      existing.rawTranscript = rawTranscript || existing.rawTranscript;
      existing.wordCount = content.length;
      existing.date = new Date().toISOString();
    } else {
      memoirs.unshift({
        id: sessionId,
        title: title || '回忆片段',
        content: content,
        rawTranscript: rawTranscript || '',
        date: new Date().toISOString(),
        wordCount: content.length
      });
    }
    localStorage.setItem(key, JSON.stringify(memoirs));
  }
};
