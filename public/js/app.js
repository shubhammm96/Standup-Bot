// Main Application
const App = {
  // Current user
  currentUser: null,

  // Initialize application
  async init() {
    // Check if user is logged in
    this.currentUser = await Auth.verifyToken();
    
    if (this.currentUser) {
      this.showChatbotSection();
    } else {
      this.showLoginSection();
    }

    // Initialize speech recognition
    Speech.init();

    // Bind global events
    this.bindEvents();
  },

  // Bind global event listeners
  bindEvents() {
    // Login form submit
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await this.handleLogin();
      });
    }

    // Logout button
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => this.handleLogout());
    }

    // Navigation buttons
    document.getElementById('nav-chatbot')?.addEventListener('click', () => this.showPanel('chatbot'));
    document.getElementById('nav-leave')?.addEventListener('click', () => this.showPanel('leave'));
    document.getElementById('nav-manager')?.addEventListener('click', () => this.showPanel('manager'));
    document.getElementById('nav-admin')?.addEventListener('click', () => this.showPanel('admin'));
  },

  // Handle login
  async handleLogin() {
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const errorEl = document.getElementById('login-error');

    if (!username || !password) {
      errorEl.textContent = 'Please enter username and password';
      return;
    }

    const result = await Auth.login(username, password);

    if (result.success) {
      this.currentUser = result.user;
      this.showChatbotSection();
    } else {
      errorEl.textContent = result.error;
    }
  },

  // Handle logout
  handleLogout() {
    Auth.logout();
    this.currentUser = null;
    this.showLoginSection();
  },

  // Show login section
  showLoginSection() {
    document.getElementById('login-section').classList.remove('hidden');
    document.getElementById('chatbot-section').classList.add('hidden');
  },

  // Show chatbot section (main app)
  showChatbotSection() {
    document.getElementById('login-section').classList.add('hidden');
    document.getElementById('chatbot-section').classList.remove('hidden');

    // Update user info
    document.getElementById('user-name').textContent = this.currentUser.full_name || this.currentUser.username;
    const roleBadge = document.getElementById('user-role');
    roleBadge.textContent = this.currentUser.role.toUpperCase();
    roleBadge.className = 'badge ' + this.currentUser.role;

    // Show/hide nav buttons based on role
    const navChatbot = document.getElementById('nav-chatbot');
    const navLeave = document.getElementById('nav-leave');
    const navManager = document.getElementById('nav-manager');
    const navAdmin = document.getElementById('nav-admin');

    // Leave is visible to all users
    navLeave.classList.remove('hidden');

    // Chatbot is visible to employees and managers only (not admin)
    if (this.currentUser.role === 'admin') {
      navChatbot.classList.add('hidden');
    } else {
      navChatbot.classList.remove('hidden');
    }

    // Managers and admins can see manager panel
    if (this.currentUser.role === 'manager' || this.currentUser.role === 'admin') {
      navManager.classList.remove('hidden');
    } else {
      navManager.classList.add('hidden');
    }

    // Only admins can see admin panel
    if (this.currentUser.role === 'admin') {
      navAdmin.classList.remove('hidden');
    } else {
      navAdmin.classList.add('hidden');
    }

    // Initialize appropriate modules
    Chatbot.init();

    if (this.currentUser.role === 'manager') {
      Manager.init();
    }

    if (this.currentUser.role === 'admin') {
      Admin.init();
    }

    // Show appropriate panel based on role
    // Admin sees admin panel by default, others see chatbot
    if (this.currentUser.role === 'admin') {
      this.showPanel('admin');
    } else {
      this.showPanel('chatbot');
    }
  },

  // Show specific panel
  showPanel(panelName) {
    // Hide all panels
    document.getElementById('chatbot-panel').classList.add('hidden');
    document.getElementById('leave-panel').classList.add('hidden');
    document.getElementById('manager-panel').classList.add('hidden');
    document.getElementById('admin-panel').classList.add('hidden');

    // Remove active class from all nav buttons
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));

    // Show selected panel
    const panelMap = {
      'chatbot': { panel: 'chatbot-panel', nav: 'nav-chatbot' },
      'leave': { panel: 'leave-panel', nav: 'nav-leave' },
      'manager': { panel: 'manager-panel', nav: 'nav-manager' },
      'admin': { panel: 'admin-panel', nav: 'nav-admin' }
    };

    const selected = panelMap[panelName];
    if (selected) {
      document.getElementById(selected.panel).classList.remove('hidden');
      document.getElementById(selected.nav)?.classList.add('active');

      // Load data for the panel
      if (panelName === 'leave') {
        Leave.init();
      } else if (panelName === 'manager') {
        Manager.loadEmployees();
      } else if (panelName === 'admin') {
        Admin.loadDashboard();
      }
    }
  }
};

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});

