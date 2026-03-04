// Admin Dashboard functionality
const Admin = {
  // Initialize admin panel
  init() {
    this.bindEvents();
    this.loadHierarchy();
    this.loadManagersForDropdown();
    this.loadAllEmployees();
  },

  // Bind event listeners
  bindEvents() {
    // Load dashboard button
    const loadDashboardBtn = document.getElementById('load-dashboard');
    if (loadDashboardBtn) {
      loadDashboardBtn.addEventListener('click', () => this.loadDashboard());
    }

    // Add manager form
    const addMgrForm = document.getElementById('add-manager-form');
    if (addMgrForm) {
      addMgrForm.addEventListener('submit', (e) => this.addManager(e));
    }

    // Add employee form (admin)
    const addEmpAdminForm = document.getElementById('add-employee-admin-form');
    if (addEmpAdminForm) {
      addEmpAdminForm.addEventListener('submit', (e) => this.addEmployeeAsAdmin(e));
    }

    // Event delegation for dynamic buttons and selects
    document.addEventListener('click', (e) => {
      // View standup buttons
      if (e.target.id && e.target.id.startsWith('view-btn-')) {
        const userId = e.target.dataset.userId;
        const date = e.target.dataset.date;
        this.viewStandup(userId, date);
      }
      // Delete employee buttons
      if (e.target.classList.contains('btn-delete-employee')) {
        const employeeId = e.target.dataset.employeeId;
        this.deleteEmployee(employeeId);
      }
    });

    // Event delegation for manager select change
    document.addEventListener('change', (e) => {
      if (e.target.classList.contains('manager-select')) {
        const employeeId = e.target.dataset.employeeId;
        const managerId = e.target.value;
        this.updateEmployeeManager(employeeId, managerId);
      }
    });

    // Set default date for dashboard (today by default but allow past dates)
    const dateFilter = document.getElementById('admin-date-filter');
    if (dateFilter) {
      const today = new Date().toISOString().split('T')[0];
      dateFilter.value = today;
      // Allow selecting past dates for viewing historical data
      // Automatically load dashboard on init
      setTimeout(() => this.loadDashboard(), 100);
    }
  },

  // Load managers into dropdown
  async loadManagersForDropdown() {
    try {
      const response = await fetch('/api/auth/managers', {
        headers: Auth.getAuthHeader()
      });
      const managers = await response.json();

      const select = document.getElementById('emp-admin-manager');
      if (select) {
        // Keep the first option
        select.innerHTML = '<option value="">Select Manager</option>';
        managers.forEach(mgr => {
          const option = document.createElement('option');
          option.value = mgr.id;
          option.textContent = `${mgr.full_name} (${mgr.username})`;
          select.appendChild(option);
        });
      }
    } catch (error) {
      console.error('Error loading managers:', error);
    }
  },

  // Add employee as admin (with manager assignment)
  async addEmployeeAsAdmin(e) {
    e.preventDefault();

    const username = document.getElementById('emp-admin-username').value.trim();
    const password = document.getElementById('emp-admin-password').value;
    const fullname = document.getElementById('emp-admin-fullname').value.trim();
    const managerId = document.getElementById('emp-admin-manager').value;

    if (!username || !password) {
      alert('Username and password are required');
      return;
    }

    if (!managerId) {
      alert('Please select a manager');
      return;
    }

    try {
      const response = await fetch('/api/admin/employees', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...Auth.getAuthHeader()
        },
        body: JSON.stringify({ 
          username, 
          password, 
          full_name: fullname,
          manager_id: parseInt(managerId)
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to add employee');
      }

      alert('Employee added successfully!');
      document.getElementById('add-employee-admin-form').reset();
      this.loadAllEmployees();
      this.loadHierarchy();
      this.loadDashboard();
    } catch (error) {
      alert(error.message);
    }
  },

  // Load all employees with manager info
  async loadAllEmployees() {
    try {
      const response = await fetch('/api/admin/users', {
        headers: Auth.getAuthHeader()
      });
      const users = await response.json();

      // Filter only employees
      const employees = users.filter(u => u.role === 'employee');
      const managers = users.filter(u => u.role === 'manager');

      const tbody = document.getElementById('all-employees-tbody');
      if (tbody) {
        tbody.innerHTML = '';

        if (employees.length === 0) {
          tbody.innerHTML = '<tr><td colspan="4">No employees found</td></tr>';
          return;
        }

        employees.forEach(emp => {
          const manager = managers.find(m => m.id === emp.manager_id);
          const row = document.createElement('tr');
          row.innerHTML = `
            <td>${emp.username}</td>
            <td>${emp.full_name || emp.username}</td>
            <td>
              <select class="manager-select" data-employee-id="${emp.id}" style="padding: 5px; border-radius: 4px;">
                <option value="">-- Select Manager --</option>
                ${managers.map(m => `<option value="${m.id}" ${emp.manager_id === m.id ? 'selected' : ''}>${m.full_name}</option>`).join('')}
              </select>
            </td>
            <td>
              <button class="btn btn-small btn-danger btn-delete-employee" data-employee-id="${emp.id}">Delete</button>
            </td>
          `;
          tbody.appendChild(row);
        });
      }
    } catch (error) {
      console.error('Error loading employees:', error);
    }
  },

  // Update employee manager assignment
  async updateEmployeeManager(employeeId, managerId) {
    try {
      const response = await fetch(`/api/admin/employees/${employeeId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...Auth.getAuthHeader()
        },
        body: JSON.stringify({ manager_id: managerId ? parseInt(managerId) : null })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update employee');
      }

      this.loadAllEmployees();
      this.loadHierarchy();
      this.loadDashboard();
    } catch (error) {
      alert(error.message);
      this.loadAllEmployees(); // Refresh to reset select
    }
  },

  // Delete employee
  async deleteEmployee(id) {
    if (!confirm('Are you sure you want to delete this employee?')) {
      return;
    }

    try {
      const response = await fetch(`/api/admin/employees/${id}`, {
        method: 'DELETE',
        headers: Auth.getAuthHeader()
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete employee');
      }

      alert('Employee deleted successfully!');
      this.loadAllEmployees();
      this.loadHierarchy();
      this.loadDashboard();
    } catch (error) {
      alert(error.message);
    }
  },

  // Load admin dashboard data
  async loadDashboard() {
    const date = document.getElementById('admin-date-filter').value;
    console.log('Loading dashboard for date:', date);
    if (!date) {
      alert('Please select a date');
      return;
    }

    try {
      const response = await fetch(`/api/admin/dashboard/${date}`, {
        headers: Auth.getAuthHeader()
      });

      const data = await response.json();
      console.log('Dashboard data:', data);
      
      // Update stats - exclude employees on leave
      const totalEmployees = data.length;
      const onLeave = data.filter(d => d.on_leave === 1).length;
      const submitted = data.filter(d => d.has_submitted === 1).length;
      const pending = totalEmployees - submitted - onLeave;

      document.getElementById('total-employees').textContent = totalEmployees;
      document.getElementById('submitted-count').textContent = submitted;
      document.getElementById('pending-count').textContent = pending;

      // Populate table
      const tbody = document.getElementById('dashboard-tbody');
      tbody.innerHTML = '';

      // Log which employees have submitted
      const submittedEmployees = data.filter(d => d.has_submitted === 1);
      console.log('Employees with submitted standups:', submittedEmployees);

      data.forEach(emp => {
        const row = document.createElement('tr');
        
        // Determine status
        let statusHtml = '';
        if (emp.on_leave === 1) {
          row.className = 'on-leave';
          statusHtml = '<span style="color: orange;">☀️ On Leave</span>';
        } else if (emp.has_submitted === 1) {
          row.className = 'submitted';
          statusHtml = '<span style="color: green;">✓ Submitted</span>';
        } else {
          row.className = 'not-submitted';
          statusHtml = '<span style="color: red;">✗ Not Submitted</span>';
        }

        row.innerHTML = `
          <td>${emp.full_name} <br><small>(${emp.username})</small></td>
          <td>${emp.manager_name || 'Not Assigned'}</td>
          <td>${statusHtml}</td>
          <td>

            ${emp.has_submitted === 1 
              ? `<button class="btn btn-small btn-secondary" id="view-btn-${emp.id}" data-user-id="${emp.id}" data-date="${date}">View</button>`
              : emp.on_leave === 1
                ? '<span style="color: orange;">-</span>'
                : '-'}
          </td>
        `;
        tbody.appendChild(row);
      });

      // Load blockers after loading dashboard
      await this.loadBlockers(date);
    } catch (error) {
      console.error('Error loading dashboard:', error);
    }
  },

  // Load blockers (technical and managerial) for a specific date
  async loadBlockers(date) {
    try {
      const response = await fetch(`/api/admin/blockers/${date}`, {
        headers: Auth.getAuthHeader()
      });

      const blockers = await response.json();

      // Separate technical and managerial blockers
      const technicalBlockers = blockers.filter(b => b.blocker_type === 'technical');
      const managerialBlockers = blockers.filter(b => b.blocker_type === 'managerial');

      // Populate technical blockers table
      const technicalTbody = document.getElementById('technical-blockers-tbody');
      const noTechnical = document.getElementById('no-technical-blockers');
      technicalTbody.innerHTML = '';

      if (technicalBlockers.length === 0) {
        noTechnical.classList.remove('hidden');
      } else {
        noTechnical.classList.add('hidden');
        technicalBlockers.forEach(blocker => {
          const row = document.createElement('tr');
          row.innerHTML = `
            <td>${blocker.full_name} <br><small>(${blocker.username})</small></td>
            <td>${blocker.manager_name || 'Not Assigned'}</td>
            <td>${blocker.blocker_description || 'No description'}</td>
            <td>${blocker.date}</td>
          `;
          technicalTbody.appendChild(row);
        });
      }

      // Populate managerial blockers table
      const managerialTbody = document.getElementById('managerial-blockers-tbody');
      const noManagerial = document.getElementById('no-managerial-blockers');
      managerialTbody.innerHTML = '';

      if (managerialBlockers.length === 0) {
        noManagerial.classList.remove('hidden');
      } else {
        noManagerial.classList.add('hidden');
        managerialBlockers.forEach(blocker => {
          const row = document.createElement('tr');
          row.innerHTML = `
            <td>${blocker.full_name} <br><small>(${blocker.username})</small></td>
            <td>${blocker.manager_name || 'Not Assigned'}</td>
            <td>${blocker.blocker_description || 'No description'}</td>
            <td>${blocker.date}</td>
          `;
          managerialTbody.appendChild(row);
        });
      }
    } catch (error) {
      console.error('Error loading blockers:', error);
    }
  },

  // View standup details
  async viewStandup(userId, date) {
    try {
      console.log('Viewing standup for user:', userId, 'on date:', date);
      const response = await fetch(`/api/standup/user/${userId}/${date}`, {
        headers: Auth.getAuthHeader()
      });

      const standup = await response.json();
      console.log('Standup data:', standup);

      if (standup && standup.id) {
        alert(`
Date: ${standup.date}

Yesterday: ${standup.yesterday}

Today: ${standup.today}

Blocker: ${standup.blocker_type !== 'none' ? standup.blocker_type + ': ' + standup.blocker_description : 'None'}
        `);
      } else {
        alert('No standup found for this employee on the selected date.');
      }
    } catch (error) {
      console.error('Error viewing standup:', error);
      alert('Error loading standup: ' + error.message);
    }
  },

  // Add new manager
  async addManager(e) {
    e.preventDefault();

    const username = document.getElementById('mgr-username').value.trim();
    const password = document.getElementById('mgr-password').value;
    const fullname = document.getElementById('mgr-fullname').value.trim();

    if (!username || !password) {
      alert('Username and password are required');
      return;
    }

    try {
      const response = await fetch('/api/admin/managers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...Auth.getAuthHeader()
        },
        body: JSON.stringify({ username, password, full_name: fullname })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to add manager');
      }

      alert('Manager added successfully!');
      document.getElementById('add-manager-form').reset();
      this.loadHierarchy();
      this.loadManagersForDropdown();
      this.loadAllEmployees();
    } catch (error) {
      alert(error.message);
    }
  },

  // Load organization hierarchy
  async loadHierarchy() {
    try {
      const response = await fetch('/api/admin/hierarchy', {
        headers: Auth.getAuthHeader()
      });

      const data = await response.json();
      const container = document.getElementById('hierarchy-tree');
      container.innerHTML = '';

      // Display managers with their employees
      data.managers.forEach(manager => {
        const managerDiv = document.createElement('div');
        managerDiv.className = 'manager-group';
        
        let employeesHtml = '';
        if (manager.employees.length > 0) {
          employeesHtml = '<div class="employee-list">' + 
            manager.employees.map(emp => `<div class="employee-item">👤 ${emp.full_name} (${emp.username})</div>`).join('') +
            '</div>';
        } else {
          employeesHtml = '<div class="employee-list"><div class="employee-item" style="color: #999;">No employees</div></div>';
        }

        managerDiv.innerHTML = `
          <div class="manager-name">👔 ${manager.full_name} (${manager.username})</div>
          ${employeesHtml}
        `;
        container.appendChild(managerDiv);
      });

      // Display unassigned employees
      if (data.unassigned && data.unassigned.length > 0) {
        const unassignedDiv = document.createElement('div');
        unassignedDiv.className = 'manager-group';
        unassignedDiv.innerHTML = `
          <div class="manager-name" style="background: #ffe6e6;">⚠️ Unassigned Employees</div>
          <div class="employee-list">
            ${data.unassigned.map(emp => `<div class="employee-item">👤 ${emp.full_name} (${emp.username})</div>`).join('')}
          </div>
        `;
        container.appendChild(unassignedDiv);
      }
    } catch (error) {
      console.error('Error loading hierarchy:', error);
    }
  }
};

// Export for use in other files
window.Admin = Admin;

