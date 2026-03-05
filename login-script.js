// ===== Form Handling =====
const loginForm = document.getElementById('loginForm');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');

// ===== Password Toggle =====
function togglePassword() {
    const passwordField = document.getElementById('password');
    const eyeIcon = document.querySelector('.toggle-password .eye-icon');

    if (passwordField.type === 'password') {
        passwordField.type = 'text';
        eyeIcon.innerHTML = `
            <path d="M3.98 8.223A10.477 10.477 0 001.934 10C3.226 13.338 6.244 15.5 10 15.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0110 5.5c3.756 0 6.774 2.162 8.066 5.5a10.523 10.523 0 01-1.238 2.28m-2.26 2.26A4.993 4.993 0 0110 16.5c-1.913 0-3.52-1.073-4.34-2.64m9.903-9.905l-13 13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        `;
    } else {
        passwordField.type = 'password';
        eyeIcon.innerHTML = `
            <path d="M10 7C8.34315 7 7 8.34315 7 10C7 11.6569 8.34315 13 10 13C11.6569 13 13 11.6569 13 10C13 8.34315 11.6569 7 10 7Z" stroke="currentColor" stroke-width="1.5"/>
            <path d="M10 3C5 3 1.73 6.11 1 10C1.73 13.89 5 17 10 17C15 17 18.27 13.89 19 10C18.27 6.11 15 3 10 3Z" stroke="currentColor" stroke-width="1.5"/>
        `;
    }
}

// ===== Form Validation =====
function validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

function validatePassword(password) {
    return password.length >= 6;
}

