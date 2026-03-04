// Authentication handling
const API_URL = '/api';

const Auth = {
  // Store token and user info
  setAuth(token, user) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  },

  // Get stored token
  getToken() {
    return localStorage.getItem('token');
  },

  // Get stored user
  getUser() {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
  },

  // Check if user is logged in
  isLoggedIn() {
    return !!this.getToken();
  },

  // Logout
  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/';
  },

  // Get auth header
  getAuthHeader() {
    const token = this.getToken();
    return token ? { 'Authorization': `Bearer ${token}` } : {};
  },

  // Login function
  async login(username, password) {
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Login failed');
      }

      this.setAuth(data.token, data.user);
      return { success: true, user: data.user };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // Verify token on load
  async verifyToken() {
    const token = this.getToken();
    if (!token) return null;

    try {
      const response = await fetch(`${API_URL}/auth/me`, {
        headers: this.getAuthHeader()
      });

      if (!response.ok) {
        this.logout();
        return null;
      }

      const user = await response.json();
      return user;
    } catch (error) {
      this.logout();
      return null;
    }
  },

  // Get all managers (for admin)
  async getManagers() {
    try {
      const response = await fetch(`${API_URL}/auth/managers`, {
        headers: this.getAuthHeader()
      });
      return await response.json();
    } catch (error) {
      console.error('Error fetching managers:', error);
      return [];
    }
  }
};

// Export for use in other files
window.Auth = Auth;

