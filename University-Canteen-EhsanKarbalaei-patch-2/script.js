const API = "http://127.0.0.1:8000";
let TOKEN = localStorage.getItem("token") || "";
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
        showApp(true);
        TOKEN = data.access_token;
        localStorage.setItem("token", TOKEN);
        showToast("وارد شدی", "success");
        loadMarketplace();
        loadMyReservations();
        loadBalance();
    } else {
        showToast(data.detail, "error");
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
}

function logout() {
    localStorage.removeItem("token");
    TOKEN = "";
    showApp(false);
}

function renderMarketplace(items) {
    const list = document.getElementById("marketplace-list");
    document.getElementById("market-badge").innerText = items.length.toLocaleString("fa-IR");
    list.innerHTML = "";

    if (items.length === 0) {
        list.innerHTML = '<p class="text-xs text-slate-500">فعلاً غذایی برای تبادل نیست.</p>';
        return;
    }

    items.forEach(item => {
        const card = document.createElement("div");
        card.className = "border border-purple-200/80 dark:border-purple-900/60 rounded-2xl p-4 bg-ivory-100/80 dark:bg-slate-950/50 flex flex-col justify-between gap-3";
        card.innerHTML = `
            <div>
                <h4 class="font-bold text-purple-950 dark:text-purple-100 text-sm">${item.food_name}</h4>
                <span class="text-[11px] text-slate-500 dark:text-slate-400">${item.food_day} - ${item.food_meal}</span>
            </div>
            <div class="p-2.5 bg-ivory-50 dark:bg-slate-900 rounded-xl flex justify-between items-center text-xs border border-purple-200/60 dark:border-purple-900/50">
                <span class="text-slate-600 dark:text-slate-400">مبلغ غذا:</span>
                <span class="font-extrabold text-sm text-purple-700 dark:text-purple-300">${item.food_price.toLocaleString("fa-IR")} تومان</span>
            </div>
            <button class="w-full py-2.5 bg-purple-700 hover:bg-purple-800 text-ivory-50 rounded-xl text-xs font-bold transition">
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

async function loadBalance() {
    const me = await apiGet("/me");
    if (me.balance !== undefined) {
        document.getElementById("balance").innerText = me.balance.toLocaleString("fa-IR");
    }
}

async function loadMyReservations() {
    const items = await apiGet("/my-reservations");
    const section = document.getElementById("tab-dashboard");

    if (items.length === 0) {
        section.innerHTML = '<p class="text-xs text-slate-500">هنوز غذایی رزرو نکرده‌ای.</p>';
        return;
    }

    section.innerHTML = "";
    items.forEach(item => {
        const card = document.createElement("div");
        card.className = "bg-ivory-50 dark:bg-slate-900 rounded-2xl p-4 border border-purple-200/80 dark:border-purple-900/60 mb-3";
        card.innerHTML = `
            <h2 class="font-bold text-purple-950 dark:text-purple-100">${item.food_name}</h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">${item.food_day} - ${item.food_meal}</p>
            <p class="font-bold text-purple-700 dark:text-purple-300 mt-2">${item.food_price.toLocaleString("fa-IR")} تومان</p>
        `;
        const btn = document.createElement("button");
        btn.textContent = "غذا را نمی‌خواهم (قرار دادن در لیست تبادل)";
        btn.className = "mt-2 w-full py-2 bg-purple-700 text-ivory-50 rounded-xl text-xs font-bold";
        btn.addEventListener("click", () => listFood(item.food_id));
        card.appendChild(btn);
        section.appendChild(card);
    });
}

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


let userState = {
    hasTodayFood: true,
    isListedForExchange: false,
    todayFoodName: 'چلو جوجه کباب مخصوص + ماست',
    price: 25000,
    marketCount: 2
};

// همگام‌سازی خودکار با تغییر تم سیستم‌عامل
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (!localStorage.getItem('theme')) {
        if (e.matches) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
        updateThemeIcon();
    }
});

function updateThemeIcon() {
    const icon = document.getElementById('theme-icon');
    if (!icon) return;
    if (document.documentElement.classList.contains('dark')) {
        icon.className = 'fa-solid fa-sun text-amber-300 text-xs sm:text-sm';
    } else {
        icon.className = 'fa-solid fa-moon text-purple-700 text-xs sm:text-sm';
    }
}

document.addEventListener('DOMContentLoaded', updateThemeIcon);

function toggleDarkMode() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    updateThemeIcon();
}

function switchTab(tabName) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('border-purple-700', 'dark:border-purple-400', 'text-purple-800', 'dark:text-purple-300');
        btn.classList.add('border-transparent', 'text-slate-500');
    });

    document.getElementById(`tab-${tabName}`).classList.remove('hidden');
    const activeBtn = document.getElementById(`tab-btn-${tabName}`);
    activeBtn.classList.remove('border-transparent', 'text-slate-500');
    activeBtn.classList.add('border-purple-700', 'dark:border-purple-400', 'text-purple-800', 'dark:text-purple-300');
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    
    const bgClass = type === 'success' ? 'bg-purple-700' : (type === 'error' ? 'bg-rose-700' : 'bg-purple-900');
    const iconClass = type === 'success' ? 'fa-check-circle' : (type === 'error' ? 'fa-exclamation-circle' : 'fa-bell');

    toast.className = `${bgClass} text-ivory-50 px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 text-xs font-bold pointer-events-auto transform transition-all duration-300 translate-y-[-10px] opacity-0`;
    toast.innerHTML = `<i class="fa-solid ${iconClass} text-base shrink-0"></i> <span class="leading-relaxed">${message}</span>`;

    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.remove('translate-y-[-10px]', 'opacity-0');
    }, 10);

    setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-[-10px]');
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

function updateMarketBadge() {
    document.getElementById('market-badge').innerText = userState.marketCount.toLocaleString('fa-IR');
}

function transferTodayFood() {
    if (!userState.hasTodayFood) return;

    const confirmAction = confirm(
        "آیا مطمئن هستید که می‌خواهید غذای امروز را برای تبادل بگذارید؟\n" +
        "پس از خرید توسط دانشجوی دیگر، مبلغ ۲۵,۰۰۰ تومان به حساب کاربری شما واریز می‌شود."
    );

    if (!confirmAction) return;

    userState.hasTodayFood = false;
    userState.isListedForExchange = true;
    userState.marketCount++;
    updateMarketBadge();

    // Update Dashboard UI
    const badge = document.getElementById('today-status-badge');
    badge.className = 'px-3 py-1 bg-purple-200/80 text-purple-900 dark:bg-purple-900/80 dark:text-purple-200 border border-purple-300/80 dark:border-purple-700/60 rounded-xl text-xs font-bold shrink-0';
    badge.innerText = 'در لیست تبادل';

    document.getElementById('today-action-area').innerHTML = `
        <div class="p-3 rounded-xl bg-purple-100/70 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800/60 text-xs text-purple-950 dark:text-purple-200 flex items-center justify-between gap-2">
            <span><i class="fa-solid fa-clock ml-1 text-purple-700 dark:text-purple-300"></i> غذای شما در لیست تبادل قرار گرفت. به محض خرید، مبلغ به حساب شما بازمی‌گردد.</span>
            <button onclick="cancelExchange()" class="px-3 py-1.5 bg-ivory-50 dark:bg-slate-900 text-purple-800 dark:text-purple-200 rounded-lg font-bold border border-purple-200 dark:border-purple-800 shrink-0 hover:bg-purple-50 transition">
                لغو تبادل
            </button>
        </div>
    `;

    // Add user's food to Marketplace list
    const list = document.getElementById('marketplace-list');
    const myCard = document.createElement('div');
    myCard.id = 'my-listed-item';
    myCard.className = 'border-2 border-purple-400 dark:border-purple-600 rounded-2xl p-4 bg-purple-50/60 dark:bg-purple-950/30 flex flex-col justify-between gap-3';
    myCard.innerHTML = `
        <div class="flex justify-between items-start gap-2">
            <div class="flex items-center gap-2.5">
                <div class="w-10 h-10 rounded-xl bg-purple-200/80 dark:bg-purple-900 text-purple-800 dark:text-purple-200 flex items-center justify-center shrink-0">
                    <i class="fa-solid fa-utensils"></i>
                </div>
                <div>
                    <h4 class="font-bold text-purple-950 dark:text-purple-100 text-sm">${userState.todayFoodName}</h4>
                    <span class="text-[11px] text-purple-700 dark:text-purple-300 font-semibold">فروشنده: شما (Piltover)</span>
                </div>
            </div>
        </div>
        <div class="p-2.5 bg-ivory-50 dark:bg-slate-900 rounded-xl flex justify-between items-center text-xs border border-purple-200/70 dark:border-purple-800/60">
            <span class="text-slate-600 dark:text-slate-400">مبلغ غذا:</span>
            <span class="font-extrabold text-sm text-purple-700 dark:text-purple-300">۲۵,۰۰۰ تومان</span>
        </div>
        <button onclick="cancelExchange()" class="w-full py-2.5 bg-purple-200/80 dark:bg-purple-900 hover:bg-purple-300/80 dark:hover:bg-purple-800 text-purple-950 dark:text-purple-100 rounded-xl text-xs font-bold transition">
            لغو واگذاری و بازگرداندن به خودم
        </button>
    `;
    list.prepend(myCard);

    showToast('غذای شما با موفقیت در لیست تبادل قرار گرفت.', 'success');
}

function cancelExchange() {
    userState.hasTodayFood = true;
    userState.isListedForExchange = false;
    userState.marketCount--;
    updateMarketBadge();

    const myCard = document.getElementById('my-listed-item');
    if (myCard) myCard.remove();

    const badge = document.getElementById('today-status-badge');
    badge.className = 'px-3 py-1 bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/60 rounded-xl text-xs font-bold shrink-0';
    badge.innerText = 'رزرو فعال';

    document.getElementById('today-action-area').innerHTML = `
        <p class="text-xs text-slate-600 dark:text-slate-400 mb-3 leading-relaxed">
            در صورتی که امروز قصد مراجعه به سلف را ندارید، می‌توانید غذای خود را برای تبادل بگذارید تا پس از خرید دانشجوی دیگر، مبلغ آن به حساب کاربری شما بازگردد.
        </p>
        <button onclick="transferTodayFood()" class="w-full py-3 bg-purple-700 hover:bg-purple-800 active:scale-[0.99] text-ivory-50 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 shadow-md shadow-purple-700/20">
            <i class="fa-solid fa-arrow-up-right-from-square"></i>
            غذا را نمی‌خواهم (قرار دادن در لیست تبادل)
        </button>
    `;

    showToast('تبادل لغو شد و غذا مجدداً برای شما فعال گردید.', 'warning');
}

function buyFromMarketplace(itemId, foodTitle, price) {
    if (userState.hasTodayFood) {
        showToast('شما همین الان برای امروز غذای فعال دارید و نمی‌توانید غذای دوم بخرید.', 'error');
        return;
    }

    if (userState.isListedForExchange) {
        showToast('شما غذای خود را برای تبادل گذاشته‌اید؛ ابتدا آن را لغو کنید.', 'error');
        return;
    }

    const confirmBuy = confirm(
        `آیا مایل به خرید «${foodTitle}» به مبلغ ${price.toLocaleString('fa-IR')} تومان هستید؟\n` +
        `غذا به حساب کاربری شما منتقل شده و مبلغ به حساب فروشنده واریز می‌گردد.`
    );

    if (!confirmBuy) return;

    userState.hasTodayFood = true;
    userState.todayFoodName = foodTitle;
    userState.marketCount--;
    updateMarketBadge();

    const itemCard = document.getElementById(itemId);
    if (itemCard) itemCard.remove();

    // Update Dashboard UI with newly bought food
    document.getElementById('today-food-title').innerText = foodTitle;
    const badge = document.getElementById('today-status-badge');
    badge.className = 'px-3 py-1 bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/60 rounded-xl text-xs font-bold shrink-0';
    badge.innerText = 'خریداری شده از تبادل';

    document.getElementById('today-action-area').innerHTML = `
        <p class="text-xs text-slate-600 dark:text-slate-400 mb-3 leading-relaxed">
            این غذا از بخش تبادل خریداری شده و به حساب شما منتقل شده است. در صورت انصراف مجدد می‌توانید آن را در لیست تبادل قرار دهید.
        </p>
        <button onclick="transferTodayFood()" class="w-full py-3 bg-purple-700 hover:bg-purple-800 active:scale-[0.99] text-ivory-50 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 shadow-md shadow-purple-700/20">
            <i class="fa-solid fa-arrow-up-right-from-square"></i>
            غذا را نمی‌خواهم (قرار دادن در لیست تبادل)
        </button>
    `;

    showToast('خرید انجام شد! غذا به حساب شما منتقل شد و مبلغ به حساب فروشنده واریز گردید.', 'success');
    switchTab('dashboard');
}

if (TOKEN) {
    showApp(true);
    loadMarketplace();
    loadMyReservations();
    loadBalance();
} else {
    showApp(false);
}