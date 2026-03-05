// ===== Supabase REST API Client (No CDN Required) =====
// This uses the Supabase REST API directly with fetch()

const SUPABASE_URL = 'https://qcpqbclsvwjhyzftikxr.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFjcHFiY2xzdndqaHl6ZnRpa3hyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE4MzE4NzQsImV4cCI6MjA4NzQwNzg3NH0.mpgUi_nOdpZ0mKfCrGI8dnlmrr1cxbucxpULd8mNGf4';

// Session storage key
const SESSION_KEY = 'sb-session';

// ===== Auth Functions =====

async function supabaseSignIn(email, password) {
    console.log('🔑 Attempting sign-in for:', email);
    try {
        const url = `${SUPABASE_URL}/auth/v1/token?grant_type=password`;
        console.log('📡 POST:', url);

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'apikey': SUPABASE_ANON_KEY
            },
            body: JSON.stringify({ email, password })
        });

        console.log('📬 Response status:', response.status);
        const data = await response.json();
        console.log('📦 Response data:', JSON.stringify(data).substring(0, 300));

        if (response.ok && data.access_token) {
            // Save session
            const session = {
                access_token: data.access_token,
                refresh_token: data.refresh_token,
                user: data.user,
                expires_at: data.expires_at
            };
            localStorage.setItem(SESSION_KEY, JSON.stringify(session));
            console.log('✅ Supabase login successful!');
            return { data: { session, user: data.user }, error: null };
        } else {
            const errMsg = data.error_description || data.msg || data.error || 'Login failed';
            console.log('❌ Sign-in failed:', errMsg);
            return { data: null, error: { message: errMsg } };
        }
    } catch (err) {
        console.error('❌ Sign-in exception:', err.message);
        return { data: null, error: { message: err.message } };
    }
}

async function supabaseSignUp(email, password, fullName) {
    console.log('📝 Attempting sign-up for:', email);
    try {
        const url = `${SUPABASE_URL}/auth/v1/signup`;
        console.log('📡 POST:', url);

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'apikey': SUPABASE_ANON_KEY
            },
            body: JSON.stringify({
                email,
                password,
                data: { full_name: fullName }
            })
        });

        console.log('📬 Response status:', response.status);
        const data = await response.json();
        console.log('📦 Signup response:', JSON.stringify(data).substring(0, 500));

        if (response.ok) {
            // Check if we got a session (email confirmation disabled)
            if (data.access_token) {
                console.log('✅ Signup with auto-login (no email confirmation)');
                const session = {
                    access_token: data.access_token,
                    refresh_token: data.refresh_token,
                    user: data.user,
                    expires_at: data.expires_at
                };
                localStorage.setItem(SESSION_KEY, JSON.stringify(session));
                return { data: { session, user: data.user }, error: null };
            }

            // Check if user was created but needs confirmation
            if (data.id || (data.user && data.user.id)) {
                console.log('✅ Signup successful! Email confirmation may be required.');
                return { data: { user: data.user || data, session: null }, error: null };
            }

            // Duplicate signup (Supabase returns 200 but empty for existing users)
            if (data.identities && data.identities.length === 0) {
                console.log('⚠️ User already exists (fake 200 response)');
                return { data: null, error: { message: 'An account with this email already exists. Please sign in.' } };
            }

            console.log('✅ Supabase signup successful!');
            return { data, error: null };
        } else {
            const errMsg = data.error_description || data.msg || data.error || 'Signup failed';
            console.log('❌ Signup failed:', errMsg);
            return { data: null, error: { message: errMsg } };
        }
    } catch (err) {
        console.error('❌ Signup exception:', err.message);
        return { data: null, error: { message: err.message } };
    }
}

function supabaseGetSession() {
    try {
        const stored = localStorage.getItem(SESSION_KEY);
        if (stored) {
            return JSON.parse(stored);
        }
    } catch (e) { }
    return null;
}

function supabaseSignOut() {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem('userToken');
    localStorage.removeItem('userData');
    localStorage.removeItem('authProvider');
}

// ===== Database Functions =====

