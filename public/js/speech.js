// Speech Recognition handling
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

const Speech = {
  recognition: null,
  isListening: false,
  onResultCallback: null,
  onEndCallback: null,

  // Initialize speech recognition
  init() {
    if (!SpeechRecognition) {
      console.warn('Speech recognition not supported in this browser');
      return false;
    }

    this.recognition = new SpeechRecognition();
    this.recognition.continuous = false;
    this.recognition.interimResults = true;
    this.recognition.lang = 'en-US';

    this.recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map(result => result[0].transcript)
        .join('');

      if (event.results[0].isFinal && this.onResultCallback) {
        this.onResultCallback(transcript);
      }
    };

    this.recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      this.isListening = false;
      this.updateUI();
    };

    this.recognition.onend = () => {
      this.isListening = false;
      this.updateUI();
      if (this.onEndCallback) {
        this.onEndCallback();
      }
    };

    return true;
  },

  // Check if speech recognition is supported
  isSupported() {
    return !!SpeechRecognition;
  },

  // Start listening
  start(onResult, onEnd) {
    if (!this.recognition) {
      console.error('Speech recognition not initialized');
      return false;
    }

    this.onResultCallback = onResult;
    this.onEndCallback = onEnd;

    try {
      this.recognition.start();
      this.isListening = true;
      this.updateUI();
      return true;
    } catch (error) {
      console.error('Error starting speech recognition:', error);
      return false;
    }
  },

  // Stop listening
  stop() {
    if (this.recognition && this.isListening) {
      this.recognition.stop();
      this.isListening = false;
      this.updateUI();
    }
  },

  // Toggle listening
  toggle(onResult, onEnd) {
    if (this.isListening) {
      this.stop();
    } else {
      this.start(onResult, onEnd);
    }
    return this.isListening;
  },

  // Update UI based on listening state
  updateUI() {
    const micBtn = document.getElementById('mic-btn');
    const speechStatus = document.getElementById('speech-status');

    if (micBtn) {
      if (this.isListening) {
        micBtn.classList.add('listening');
        micBtn.title = 'Click to stop';
      } else {
        micBtn.classList.remove('listening');
        micBtn.title = 'Click to speak';
      }
    }

    if (speechStatus) {
      if (this.isListening) {
        speechStatus.classList.remove('hidden');
      } else {
        speechStatus.classList.add('hidden');
      }
    }
  },

  // Speak text (Text-to-Speech)
  speak(text) {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.volume = 1;
      window.speechSynthesis.speak(utterance);
    }
  }
};

// Export for use in other files
window.Speech = Speech;

