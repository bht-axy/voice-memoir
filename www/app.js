
const App = {
  state: {
    currentPage: 'page-login',
    isRecording: false,
    currentTranscript: '',
    organizedMemoir: '',
    currentQuestions: [],
    memoirs: [],
    sessionActive: false,
    organizing: false,
    organizedResult: ''
  },
  currentUser: null,
  currentMode: null,
  currentSessionId: null,

  async init() {
    // Clear stale login data from previous versions
    if (localStorage.getItem("memoir_current_user")) {
      localStorage.removeItem("memoir_current_user");
      localStorage.removeItem("memoir_current_mode");
    }
    await API.loadSettings();
    this.currentUser = null;
    this.currentMode = null;
    // Clear stale auto-login; always show login page
    // User must select profile + mode to enter
    this.bindEvents();
    this.renderProfiles();
    this.registerSW();
  },

  registerSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  },

  // ========== Login: Profile Selection ==========

  renderProfiles() {
    const profiles = Storage.getProfiles();
    const el = document.getElementById('login-profiles');
    el.innerHTML = profiles.length === 0
      ? '<p class="hint-text">还没有账号，创建一个开始记录吧</p>'
      : profiles.map(p =>
          `<button class="profile-btn" data-name="${p.name}">
            <span class="profile-avatar">👤</span>
            <span>${p.name}</span>
          </button>`
        ).join('');
    el.querySelectorAll('.profile-btn').forEach(btn => {
      btn.addEventListener('click', () => this.showModeSelection(btn.dataset.name));
    });
  },

  showModeSelection(name) {
    this.selectedProfile = name;
    document.getElementById('login-step-profiles').style.display = 'none';
    document.getElementById('login-step-mode').classList.remove('hidden');
    document.getElementById('mode-profile-name').textContent = '👤 ' + name;
  },

  backToProfiles() {
    document.getElementById('login-step-profiles').style.display = '';
    document.getElementById('login-step-mode').classList.add('hidden');
    this.selectedProfile = null;
  },

  selectMode(mode) {
    this.currentMode = mode;
    Storage.setCurrentUser(this.selectedProfile, mode);
    this.currentUser = this.selectedProfile;
    this.enterApp(this.currentUser, mode);
  },

  enterApp(name, mode) {
    const modeLabel = mode === 'family' ? '的回忆' : '的自述';
    document.getElementById('user-name-display').textContent = name + modeLabel;
    this.state.memoirs = Storage.getMemoirs(name);
    this.navigateTo('page-home');
    this.checkSettings();
  },

  // ========== Profile Creation ==========

  toggleCreateForm() {
    const form = document.getElementById('create-form');
    form.classList.toggle('hidden');
    if (!form.classList.contains('hidden')) {
      document.getElementById('input-new-name').focus();
    }
  },

  createProfile(name) {
    name = name.trim();
    if (!name) { this.showToast('请输入称呼', 2000); return; }
    Storage.saveProfile(name);
    this.renderProfiles();
    this.toggleCreateForm();
    document.getElementById('input-new-name').value = '';
    this.showToast('✅ 账号「' + name + '」已创建', 2000);
      this.showModeSelection(name);
  },

  // ========== Navigation ==========

  bindEvents() {
    // Login - profile
    document.getElementById('btn-show-create').addEventListener('click', () => this.toggleCreateForm());
    document.getElementById('btn-confirm-create').addEventListener('click', () =>
      this.createProfile(document.getElementById('input-new-name').value));
    document.getElementById('btn-cancel-create').addEventListener('click', () => this.toggleCreateForm());
    document.getElementById('input-new-name').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.createProfile(e.target.value);
    });

    // Login - mode
    document.getElementById('btn-mode-self').addEventListener('click', () => this.selectMode('self'));
    document.getElementById('btn-mode-family').addEventListener('click', () => this.selectMode('family'));
    document.getElementById('btn-back-to-profiles').addEventListener('click', () => this.backToProfiles());

    // Navigation
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => this.navigateTo(btn.dataset.page));
    });
    document.getElementById('btn-back').addEventListener('click', () => this.navigateTo('page-home'));
    document.getElementById('btn-back-history').addEventListener('click', () => this.navigateTo('page-home'));

    // Home buttons
    document.getElementById('btn-new-session').addEventListener('click', () => this.startNewSession());
    document.getElementById('btn-continue').addEventListener('click', () => this.continueSession());

    // Recording
    document.getElementById('btn-record').addEventListener('click', () => this.toggleRecording());

    // Questions
    document.getElementById('btn-new-questions').addEventListener('click', () => this.generateQuestions());
    document.getElementById('btn-read-questions').addEventListener('click', () => this.toggleQuestionsSpeech());

    // Memoir actions
    document.getElementById('btn-copy-memoir').addEventListener('click', () => this.copyMemoir());
    document.getElementById('btn-read-memoir').addEventListener('click', () => this.toggleMemoirSpeech());

    // History export & selection
    document.getElementById('btn-select-all').addEventListener('click', () => this.toggleSelectAllHistory());
    document.getElementById('btn-export-history').addEventListener('click', () => this.exportSelectedMemoirs());

    // Organize
    document.getElementById('btn-start-organize').addEventListener('click', () => this.startOrganize());
    document.getElementById('btn-copy-organized').addEventListener('click', () => this.copyOrganizedMemoir());
    document.getElementById('btn-read-organized').addEventListener('click', () => this.toggleOrganizedSpeech());
    document.getElementById('btn-export-organized').addEventListener('click', () => this.exportOrganizedMemoir());

    // Settings
    document.getElementById('btn-settings').addEventListener('click', () => this.openSettings());
    document.getElementById('btn-close-settings').addEventListener('click', () => this.closeSettings());
    document.getElementById('btn-save-settings').addEventListener('click', () => this.saveSettings());
    document.getElementById('btn-delete-profile').addEventListener('click', () => this.deleteCurrentProfile());

    // Speech
    Speech.onResult = (r) => this.onSpeechResult(r);
    Speech.onStateChange = (s, e) => this.onSpeechStateChange(s, e);

    // Keyboard
    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.code === 'Space' && this.state.currentPage === 'page-session') {
        e.preventDefault();
        this.toggleRecording();
      }
    });
  },

  navigateTo(pageId) {
    if (this.state.currentPage === 'page-session' && pageId !== 'page-session') {
      this.autoSave();
    }
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(pageId).classList.add('active');
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    const navBtn = document.querySelector('.nav-btn[data-page="' + pageId + '"]');
    if (navBtn) navBtn.classList.add('active');
    this.state.currentPage = pageId;
    document.getElementById('bottom-nav').style.display = pageId === 'page-login' ? 'none' : '';
    document.getElementById('app-header').style.display = pageId === 'page-login' ? 'none' : '';
    if (pageId === 'page-history') this.renderHistory();
    if (pageId === 'page-organize') this.renderOrganizePage();
    if (pageId === 'page-home') {
      const session = Storage.getSession(this.currentUser);
      document.getElementById('btn-continue').style.display = session ? '' : 'none';
    }
  },

  checkSettings() {
    if (!API.key) this.showToast("请先在右上角设置中填写 API Key", 5000);
  },

  // ========== Session ==========

  async startNewSession() {
    if (!API.key) {
      this.showToast("请先在右上角设置中填写 API Key", 4000);
      return;
    }
    this.currentSessionId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    this.state.sessionActive = true;
    this.state.currentTranscript = '';
    this.state.organizedMemoir = '';
    this.navigateTo('page-session');
    document.getElementById('transcript-content').innerHTML = '<p class="hint-text">您说的话会实时显示在这里……</p>';
    document.getElementById('memoir-content').innerHTML = '<p class="hint-text">您的口述内容会在这里被整理成优美的回忆文字……</p>';
    document.getElementById('memoir-status').textContent = '等待内容';
    document.getElementById('memoir-status').className = 'status-badge';
    document.getElementById('word-count').textContent = '0 字';
    const modeLabel = this.currentMode === 'family' ? '的回忆' : '的自述';
    document.getElementById('session-title').textContent = this.currentUser + modeLabel;
    await this.generateQuestions();
  },

  async continueSession() {
    const session = Storage.getSession(this.currentUser);
    if (!session) { this.showToast('没有保存的草稿', 2000); return; }
    this.currentSessionId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    this.state.sessionActive = true;
    this.state.currentTranscript = session.transcript || '';
    this.state.organizedMemoir = session.memoir || '';
    this.navigateTo('page-session');
    this.updateTranscriptDisplay();
    this.updateMemoirDisplay();
    if (session.questions) {
      this.state.currentQuestions = session.questions;
      this.renderQuestions();
    }
    document.getElementById('session-title').textContent = session.title || '继续回忆';
    this.showToast('已恢复上次的回忆', 2000);
  },

  // ========== Questions ==========

  async generateQuestions() {
    const listEl = document.getElementById('questions-list');
    listEl.innerHTML = '<p class="hint-text">正在为您生成回忆话题……</p>';
    try {
      const previousMemoirs = this.state.memoirs.map(m => m.content.slice(0, 200));
      this.state.currentQuestions = await API.generateQuestions(previousMemoirs, this.currentMode);
      this.renderQuestions();
    } catch (e) {
      listEl.innerHTML = '<p class="hint-text">生成问题失败，点击"换一批"重试</p>';
    }
  },

  renderQuestions() {
    const el = document.getElementById('questions-list');
    if (!this.state.currentQuestions || !this.state.currentQuestions.length) {
      el.innerHTML = '<p class="hint-text">点击"换一批"生成新的回忆话题</p>';
      return;
    }
    el.innerHTML = this.state.currentQuestions.map(q =>
      '<div class="question-item">\uD83D\uDCAD ' + q + '</div>'
    ).join('');
  },

  toggleQuestionsSpeech() {
    if (!this.state.currentQuestions.length) {
      this.showToast('还没有回忆提示', 2000);
      return;
    }
    this.toggleSpeech(this.state.currentQuestions.join('. '), 'btn-read-questions');
  },

  toggleMemoirSpeech() {
    if (!this.state.organizedMemoir.trim()) {
      this.showToast('还没有整理好的内容', 2000);
      return;
    }
    this.toggleSpeech(this.state.organizedMemoir, 'btn-read-memoir');
  },

  toggleSpeech(text, buttonId) {
    const isCurrentText = Speech.isSpeaking && Speech.currentText === text;
    if (isCurrentText && !Speech.isPaused) {
      Speech.pause();
      this.updateReadButton(buttonId, 'paused');
    } else if (isCurrentText && Speech.isPaused) {
      Speech.resume();
      this.updateReadButton(buttonId, 'playing');
    } else {
      if (this.activeSpeechButton && this.activeSpeechButton !== buttonId) {
        this.updateReadButton(this.activeSpeechButton, 'stopped');
      }
      this.activeSpeechButton = buttonId;
      Speech.speak(text, () => this.updateReadButton(buttonId, 'stopped'));
      this.updateReadButton(buttonId, 'playing');
    }
  },

  updateReadButton(buttonId, state) {
    const btn = document.getElementById(buttonId);
    if (!btn) return;
    const labels = {
      'btn-read-questions': { stopped: '🔊 朗读提示', playing: '⏸️ 暂停', paused: '▶️ 继续' },
      'btn-read-memoir': { stopped: '🔊 朗读', playing: '⏸️ 暂停', paused: '▶️ 继续' },
      'btn-read-organized': { stopped: '🔊 朗读', playing: '⏸️ 暂停', paused: '▶️ 继续' }
    };
    const label = (labels[buttonId] && labels[buttonId][state]) || labels[buttonId].stopped;
    btn.textContent = label;
    btn.classList.toggle('playing', state === 'playing');
  },

  // ========== Recording ==========

  async toggleRecording() {
    this.state.isRecording ? this.stopRecording() : await this.startRecording();
  },

  async startRecording() {
    try {
      Speech.start();
      this.state.isRecording = true;
      document.getElementById('btn-record').classList.add('recording');
      document.getElementById('record-btn-text').textContent = '停止口述';
      document.getElementById('status-dot').className = 'status-dot recording';
      document.getElementById('status-text').textContent = '正在听您说话……';
      document.querySelector('.wave-container').classList.remove('hidden');
    } catch (e) {
      this.showToast('无法启动语音识别：' + e.message, 3000);
    }
  },

  stopRecording() {
    Speech.stop();
    this.state.isRecording = false;
    document.getElementById('btn-record').classList.remove('recording');
    document.getElementById('record-btn-text').textContent = '开始口述';
    document.getElementById('status-text').textContent = '已停止，正在整理……';
    document.querySelector('.wave-container').classList.add('hidden');
    if (this.state.currentTranscript.trim()) {
      this.organizeAndUpdate();
    } else {
      document.getElementById('status-text').textContent = '没有检测到语音内容';
    }
  },

  onSpeechResult(result) {
    this.state.currentTranscript = result.full;
    this.updateTranscriptDisplay();
    this.updateWordCount();
  },

  onSpeechStateChange(state, error) {
    if (state === 'error' && error) {
      this.state.isRecording = false;
      document.getElementById('btn-record').classList.remove('recording');
      document.getElementById('record-btn-text').textContent = '开始口述';
      document.querySelector('.wave-container').classList.add('hidden');
      if (error === 'not-allowed') {
        this.showToast('请允许麦克风权限才能使用语音功能', 4000);
      }
    }
  },

  // ========== Organize + Auto-save ==========

  async organizeAndUpdate() {
    if (this.state.organizing || !this.state.currentTranscript.trim()) return;
    this.state.organizing = true;
    const statusEl = document.getElementById('memoir-status');
    statusEl.textContent = '整理中...';
    statusEl.className = 'status-badge working';
    document.getElementById('status-text').textContent = '正在整理内容……';

    try {
      const organized = await API.organizeMemoir(this.state.currentTranscript, API.userName, this.currentMode);
      this.state.organizedMemoir = organized;
      this.updateMemoirDisplay();
      statusEl.textContent = '已整理';
      statusEl.className = 'status-badge done';
      document.getElementById('status-text').textContent = '内容已自动保存';
      Storage.saveSession(this.currentUser, {
        transcript: this.state.currentTranscript,
        memoir: organized,
        questions: this.state.currentQuestions,
        title: document.getElementById('session-title').textContent
      });
      this.autoSave();
    } catch (e) {
      statusEl.textContent = '整理失败';
      statusEl.className = 'status-badge';
      document.getElementById('status-text').textContent = '整理失败，可重试';
    }
    this.state.organizing = false;
  },

  autoSave() {
    if (!this.currentSessionId || !this.state.organizedMemoir.trim()) return;
    Storage.autoSave(
      this.currentSessionId,
      document.getElementById('session-title').textContent || '回忆片段',
      this.state.organizedMemoir,
      this.state.currentTranscript,
      this.currentUser
    );
    this.state.memoirs = Storage.getMemoirs(this.currentUser);
  },

  // ========== Display ==========

  updateTranscriptDisplay() {
    const el = document.getElementById('transcript-content');
    el.innerHTML = this.state.currentTranscript.trim()
      ? this.state.currentTranscript.split('\n').filter(l => l.trim()).map(l => '<p>' + l + '</p>').join('')
      : '<p class="hint-text">您说的话会实时显示在这里……</p>';
  },

  updateMemoirDisplay() {
    const el = document.getElementById('memoir-content');
    if (this.state.organizedMemoir.trim()) {
      el.innerHTML = this.state.organizedMemoir.split('\n').filter(l => l.trim()).map(l => '<p>' + l + '</p>').join('');
    }
  },

  updateWordCount() {
    document.getElementById('word-count').textContent =
      this.state.currentTranscript.replace(/\s/g, '').length + ' 字';
  },

  // ========== Memoir: Copy & Read ==========

  async copyMemoir() {
    if (!this.state.organizedMemoir.trim()) {
      this.showToast('还没有整理好的内容', 2000);
      return;
    }
    try {
      await navigator.clipboard.writeText(this.state.organizedMemoir);
      this.showToast('📋 已复制到剪贴板', 2000);
    } catch { this.showToast('复制失败', 2000); }
  },

  // ========== History Export & Selection ==========

  getSelectedHistoryIds() {
    return Array.from(document.querySelectorAll('.history-checkbox:checked')).map(cb => cb.dataset.id);
  },

  toggleSelectAllHistory() {
    const checkboxes = document.querySelectorAll('.history-checkbox');
    if (!checkboxes.length) return;
    const allChecked = Array.from(checkboxes).every(cb => cb.checked);
    checkboxes.forEach(cb => cb.checked = !allChecked);
    this.showToast(allChecked ? '已取消全选' : '已全选', 1500);
  },

  exportSelectedMemoirs() {
    const selectedIds = this.getSelectedHistoryIds();
    if (!selectedIds.length) {
      this.showToast('请先勾选要导出的记录', 2000);
      return;
    }
    const allMemoirs = Storage.getMemoirs(this.currentUser);
    const selectedMemoirs = allMemoirs.filter(m => selectedIds.includes(m.id));
    if (!selectedMemoirs.length) {
      this.showToast('未找到选中的记录', 2000);
      return;
    }
    const name = this.currentUser || '回忆录';
    const lines = [
      '========================================',
      '  ' + name + ' 的回忆录（导出 ' + selectedMemoirs.length + ' 篇）',
      '========================================',
      ''
    ];
    selectedMemoirs.forEach((m, index) => {
      const d = new Date(m.date);
      const ds = d.getFullYear() + '年' + (d.getMonth()+1) + '月' + d.getDate() + '日';
      lines.push('【第 ' + (index + 1) + ' 篇】' + m.title);
      lines.push('日期：' + ds);
      lines.push('字数：' + m.wordCount);
      lines.push('----------------------------------------');
      lines.push('');
      lines.push(m.content);
      lines.push('');
      if (m.rawTranscript && m.rawTranscript.trim()) {
        lines.push('--- 原始口述记录 ---');
        lines.push(m.rawTranscript);
        lines.push('');
      }
      lines.push('========================================');
      lines.push('');
    });
    lines.push('—— ' + name + ' 的回忆录 · 自动生成');

    const content = lines.join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name + '_导出' + selectedMemoirs.length + '篇.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.showToast('📥 已导出 ' + selectedMemoirs.length + ' 篇记录', 2000);
  },

  // ========== Settings ==========

  openSettings() {
    document.getElementById('api-endpoint').value = API.endpoint;
    document.getElementById('api-key').value = API.key;
    document.getElementById('api-model').value = API.model;
    document.getElementById('user-name').value = this.currentUser || '';
    document.getElementById('settings-modal').classList.remove('hidden');
  },

  closeSettings() {
    document.getElementById('settings-modal').classList.add('hidden');
  },

  async saveSettings() {
    const opts = {
      endpoint: document.getElementById('api-endpoint').value.trim() || API.endpoint,
      key: document.getElementById('api-key').value.trim(),
      model: document.getElementById('api-model').value.trim() || API.model,
      userName: this.currentUser || ''
    };
    const statusEl = document.getElementById('settings-status');
    if (!opts.key) {
      statusEl.textContent = '请填写 API Key';
      statusEl.className = 'form-status error';
      return;
    }
    await API.saveSettings(opts);
    statusEl.textContent = '✅ 设置已保存';
    statusEl.className = 'form-status';
    setTimeout(() => this.closeSettings(), 1200);
  },

  deleteCurrentProfile() {
    if (!this.currentUser) {
      this.showToast('当前没有登录账号', 2000);
      return;
    }
    const confirmed = confirm('确定要删除账号「' + this.currentUser + '」吗？\n该账号下的所有记录将被永久删除，无法恢复。');
    if (!confirmed) return;

    Storage.deleteProfile(this.currentUser);
    this.showToast('🗑️ 账号「' + this.currentUser + '」已删除', 2000);
    this.closeSettings();
    this.currentUser = null;
    this.currentMode = null;
    this.selectedProfile = null;
    this.state.memoirs = [];
    this.state.organizedResult = '';
    this.state.organizedMemoir = '';
    this.state.currentTranscript = '';
    this.state.currentQuestions = [];
    this.state.sessionActive = false;
    this.state.currentSessionId = null;
    document.getElementById('session-title').textContent = '回忆片段';
    document.getElementById('user-name-display').textContent = '';
    document.getElementById('memoir-content').textContent = '';
    document.getElementById('organize-result-content').innerHTML = '<p class="hint-text">整理完成后，这里会显示您的完整回忆录……</p>';
    document.getElementById('organize-result-status').textContent = '等待整理';
    document.getElementById('organize-result-status').className = 'status-badge';
    document.getElementById('organize-pending-count').textContent = '0 条';
    document.getElementById('organize-last-time').textContent = '尚未整理';
    this.renderProfiles();
    this.backToProfiles();
    this.navigateTo('page-login');
  },

  // ========== History ==========

  renderHistory() {
    const listEl = document.getElementById('history-list');
    const memoirs = Storage.getMemoirs(this.currentUser);
    if (!memoirs.length) {
      listEl.innerHTML = '<p class="hint-text">还没有保存的回忆，开始您的第一段吧！</p>';
      return;
    }
    listEl.innerHTML = memoirs.map(m => {
      const d = new Date(m.date);
      const ds = d.getFullYear() + '年' + (d.getMonth()+1) + '月' + d.getDate() + '日';
      const preview = m.content.length > 120 ? m.content.slice(0, 120) + '……' : m.content;
      const hasRaw = m.rawTranscript && m.rawTranscript.trim();
      const rawHtml = this.escapeHtml(m.rawTranscript || '');
      return '<div class="history-item" data-id="' + m.id + '">'
        + '<div class="history-item-header">'
        + '<input type="checkbox" class="history-checkbox" data-id="' + m.id + '">'
        + '<div class="history-item-title">' + m.title + '</div>'
        + '</div>'
        + '<div class="history-item-preview">' + preview + '</div>'
        + (hasRaw
          ? '<details class="history-raw"><summary class="history-raw-label">📄 查看原始口述记录</summary>'
            + '<div class="history-raw-text">' + rawHtml + '</div></details>'
          : '')
        + '<div class="history-item-date">' + ds + ' · ' + m.wordCount + ' 字</div>'
        + '</div>';
    }).join('');
  },

  escapeHtml(text) {
    const d = document.createElement('div');
    d.textContent = text;
    return d.innerHTML;
  },

  // ========== Organize ==========

  renderOrganizePage() {
    const lastTime = Storage.getLastOrganizeTime(this.currentUser);
    const organizedIds = Storage.getOrganizedIds(this.currentUser);
    const allMemoirs = Storage.getMemoirs(this.currentUser);
    const pendingCount = allMemoirs.filter(m => !organizedIds.includes(m.id)).length;
    const organizedMemoir = Storage.getOrganizedMemoir(this.currentUser);

    document.getElementById('organize-last-time').textContent =
      lastTime ? new Date(lastTime).toLocaleString('zh-CN') : '尚未整理';
    document.getElementById('organize-pending-count').textContent = pendingCount + ' 条';

    if (organizedMemoir && organizedMemoir.trim()) {
      document.getElementById('organize-result-content').innerHTML =
        organizedMemoir.split('\n').filter(l => l.trim()).map(l => '<p>' + l + '</p>').join('');
      document.getElementById('organize-result-status').textContent = '已整理';
      document.getElementById('organize-result-status').className = 'status-badge done';
    } else {
      document.getElementById('organize-result-content').innerHTML =
        '<p class="hint-text">整理完成后，这里会显示您的完整回忆录……</p>';
      document.getElementById('organize-result-status').textContent = '等待整理';
      document.getElementById('organize-result-status').className = 'status-badge';
    }
  },

  async startOrganize() {
    if (this.state.organizing) return;
    const allMemoirs = Storage.getMemoirs(this.currentUser);
    if (!allMemoirs.length) {
      this.showToast('还没有保存的回忆', 2000);
      return;
    }

    const organizedIds = Storage.getOrganizedIds(this.currentUser);
    const pendingMemoirs = allMemoirs.filter(m => !organizedIds.includes(m.id));
    const existingMemoir = Storage.getOrganizedMemoir(this.currentUser);

    if (!pendingMemoirs.length && existingMemoir && existingMemoir.trim()) {
      this.showToast('所有记录已整理完毕', 2000);
      return;
    }

    this.state.organizing = true;
    const statusEl = document.getElementById('organize-result-status');
    const statusDot = document.getElementById('organize-status-dot');
    const statusText = document.getElementById('organize-status-text');
    const statusArea = document.getElementById('organize-status');

    statusArea.classList.remove('hidden');
    statusEl.textContent = '整理中...';
    statusEl.className = 'status-badge working';
    statusDot.className = 'status-dot recording';
    statusText.textContent = '正在整理内容……';

    try {
      const memoirsToOrganize = existingMemoir && existingMemoir.trim() ? pendingMemoirs : allMemoirs;
      const result = await API.organizeMultipleMemoirs(
        memoirsToOrganize,
        API.userName,
        this.currentMode,
        existingMemoir && existingMemoir.trim() ? existingMemoir : ''
      );

      this.state.organizedResult = result;
      Storage.saveOrganizedMemoir(
        this.currentUser,
        result,
        allMemoirs.map(m => m.id)
      );

      document.getElementById('organize-result-content').innerHTML =
        result.split('\n').filter(l => l.trim()).map(l => '<p>' + l + '</p>').join('');
      statusEl.textContent = '已整理';
      statusEl.className = 'status-badge done';
      statusDot.className = 'status-dot idle';
      statusText.textContent = '整理完成';

      this.renderOrganizePage();
      this.showToast('✅ 回忆录已整理完成', 2000);
    } catch (e) {
      statusEl.textContent = '整理失败';
      statusEl.className = 'status-badge';
      statusText.textContent = '整理失败，可重试';
      this.showToast('整理失败：' + e.message, 3000);
    }
    this.state.organizing = false;
  },

  async copyOrganizedMemoir() {
    const content = Storage.getOrganizedMemoir(this.currentUser);
    if (!content.trim()) {
      this.showToast('还没有整理好的内容', 2000);
      return;
    }
    try {
      await navigator.clipboard.writeText(content);
      this.showToast('📋 已复制到剪贴板', 2000);
    } catch { this.showToast('复制失败', 2000); }
  },

  toggleOrganizedSpeech() {
    const content = Storage.getOrganizedMemoir(this.currentUser);
    if (!content.trim()) {
      this.showToast('还没有整理好的内容', 2000);
      return;
    }
    this.toggleSpeech(content, 'btn-read-organized');
  },

  exportOrganizedMemoir() {
    const content = Storage.getOrganizedMemoir(this.currentUser);
    if (!content.trim()) {
      this.showToast('还没有整理好的内容', 2000);
      return;
    }
    const name = this.currentUser || '回忆录';
    const modeLabel = this.currentMode === 'family' ? '回忆（讲述亲人经历）' : '自述（讲述自己经历）';
    const now = new Date();
    const dateStr = now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() + '日';
    const lines = [
      '========================================',
      '  ' + name + ' 的回忆录',
      '  记录方式：' + modeLabel,
      '  整理日期：' + dateStr,
      '========================================',
      '',
      content,
      '',
      '—— ' + name + ' 的回忆录 · 自动整理导出'
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name + '_整理后的回忆录.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.showToast('📥 已导出整理后的回忆录', 2000);
  },

  // ========== Toast ==========

  showToast(msg, duration) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.add('hidden'), duration || 2000);
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