async function supabaseInsert(table, data) {
    const session = supabaseGetSession();
    const token = session ? session.access_token : SUPABASE_ANON_KEY;

    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${token}`,
                'Prefer': 'return=representation'
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (response.ok) {
            return { data: Array.isArray(result) ? result[0] : result, error: null };
        } else {
            return { data: null, error: { message: result.message || result.error || 'Insert failed' } };
        }
    } catch (err) {
        return { data: null, error: { message: err.message } };
    }
}

async function supabaseSelect(table, columns = '*', filters = {}) {
    const session = supabaseGetSession();
    const token = session ? session.access_token : SUPABASE_ANON_KEY;

    let url = `${SUPABASE_URL}/rest/v1/${table}?select=${columns}`;

    // Add filters
    for (const [key, value] of Object.entries(filters)) {
        url += `&${key}=eq.${value}`;
    }

    try {
        const response = await fetch(url, {
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${token}`
            }
        });

        const result = await response.json();

        if (response.ok) {
            return { data: result, error: null };
        } else {
            return { data: null, error: { message: result.message || 'Select failed' } };
        }
    } catch (err) {
        return { data: null, error: { message: err.message } };
    }
}

async function supabaseUpdate(table, data, filters = {}) {
    const session = supabaseGetSession();
    const token = session ? session.access_token : SUPABASE_ANON_KEY;

    let url = `${SUPABASE_URL}/rest/v1/${table}`;

    // Add filters
    const filterParts = [];
    for (const [key, value] of Object.entries(filters)) {
        filterParts.push(`${key}=eq.${value}`);
    }
    if (filterParts.length > 0) {
        url += '?' + filterParts.join('&');
    }

    try {
        const response = await fetch(url, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${token}`,
                'Prefer': 'return=representation'
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (response.ok) {
            return { data: result, error: null };
        } else {
            return { data: null, error: { message: result.message || 'Update failed' } };
        }
    } catch (err) {
        return { data: null, error: { message: err.message } };
    }
}

// ===== Storage Functions =====

async function supabaseUploadFile(bucket, path, file) {
    const session = supabaseGetSession();
    const token = session ? session.access_token : SUPABASE_ANON_KEY;

    try {
        const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucket}/${path}`, {
            method: 'POST',
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${token}`
            },
            body: file
        });

        if (response.ok) {
            const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
            return { data: { path, publicUrl }, error: null };
        } else {
            const result = await response.json();
            return { data: null, error: { message: result.message || 'Upload failed' } };
        }
    } catch (err) {
        return { data: null, error: { message: err.message } };
    }
}

// ===== Export globally =====
window.supabaseClient = {
    auth: {
        signInWithPassword: async ({ email, password }) => supabaseSignIn(email, password),
        signUp: async ({ email, password, options }) => supabaseSignUp(email, password, options?.data?.full_name),
        getSession: async () => {
            const session = supabaseGetSession();
            return { data: { session }, error: null };
        },
        signOut: async () => { supabaseSignOut(); return { error: null }; }
    },
    from: (table) => ({
        insert: (data) => ({
            select: () => ({
                single: () => supabaseInsert(table, data)
            }),
            then: (resolve) => supabaseInsert(table, data).then(resolve)
        }),
        select: (columns) => ({
            eq: (key, value) => ({
                single: () => supabaseSelect(table, columns, { [key]: value }).then(r => ({
                    data: r.data ? r.data[0] : null,
                    error: r.error
                }))
            }),
            then: (resolve) => supabaseSelect(table, columns).then(resolve)
        }),
        update: (data) => ({
            eq: (key, value) => supabaseUpdate(table, data, { [key]: value })
        })
    }),
    storage: {
        from: (bucket) => ({
            upload: (path, file) => supabaseUploadFile(bucket, path, file),
            getPublicUrl: (path) => ({
                data: { publicUrl: `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}` }
            })
        })
    },
    rpc: async (funcName, params) => {
        const session = supabaseGetSession();
        const token = session ? session.access_token : SUPABASE_ANON_KEY;
        try {
            const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${funcName}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': SUPABASE_ANON_KEY,
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(params)
            });
            const result = await response.json();
            return response.ok ? { data: result, error: null } : { data: null, error: { message: result.message } };
        } catch (err) {
            return { data: null, error: { message: err.message } };
        }
    }
};

console.log('✅ Supabase connected! (REST API mode)');
