
const Speech = {
  recognition: null,
  isListening: false,
  onResult: null,
  onStateChange: null,
  isSpeaking: false,
  isPaused: false,
  currentText: '',
  currentUtterance: null,
  finalTranscript: '',

  // Android WebView 核心修复：每次录音创建全新实例，用完销毁，绝不复用
  _destroyRecognition() {
    clearTimeout(this._restartTimer);
    this._restartTimer = null;
    if (this.recognition) {
      try { this.recognition.abort(); } catch (e) { /* ignore */ }
      this.recognition.onresult = null;
      this.recognition.onerror = null;
      this.recognition.onend = null;
      this.recognition = null;
    }
  },

  _createRecognition() {
    this._destroyRecognition();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return false;
    this.recognition = new SR();
    this.recognition.lang = 'zh-CN';
    // Android 上用 continuous=false 更可靠，手动在 onend 重建
    this.recognition.continuous = false;
    this.recognition.interimResults = true;
    this.recognition.maxAlternatives = 1;

    this.recognition.onresult = (event) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const text = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += text;
          this.finalTranscript += text;
        } else {
          interim += text;
        }
      }
      if (this.onResult) this.onResult({ final, interim, full: this.finalTranscript });
    };

    this.recognition.onerror = (event) => {
      console.warn('Speech error:', event.error);
      if (event.error === 'no-speech') {
        // 用户没有说话，Android 上不重建，等待用户手动重新开始
        this.isListening = false;
        if (this.onStateChange) this.onStateChange('idle');
        return;
      }
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        this.isListening = false;
        this._destroyRecognition();
        if (this.onStateChange) this.onStateChange('error', event.error);
        return;
      }
      // 其他可恢复错误：aborted / audio-capture / network / bad-grammar
      if (this.isListening) {
        // 重建实例后延迟重启
        this._createRecognition();
        clearTimeout(this._restartTimer);
        this._restartTimer = setTimeout(() => {
          if (this.isListening && this.recognition) {
            try { this.recognition.start(); } catch (e) {
              console.warn('Speech restart after error failed:', e.message);
              this.isListening = false;
              this._destroyRecognition();
              if (this.onStateChange) this.onStateChange('idle');
            }
          }
        }, 300);
      }
    };

    this.recognition.onend = () => {
      if (this.isListening) {
        // 重建实例再重启，避免 "already started"
        this._createRecognition();
        clearTimeout(this._restartTimer);
        this._restartTimer = setTimeout(() => {
          if (this.isListening && this.recognition) {
            try { this.recognition.start(); } catch (e) {
              console.warn('Speech restart failed:', e.message);
              this.isListening = false;
              this._destroyRecognition();
              if (this.onStateChange) this.onStateChange('idle');
            }
          }
        }, 300);
      } else {
        this._destroyRecognition();
        if (this.onStateChange) this.onStateChange('idle');
      }
    };

    return true;
  },

  start() {
    if (this.isListening) return;
    // 始终创建全新实例
    const ok = this._createRecognition();
    if (!ok) throw new Error('您的浏览器不支持语音识别，请使用 Chrome 或 Edge');
    this.isListening = true;
    this.finalTranscript = '';
    try {
      this.recognition.start();
      if (this.onStateChange) this.onStateChange('listening');
    } catch (e) {
      this.isListening = false;
      this._destroyRecognition();
      throw e;
    }
  },

  stop() {
    this.isListening = false;
    this._destroyRecognition();
    if (this.onStateChange) this.onStateChange('idle');
  },

  speak(text, callback) {
    if (!window.speechSynthesis) {
      if (callback) callback();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    utterance.rate = 0.9;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;
    this.currentUtterance = utterance;
    this.isSpeaking = true;
    this.isPaused = false;
    this.currentText = text;
    utterance.onend = () => {
      if (this.currentUtterance !== utterance) return;
      this.isSpeaking = false;
      this.isPaused = false;
      this.currentText = '';
      if (callback) callback();
    };
    utterance.onerror = () => {
      if (this.currentUtterance !== utterance) return;
      this.isSpeaking = false;
      this.isPaused = false;
      this.currentText = '';
      if (callback) callback();
    };
    window.speechSynthesis.speak(utterance);
  },

  pause() {
    if (window.speechSynthesis && this.isSpeaking && !this.isPaused) {
      window.speechSynthesis.pause();
      this.isPaused = true;
    }
  },

  resume() {
    if (window.speechSynthesis && this.isSpeaking && this.isPaused) {
      window.speechSynthesis.resume();
      this.isPaused = false;
    }
  },

  stopSpeaking() {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    this.isSpeaking = false;
    this.isPaused = false;
    this.currentText = '';
    this.currentUtterance = null;
  }
};
