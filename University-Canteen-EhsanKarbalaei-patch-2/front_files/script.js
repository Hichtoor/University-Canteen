const API = "http://127.0.0.1:8000";
let TOKEN = localStorage.getItem("token") || "";

/* =====================================================
   ارتباط با بک‌اند (apiGet / apiPost / login / ...)
   ===================================================== */

async function apiGet(path) {
    const res = await fetch(API + path, {
        headers: { "Authorization": "Bearer " + TOKEN }
    });
    if (res.status === 401) {
        localStorage.removeItem("token");
        TOKEN = "";
        showApp(false);
        return [];
    }
    if (!res.ok) return [];
    return res.json();
}

async function apiPost(path, body) {
    const res = await fetch(API + path, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + TOKEN
        },
        body: JSON.stringify(body)
    });
    return { ok: res.ok, data: await res.json() };
}

async function login(userId, password) {
    const res = await fetch(API + "/login", {
        method: "POST",
        body: new URLSearchParams({ username: userId, password: password })
    });
    const data = await res.json();

    if (res.ok) {
        TOKEN = data.access_token;
        localStorage.setItem("token", TOKEN);
        showApp(true);
        showToast("وارد شدی", "success");
        loadMarketplace();
        loadMyReservations();
        loadBalance();
    } else {
        showToast(typeof data.detail === "string" ? data.detail : "ورود انجام نشد", "error");
    }
}

function submitLogin() {
    const userId = document.getElementById("login-id").value;
    const password = document.getElementById("login-pass").value;
    login(userId, password);
}

function showApp(loggedIn) {
    document.getElementById("login-section").classList.toggle("hidden", loggedIn);
    document.getElementById("app-nav").classList.toggle("hidden", !loggedIn);
    document.getElementById("app-main").classList.toggle("hidden", !loggedIn);
    document.getElementById("app-tabbar").classList.toggle("hidden", !loggedIn);
}

function logout() {
    localStorage.removeItem("token");
    TOKEN = "";
    showApp(false);
}

async function loadBalance() {
    const me = await apiGet("/me");
    if (me.balance !== undefined) {
        // موجودی در چند جای صفحه نشون داده می‌شه (نوار بالا، کارت موجودی)
        document.querySelectorAll(".balance-amount").forEach(el => {
            el.innerText = me.balance.toLocaleString("fa-IR");
        });
    }
}

/* =====================================================
   نمایش داده‌ها
   ===================================================== */

// جلوی تزریق HTML از اسم غذا و ... رو می‌گیره
function esc(value) {
    const div = document.createElement("div");
    div.textContent = String(value);
    return div.innerHTML;
}

