// Manager Panel functionality
const Manager = {
  // Initialize manager panel
  init() {
    this.bindEvents();
    this.loadEmployees();
  },

  // Bind event listeners
  bindEvents() {
    // Add employee form
    const addEmpForm = document.getElementById('add-employee-form');
    if (addEmpForm) {
      addEmpForm.addEventListener('submit', (e) => this.addEmployee(e));
    }

    // Load team standups button
    const loadTeamBtn = document.getElementById('load-team-standups');
    if (loadTeamBtn) {
      loadTeamBtn.addEventListener('click', () => this.loadTeamStandups());
    }

    // Event delegation for dynamic remove employee buttons
    document.addEventListener('click', (e) => {
      if (e.target.classList.contains('btn-remove-employee')) {
        const employeeId = e.target.dataset.employeeId;
        this.removeEmployee(employeeId);
      }
    });

    // Set default date for team standups (today by default but allow past dates)
    const dateFilter = document.getElementById('manager-date-filter');
    if (dateFilter) {
      const today = new Date().toISOString().split('T')[0];
      dateFilter.value = today;
      // Allow selecting past dates for viewing historical data
    }
  },

  // Load employees under this manager
  async loadEmployees() {
    try {
      const response = await fetch('/api/manager/employees', {
        headers: Auth.getAuthHeader()
      });

      const employees = await response.json();
      const tbody = document.getElementById('employees-tbody');
      tbody.innerHTML = '';

      employees.forEach(emp => {
        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${emp.username}</td>
          <td>${emp.full_name}</td>
          <td>
            <button class="btn btn-small btn-danger btn-remove-employee" data-employee-id="${emp.id}">Remove</button>
          </td>
        `;
        tbody.appendChild(row);
      });
    } catch (error) {
      console.error('Error loading employees:', error);
    }
  },

  // Add new employee
  async addEmployee(e) {
    e.preventDefault();

    const username = document.getElementById('emp-username').value.trim();
    const password = document.getElementById('emp-password').value;
    const fullname = document.getElementById('emp-fullname').value.trim();

    if (!username || !password) {
      alert('Username and password are required');
      return;
    }

    try {
      const response = await fetch('/api/manager/employees', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...Auth.getAuthHeader()
        },
        body: JSON.stringify({ username, password, full_name: fullname })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to add employee');
      }

      alert('Employee added successfully!');
      document.getElementById('add-employee-form').reset();
      this.loadEmployees();
    } catch (error) {
      alert(error.message);
    }
  },

  // Remove employee
  async removeEmployee(id) {
    if (!confirm('Are you sure you want to remove this employee? This will also delete all their standup data.')) {
      return;
    }

    try {
      const response = await fetch(`/api/manager/employees/${id}`, {
        method: 'DELETE',
        headers: Auth.getAuthHeader()
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to remove employee');
      }

      alert('Employee removed successfully!');
      this.loadEmployees();
    } catch (error) {
      alert(error.message);
    }
  },

  // Load team standups for a specific date
  async loadTeamStandups() {
    const date = document.getElementById('manager-date-filter').value;
    if (!date) {
      alert('Please select a date');
      return;
    }

    try {
      const response = await fetch(`/api/manager/standups/${date}`, {
        headers: Auth.getAuthHeader()
      });

      const standups = await response.json();
      const tbody = document.getElementById('team-standups-tbody');
      tbody.innerHTML = '';

      if (standups.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4">No standups submitted for this date</td></tr>';
        return;
      }

      standups.forEach(standup => {
        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${standup.full_name}</td>
          <td>${standup.yesterday}</td>
          <td>${standup.today}</td>
          <td>${standup.blocker_type !== 'none' ? standup.blocker_type + ': ' + standup.blocker_description : 'None'}</td>
        `;
        tbody.appendChild(row);
      });
    } catch (error) {
      console.error('Error loading team standups:', error);
    }
  }
};

// Export for use in other files
window.Manager = Manager;

