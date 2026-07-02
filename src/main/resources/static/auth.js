const BASE_URL = 'http://localhost:8081/api';

// ═══════════════════════════════════════
//  AUTH UTILITIES
// ═══════════════════════════════════════

function getLoggedInUser() {
  return JSON.parse(localStorage.getItem('user'));
}

function requireLogin() {
  if (!getLoggedInUser()) {
    window.location.href = 'login.html';
  }
}

function logout() {
  fetch(`${BASE_URL}/auth/logout`, {
    method: 'POST',
    credentials: 'include'
  }).finally(() => {
    localStorage.clear();
    window.location.href = 'login.html';
  });
}

async function authFetch(url, options = {}) {
  if (!getLoggedInUser()) {
    window.location.href = 'login.html';
    return;
  }

  options.credentials = 'include';
  options.headers = {
    ...options.headers,
    'Content-Type': 'application/json'
  };

  try {
    const res = await fetch(url, options);

    if (res.status === 401 || res.status === 403) {
      console.warn('Session invalidated or context rejected by server.');
      localStorage.clear();
      window.location.href = 'login.html';
      return;
    }

    return res;
  } catch (err) {
    console.error('Network failure executing core interceptor call:', err);
    throw err;
  }
}

// ═══════════════════════════════════════
//  REGISTER — Dynamic Fields
// ═══════════════════════════════════════

const roleSelect = document.getElementById('role');
const extraFields = document.getElementById('extraFields');

if (roleSelect && extraFields) {
  roleSelect.addEventListener('change', () => {
    const role = (roleSelect.value || '').toUpperCase();

    if (role.includes('PATIENT') || role.includes('PATEINT')) {
      // FIX 1: Fixed browser pattern to strictly allow numbers
      extraFields.innerHTML = `
        <div class="mb-2">
          <input type="tel" class="form-control" id="phone" placeholder="Phone" minlength="10" maxlength="10" pattern="[6-9][0-9]{9}" title="Must be 10 digits starting with 6-9" required>
        </div>
        <div class="mb-2">
          <input type="text" class="form-control" id="address" placeholder="Address" required>
        </div>
        <div class="mb-2">
          <label class="form-label">Date of Birth</label>
          <input type="date" class="form-control" id="dob" required>
        </div>
      `;
    }
    else if (role.includes('DOCTOR')) {
      extraFields.innerHTML = `
        <div class="mb-2">
          <input type="tel" class="form-control" id="phone" placeholder="Phone" minlength="10" maxlength="10" pattern="[6-9][0-9]{9}" title="Must be 10 digits starting with 6-9" required>
        </div>
        <div class="mb-2">
          <input type="text" class="form-control" id="specialization" placeholder="Specialization" required>
        </div>
        <div class="mb-2">
          <input type="number" class="form-control" id="experience" placeholder="Experience (in Years)" min="0" required>
        </div>
        <div class="mb-2">
          <label class="form-label">Start Time</label>
          <input type="time" class="form-control" id="start" required>
        </div>
        <div class="mb-2">
          <label class="form-label">End Time</label>
          <input type="time" class="form-control" id="end" required>
        </div>
      `;
    }
    else if (role.includes('ADMIN')) {
      extraFields.innerHTML = `
        <div class="mb-2">
          <input type="text" class="form-control" id="adminRole" placeholder="Admin Role" required>
        </div>
      `;
    } else {
      extraFields.innerHTML = '';
    }
  });

  roleSelect.dispatchEvent(new Event('change'));
}

// ═══════════════════════════════════════
//  REGISTER SUBMIT
// ═══════════════════════════════════════

const registerForm = document.getElementById('registerForm');

