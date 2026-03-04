// Leave Management functionality
const Leave = {
  // Initialize leave panel
  init() {
    this.bindEvents();
  },

  // Bind event listeners
  bindEvents() {
    // Apply leave form
    const applyLeaveForm = document.getElementById('apply-leave-form');
    if (applyLeaveForm) {
      applyLeaveForm.addEventListener('submit', (e) => this.applyLeave(e));
    }
  },

  // Apply for leave
  async applyLeave(e) {
    e.preventDefault();

    const date = document.getElementById('leave-date').value;
    const leaveType = document.getElementById('leave-type').value;
    const reason = document.getElementById('leave-reason').value.trim();

    if (!date) {
      alert('Please select a date');
      return;
    }

    // Validate date is not in the past
    const today = new Date().toISOString().split('T')[0];
    if (date < today) {
      alert('Cannot apply leave for past dates');
      return;
    }

    try {
      const response = await fetch('/api/leave/apply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...Auth.getAuthHeader()
        },
        body: JSON.stringify({
          date,
          leave_type: leaveType,
          reason
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to apply for leave');
      }

      alert('Leave applied successfully!');
      document.getElementById('apply-leave-form').reset();
    } catch (error) {
      alert(error.message);
    }
  },

  // Get leave status for a date
  async checkLeaveStatus(date) {
    try {
      const response = await fetch('/api/leave/all/' + date, {
        headers: Auth.getAuthHeader()
      });
      
      if (response.ok) {
        const leaves = await response.json();
        return leaves;
      }
      return [];
    } catch (error) {
      console.error('Error checking leave status:', error);
      return [];
    }
  }
};

// Export for use in other files
window.Leave = Leave;

