// Chatbot interface handling
const Chatbot = {
  currentStep: 0,
  standupData: {
    yesterday: '',
    today: '',
    blocker_type: 'none',
    blocker_description: ''
  },
  questions: [
    {
      question: "What did you do yesterday?",
      field: 'yesterday',
      placeholder: 'Describe your tasks from yesterday...'
    },
    {
      question: "What is your plan for today?",
      field: 'today',
      placeholder: 'What are you planning to work on today?'
    },
    {
      question: "Do you have any blockers? If yes, what type?",
      field: 'blocker_type',
      placeholder: 'Select blocker type or type "none"'
    }
  ],

  // Initialize chatbot
  init() {
    this.bindEvents();
    // Start the chatbot conversation automatically
    this.resetChatbot();
  },

  // Get today's date for standup
  getTodayDate() {
    const today = new Date();
    const formatDate = (d) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };
    return formatDate(today);
  },

  // Bind event listeners
  bindEvents() {
    const chatInput = document.getElementById('chat-input');
    const sendBtn = document.getElementById('send-btn');
    const micBtn = document.getElementById('mic-btn');
    const submitBtn = document.getElementById('submit-standup');
    const blockerType = document.getElementById('blocker-type');

    // Send button click
    sendBtn.addEventListener('click', () => this.handleUserInput());

    // Enter key in input
    chatInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.handleUserInput();
      }
    });
    // Mic button click
    micBtn.addEventListener('click', () => {
      Speech.toggle(
        (transcript) => {
          chatInput.value = transcript;
          this.handleUserInput();
        },
        () => {
          console.log('Speech recognition ended');
        }
      );
    });

    // Submit standup button
    submitBtn.addEventListener('click', () => this.submitStandup());

    // Blocker type change
    blockerType.addEventListener('change', (e) => {
      const descGroup = document.getElementById('blocker-description-group');
      if (e.target.value !== 'none') {
        descGroup.classList.remove('hidden');
      } else {
        descGroup.classList.add('hidden');
        document.getElementById('blocker-description').value = '';
      }
    });

    // Date change - only if dateInput exists (for admin/manager panels)
    const dateInput = document.getElementById('standup-date');
    if (dateInput) {
      dateInput.addEventListener('change', () => {
        // Small delay to ensure value is set
        setTimeout(() => {
          this.loadExistingStandup();
        }, 100);
      });
      
      // Also handle input event for immediate response
      dateInput.addEventListener('input', () => {
        if (dateInput.value) {
          this.loadExistingStandup();
        }
      });
    }
  },

  // Load existing standup for selected date
  async loadExistingStandup() {
    const dateInput = document.getElementById('standup-date');
    const date = dateInput ? dateInput.value : this.getTodayDate();
    if (!date) return;

    try {
      const response = await fetch(`/api/standup/${date}`, {
        headers: Auth.getAuthHeader()
      });

      const standup = await response.json();

      if (standup) {
        // Show existing data in form
        document.getElementById('yesterday').value = standup.yesterday || '';
        document.getElementById('today').value = standup.today || '';
        document.getElementById('blocker-type').value = standup.blocker_type || 'none';
        
        const descGroup = document.getElementById('blocker-description-group');
        if (standup.blocker_type && standup.blocker_type !== 'none') {
          descGroup.classList.remove('hidden');
          document.getElementById('blocker-description').value = standup.blocker_description || '';
        } else {
          descGroup.classList.add('hidden');
        }

        // Show chatbot with existing data
        this.enableChatbot();
        this.addMessage('bot', `I found your standup for ${date}. You can review and edit it below, or submit again if needed.`);
        document.getElementById('standup-form').classList.remove('hidden');
      } else {
        // Start fresh chatbot
        this.resetChatbot();
      }
    } catch (error) {
      console.error('Error loading standup:', error);
      this.resetChatbot();
    }
  },

  // Reset chatbot to initial state
  async resetChatbot() {
    this.currentStep = 0;
    this.standupData = {
      yesterday: '',
      today: '',
      blocker_type: 'none',
      blocker_description: ''
    };

    const chatMessages = document.getElementById('chat-messages');
    chatMessages.innerHTML = `
      <div class="message bot-message">
        <div class="message-content">
          <p>Hello! 👋 I'm your Daily Scrum Assistant.</p>
          <p>Let me ask you a few questions about your work.</p>
        </div>
      </div>
    `;

    this.enableChatbot();
    document.getElementById('standup-form').classList.add('hidden');
    
    // Check if there's already a standup for today
    const todayDate = this.getTodayDate();
    try {
      const response = await fetch(`/api/standup/${todayDate}`, {
        headers: Auth.getAuthHeader()
      });
      const standup = await response.json();
      
      if (standup) {
        // Show existing standup data
        this.standupData = {
          yesterday: standup.yesterday || '',
          today: standup.today || '',
          blocker_type: standup.blocker_type || 'none',
          blocker_description: standup.blocker_description || ''
        };
        this.showStandupForm();
        this.addMessage('bot', `I found your standup for today (${todayDate}). You can review and edit it below, or submit again if needed.`);
      } else {
        // Start fresh conversation
        this.askQuestion();
      }
    } catch (error) {
      console.error('Error checking existing standup:', error);
      this.askQuestion();
    }
  },

  // Enable chatbot input
  enableChatbot() {
    const chatInput = document.getElementById('chat-input');
    const sendBtn = document.getElementById('send-btn');
    const micBtn = document.getElementById('mic-btn');

    chatInput.disabled = false;
    sendBtn.disabled = false;
    micBtn.disabled = !Speech.isSupported();
  },

  // Ask current question
  askQuestion() {
    if (this.currentStep < this.questions.length) {
      const question = this.questions[this.currentStep];
      this.addMessage('bot', question.question);
      
      const chatInput = document.getElementById('chat-input');
      chatInput.placeholder = question.placeholder;
      chatInput.value = '';
      chatInput.focus();
    } else {
      // All questions answered, show form
      this.showStandupForm();
    }
  },

  // Handle user input
  handleUserInput() {
    const chatInput = document.getElementById('chat-input');
    const userInput = chatInput.value.trim();

    if (!userInput) return;

    // Add user message to chat
    this.addMessage('user', userInput);

    // Process based on current step
    this.processAnswer(userInput);
  },

  // Process user's answer
  processAnswer(answer) {
    const currentQuestion = this.questions[this.currentStep];

    if (currentQuestion.field === 'blocker_type') {
      // Special handling for blocker type
      const lowerAnswer = answer.toLowerCase();
      if (lowerAnswer.includes('none') || lowerAnswer.includes('no')) {
        this.standupData.blocker_type = 'none';
      } else if (lowerAnswer.includes('technical') || lowerAnswer.includes('tech')) {
        this.standupData.blocker_type = 'technical';
      } else if (lowerAnswer.includes('manager') || lowerAnswer.includes('management')) {
        this.standupData.blocker_type = 'managerial';
      } else {
        this.standupData.blocker_type = 'general';
      }
    } else {
      this.standupData[currentQuestion.field] = answer;
    }

    this.currentStep++;
    
    setTimeout(() => {
      this.askQuestion();
    }, 500);
  },

  // Show standup form with collected data
  showStandupForm() {
    document.getElementById('yesterday').value = this.standupData.yesterday;
    document.getElementById('today').value = this.standupData.today;
    document.getElementById('blocker-type').value = this.standupData.blocker_type;

    const descGroup = document.getElementById('blocker-description-group');
    if (this.standupData.blocker_type !== 'none') {
      descGroup.classList.remove('hidden');
    } else {
      descGroup.classList.add('hidden');
    }

    const standupForm = document.getElementById('standup-form');
    standupForm.classList.remove('hidden');

    // Scroll to form
    standupForm.scrollIntoView({ behavior: 'smooth' });

    this.addMessage('bot', "Thank you! Please review your responses in the form below and click Submit when ready.");
  },

  // Submit standup
  async submitStandup() {
    const date = this.getTodayDate(); // Use today's date automatically
    const yesterday = document.getElementById('yesterday').value.trim();
    const today = document.getElementById('today').value.trim();
    const blocker_type = document.getElementById('blocker-type').value;
    const blocker_description = document.getElementById('blocker-description').value.trim();

    if (!yesterday || !today) {
      alert('Please fill in all required fields');
      return;
    }

    try {
      const response = await fetch('/api/standup/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...Auth.getAuthHeader()
        },
        body: JSON.stringify({
          date,
          yesterday,
          today,
          blocker_type,
          blocker_description
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to submit standup');
      }

      alert('Standup submitted successfully! 🎉');
      this.loadHistory();
    } catch (error) {
      alert(error.message);
    }
  },

  // Add message to chat
  addMessage(type, text) {
    const chatMessages = document.getElementById('chat-messages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}-message`;
    messageDiv.innerHTML = `<div class="message-content"><p>${text}</p></div>`;
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  },

  // Load standup history
  async loadHistory() {
    try {
      const response = await fetch('/api/standup/', {
        headers: Auth.getAuthHeader()
      });

      const standups = await response.json();
      const tbody = document.getElementById('history-tbody');
      tbody.innerHTML = '';

      standups.forEach(standup => {
        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${standup.date}</td>
          <td>${standup.yesterday}</td>
          <td>${standup.today}</td>
          <td>${standup.blocker_type !== 'none' ? standup.blocker_type + ': ' + standup.blocker_description : 'None'}</td>
          <td>
            <button class="btn btn-small btn-secondary" onclick="Chatbot.editStandup('${standup.date}')">Edit</button>
          </td>
        `;
        tbody.appendChild(row);
      });
    } catch (error) {
      console.error('Error loading history:', error);
    }
  },

  // Edit standup for a date
  async editStandup(date) {
    const dateInput = document.getElementById('standup-date');
    if (dateInput) {
      dateInput.value = date;
    }
    document.getElementById('nav-chatbot').click();
    await this.loadExistingStandup();
  }
};

// Export for use in other files
window.Chatbot = Chatbot;