function showInputError(input, message) {
    const wrapper = input.closest('.input-wrapper');
    const existingError = wrapper.parentElement.querySelector('.error-message');

    if (existingError) {
        existingError.remove();
    }

    input.style.borderColor = '#ef4444';

    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.style.cssText = `
        color: #ef4444;
        font-size: 0.875rem;
        margin-top: 0.25rem;
        display: flex;
        align-items: center;
        gap: 0.25rem;
    `;
    errorDiv.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="7" stroke="currentColor" stroke-width="1.5"/>
            <path d="M8 4V9M8 11H8.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
        <span>${message}</span>
    `;

    wrapper.parentElement.appendChild(errorDiv);
}

function clearInputError(input) {
    const wrapper = input.closest('.input-wrapper');
    const errorMessage = wrapper.parentElement.querySelector('.error-message');

    if (errorMessage) {
        errorMessage.remove();
    }

    input.style.borderColor = '';
}

// ===== Real-time Validation =====
emailInput.addEventListener('blur', () => {
    const email = emailInput.value.trim();

    if (email && !validateEmail(email)) {
        showInputError(emailInput, 'Please enter a valid email address');
    } else {
        clearInputError(emailInput);
    }
});

emailInput.addEventListener('input', () => {
    if (emailInput.value.trim()) {
        clearInputError(emailInput);
    }
});

passwordInput.addEventListener('blur', () => {
    const password = passwordInput.value;

    if (password && !validatePassword(password)) {
        showInputError(passwordInput, 'Password must be at least 6 characters');
    } else {
        clearInputError(passwordInput);
    }
});

passwordInput.addEventListener('input', () => {
    if (passwordInput.value) {
        clearInputError(passwordInput);
    }
});

// ===== Form Submission =====
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const remember = loginForm.querySelector('input[name="remember"]').checked;

    // Clear previous errors
    clearInputError(emailInput);
    clearInputError(passwordInput);

    // Validate inputs
    let hasError = false;

    if (!email) {
        showInputError(emailInput, 'Email is required');
        hasError = true;
    } else if (!validateEmail(email)) {
        showInputError(emailInput, 'Please enter a valid email address');
        hasError = true;
    }

    if (!password) {
        showInputError(passwordInput, 'Password is required');
        hasError = true;
    } else if (!validatePassword(password)) {
        showInputError(passwordInput, 'Password must be at least 6 characters');
        hasError = true;
    }

    if (hasError) {
        return;
    }

    // Show loading state
    const submitBtn = loginForm.querySelector('button[type="submit"]');
    const originalContent = submitBtn.innerHTML;
    submitBtn.innerHTML = '<span class="loading"></span><span>Signing in...</span>';
    submitBtn.disabled = true;

    try {
        // === PRIORITY 1: Try Supabase Authentication ===
        // Wait briefly for the ESM module to load (module scripts are async)
        if (!window.supabaseClient) {
            await new Promise(resolve => setTimeout(resolve, 500));
        }

        if (window.supabaseClient) {
            console.log('Attempting Supabase authentication...');
            const { data, error } = await window.supabaseClient.auth.signInWithPassword({
                email: email,
                password: password
            });

            if (!error && data.session) {
                showNotification('Login successful!', 'success');
                if (remember) localStorage.setItem('rememberedEmail', email);
                localStorage.setItem('userToken', data.session.access_token);
                localStorage.setItem('userData', JSON.stringify({
                    email: data.user.email,
                    name: data.user.user_metadata?.full_name || email.split('@')[0],
                    id: data.user.id
                }));
                localStorage.setItem('authProvider', 'supabase');
                setTimeout(() => { window.location.href = 'index.html'; }, 1500);
                return; // Success — stop here
            }

            // If error from Supabase
            if (error) {
                const msg = error.message || '';
                console.log('Supabase auth error:', msg);

                // Check for email not confirmed
                if (msg.includes('Email not confirmed') || msg.includes('email_not_confirmed')) {
                    showNotification('Please check your email and confirm your account first!', 'error');
                    submitBtn.innerHTML = originalContent;
                    submitBtn.disabled = false;
                    return;
                }

                // Check for invalid credentials
                if (msg.includes('Invalid login credentials') || msg.includes('invalid_credentials')) {
                    showNotification('Invalid email or password. Please try again.', 'error');
                    submitBtn.innerHTML = originalContent;
                    submitBtn.disabled = false;
                    return;
                }

                // Config/connection issue — fall through to backend
                if (msg.includes('Invalid API key') || msg.includes('fetch') || msg.includes('Failed')) {
                    console.log('Supabase not configured properly, falling back...');
                } else {
                    showNotification(msg, 'error');
                    submitBtn.innerHTML = originalContent;
                    submitBtn.disabled = false;
                    return;
                }
            }
        }

        // === PRIORITY 2: Try Express Backend ===
        const response = await fetch('http://localhost:5000/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        }).catch(err => {
            throw new Error('SERVER_OFFLINE');
        });

        const data = await response.json();

        if (response.ok && data.success) {
            showNotification('Login successful!', 'success');
            if (remember) localStorage.setItem('rememberedEmail', email);
            localStorage.setItem('userToken', data.token);
            localStorage.setItem('userData', JSON.stringify(data.user));
            localStorage.setItem('authProvider', 'backend');
            setTimeout(() => { window.location.href = 'index.html'; }, 1500);
        } else {
            throw new Error(data.message || 'Login failed');
        }

    } catch (error) {
        if (error.message === 'SERVER_OFFLINE') {
            // === PRIORITY 3: FALLBACK TO DEMO MODE ===
            console.log('Backend not detected. Entering Demo Mode...');

            await new Promise(resolve => setTimeout(resolve, 1000));

            if ((email === 'demo@resumecheck.ai' && password === 'password123') || (email && password.length >= 6)) {
                showNotification('Running in Demo Mode (Backend Offline)', 'info');
                setTimeout(() => {
                    localStorage.setItem('userToken', 'demo-token');
                    localStorage.setItem('authProvider', 'demo');
                    window.location.href = 'index.html';
                }, 1000);
            } else {
                showNotification('Invalid credentials for Demo Mode', 'error');
                submitBtn.innerHTML = originalContent;
                submitBtn.disabled = false;
            }
        } else {
            showNotification(error.message, 'error');
            submitBtn.innerHTML = originalContent;
            submitBtn.disabled = false;
        }
    }
});

// ===== Social Login Handlers =====
document.querySelectorAll('.btn-social').forEach(button => {
    button.addEventListener('click', async (e) => {
        const provider = button.textContent.trim() ||
            (button.innerHTML.includes('Google') ? 'Google' :
                button.innerHTML.includes('Facebook') ? 'Facebook' : 'GitHub');

        if (provider === 'Google') {
            // SHOW GOOGLE ACCOUNT SELECTOR
            const googleModal = document.getElementById('googleModal');
            googleModal.classList.add('active');

            // Close modal when clicking outside content
            googleModal.onclick = (e) => {
                if (e.target === googleModal) googleModal.classList.remove('active');
            };
        } else if (provider === 'Facebook') {
            // SHOW FACEBOOK ACCOUNT SELECTOR
            const facebookModal = document.getElementById('facebookModal');
            facebookModal.classList.add('active');

            facebookModal.onclick = (e) => {
                if (e.target === facebookModal) facebookModal.classList.remove('active');
            };
        } else {
            showNotification(`${provider} login coming soon!`, 'info');
        }
    });
});

// ===== Google Account Selection Logic =====
function selectGoogleAccount(name, email) {
    const googleModal = document.getElementById('googleModal');
    const modalContent = googleModal.querySelector('.google-modal-content');

    // Show loading state within modal
    modalContent.innerHTML = `
        <div style="padding: 40px 0;">
            <div class="loading" style="width: 40px; height: 40px; border-width: 4px; border-top-color: #4285F4; margin: 0 auto 20px;"></div>
            <p style="color: #202124; font-weight: 500;">Signing you in...</p>
        </div>
    `;

    setTimeout(() => {
        showNotification(`Welcome, ${name}! Logged in with Google.`, 'success');

        // Finalize login
        localStorage.setItem('userToken', 'google-oauth-token-' + Date.now());
        localStorage.setItem('userData', JSON.stringify({ name, email }));

        window.location.href = 'index.html';
    }, 1500);
}

// ===== Facebook Account Selection Logic =====
function selectFacebookAccount(name, email) {
    const facebookModal = document.getElementById('facebookModal');
    const modalContent = facebookModal.querySelector('.facebook-modal-content');

    modalContent.innerHTML = `
        <div style="padding: 60px 0;">
            <div class="loading" style="width: 40px; height: 40px; border-width: 4px; border-top-color: #1877F2; margin: 0 auto 20px;"></div>
            <p style="color: #1c1e21; font-weight: 600;">Connecting with Facebook...</p>
        </div>
    `;

    setTimeout(() => {
        showNotification(`Welcome, ${name}! Logged in with Facebook.`, 'success');
        localStorage.setItem('userToken', 'facebook-oauth-token-' + Date.now());
        localStorage.setItem('userData', JSON.stringify({ name, email }));
        window.location.href = 'index.html';
    }, 1800);
}

// ===== Notification System =====
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');

    const colors = {
        success: '#10b981',
        error: '#ef4444',
        info: '#3b82f6',
        warning: '#f59e0b'
    };

    const icons = {
        success: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <circle cx="10" cy="10" r="9" stroke="white" stroke-width="2"/>
            <path d="M6 10L9 13L14 7" stroke="white" stroke-width="2" stroke-linecap="round"/>
        </svg>`,
        error: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <circle cx="10" cy="10" r="9" stroke="white" stroke-width="2"/>
            <path d="M13 7L7 13M7 7L13 13" stroke="white" stroke-width="2" stroke-linecap="round"/>
        </svg>`,
        info: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <circle cx="10" cy="10" r="9" stroke="white" stroke-width="2"/>
            <path d="M10 6V10M10 14H10.01" stroke="white" stroke-width="2" stroke-linecap="round"/>
        </svg>`,
        warning: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M10 2L2 17H18L10 2Z" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M10 8V12M10 14H10.01" stroke="white" stroke-width="2" stroke-linecap="round"/>
        </svg>`
    };

    notification.style.cssText = `
        position: fixed;
        top: 2rem;
        right: 2rem;
        padding: 1rem 1.5rem;
        background: ${colors[type] || colors.info};
        color: white;
        border-radius: 0.75rem;
        box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
        z-index: 10000;
        display: flex;
        align-items: center;
        gap: 0.75rem;
        font-weight: 600;
        font-size: 0.9375rem;
        max-width: 400px;
        animation: slideInRight 0.3s ease-out;
    `;

    notification.innerHTML = `
        ${icons[type] || icons.info}
        <span>${message}</span>
    `;

    document.body.appendChild(notification);

    // Auto remove after 4 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease-out';
        setTimeout(() => {
            if (notification.parentElement) {
                document.body.removeChild(notification);
            }
        }, 300);
    }, 4000);
}

// ===== Add Animation Styles =====
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOutRight {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// ===== Auto-fill Remembered Email =====
window.addEventListener('DOMContentLoaded', () => {
    const rememberedEmail = localStorage.getItem('rememberedEmail');
    if (rememberedEmail) {
        emailInput.value = rememberedEmail;
        loginForm.querySelector('input[name="remember"]').checked = true;
    }
});

// ===== Keyboard Shortcuts =====
document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + K to focus email input
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        emailInput.focus();
    }
});

// ===== Input Focus Effects =====
document.querySelectorAll('.input-wrapper input').forEach(input => {
    input.addEventListener('focus', () => {
        input.closest('.input-wrapper').style.transform = 'scale(1.01)';
    });

    input.addEventListener('blur', () => {
        input.closest('.input-wrapper').style.transform = 'scale(1)';
    });
});

// ===== Initialize =====
console.log('Login page initialized successfully!');

// ===== Demo Mode (for testing) =====
if (window.location.search.includes('demo=true')) {
    setTimeout(() => {
        emailInput.value = 'demo@resumecheck.ai';
        passwordInput.value = 'password123';
        showNotification('Demo credentials loaded!', 'info');
    }, 500);
}

// ===== Sign Up / Sign In Panel Toggle =====
function showSignUp() {
    const signInPanel = document.getElementById('signInPanel');
    const signUpPanel = document.getElementById('signUpPanel');
    if (signInPanel && signUpPanel) {
        signInPanel.classList.add('hidden');
        signUpPanel.classList.remove('hidden');
        signUpPanel.classList.add('slide-in');
        // Remove animation class after it plays
        setTimeout(() => signUpPanel.classList.remove('slide-in'), 400);
    }
}

function showSignIn() {
    const signInPanel = document.getElementById('signInPanel');
    const signUpPanel = document.getElementById('signUpPanel');
    if (signInPanel && signUpPanel) {
        signUpPanel.classList.add('hidden');
        signInPanel.classList.remove('hidden');
        signInPanel.classList.add('slide-in');
        setTimeout(() => signInPanel.classList.remove('slide-in'), 400);
    }
}

// ===== Password Strength Meter =====
function updatePasswordStrength(password) {
    const bars = [
        document.getElementById('strengthBar1'),
        document.getElementById('strengthBar2'),
        document.getElementById('strengthBar3'),
        document.getElementById('strengthBar4')
    ];
    const textEl = document.getElementById('strengthText');

    if (!bars[0] || !textEl) return;

    // Calculate strength
    let strength = 0;
    if (password.length >= 6) strength++;
    if (password.length >= 8) strength++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;

    // Map to levels
    let level = 'weak';
    let text = 'Weak';
    if (strength >= 5) { level = 'strong'; text = 'Strong'; }
    else if (strength >= 4) { level = 'good'; text = 'Good'; }
    else if (strength >= 3) { level = 'fair'; text = 'Fair'; }

    const activeBars = level === 'weak' ? 1 : level === 'fair' ? 2 : level === 'good' ? 3 : 4;

    // Update bars
    bars.forEach((bar, i) => {
        bar.className = 'strength-bar';
        if (password.length > 0 && i < activeBars) {
            bar.classList.add(level);
        }
    });

    // Update text
    textEl.textContent = password.length > 0 ? text : '';
    textEl.className = 'strength-text';
    if (password.length > 0) textEl.classList.add(level);
}

// ===== Sign Up Form Submission =====
const signUpForm = document.getElementById('signUpForm');
if (signUpForm) {
    signUpForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const fullName = document.getElementById('signupName').value.trim();
        const email = document.getElementById('signupEmail').value.trim();
        const password = document.getElementById('signupPassword').value;
        const confirmPassword = document.getElementById('signupConfirmPassword').value;
        const termsChecked = document.getElementById('termsCheckbox').checked;

        // Validation
        if (!fullName) {
            showNotification('Please enter your full name', 'error');
            return;
        }

        if (!email) {
            showNotification('Please enter your email address', 'error');
            return;
        }

        if (password.length < 6) {
            showNotification('Password must be at least 6 characters', 'error');
            return;
        }

        if (password !== confirmPassword) {
            showNotification('Passwords do not match', 'error');
            return;
        }

        if (!termsChecked) {
            showNotification('Please agree to the Terms of Service', 'error');
            return;
        }

        // Show loading state
        const submitBtn = signUpForm.querySelector('button[type="submit"]');
        const originalContent = submitBtn.innerHTML;
        submitBtn.innerHTML = '<span class="loading"></span><span>Creating account...</span>';
        submitBtn.disabled = true;

        try {
            // Use Supabase REST API to sign up
            if (window.supabaseClient && window.supabaseClient.auth) {
                console.log('📝 Signing up via Supabase...');
                const { data, error } = await window.supabaseClient.auth.signUp({
                    email: email,
                    password: password,
                    options: { data: { full_name: fullName } }
                });

                if (error) {
                    showNotification(error.message, 'error');
                    return;
                }

                console.log('✅ Supabase signup response:', data);

                // Show success modal
                const successMsg = document.getElementById('successMessage');
                if (data.user && !data.session) {
                    // Email confirmation required
                    successMsg.textContent = `Account created! Please check ${email} for a confirmation email, then sign in.`;
                } else {
                    successMsg.textContent = 'Your account has been created successfully. You can now sign in with your credentials.';
                }

                document.getElementById('signupSuccessModal').classList.add('active');
                showNotification('Account created successfully!', 'success');

            } else {
                // Fallback: try Express backend
                const response = await fetch('http://localhost:5000/api/auth/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ fullName, email, password })
                }).catch(() => null);

                if (response && response.ok) {
                    document.getElementById('signupSuccessModal').classList.add('active');
                    showNotification('Account created successfully!', 'success');
                } else if (response) {
                    const data = await response.json();
                    showNotification(data.message || 'Sign up failed', 'error');
                } else {
                    showNotification('Server is offline. Please try again later.', 'error');
                }
            }

        } catch (err) {
            console.error('Signup error:', err);
            showNotification('An error occurred. Please try again.', 'error');
        } finally {
            submitBtn.innerHTML = originalContent;
            submitBtn.disabled = false;
        }
    });
}

// ===== Success Modal =====
function closeSuccessModal() {
    document.getElementById('signupSuccessModal').classList.remove('active');
    showSignIn(); // Switch to sign-in form
    // Pre-fill the email from signup
    const signupEmail = document.getElementById('signupEmail');
    if (signupEmail && signupEmail.value) {
        document.getElementById('email').value = signupEmail.value;
    }
}
