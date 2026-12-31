// =========================================================================
// ملف الربط السحابي فائق السرعة والحماية لمنظومة جمعية جمانة الإنسانية
// إعداد وتصميم: Eng Mohannad Naieem
// =========================================================================

var PROJECT_REF = 'qlokvvejrgdopsfgaxms';
var SUPABASE_URL = 'https://' + PROJECT_REF + '.supabase.co';
var SUPABASE_ANON_KEY = 'sb_publishable_NSupGBHuX5NPL5_7m7qctw_UTOeefDn';
var SUPABASE_SDK_URL = 'https://cdn.' + 'jsdelivr.net/npm/@supabase/supabase-js@2';

// 1. حارس الحماية الصارم: يغلق أي صفحة ليست index.html فوراً إذا لم يسجل المستخدم الدخول
(function enforceSessionGuard() {
    const fileName = window.location.pathname.split('/').pop().toLowerCase();
    const isLoginPage = (fileName === '' || fileName === 'index.html');
    const rawUser = localStorage.getItem('jumana_current_user') || localStorage.getItem('currentUser');

    let isValidUser = false;
    try {
        const parsed = JSON.parse(rawUser);
        if (parsed && (parsed.username || parsed.id || parsed.name)) {
            isValidUser = true;
        }
    } catch (e) {}

    if (!isLoginPage && !isValidUser) {
        document.documentElement.innerHTML = '';
        window.location.replace('index.html');
        throw new Error('Unauthorized Access Blocked');
    }
})();

var jumanaSupabase = null;

// تحميل مكتبة Supabase بدون إبطاء فتح الصفحة
(function initJumanaCloud() {
    if (!window.supabase) {
        const script = document.createElement('script');
        script.src = SUPABASE_SDK_URL;
        script.async = true;
        script.defer = true;
        script.onload = setupJumanaClient;
        document.head.appendChild(script);
    } else {
        setupJumanaClient();
    }
})();

function setupJumanaClient() {
    try {
        jumanaSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        const lastSync = Number(sessionStorage.getItem('jumana_last_sync') || 0);
        if (Date.now() - lastSync > 30000) {
            setTimeout(() => syncCloudToLocal(false), 1200);
        }
    } catch (e) {
        console.error('خطأ في تهيئة الاتصال:', e);
    }
}

// 2. دالة تسجيل الخروج الفورية والآمنة
window.jumanaLogout = function() {
    const rawUser = localStorage.getItem('jumana_current_user') || localStorage.getItem('currentUser');
    if (rawUser && jumanaSupabase) {
        try {
            const u = JSON.parse(rawUser);
            window.JumanaDB.logAudit(u.fullName || u.name || 'مستخدم', u.role || '-', 'تسجيل خروج', 'خروج آمن من المنظومة');
        } catch (e) {}
    }
    localStorage.removeItem('jumana_current_user');
    localStorage.removeItem('currentUser');
    sessionStorage.clear();
    window.location.replace('index.html');
};

// 3. تفعيل أزرار الخروج والدخول فور جاهزية الهيكل
window.addEventListener('DOMContentLoaded', function() {
    document.addEventListener('click', function(e) {
        const target = e.target.closest('button, a, .logout-btn, [onclick*="logout"]');
        if (!target) return;
        const txt = (target.innerText || target.textContent || target.title || '').trim();
        const onclickAttr = (target.getAttribute('onclick') || '').toLowerCase();

        if (txt.includes('تسجيل الخروج') || txt === 'خروج' || onclickAttr.includes('logout')) {
            e.preventDefault();
            e.stopImmediatePropagation();
            window.jumanaLogout();
        }
    }, true);

    const passInput = document.querySelector('input[type="password"]');
    const userInput = document.querySelector('input[type="text"]');
    const allBtns = Array.from(document.querySelectorAll('button, input[type="submit"]'));
    const loginBtn = allBtns.find(b => (b.innerText || b.value || '').includes('دخول')) || allBtns[allBtns.length - 1];

    if (!passInput || !userInput || !loginBtn) return;

    const newBtn = loginBtn.cloneNode(true);
    loginBtn.parentNode.replaceChild(newBtn, loginBtn);

    const form = passInput.closest('form');
    if (form) form.onsubmit = function(e) { e.preventDefault(); return false; };

    async function handleCloudAuth(e) {
        if (e) e.preventDefault();
        const username = userInput.value.trim();
        const password = passInput.value.trim();

        if (!username || !password) {
            alert('يرجى إدخال اسم المستخدم وكلمة المرور');
            return;
        }

        if (!jumanaSupabase) {
            alert('جاري تهيئة الاتصال، حاول ثانية...');
            return;
        }

        const oldHtml = newBtn.innerHTML;
        newBtn.disabled = true;
        newBtn.innerHTML = 'جاري الدخول...';

        const res = await window.JumanaDB.login(username, password);
        newBtn.disabled = false;
        newBtn.innerHTML = oldHtml;

        if (res && res.success) {
            window.location.href = 'home.html';
        } else {
            alert('فشل الدخول: ' + (res ? res.message : 'تحقق من البيانات'));
        }
    }

    newBtn.addEventListener('click', handleCloudAuth);
    passInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') handleCloudAuth(e);
    });
});