function renderMarketplace(items) {
    const list = document.getElementById("marketplace-list");
    list.innerHTML = "";

    document.querySelectorAll(".market-badge").forEach(badge => {
        badge.innerText = items.length.toLocaleString("fa-IR");
    });

    if (items.length === 0) {
        list.innerHTML = '<div class="card p-6 text-center muted text-sm md:col-span-full">فعلاً غذایی برای تبادل نیست.</div>';
        return;
    }

    items.forEach(item => {
        const card = document.createElement("div");
        card.className = "card p-4 md:p-5 flex flex-col gap-3";
        card.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="icon-box w-11 h-11 md:w-12 md:h-12 text-lg"><i class="fa-solid fa-utensils"></i></div>
                <div class="min-w-0 flex-1">
                    <h4 class="font-bold text-[15px] md:text-base">${esc(item.food_name)}</h4>
                    <span class="muted text-[11.5px]">${esc(item.food_day)} - ${esc(item.food_meal)}</span>
                </div>
            </div>
            <div class="box flex justify-between items-center">
                <span class="muted text-[13px]">مبلغ غذا</span>
                <span class="font-bold text-sm text-pri">${item.food_price.toLocaleString("fa-IR")} تومان</span>
            </div>
            <button class="btn btn-pri w-full">
                <i class="fa-solid fa-check"></i>
                خرید و انتقال غذا به حساب من
            </button>
        `;

        card.querySelector("button").addEventListener("click", () => {
            buyListing(item.seller_id, item.food_id);
        });

        list.appendChild(card);
    });
}

async function loadMarketplace() {
    const items = await apiGet("/listing");
    renderMarketplace(items);
}

async function loadMyReservations() {
    const items = await apiGet("/my-reservations");
    const container = document.getElementById("my-reservations");
    container.innerHTML = "";

    if (items.length === 0) {
        container.innerHTML = '<div class="card p-6 text-center muted text-sm">هنوز غذایی رزرو نکرده‌ای.</div>';
        return;
    }

    items.forEach(item => {
        const card = document.createElement("div");
        card.className = "card p-5 md:p-7 flex flex-col gap-5";
        card.innerHTML = `
            <div class="flex items-start gap-3">
                <div class="min-w-0 flex-1">
                    <span class="muted text-xs md:text-[13px]">وعده ${esc(item.food_meal)} - ${esc(item.food_day)}</span>
                    <h2 class="font-bold text-lg md:text-2xl mt-1">${esc(item.food_name)}</h2>
                </div>
                <span class="badge-ok shrink-0">رزرو فعال</span>
            </div>

            <div class="flex flex-col md:flex-row gap-4 md:gap-5 md:items-start">
                <div class="box flex-1 space-y-3">
                    <div class="flex justify-between items-center text-sm">
                        <span class="muted flex items-center gap-2"><i class="fa-regular fa-calendar"></i> روز و وعده</span>
                        <span class="font-bold text-pri">${esc(item.food_day)} - ${esc(item.food_meal)}</span>
                    </div>
                    <div class="flex justify-between items-center text-sm">
                        <span class="muted flex items-center gap-2"><i class="fa-solid fa-coins"></i> مبلغ پرداختی غذا</span>
                        <span class="font-bold text-pri">${item.food_price.toLocaleString("fa-IR")} تومان</span>
                    </div>
                </div>

                <div class="flex-1 flex flex-col gap-3.5">
                    <p class="muted text-[13px] leading-relaxed">
                        اگر قصد مراجعه به سلف را ندارید، می‌توانید غذای خود را برای تبادل بگذارید تا پس از خرید دانشجوی دیگر، مبلغ آن به حساب کاربری شما بازگردد.
                    </p>
                    <button class="btn btn-pri w-full" ${item.can_list ? "" : "disabled"}>
                        <i class="fa-solid fa-repeat"></i>
                        غذا را نمی‌خواهم
                    </button>
                    ${item.can_list ? "" : '<p class="muted text-xs text-center">فقط غذای فردا و بعد از ساعت ۱۵ قابل گذاشتن برای فروش است.</p>'}
                </div>
            </div>
        `;
        card.querySelector("button").addEventListener("click", () => listFood(item.food_id));
        container.appendChild(card);
    });
}

/* =====================================================
   خرید و گذاشتن غذا در لیست تبادل
   ===================================================== */

async function buyListing(sellerId, foodId) {
    if (!confirm("مطمئنی می‌خوای این غذا رو بخری؟")) {
        return;
    }

    const result = await apiPost("/buy", { seller_id: sellerId, food_id: foodId });

    if (result.ok) {
        showToast(result.data.message, "success");
        loadMarketplace();
        loadMyReservations();
        loadBalance();
    } else {
        showToast(result.data.detail, "error");
    }
}

async function listFood(foodId) {
    const result = await apiPost("/listing", { food_id: foodId });

    if (result.ok) {
        showToast(result.data.message, "success");
        loadMarketplace();
        loadMyReservations();
    } else {
        showToast(result.data.detail, "error");
    }
}

/* =====================================================
   ظاهر صفحه: تم، تب‌ها، پیام‌ها
   ===================================================== */

// همگام‌سازی خودکار با تغییر تم سیستم‌عامل
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (!localStorage.getItem('theme')) {
        document.documentElement.classList.toggle('dark', e.matches);
        updateThemeIcon();
    }
});

function updateThemeIcon() {
    const icon = document.getElementById('theme-icon');
    if (!icon) return;
    if (document.documentElement.classList.contains('dark')) {
        icon.className = 'fa-solid fa-sun text-amber-300 text-sm';
    } else {
        icon.className = 'fa-solid fa-moon text-sm';
    }
}

document.addEventListener('DOMContentLoaded', updateThemeIcon);

function toggleDarkMode() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    updateThemeIcon();
}

// دکمه‌های تب (هم نوار بالای دسکتاپ، هم نوار پایین موبایل) با data-tab شناخته می‌شن
function switchTab(tabName) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
    document.getElementById(`tab-${tabName}`).classList.remove('hidden');

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    window.scrollTo({ top: 0 });
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');

    const bgClass = type === 'success' ? 'bg-purple-700' : (type === 'error' ? 'bg-rose-700' : 'bg-purple-900');
    const iconClass = type === 'success' ? 'fa-check-circle' : (type === 'error' ? 'fa-exclamation-circle' : 'fa-bell');

    toast.className = `${bgClass} text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 text-xs font-bold pointer-events-auto transform transition-all duration-300 translate-y-[-10px] opacity-0`;
    toast.innerHTML = `<i class="fa-solid ${iconClass} text-base shrink-0"></i> <span class="leading-relaxed">${esc(message)}</span>`;

    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.remove('translate-y-[-10px]', 'opacity-0');
    }, 10);

    setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-[-10px]');
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

/* =====================================================
   شروع برنامه
   ===================================================== */

if (TOKEN) {
    showApp(true);
    loadMarketplace();
    loadMyReservations();
    loadBalance();
} else {
    showApp(false);
}