if (registerForm) {
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const msg = document.getElementById('message');
    if (!msg) return;

    if (!registerForm.checkValidity()) {
      registerForm.reportValidity();
      return;
    }

    const rawRole = document.getElementById('role').value;
    if (!rawRole || rawRole.toUpperCase() === 'ROLE') {
      msg.innerText = 'Please select a role!';
      msg.className = 'message error';
      return;
    }

    const role = rawRole.toUpperCase();

    let data = {
      name:     document.getElementById('name').value.trim(),
      email:    document.getElementById('email').value.trim(),
      password: document.getElementById('password').value.trim(),
      role:     role
    };

    // FIX 2: querySelector forces it to ONLY look inside the dynamic box you injected
    // This stops it from grabbing empty/hidden elements somewhere else in the page.
    const phoneEl = extraFields.querySelector('#phone');
    const addressEl = extraFields.querySelector('#address');
    const dobEl = extraFields.querySelector('#dob');
    const specEl = extraFields.querySelector('#specialization');
    const expEl = extraFields.querySelector('#experience');
    const startEl = extraFields.querySelector('#start');
    const endEl = extraFields.querySelector('#end');
    const adminRoleEl = extraFields.querySelector('#adminRole');

    if (phoneEl) data.phone = phoneEl.value.trim();
    if (addressEl) data.address = addressEl.value.trim();
    if (dobEl) data.dob = dobEl.value;
    if (specEl) data.specialization = specEl.value.trim();
    if (expEl) data.experience = parseInt(expEl.value, 10);
    if (startEl) data.startTime = startEl.value;
    if (endEl) data.endTime = endEl.value;
    if (adminRoleEl) data.adminRole = adminRoleEl.value.trim();

    // ─── VALIDATION PIPELINE ───

    // Email validation
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) {
      msg.innerText = 'Invalid email address!';
      msg.className = 'message error';
      return;
    }

    // Strict Phone Validation
    if (data.phone !== undefined) {
      if (!/^[6-9]\d{9}$/.test(data.phone)) {
        msg.innerText = 'Phone number must be 10 digits and start with 6-9!';
        msg.className = 'message error';
        return; 
      }
    }

    // ─── SERVER SUBMISSION ───
    try {
      const res = await fetch(`${BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      if (res.ok) {
        msg.innerText = 'Registration successful!';
        msg.className = 'message success';
        registerForm.reset();
        if (roleSelect) {
          roleSelect.value = '';
          roleSelect.dispatchEvent(new Event('change'));
        }
      } else {
        const errorText = await res.text();
        try {
          const errorObj = JSON.parse(errorText);
          msg.innerText = errorObj.message || 'Registration failed!';
        } catch (jsonParseError) {
          msg.innerText = errorText || 'Registration failed!';
        }
        msg.className = 'message error';
      }
    } catch (e) {
      console.error('Full Error context log:', e);
      msg.innerText = 'Network error! Unable to connect to the database server.';
      msg.className = 'message error';
    }
  });
}

// ═══════════════════════════════════════
//  LOGIN SUBMIT
// ═══════════════════════════════════════

const loginForm = document.getElementById('loginForm');

if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const msg = document.getElementById('loginMessage');

    const data = {
      email:    document.getElementById('loginEmail').value.trim(),
      password: document.getElementById('loginPassword').value.trim(),
      role:     document.getElementById('loginRole').value
    };

    if (!data.role) {
      msg.innerText = 'Select a role';
      msg.className = 'message error';
      return;
    }

    try {
      const res = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data)
      });

      const result = await res.text();

      if (res.ok) {
        msg.className = 'message success';
        msg.innerText = 'Login Successful!';

        try {
          const userData = JSON.parse(result);
          const userRole = (userData.role || data.role).toUpperCase();

          localStorage.setItem('user', JSON.stringify(userData));
          localStorage.setItem('token', userData.token || 'mock_session_token_string');

          if (userRole.includes('DOCTOR')) {
            const formattedDoctor = {
              id:             userData.id || userData.doctorId,
              doctorId:       userData.doctorId || userData.id,
              name:           userData.name || 'Doctor',
              role:           'DOCTOR',
              specialization: userData.specialization || 'Medical Specialist',
              email:          userData.email,
              phone:          userData.phone || 'N/A',
              experience:     userData.experience !== undefined ? userData.experience : '',
              startTime:      userData.startTime || userData.start,
              endTime:        userData.endTime || userData.end,
              availability:   userData.availability
            };
            localStorage.setItem('loggedInDoctor', JSON.stringify(formattedDoctor));
          } 
          else if (userRole.includes('PATIENT') || userRole.includes('PATEINT')) {
            localStorage.setItem('loggedInPatient', JSON.stringify(userData));
          } 
          else if (userRole.includes('ADMIN')) {
            localStorage.setItem('loggedInAdmin', JSON.stringify(userData));
          }

          setTimeout(() => {
            if (userRole.includes('ADMIN')) {
              window.location.href = 'admin_dashboard.html';
            } else if (userRole.includes('PATIENT') || userRole.includes('PATEINT')) {
              window.location.href = 'patient_dashboard.html';
            } else {
              window.location.href = 'doctor_dashboard.html';
            }
          }, 1000);

        } catch (sessionError) {
          console.error('Session mapping extraction fault:', sessionError);
          msg.innerText = 'Error parsing profile mapping object from database.';
          msg.className = 'message error';
        }
      } else {
        try {
          const errorObj = JSON.parse(result);
          msg.innerText = errorObj.message || 'Login Failed!';
        } catch (jsonError) {
          msg.innerText = result || 'Login Failed!';
        }
        msg.className = 'message error';
      }
    } catch (e) {
      console.error('Login Error:', e);
      msg.innerText = 'Unable to connect to server. Please check your backend.';
      msg.className = 'message error';
    }
  });
}