window.JumanaDB = {
    async login(username, password) {
        if (!jumanaSupabase) return { success: false, message: 'الاتصال السحابي غير جاهز بعد' };
        const { data, error } = await jumanaSupabase.rpc('secure_staff_login', {
            p_username: username,
            p_password: password
        });
        if (error) return { success: false, message: error.message };
        if (data && data.success) {
            const userObj = {
                id: data.user.id,
                username: data.user.username,
                name: data.user.full_name,
                fullName: data.user.full_name,
                role: data.user.role,
                specialty: data.user.specialty,
                permissions: data.user.permissions
            };
            localStorage.setItem('jumana_current_user', JSON.stringify(userObj));
            localStorage.setItem('currentUser', JSON.stringify(userObj));
            this.logAudit(userObj.fullName, userObj.role, 'تسجيل دخول', 'دخول ناجح إلى المنظومة');
            syncCloudToLocal(true);
        }
        return data;
    },

    logAudit(userName, userRole, action, details) {
        if (!jumanaSupabase) return;
        jumanaSupabase.from('audit_logs').insert([{
            user_name: userName,
            user_role: userRole,
            action: action,
            details: details
        }]).then(() => {});
    },

    async insert(tableName, record) {
        if (!jumanaSupabase) return null;
        const { data, error } = await jumanaSupabase.from(tableName).insert([record]).select();
        if (error) { console.error(error.message); return null; }
        syncCloudToLocal(true);
        return data[0];
    },

    async update(tableName, id, updates) {
        if (!jumanaSupabase) return null;
        const { data, error } = await jumanaSupabase.from(tableName).update(updates).eq('id', id).select();
        if (error) { console.error(error.message); return null; }
        syncCloudToLocal(true);
        return data[0];
    }
};

async function syncCloudToLocal(force = false) {
    if (!jumanaSupabase) return;
    sessionStorage.setItem('jumana_last_sync', String(Date.now()));
    try {
        const [patients, visits, pharmLogs, labRecs, refs, settings] = await Promise.all([
            jumanaSupabase.from('patients').select('*').order('created_at', { ascending: false }).limit(500),
            jumanaSupabase.from('doctor_visits').select('*').order('created_at', { ascending: false }).limit(500),
            jumanaSupabase.from('pharmacy_logs').select('*').order('created_at', { ascending: false }).limit(500),
            jumanaSupabase.from('lab_records').select('*').order('created_at', { ascending: false }).limit(500),
            jumanaSupabase.from('referrals').select('*').order('created_at', { ascending: false }).limit(300),
            jumanaSupabase.from('system_settings').select('*')
        ]);

        if (patients.data) localStorage.setItem('jumana_patients', JSON.stringify(patients.data));
        if (visits.data) localStorage.setItem('jumana_visits', JSON.stringify(visits.data));
        if (pharmLogs.data) localStorage.setItem('jumana_pharmacy_logs', JSON.stringify(pharmLogs.data));
        if (labRecs.data) localStorage.setItem('jumana_lab_records', JSON.stringify(labRecs.data));
        if (refs.data) localStorage.setItem('jumana_referrals', JSON.stringify(refs.data));

        if (settings.data) {
            settings.data.forEach(row => {
                if (row.setting_key === 'org_settings') localStorage.setItem('jumana_settings', JSON.stringify(row.setting_value));
                if (row.setting_key === 'partners') localStorage.setItem('jumana_partners', JSON.stringify(row.setting_value));
            });
        }
        if (force) window.dispatchEvent(new Event('storage'));
    } catch (err) {
        console.error('خطأ أثناء المزامنة:', err);
    }
}
