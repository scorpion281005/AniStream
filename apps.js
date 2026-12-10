// ==========================================
// 1. STATE MANAGEMENT & MOCK DATA
// ==========================================
function getPosterPlaceholder() {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900"><rect width="600" height="900" fill="#161b26"/><path d="M190 360h220v180H190z" fill="#1f2937" stroke="#6366f1" stroke-width="8"/><circle cx="260" cy="420" r="24" fill="#6366f1"/><path d="m205 515 65-65 45 45 35-35 45 55" fill="none" stroke="#6366f1" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><text x="300" y="610" fill="#f3f4f6" font-family="sans-serif" font-size="28" text-anchor="middle">Poster belum tersedia</text></svg>';
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}

function normalizeSearchText(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
        .replace(/\s+/g, ' ');
}

function searchAdminAnimes(animes, query) {
    const normalizedQuery = normalizeSearchText(query);
    if (!normalizedQuery) return animes;

    return animes
        .map(anime => {
            const title = normalizeSearchText(anime.title);
            const searchableFields = [
                title,
                (anime.genre || []).map(normalizeSearchText).join(' '),
                normalizeSearchText(anime.status),
                normalizeSearchText(anime.type),
                normalizeSearchText(anime.season),
                normalizeSearchText(getAnimeStatusLabel(anime.status))
            ];

            let score = 0;
            if (title === normalizedQuery) score = 100;
            else if (title.startsWith(normalizedQuery)) score = 80;
            else if (title.includes(normalizedQuery)) score = 60;
            else if (searchableFields.slice(1).some(field => field.includes(normalizedQuery))) score = 30;

            return score ? { anime, score } : null;
        })
        .filter(Boolean)
        .sort((left, right) => right.score - left.score || left.anime.title.localeCompare(right.anime.title, 'id'))
        .map(result => result.anime);
}

function getAnimeStatusLabel(status) {
    return status === 'Hiatus' ? 'Libur/Tamat' : status;
}

function getAnimeStatusBadge(status) {
    const label = getAnimeStatusLabel(status);
    const colorClass = label === 'Ongoing'
        ? 'bg-green-500/20 text-green-400'
        : label === 'Completed'
            ? 'bg-yellow-500/20 text-yellow-300'
            : label === 'Libur/Tamat'
                ? 'bg-red-500/20 text-red-400'
                : 'bg-dark-700 text-gray-300';
    return `<span class="inline-block rounded-full px-2 py-0.5 text-xs ${colorClass}">${escapeHtml(label)}</span>`;
}

function renderPoster(poster, alt, className) {
    const fallback = getPosterPlaceholder();
    return `<img src="${escapeHtml(poster || fallback)}" alt="${escapeHtml(alt)}" class="${className}" onerror="this.onerror=null;this.src='${fallback}'">`;
}

function getUserDisplayName(user) {
    if (user.email) return user.email.split('@')[0] || user.username;
    if (user.displayName) return user.displayName;
    return user.username.replace(/_[a-f0-9]{16}$/i, '');
}

const defaultAvatarPresets = [
    { id: 'cat', label: 'Kucing', icon: 'fa-cat', color: 'text-amber-300', background: 'bg-amber-500/15' },
    { id: 'fox', label: 'Rubah', icon: 'fa-paw', color: 'text-orange-300', background: 'bg-orange-500/15' },
    { id: 'ghost', label: 'Hantu', icon: 'fa-ghost', color: 'text-cyan-300', background: 'bg-cyan-500/15' },
    { id: 'dragon', label: 'Naga', icon: 'fa-dragon', color: 'text-emerald-300', background: 'bg-emerald-500/15' },
    { id: 'star', label: 'Bintang', icon: 'fa-star', color: 'text-yellow-300', background: 'bg-yellow-500/15' },
    { id: 'robot', label: 'Robot', icon: 'fa-robot', color: 'text-violet-300', background: 'bg-violet-500/15' }
];

const animeGenres = [
    'Movie', 'Action', 'Adventure', 'Comedy', 'Demons', 'Drama', 'Ecchi',
    'Fantasy', 'Game', 'Harem', 'Historical', 'Horror', 'Josei', 'Magic',
    'Martial Arts', 'Mecha', 'Military', 'Music', 'Mystery', 'Psychological',
    'Parody', 'Police', 'Romance', 'Samurai', 'School', 'Sci-Fi', 'Seinen',
    'Shoujo', 'Shoujo Ai', 'Shounen', 'Slice of Life', 'Sports', 'Space',
    'Super Power', 'Supernatural', 'Thriller', 'Vampire', 'Isekai'
];

function renderUserAvatar(user, sizeClass) {
    if (user.avatarUrl) {
        const preset = user.avatarUrl.startsWith('default:')
            ? defaultAvatarPresets.find(item => item.id === user.avatarUrl.slice('default:'.length))
            : null;
        if (preset) {
            return `<div class="${sizeClass} rounded-full ${preset.background} ${preset.color} flex items-center justify-center"><i class="fas ${preset.icon}"></i></div>`;
        }
        return `<img src="${escapeHtml(user.avatarUrl)}" alt="Foto profil" class="${sizeClass} rounded-full object-cover">`;
    }
    const initial = getUserDisplayName(user)[0]?.toUpperCase() || '?';
    return `<div class="${sizeClass} rounded-full bg-gradient-to-r from-primary-500 to-accent-500 flex items-center justify-center text-white font-bold">${escapeHtml(initial)}</div>`;
}

function formatCommentDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short'
    });
}

function watchHistoryStorageKey(user) {
    return user && Number.isInteger(user.id)
        ? `anistreamWatchHistory:user:${user.id}`
        : 'anistreamWatchHistory:anonymous';
}

function loadWatchHistory(user) {
    try {
        const history = JSON.parse(localStorage.getItem(watchHistoryStorageKey(user)) || '[]');
        if (!Array.isArray(history)) throw new Error('Format riwayat tontonan tidak valid.');
        return history.filter(item =>
            item && Number.isInteger(item.animeId) && typeof item.lastWatchedAt === 'string'
        );
    } catch (error) {
        console.error('Riwayat tontonan tidak dapat dimuat.', error);
        return [];
    }
}

const localStorageKeys = {
    animes: 'anistream:animes',
    user: 'anistream:user',
    comments: 'anistream:comments',
    reports: 'anistream:reports',
    complaints: 'anistream:complaints',
    bookmarks: 'anistream:bookmarks',
    adminCredential: 'anistream:admin-credential',
    deletedAnimeTitles: 'anistream:deleted-anime-titles'
};

function readLocalData(key, fallback) {
    try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : JSON.parse(value);
    } catch (error) {
        console.error(`Data lokal "${key}" tidak dapat dimuat.`, error);
        return fallback;
    }
}

function persistLocalData() {
    try {
        localStorage.setItem(localStorageKeys.animes, JSON.stringify(state.animes));
        localStorage.setItem(localStorageKeys.user, JSON.stringify(state.user));
        localStorage.setItem(localStorageKeys.comments, JSON.stringify(state.allComments));
        localStorage.setItem(localStorageKeys.reports, JSON.stringify(state.adminReports));
        localStorage.setItem(localStorageKeys.complaints, JSON.stringify(state.adminComplaints));
        if (state.user) {
            localStorage.setItem(`${localStorageKeys.bookmarks}:${state.user.id}`, JSON.stringify(state.bookmarks));
        }
        return true;
    } catch (error) {
        console.error('Data AniStream tidak dapat disimpan di browser.', error);
        showError(new Error('Penyimpanan browser penuh atau tidak tersedia. Hapus sebagian data lokal lalu coba lagi.'));
        return false;
    }
}

const state = {
    user: null, // { username, role: 'user' | 'admin' }
    view: 'home', // home, watch, profile, schedule, admin
    currentAnimeId: null,
    currentEpisodeNumber: null,
    profileEditing: null,
    manageEpisodesAnimeId: null,
    manageScheduleAnimeId: null,
    addAnimeModalOpen: false,
    errorMessage: '',
    theaterMode: false,
    searchQuery: '',
    adminSearchQuery: '',
    adminSearchExpanded: false,
    adminSearchLoading: false,
    adminSearchSuggestionsOpen: false,
    searchExpanded: false,
    searchLoading: false,
    searchSuggestionsOpen: false,
    mobileMenuOpen: false,
    filters: { genre: '', status: 'All', type: 'All' },
    watchHistory: [],
    allComments: [],
    trendingIndex: 0,
    trendingTimer: null,
    animes: [
        {
            id: 1, title: "Kimi no Nawa",
            poster: "assets/yourname.jpg",
            banner: "assets/yourname.jpg",
            embedUrl: "https://play.xtwap.top/hls.php?link=RuKNL8SHKYi6dwGobm0MM20Y1uz9Zq2brYZAimzXUPyidblosJmAR7rNLBcbDSBgzQ0%2B1BvcgjbAJG%2F8pEOztiCv3M45sAzGTkAaFmocka6%2BPfYIorH%2FQR8L5ry5hG611DJcJT8X2SvYpIo0wxIKbjIlZRzkBChTOdtXQu%2FsfrF8%2BiXe%2B68sEtf3PqcBh38ertRRRFA%3D",
            synopsis: "Mitsuha dan Taki, dua remaja yang tidak saling mengenal, tiba-tiba bertukar tubuh dan berusaha menemukan satu sama lain.",
            genre: ["Drama", "Romance", "Supernatural"], rating: 4.8, status: "Completed", type: "Movie", season: "Summer 2016",
            episodes: []
        },
        {
            id: 2, title: "Tenki no Ko",
            poster: "assets/tenki-no-ko.png",
            banner: "assets/tenki-no-ko.png",
            embedUrl: "https://play.xtwap.top/hls.php?link=Kan4NO6sH46QyJWurGv4TH5d9w6CdDw3UevNSwvgRxouy7FHgfuhCMWk389fR6LUhczSx2qHgHxIty4ZbxASnG9AdFaa10cdgnPAKxfLH3ssJ3h8A5KvZlT33e%2FSGBzXC5oXIDnMmMmYJSF6egkqaS0DBQ%2B15McG%2FxHm4%2Bc9F8IJqzT5wOtht%2BYnf0Fdok2yFiqlUkc%3D",
            synopsis: "Hodaka bertemu Hina, seorang gadis yang memiliki kemampuan untuk menghadirkan cuaca cerah di tengah hujan Tokyo.",
            genre: ["Drama", "Fantasy", "Romance"], rating: 4.7, status: "Completed", type: "Movie", season: "Summer 2019",
            episodes: []
        },
        {
            id: 3, title: "Koe no Katachi",
            poster: "assets/koe-no-katachi.png",
            banner: "assets/koe-no-katachi.png",
            embedUrl: "https://play.xtwap.top/hls.php?link=ic9rpp0LACupmbS0aW8TSpVNy%2FVNNJGMRxgXEuKRNJ5rkNM8IRfIYMNAtSvHBm4Yd4YDMSk%2BFNc3jZyxWuTkSzzpIwfxjuSD0UNqVY6tIsZxYW0c9%2Bgbum5x66fMYeVypvzaT%2BV7u2O1YLsOJcrKe09PzpuSKHOdiZcQFdPcp7dNH6%2FyeqFo5pCaAC6ZSI8%2FMG6Z95Y%3D",
            synopsis: "Shoya berusaha menebus kesalahannya di masa lalu dan membangun kembali hubungan dengan Shoko, seorang teman sekolah yang tuli.",
            genre: ["Drama", "Romance"], rating: 4.8, status: "Completed", type: "Movie", season: "Fall 2016",
            episodes: []
        }
    ],
    bookmarks: [],
    comments: [],
    replyToCommentId: null,
    openCommentMenuId: null,
    adminReports: [],
    adminReportsLoaded: false,
    adminReportsError: '',
    adminComplaints: [],
    adminComplaintsLoaded: false,
    adminComplaintsError: '',
    userComplaints: [],
    userComplaintsLoaded: false,
    userComplaintsError: ''
};

function setCurrentUser(user) {
    state.user = user;
    state.watchHistory = loadWatchHistory(user);
    state.bookmarks = user
        ? readLocalData(`${localStorageKeys.bookmarks}:${user.id}`, [])
        : [];
}

// ==========================================
// 2. CORE FUNCTIONS & RENDER ENGINE
// ==========================================
function showError(error) {
    console.error(error);
    state.errorMessage = error.message || 'Terjadi kesalahan. Silakan coba lagi.';
    showNotification(state.errorMessage, 'error');
}

function showNotification(message, type = 'success') {
    const existing = document.getElementById('appNotification');
    if (existing) existing.remove();
    const isError = type === 'error';
    const isDeleteSuccess = type === 'delete-success';
    const notification = document.createElement('div');
    notification.id = 'appNotification';
    notification.className = `fixed top-5 right-5 z-[200] w-[calc(100%-2.5rem)] max-w-md rounded-xl border ${isError ? 'border-red-500/40' : isDeleteSuccess ? 'border-green-400/60 comment-delete-notification' : 'border-primary-500/40'} bg-dark-800/95 p-4 shadow-2xl shadow-black/40 backdrop-blur-xl`;
    notification.setAttribute('role', isError ? 'alert' : 'status');
    notification.innerHTML = `
        <div class="flex items-start gap-3">
            <i class="fas ${isError ? 'fa-circle-exclamation text-red-400' : isDeleteSuccess ? 'fa-circle-check comment-delete-check' : 'fa-circle-check text-primary-400'} mt-0.5"></i>
            <div class="flex-grow">
                <p class="font-semibold text-white">${isError ? 'Terjadi kendala' : isDeleteSuccess ? 'Berhasil dihapus' : 'Berhasil'}</p>
                <p class="mt-1 text-sm text-gray-300">${escapeHtml(message)}</p>
            </div>
            <button type="button" class="text-gray-400 hover:text-white" aria-label="Tutup notifikasi"><i class="fas fa-times"></i></button>
        </div>`;
    const dismiss = () => {
        notification.remove();
        if (isError && state.errorMessage === message) state.errorMessage = '';
    };
    notification.querySelector('button').addEventListener('click', dismiss);
    document.body.appendChild(notification);
    window.setTimeout(dismiss, 6000);
}

function showConfirmation(message, onConfirm) {
    const existing = document.getElementById('appConfirmation');
    if (existing) existing.remove();
    const modal = document.createElement('div');
    modal.id = 'appConfirmation';
    modal.className = 'fixed inset-0 z-[200] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm';
    modal.innerHTML = `
        <div class="glass-modal w-full max-w-sm rounded-2xl p-6 shadow-2xl">
            <div class="mb-3 flex items-center gap-3">
                <span class="flex h-10 w-10 items-center justify-center rounded-full bg-red-500/15 text-red-400"><i class="fas fa-triangle-exclamation"></i></span>
                <h2 class="text-lg font-bold text-white">Konfirmasi</h2>
            </div>
            <p class="text-sm leading-relaxed text-gray-300">${escapeHtml(message)}</p>
            <div class="mt-6 flex justify-end gap-3">
                <button type="button" data-action="cancel" class="rounded-lg border border-gray-600 px-4 py-2 text-sm text-gray-300 hover:bg-white/5">Batal</button>
                <button type="button" data-action="confirm" class="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500">Hapus</button>
            </div>
        </div>`;
    modal.querySelector('[data-action="cancel"]').addEventListener('click', () => modal.remove());
    modal.querySelector('[data-action="confirm"]').addEventListener('click', () => {
        modal.remove();
        onConfirm();
    });
    document.body.appendChild(modal);
}

function render() {
    const app = document.getElementById('app');
    app.innerHTML = '';
    
    if (state.view !== 'profile') app.innerHTML += renderNavbar();
    
    // Render Main Content based on View
    const main = document.createElement('main');
    main.className = `flex-grow container mx-auto px-4 py-6 ${state.theaterMode ? 'theater-mode' : ''}`;
    if (state.view === 'home') main.innerHTML = renderHome();
    else if (state.view === 'watch') main.innerHTML = renderWatch();
    else if (state.view === 'profile') main.innerHTML = renderProfile();
    else if (state.view === 'schedule') main.innerHTML = renderReleaseSchedule();
    else if (state.view === 'admin') main.innerHTML = renderAdmin();
    else if (state.view === 'reports') main.innerHTML = renderAdminReports();
    else if (state.view === 'inbox') main.innerHTML = renderAdminInbox();
    else if (state.view === 'userInbox') main.innerHTML = renderUserInbox();

    app.appendChild(main);
    // Re-attach event listeners for dynamic elements
    attachEventListeners();
    if (state.view === 'home') {
        window.setTimeout(startTrendingCarousel, 0);
    } else if (state.trendingTimer) {
        window.clearInterval(state.trendingTimer);
        state.trendingTimer = null;
    }
}

function attachEventListeners() {
    const profileAvatarInput = document.getElementById('profileAvatar');
    if (profileAvatarInput) {
        profileAvatarInput.addEventListener('click', () => {
            profileAvatarInput.value = '';
        });
        profileAvatarInput.addEventListener('change', handleAvatarUpload);
    }

    const syncSearch = (input) => {
        if (!input) return;
        const activeElement = document.activeElement;
        state.searchQuery = input.value.toLowerCase();
        state.searchLoading = normalizeSearchText(input.value).length > 0;
        state.searchSuggestionsOpen = normalizeSearchText(input.value).length > 0;
        const searchShell = input.closest('.header-live-search');
        if (searchShell && state.searchLoading && !searchShell.querySelector('.header-search-loading')) {
            searchShell.insertAdjacentHTML('beforeend', '<span class="header-search-loading" aria-label="Memuat hasil pencarian"></span>');
        } else if (searchShell && !state.searchLoading) {
            searchShell.querySelector('.header-search-loading')?.remove();
        }
        window.clearTimeout(syncSearch.timer);
        syncSearch.timer = window.setTimeout(() => {
            state.searchLoading = false;
            input.closest('.header-live-search')?.querySelector('.header-search-loading')?.remove();
            updateHomeSearchResults();
            const nextInput = document.getElementById(input.id);
            if (nextInput && activeElement && activeElement.id === input.id) {
                nextInput.focus();
                const length = nextInput.value.length;
                nextInput.setSelectionRange(length, length);
            }
        }, 260);
        updateSearchSuggestionPanel(input);
    };

    const searchInput = document.getElementById('headerSearchInput');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => syncSearch(e.target));
    }

    const mobileSearchInput = document.getElementById('mobileHeaderSearchInput');
    if (mobileSearchInput) {
        mobileSearchInput.addEventListener('input', (event) => syncSearch(event.target));
    }

    const adminSearchInput = document.getElementById('adminAnimeSearch');
    if (adminSearchInput) {
        adminSearchInput.addEventListener('input', (event) => {
            state.adminSearchQuery = event.target.value;
            state.adminSearchLoading = normalizeSearchText(event.target.value).length > 0;
            state.adminSearchSuggestionsOpen = normalizeSearchText(event.target.value).length > 0;
            const adminShell = event.target.closest('.admin-live-search');
            if (adminShell && state.adminSearchLoading && !adminShell.querySelector('.header-search-loading')) {
                adminShell.insertAdjacentHTML('beforeend', '<span class="header-search-loading" aria-label="Memuat hasil pencarian"></span>');
            } else if (adminShell && !state.adminSearchLoading) {
                adminShell.querySelector('.header-search-loading')?.remove();
            }
            if (adminShell) {
                let clearButton = adminShell.querySelector('.admin-search-clear');
                if (state.adminSearchQuery && !clearButton) {
                    clearButton = document.createElement('button');
                    clearButton.type = 'button';
                    clearButton.className = 'admin-search-clear';
                    clearButton.setAttribute('aria-label', 'Hapus pencarian');
                    clearButton.innerHTML = '<i class="fas fa-times"></i>';
                    clearButton.onclick = clearAdminAnimeSearch;
                    adminShell.appendChild(clearButton);
                } else if (!state.adminSearchQuery && clearButton) {
                    clearButton.remove();
                }
            }
            window.clearTimeout(adminSearchInput.adminSearchTimer);
            adminSearchInput.adminSearchTimer = window.setTimeout(() => {
                state.adminSearchLoading = false;
                adminSearchInput.closest('.admin-live-search')?.querySelector('.header-search-loading')?.remove();
                updateAdminTableResults();
                const nextInput = document.getElementById('adminAnimeSearch');
                if (nextInput) {
                    nextInput.focus();
                    const length = nextInput.value.length;
                    nextInput.setSelectionRange(length, length);
                }
            }, 260);
            updateAdminSearchSuggestionPanel(event.target);
        });
    }

    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    if (mobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', () => {
            state.mobileMenuOpen = !state.mobileMenuOpen;
            render();
        });
    }

}

function closeNavigationMenu() {
    state.mobileMenuOpen = false;
    const mobileMenu = document.getElementById('mobileMenu');
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    if (mobileMenu) mobileMenu.classList.add('hidden');
    if (mobileMenuBtn) {
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
        mobileMenuBtn.setAttribute('aria-label', 'Buka menu navigasi');
        mobileMenuBtn.innerHTML = '<i class="fas fa-bars" aria-hidden="true"></i><span class="sr-only">Buka menu navigasi</span>';
    }
}

function handleNavigationOutsideClick(event) {
    const liveSearch = event.target.closest?.('.header-live-search');
    const adminLiveSearch = event.target.closest?.('.admin-live-search');
    if (adminLiveSearch) return;
    if (!adminLiveSearch && (state.adminSearchExpanded || state.adminSearchSuggestionsOpen)) {
        state.adminSearchExpanded = false;
        state.adminSearchSuggestionsOpen = false;
        state.adminSearchLoading = false;
        const shell = document.querySelector('.admin-live-search');
        if (shell) {
            shell.classList.remove('is-expanded');
            shell.querySelector('.header-search-loading')?.remove();
            shell.querySelector('.admin-search-clear')?.remove();
            shell.querySelector('.live-search-suggestions')?.setAttribute('aria-hidden', 'true');
            const input = shell.querySelector('#adminAnimeSearch');
            if (input) input.value = '';
        }
        state.adminSearchQuery = '';
        updateAdminTableResults();
        return;
    }
    if (!liveSearch && (state.searchExpanded || state.searchSuggestionsOpen)) {
        state.searchExpanded = false;
        state.searchSuggestionsOpen = false;
        state.searchLoading = false;
        render();
        return;
    }
    if (!state.mobileMenuOpen) return;
    const menu = document.getElementById('mobileMenu');
    const button = document.getElementById('mobileMenuBtn');
    if (menu?.contains(event.target) || button?.contains(event.target)) return;
    closeNavigationMenu();
}

function highlightSearchMatch(title, query) {
    const safeTitle = escapeHtml(title);
    const safeQuery = String(query || '').trim();
    if (!safeQuery) return safeTitle;
    const escapedQuery = safeQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return safeTitle.replace(new RegExp(`(${escapedQuery})`, 'ig'), '<strong>$1</strong>');
}

function renderLiveSearchSuggestions(inputId) {
    if (!normalizeSearchText(state.searchQuery)) return '';
    const matches = searchAdminAnimes(state.animes, state.searchQuery).slice(0, 5);
    if (!matches.length) {
        return `<div class="live-search-empty"><i class="fas fa-search"></i><span>Tidak ada hasil untuk "<strong>${escapeHtml(state.searchQuery)}</strong>"</span></div>`;
    }
    return matches.map((anime, index) => `
        <button type="button" class="live-search-suggestion" data-anime-id="${anime.id}" style="--suggestion-delay:${index * 55}ms" onclick="selectSearchSuggestion(${anime.id})">
            ${renderPoster(anime.poster, anime.title, 'live-search-poster')}
            <span class="live-search-copy">
                <span class="live-search-title">${highlightSearchMatch(anime.title, state.searchQuery)}</span>
                <span class="live-search-meta">${escapeHtml(anime.type)} · ${escapeHtml(getAnimeStatusLabel(anime.status))}</span>
            </span>
            <i class="fas fa-arrow-turn-down-right live-search-arrow" aria-hidden="true"></i>
        </button>
    `).join('');
}

function updateSearchSuggestionPanel(input) {
    if (!input) return;
    const panel = document.querySelector(`.live-search-suggestions[data-search-input="${input.id}"]`);
    if (!panel) return;
    panel.innerHTML = renderLiveSearchSuggestions(input.id);
    panel.classList.toggle('is-open', Boolean(normalizeSearchText(input.value)));
    panel.setAttribute('aria-hidden', normalizeSearchText(input.value) ? 'false' : 'true');
}

function renderAdminLiveSearchSuggestions() {
    if (!normalizeSearchText(state.adminSearchQuery)) return '';
    const matches = searchAdminAnimes(state.animes, state.adminSearchQuery).slice(0, 5);
    if (!matches.length) {
        return `<div class="live-search-empty"><i class="fas fa-search"></i><span>Tidak ada hasil untuk "<strong>${escapeHtml(state.adminSearchQuery)}</strong>"</span></div>`;
    }
    return matches.map((anime, index) => `
        <button type="button" class="live-search-suggestion" style="--suggestion-delay:${index * 55}ms" onclick="selectAdminSearchSuggestion(${anime.id})">
            ${renderPoster(anime.poster, anime.title, 'live-search-poster')}
            <span class="live-search-copy">
                <span class="live-search-title">${highlightSearchMatch(anime.title, state.adminSearchQuery)}</span>
                <span class="live-search-meta">${escapeHtml(anime.type)} · ${escapeHtml(getAnimeStatusLabel(anime.status))}</span>
            </span>
            <i class="fas fa-arrow-turn-down-right live-search-arrow" aria-hidden="true"></i>
        </button>
    `).join('');
}

function updateAdminSearchSuggestionPanel(input) {
    if (!input) return;
    const panel = document.querySelector(`.live-search-suggestions[data-search-input="${input.id}"]`);
    if (!panel) return;
    panel.innerHTML = renderAdminLiveSearchSuggestions();
    panel.classList.toggle('is-open', Boolean(normalizeSearchText(input.value)));
    panel.setAttribute('aria-hidden', normalizeSearchText(input.value) ? 'false' : 'true');
}

function updateHomeSearchResults() {
    if (state.view !== 'home') return;
    const section = document.getElementById('homeSearchResults');
    if (!section) return;
    const filteredAnimes = state.animes.filter(anime => {
        const matchSearch = normalizeSearchText(anime.title).includes(normalizeSearchText(state.searchQuery));
        const matchGenre = !state.filters.genre || anime.genre.includes(state.filters.genre);
        return matchSearch && matchGenre;
    });
    section.classList.toggle('hidden', !normalizeSearchText(state.searchQuery));
    section.innerHTML = normalizeSearchText(state.searchQuery) ? `
        <h2 class="text-xl font-bold mb-4">Hasil Pencarian</h2>
        ${filteredAnimes.length ? `
            <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 md:gap-6">
                ${filteredAnimes.map(anime => renderAnimeCard(anime)).join('')}
            </div>
        ` : '<div class="glass rounded-xl p-6 text-center text-gray-500">Anime tidak ditemukan.</div>'}
    ` : '';
}

function updateAdminTableResults() {
    if (state.view !== 'admin') return;
    const tbody = document.getElementById('adminAnimeTableBody');
    if (!tbody) return;
    const filteredAnimes = searchAdminAnimes(state.animes, state.adminSearchQuery);
    tbody.innerHTML = filteredAnimes.length ? filteredAnimes.map(anime => `
        <tr class="hover:bg-dark-700/30 transition-colors">
            <td class="px-6 py-4 font-medium text-white flex items-center gap-3">
                ${renderPoster(anime.poster, anime.title, 'w-10 h-14 object-cover rounded')}
                ${escapeHtml(anime.title)}
            </td>
            <td class="px-6 py-4">${escapeHtml(anime.genre.slice(0, 2).join(', '))}</td>
            <td class="px-6 py-4">${getAnimeStatusBadge(anime.status)}</td>
            <td class="px-6 py-4">${anime.releaseDay && anime.releaseTime ? `${releaseDayLabels[anime.releaseDay] || escapeHtml(anime.releaseDay)} ${escapeHtml(String(anime.releaseTime).slice(0, 5))}` : '<span class="text-gray-500">Belum dijadwalkan</span>'}</td>
            <td class="px-6 py-4 text-yellow-400"><i class="fas fa-star mr-1"></i>${anime.rating}</td>
            <td class="px-6 py-4 text-right space-x-2">
                <button onclick="openManageScheduleModal(${anime.id})" class="text-emerald-400 hover:text-emerald-300" title="Atur jadwal rilis dan status"><i class="fas fa-calendar-days"></i></button>
                <button onclick="openManageEpisodesModal(${anime.id})" class="text-primary-400 hover:text-primary-300" title="Kelola episode"><i class="fas fa-film"></i></button>
                <button type="button" onclick="deleteAnime(${anime.id})" class="text-red-400 hover:text-red-300" title="Hapus anime" aria-label="Hapus ${escapeHtml(anime.title)}"><i class="fas fa-trash"></i></button>
            </td>
        </tr>
    `).join('') : `
        <tr>
            <td colspan="6" class="px-6 py-10 text-center text-gray-500">
                <i class="fas fa-search mb-3 text-2xl"></i>
                <p>${state.adminSearchQuery ? `Tidak ada anime yang cocok dengan "${escapeHtml(state.adminSearchQuery)}".` : 'Belum ada anime di katalog.'}</p>
            </td>
        </tr>
    `;
}

function toggleLiveSearch() {
    state.searchExpanded = !state.searchExpanded;
    render();
    if (state.searchExpanded) {
        window.setTimeout(() => document.getElementById('headerSearchInput')?.focus(), 180);
    }
}

function closeLiveSearch() {
    state.searchExpanded = false;
    state.searchSuggestionsOpen = false;
    state.searchLoading = false;
    state.searchQuery = '';
    render();
}

function selectSearchSuggestion(animeId) {
    state.searchQuery = '';
    state.searchExpanded = false;
    state.searchSuggestionsOpen = false;
    navigate('watch', animeId);
}

function toggleAdminLiveSearch() {
    state.adminSearchExpanded = !state.adminSearchExpanded;
    const shell = document.querySelector('.admin-live-search');
    if (!shell) return;
    shell.classList.toggle('is-expanded', state.adminSearchExpanded);
    const trigger = shell.querySelector('.header-search-trigger');
    if (trigger) {
        trigger.setAttribute('aria-expanded', state.adminSearchExpanded ? 'true' : 'false');
        trigger.setAttribute('aria-label', state.adminSearchExpanded ? 'Tutup pencarian admin' : 'Buka pencarian admin');
        trigger.innerHTML = `<i class="fas ${state.adminSearchExpanded ? 'fa-times' : 'fa-search'}" aria-hidden="true"></i>`;
    }
    if (state.adminSearchExpanded) {
        window.setTimeout(() => document.getElementById('adminAnimeSearch')?.focus(), 180);
    } else {
        closeAdminLiveSearch();
    }
}

function closeAdminLiveSearch() {
    state.adminSearchExpanded = false;
    state.adminSearchSuggestionsOpen = false;
    state.adminSearchLoading = false;
    state.adminSearchQuery = '';
    const shell = document.querySelector('.admin-live-search');
    if (!shell) return;
    shell.classList.remove('is-expanded');
    shell.querySelector('.header-search-loading')?.remove();
    shell.querySelector('.admin-search-clear')?.remove();
    const input = shell.querySelector('#adminAnimeSearch');
    if (input) input.value = '';
    const panel = shell.querySelector('.live-search-suggestions');
    if (panel) {
        panel.innerHTML = '';
        panel.setAttribute('aria-hidden', 'true');
    }
    const trigger = shell.querySelector('.header-search-trigger');
    if (trigger) {
        trigger.setAttribute('aria-expanded', 'false');
        trigger.setAttribute('aria-label', 'Buka pencarian admin');
        trigger.innerHTML = '<i class="fas fa-search" aria-hidden="true"></i>';
    }
    updateAdminTableResults();
}

function selectAdminSearchSuggestion(animeId) {
    const anime = state.animes.find(item => item.id === animeId);
    if (!anime) return;
    state.adminSearchQuery = anime.title;
    state.adminSearchSuggestionsOpen = false;
    state.adminSearchExpanded = true;
    const shell = document.querySelector('.admin-live-search');
    if (!shell) return;
    shell.classList.add('is-expanded');
    const input = shell.querySelector('#adminAnimeSearch');
    if (input) {
        input.value = anime.title;
        input.focus();
        const length = input.value.length;
        input.setSelectionRange(length, length);
    }
    const panel = shell.querySelector('.live-search-suggestions');
    if (panel) {
        panel.innerHTML = '';
        panel.setAttribute('aria-hidden', 'true');
    }
    updateAdminTableResults();
}

function handleNavigationEscape(event) {
    if (event.key !== 'Escape') return;
    if (state.adminSearchSuggestionsOpen || state.adminSearchExpanded) {
        closeAdminLiveSearch();
        return;
    }
    if (state.searchSuggestionsOpen || state.searchExpanded) {
        closeLiveSearch();
        return;
    }
    if (state.mobileMenuOpen) {
        closeNavigationMenu();
        document.getElementById('mobileMenuBtn')?.focus();
    }
}

// ==========================================
// 3. COMPONENT RENDERERS
// ==========================================
function renderNavbar() {
    const isAdmin = state.user?.role === 'admin';
    const genres = [...new Set([...animeGenres, ...state.animes.flatMap(anime => anime.genre)])]
        .sort((left, right) => left.localeCompare(right));
    const renderGenreFilter = idPrefix => `
        <div class="genre-picker relative w-full">
            <button type="button" id="${idPrefix}GenrePickerToggle" onclick="toggleGenrePicker('${idPrefix}')" aria-expanded="false" aria-controls="${idPrefix}GenrePickerPanel" class="flex w-full items-center justify-between gap-3 rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-left text-sm text-white transition-colors hover:border-primary-500 focus:outline-none focus:border-primary-500">
                <span class="flex min-w-0 items-center gap-2"><i class="fas fa-filter text-primary-400"></i><span class="truncate">${state.filters.genre ? escapeHtml(state.filters.genre) : 'Pilih genre'}</span></span>
                <i class="fas fa-chevron-down genre-picker-chevron text-xs text-gray-400"></i>
            </button>
            <div id="${idPrefix}GenrePickerPanel" class="genre-picker-panel hidden" aria-label="Pilih genre anime">
                <button type="button" onclick="updateFilter('genre', '')" aria-pressed="${!state.filters.genre}" class="genre-option genre-option-all ${!state.filters.genre ? 'is-selected' : ''}">
                    <span>Pilih genre</span>
                    <i class="fas fa-check ${!state.filters.genre ? '' : 'invisible'}"></i>
                </button>
                <div class="genre-options-grid">
                    ${genres.map(genre => `
                        <button type="button" onclick="updateFilter('genre', ${escapeHtml(JSON.stringify(genre))})" aria-pressed="${state.filters.genre === genre}" class="genre-option ${state.filters.genre === genre ? 'is-selected' : ''}">
                            <span class="truncate">${escapeHtml(genre)}</span>
                            <i class="fas fa-check ${state.filters.genre === genre ? '' : 'invisible'}"></i>
                        </button>
                    `).join('')}
                </div>
            </div>
        </div>`;
    
    return `
    <nav class="glass sticky top-0 z-40 border-b border-white/5">
        <div class="container mx-auto flex items-center justify-between gap-4 px-4 py-3">
            <div class="flex cursor-pointer items-center" onclick="navigate('home')">
                <img src="assets/anistream-logo.png" alt="AniStream" class="h-9 w-auto max-w-[42vw] object-contain">
            </div>
            <div class="ml-auto flex items-center justify-end gap-2">
                <div class="header-live-search ${state.searchExpanded ? 'is-expanded' : ''}">
                    <button type="button" class="header-search-trigger" onclick="toggleLiveSearch()" aria-expanded="${state.searchExpanded}" aria-label="${state.searchExpanded ? 'Tutup pencarian' : 'Buka pencarian'}">
                        <i class="fas ${state.searchExpanded ? 'fa-times' : 'fa-search'}" aria-hidden="true"></i>
                    </button>
                    <input id="headerSearchInput" type="text" value="${escapeHtml(state.searchQuery)}" placeholder="Cari anime..." autocomplete="off" aria-label="Cari anime">
                    ${state.searchLoading ? '<span class="header-search-loading" aria-label="Memuat hasil pencarian"></span>' : ''}
                    <div class="live-search-suggestions" data-search-input="headerSearchInput" aria-hidden="${normalizeSearchText(state.searchQuery) ? 'false' : 'true'}">
                        ${renderLiveSearchSuggestions('headerSearchInput')}
                    </div>
                </div>
                <button id="mobileMenuBtn" type="button" aria-controls="mobileMenu" aria-expanded="${state.mobileMenuOpen}" aria-label="${state.mobileMenuOpen ? 'Tutup' : 'Buka'} menu navigasi" class="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-gray-200 transition hover:border-primary-500/60 hover:text-white focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <i class="fas ${state.mobileMenuOpen ? 'fa-times' : 'fa-bars'} text-lg" aria-hidden="true"></i>
                    <span class="sr-only">${state.mobileMenuOpen ? 'Tutup' : 'Buka'} menu navigasi</span>
                </button>
            </div>
        </div>

        <div id="mobileMenu" class="nav-menu-panel ${state.mobileMenuOpen ? '' : 'hidden'} absolute inset-x-0 top-full max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-white/10 bg-dark-800/95 p-4 shadow-2xl backdrop-blur-xl">
            <div class="container mx-auto space-y-5">
                <section aria-label="Pencarian">
                    <label for="headerSearchInput" class="mb-2 block text-xs font-semibold uppercase tracking-wider text-gray-400">Cari anime</label>
                    <div class="relative">
                        <i class="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"></i>
                        <input id="mobileHeaderSearchInput" type="text" value="${escapeHtml(state.searchQuery)}" placeholder="Cari anime..." autocomplete="off" class="w-full bg-dark-900 border border-gray-700 rounded-lg pl-10 pr-4 py-2.5 focus:outline-none focus:border-primary-500 transition-colors text-sm text-white">
                        <div class="live-search-suggestions mobile-live-search-suggestions" data-search-input="mobileHeaderSearchInput" aria-hidden="${normalizeSearchText(state.searchQuery) ? 'false' : 'true'}">
                            ${renderLiveSearchSuggestions('mobileHeaderSearchInput')}
                        </div>
                    </div>
                    ${state.view === 'home' ? `<div class="mt-3">${renderGenreFilter('menu')}</div>` : ''}
                </section>

                <section aria-label="Navigasi">
                    <h2 class="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-400">Navigasi</h2>
                    <div class="grid gap-1 sm:grid-cols-2">
                        <button type="button" onclick="navigate('home')" aria-current="${state.view === 'home' ? 'page' : 'false'}" class="nav-menu-item ${state.view === 'home' ? 'is-active' : ''}"><i class="fas fa-house w-5 text-center"></i>Beranda</button>
                        <button type="button" onclick="navigate('schedule')" aria-current="${state.view === 'schedule' ? 'page' : 'false'}" class="nav-menu-item ${state.view === 'schedule' ? 'is-active' : ''}"><i class="fas fa-calendar-days w-5 text-center"></i>Jadwal Rilis</button>
                    </div>
                </section>

                ${isAdmin ? `
                    <section aria-label="Menu admin" class="nav-menu-admin rounded-xl border border-blue-400/25 bg-blue-500/5 p-3">
                        <h2 class="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-300"><i class="fas fa-shield-halved"></i> Area Admin</h2>
                        <div class="grid gap-1 sm:grid-cols-2">
                            <button type="button" onclick="navigate('admin')" aria-current="${state.view === 'admin' ? 'page' : 'false'}" class="nav-menu-item nav-menu-item-admin ${state.view === 'admin' ? 'is-active' : ''}"><i class="fas fa-gauge-high w-5 text-center"></i>Dashboard Admin</button>
                            <button type="button" onclick="navigate('reports')" aria-current="${state.view === 'reports' ? 'page' : 'false'}" class="nav-menu-item nav-menu-item-admin ${state.view === 'reports' ? 'is-active' : ''}"><i class="fas fa-flag w-5 text-center"></i>Laporan</button>
                            <button type="button" onclick="navigate('inbox')" aria-current="${state.view === 'inbox' ? 'page' : 'false'}" class="nav-menu-item nav-menu-item-admin ${state.view === 'inbox' ? 'is-active' : ''}"><i class="fas fa-inbox w-5 text-center"></i>Kotak Masuk</button>
                        </div>
                    </section>
                ` : ''}

                ${state.user ? `
                    <section aria-label="Akun" class="border-t border-white/10 pt-4">
                        <div class="mb-3 flex items-center gap-3">
                            ${renderUserAvatar(state.user, 'h-10 w-10')}
                            <div class="min-w-0">
                                <p class="truncate font-semibold text-white">${escapeHtml(getUserDisplayName(state.user))}</p>
                                <p class="text-xs ${isAdmin ? 'text-blue-300' : 'text-primary-300'}">${isAdmin ? 'Administrator' : 'Pengguna'}</p>
                            </div>
                        </div>
                        <div class="grid gap-1 sm:grid-cols-2">
                            <button type="button" onclick="navigate('profile')" aria-current="${state.view === 'profile' ? 'page' : 'false'}" class="nav-menu-item ${state.view === 'profile' ? 'is-active' : ''}"><i class="fas fa-user w-5 text-center"></i>Profil Saya</button>
                            ${!isAdmin ? `<button type="button" onclick="navigate('userInbox')" aria-current="${state.view === 'userInbox' ? 'page' : 'false'}" class="nav-menu-item ${state.view === 'userInbox' ? 'is-active' : ''}"><i class="fas fa-inbox w-5 text-center"></i>Kotak Masuk</button>` : ''}
                            ${!isAdmin ? `<button type="button" onclick="closeNavigationMenu(); openComplaintModal()" class="nav-menu-item"><i class="fas fa-envelope w-5 text-center"></i>Kirim Keluhan</button>` : ''}
                            <button type="button" onclick="logout()" class="nav-menu-item text-red-300 hover:bg-red-500/10 hover:text-red-200"><i class="fas fa-right-from-bracket w-5 text-center"></i>Keluar</button>
                        </div>
                    </section>
                ` : `
                    <section aria-label="Masuk" class="border-t border-white/10 pt-4">
                        <button type="button" onclick="closeNavigationMenu(); toggleAuthModal()" class="flex w-full items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-500">
                            <i class="fas fa-right-to-bracket" aria-hidden="true"></i>Masuk
                        </button>
                    </section>
                `}
            </div>
        </div>
    </nav>`;
}

function renderDashboardHighlights() {
    const genreFilter = anime => !state.filters.genre || anime.genre.includes(state.filters.genre);
    const recentlyWatched = [...state.watchHistory]
        .sort((a, b) => new Date(b.lastWatchedAt) - new Date(a.lastWatchedAt))
        .map(item => state.animes.find(anime => anime.id === item.animeId))
        .filter(Boolean);
    const sections = [
        {
            title: 'Terakhir Ditonton',
            icon: 'fa-clock-rotate-left',
            iconColor: 'text-accent-500',
            animes: recentlyWatched.slice(0, 5)
        },
        {
            title: 'Koleksi Pilihan',
            icon: 'fa-star',
            iconColor: 'text-emerald-400',
            animes: state.animes
        },
        {
            title: 'Trending',
            icon: 'fa-fire',
            iconColor: 'text-red-500',
            animes: [...state.animes].sort((a, b) => b.rating - a.rating).slice(0, 5)
        },
        {
            title: 'Completed Anime',
            icon: 'fa-check-circle',
            iconColor: 'text-yellow-300',
            animes: state.animes.filter(a => a.status === 'Completed')
        }
    ];

    return `<div class="space-y-8 mb-8">
        ${sections.map(section => {
            const animes = section.animes.filter(genreFilter);
            return `
                <section>
                    <h2 class="text-xl font-bold mb-4 flex items-center gap-2">
                        <i class="fas ${section.icon} ${section.iconColor}"></i>${section.title}
                    </h2>
                    ${animes.length ? `
                        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-6">
                            ${animes.map(anime => renderAnimeCard(anime)).join('')}
                        </div>
                    ` : `<div class="glass rounded-xl p-6 text-center text-gray-500">${section.title === 'Terakhir Ditonton' ? 'Belum ada riwayat tontonan.' : 'Belum ada anime di katalog ini.'}</div>`}
                </section>
            `;
        }).join('')}
    </div>`;
}

function renderHome() {
    if (state.animes.length === 0) {
        return '<div class="glass rounded-2xl p-12 text-center text-gray-400">Belum ada anime di katalog. Admin dapat menambahkan anime melalui dashboard.</div>';
    }
    const trending = [...state.animes]
        .sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0) || b.id - a.id)
        .slice(0, 5);
    if (trending.length === 0) {
        return '<div class="glass rounded-2xl p-12 text-center text-gray-400">Belum ada anime di katalog. Admin dapat menambahkan anime melalui dashboard.</div>';
    }
    state.trendingIndex = Math.min(state.trendingIndex, trending.length - 1);
    const filteredAnimes = state.animes.filter(anime => {
        const matchSearch = anime.title.toLowerCase().includes(state.searchQuery);
        const matchGenre = !state.filters.genre || anime.genre.includes(state.filters.genre);
        return matchSearch && matchGenre;
    });

    return `
    <div id="trendingCarousel" class="trending-carousel relative w-full h-[400px] md:h-[500px] rounded-2xl overflow-hidden mb-8 group">
        ${trending.map((featured, index) => `
            <article class="trending-slide ${index === state.trendingIndex ? 'is-active' : ''}" data-slide="${index}" aria-hidden="${index === state.trendingIndex ? 'false' : 'true'}">
                ${renderPoster(featured.banner || featured.poster, featured.title, 'absolute inset-0 w-full h-full object-cover object-center')}
                <div class="absolute inset-0 bg-gradient-to-t from-dark-900 via-dark-900/60 to-transparent"></div>
                <div class="absolute bottom-0 left-0 p-6 md:p-10 max-w-2xl">
                    <span class="inline-block px-3 py-1 bg-primary-600 text-white text-xs font-bold rounded-full mb-3">TRENDING #${index + 1}</span>
                    <h1 class="text-3xl md:text-5xl font-bold text-white mb-3">${escapeHtml(featured.title)}</h1>
                    <div class="flex items-center gap-3 text-sm text-gray-300 mb-4">
                        <span class="text-yellow-400"><i class="fas fa-star"></i> ${featured.rating}</span>
                        <span>•</span>
                        <span>${escapeHtml(featured.season)}</span>
                        <span>•</span>
                        <span class="px-2 py-0.5 border border-gray-600 rounded text-xs">${escapeHtml(featured.type)}</span>
                        <span>•</span>
                        <span><i class="fas fa-eye"></i> ${Number(featured.views || 0).toLocaleString('id-ID')}</span>
                    </div>
                    <p class="text-gray-300 line-clamp-2 mb-6 text-sm md:text-base">${escapeHtml(featured.synopsis)}</p>
                    <div class="flex gap-3">
                        <button onclick="navigate('watch', ${featured.id})" class="bg-primary-600 hover:bg-primary-500 text-white px-5 py-2 rounded-xl font-semibold flex items-center gap-2 transition-all shadow-lg shadow-primary-500/30">
                            <i class="fas fa-play"></i> Tonton Sekarang
                        </button>
                        <button onclick="toggleBookmark(${featured.id})" ${state.user ? '' : 'disabled aria-disabled="true" title="Masuk untuk menyimpan anime"'} class="glass ${state.user ? 'hover:bg-white/10' : 'cursor-not-allowed opacity-50'} text-white px-3 py-2 rounded-xl transition-all">
                            <i class="${state.bookmarks.includes(featured.id) ? 'fas text-primary-500' : 'far'} fa-bookmark"></i>
                        </button>
                    </div>
                </div>
            </article>
        `).join('')}
        <button type="button" onclick="changeTrendingSlide(-1)" class="trending-arrow trending-arrow-left" aria-label="Slide sebelumnya"><i class="fas fa-chevron-left"></i></button>
        <button type="button" onclick="changeTrendingSlide(1)" class="trending-arrow trending-arrow-right" aria-label="Slide berikutnya"><i class="fas fa-chevron-right"></i></button>
        <div class="trending-dots">
            ${trending.map((_, index) => `<button type="button" onclick="setTrendingSlide(${index})" class="trending-dot ${index === state.trendingIndex ? 'is-active' : ''}" aria-label="Tampilkan trending ${index + 1}"></button>`).join('')}
        </div>
    </div>

    <section id="homeSearchResults" class="${normalizeSearchText(state.searchQuery) ? 'mb-8' : 'hidden'}">
        ${normalizeSearchText(state.searchQuery) ? `
            <h2 class="text-xl font-bold mb-4">Hasil Pencarian</h2>
            ${filteredAnimes.length ? `
                <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-6">
                    ${filteredAnimes.map(anime => renderAnimeCard(anime)).join('')}
                </div>
            ` : '<div class="glass rounded-xl p-6 text-center text-gray-500">Anime tidak ditemukan.</div>'}
        ` : ''}
    </section>
    ${normalizeSearchText(state.searchQuery) ? '' : renderDashboardHighlights()}
    `;
}

function renderAnimeCard(anime) {
    const isBookmarked = state.bookmarks.includes(anime.id);
    const episodes = Array.isArray(anime.episodes) ? anime.episodes : [];
    return `
    <div class="group relative bg-dark-800 rounded-xl overflow-hidden border border-white/5 glass-hover transition-all duration-300 cursor-pointer" onclick="navigate('watch', ${anime.id})">
        <div class="relative aspect-[2/3] overflow-hidden">
            ${renderPoster(anime.poster, anime.title, 'w-full h-full object-cover transition-transform duration-500 group-hover:scale-110')}
            <div class="absolute top-2 left-2 bg-black/60 backdrop-blur-sm px-2 py-1 rounded text-xs font-bold text-white border border-white/10">
                ${escapeHtml(anime.type)}
            </div>
            <div class="absolute top-2 right-2 bg-primary-600 px-2 py-1 rounded text-xs font-bold text-white">
                <i class="fas fa-star text-yellow-300 mr-1"></i>${anime.rating}
            </div>
            <div class="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                <button class="w-10 h-10 rounded-full bg-primary-600 text-white flex items-center justify-center hover:scale-110 transition-transform"><i class="fas fa-play"></i></button>
            </div>
        </div>
        <div class="p-3">
            <h3 class="font-semibold text-white line-clamp-1 group-hover:text-primary-500 transition-colors">${escapeHtml(anime.title)}</h3>
            <div class="flex items-center justify-between mt-2 text-xs text-gray-400">
                ${getAnimeStatusBadge(anime.status)}
                <span>${episodes.length ? `Ep ${episodes.length}` : anime.type === 'Movie' ? 'Film' : 'Belum ada episode'}</span>
            </div>
        </div>
        <button onclick="event.stopPropagation(); toggleBookmark(${anime.id})" ${state.user ? '' : 'disabled aria-disabled="true" title="Masuk untuk menyimpan anime"'} class="absolute bottom-16 right-3 w-8 h-8 rounded-full bg-dark-900/80 border border-white/10 flex items-center justify-center text-gray-400 ${state.user ? 'hover:text-primary-500' : 'cursor-not-allowed opacity-50'} transition-colors">
            <i class="${isBookmarked ? 'fas text-primary-500' : 'far'} fa-bookmark"></i>
        </button>
    </div>
    `;
}

function renderCommentActions(comment, animeId) {
    const isOwnComment = state.user && Number(state.user.id) === Number(comment.user.id);
    const canDeleteComment = isOwnComment || state.user?.role === 'admin';
    const isOpen = state.openCommentMenuId === comment.id;
    return `
        <div class="comment-action-group relative ml-auto" data-comment-id="${comment.id}">
            <button type="button" onclick="toggleCommentMenu(${comment.id})" aria-label="Tindakan komentar" aria-haspopup="menu" aria-expanded="${isOpen}" class="comment-action-toggle flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition hover:bg-white/10 hover:text-white">
                <i class="fas fa-ellipsis-vertical"></i>
            </button>
            <div class="comment-action-menu absolute right-0 top-full z-30 mt-1 min-w-44 rounded-lg border border-white/10 bg-dark-800 p-1 shadow-xl ${isOpen ? '' : 'hidden'}" role="menu">
                ${canDeleteComment ? `<button type="button" onclick="deleteComment(${animeId}, ${comment.id})" role="menuitem" class="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-red-300 transition hover:bg-red-500/10"><i class="fas fa-trash-can w-4"></i>Hapus komentar</button>` : ''}
                ${state.user && !isOwnComment ? `<button type="button" onclick="openCommentReport(${animeId}, ${comment.id})" role="menuitem" class="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-gray-200 transition hover:bg-white/10"><i class="fas fa-flag w-4"></i>Laporkan</button>` : ''}
                <button type="button" onclick="openPublicProfile(${Number(comment.user.id)})" role="menuitem" class="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-gray-200 transition hover:bg-white/10"><i class="fas fa-user w-4"></i>Lihat profil</button>
            </div>
        </div>`;
}

function renderCommentEntry(comment, replies, animeId) {
    const displayName = getUserDisplayName(comment.user);
    return `
        <article class="flex gap-3">
            ${renderUserAvatar(comment.user, 'w-9 h-9 flex-shrink-0')}
            <div class="min-w-0 flex-grow">
                <div class="flex items-start gap-2">
                    <div class="flex min-w-0 flex-wrap items-center gap-2">
                        <span class="font-semibold text-sm text-white">${escapeHtml(displayName)}</span>
                        <span class="text-xs text-gray-500">${escapeHtml(formatCommentDate(comment.createdAt))}</span>
                    </div>
                    ${renderCommentActions(comment, animeId)}
                </div>
                <p class="text-sm text-gray-300 mt-1 whitespace-pre-wrap break-words">${escapeHtml(comment.text)}</p>
                ${state.user ? `<button type="button" onclick="startReply(${comment.id})" class="mt-2 text-xs text-primary-400 hover:text-primary-300">Balas</button>` : ''}
                ${state.replyToCommentId === comment.id ? `
                    <form onsubmit="handleAddComment(event, ${animeId}, ${comment.id})" class="mt-3 space-y-2">
                        <textarea name="commentText" required maxlength="2000" rows="2" placeholder="Tulis balasan..." class="w-full bg-dark-900 border border-gray-700 rounded-lg p-3 text-sm focus:outline-none focus:border-primary-500 resize-y"></textarea>
                        <p class="text-xs text-gray-500">Kata kasar dan penyamaran huruf akan ditolak.</p>
                        <div class="flex gap-2">
                            <button type="submit" class="bg-primary-600 hover:bg-primary-500 text-white px-3 py-1.5 rounded-lg text-sm font-semibold">Kirim balasan</button>
                            <button type="button" onclick="startReply(null)" class="text-sm text-gray-400 hover:text-white">Batal</button>
                        </div>
                    </form>
                ` : ''}
                ${replies.length ? `
                    <div class="mt-4 ml-2 border-l border-white/10 pl-4 space-y-4">
                        ${replies.map(reply => `
                            <div class="flex gap-3">
                                ${renderUserAvatar(reply.user, 'w-8 h-8 flex-shrink-0')}
                                <div class="min-w-0">
                                    <div class="flex items-start gap-2">
                                        <div class="flex min-w-0 flex-wrap items-center gap-2">
                                            <span class="font-semibold text-sm text-white">${escapeHtml(getUserDisplayName(reply.user))}</span>
                                            <span class="text-xs text-gray-500">${escapeHtml(formatCommentDate(reply.createdAt))}</span>
                                        </div>
                                        ${renderCommentActions(reply, animeId)}
                                    </div>
                                    <p class="text-sm text-gray-300 mt-1 whitespace-pre-wrap break-words">${escapeHtml(reply.text)}</p>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                ` : ''}
            </div>
        </article>
    `;
}

function isDirectVideoEpisode(episode) {
    if (!episode || typeof episode.url !== 'string') return false;
    if (episode.kind === 'file' || /\.(mp4|webm|ogg|mkv)(?:[?#].*)?$/i.test(episode.url)) return true;

    try {
        const source = new URL(episode.url, window.location.origin);
        const mimeType = source.searchParams.get('mime') || source.searchParams.get('type') || '';
        const isGoogleVideoStream = source.hostname === 'googlevideo.com'
            || source.hostname.endsWith('.googlevideo.com');
        return !isGoogleVideoStream && /^video\/(mp4|webm|ogg|x-matroska)(?:;|$)/i.test(mimeType);
    } catch {
        return false;
    }
}

function formatVideoTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const totalSeconds = Math.floor(seconds);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const remainder = totalSeconds % 60;
    return hours
        ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
        : `${minutes}:${String(remainder).padStart(2, '0')}`;
}

function syncVideoControls(video) {
    const playButton = document.getElementById('watchVideoPlayPause');
    const playIcon = document.getElementById('watchVideoPlayPauseIcon');
    const progress = document.getElementById('watchVideoProgress');
    const timeLabel = document.getElementById('watchVideoTime');
    if (!playButton || !playIcon || !progress || !timeLabel) return;

    playIcon.className = `fas ${video.paused ? 'fa-play' : 'fa-pause'}`;
    playButton.setAttribute('aria-label', video.paused ? 'Putar video' : 'Jeda video');

    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const position = duration > 0 ? Math.min(1, video.currentTime / duration) : 0;
    progress.value = String(Math.round(position * 1000));
    progress.style.setProperty('--video-progress', `${position * 100}%`);
    timeLabel.textContent = `${formatVideoTime(video.currentTime)} / ${formatVideoTime(duration)}`;
}

function handleVideoMetadata(video) {
    const frame = video.closest('.watch-player-frame');
    const resolution = document.getElementById('watchVideoResolution');
    if (frame && video.videoWidth > 0 && video.videoHeight > 0) {
        frame.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
    }
    if (resolution && video.videoHeight > 0) {
        resolution.textContent = `${video.videoHeight}p`;
    }
    syncVideoControls(video);
}

function setPlayerLoading(isLoading) {
    const overlay = document.getElementById('watchPlayerLoading');
    const indicator = document.getElementById('watchPlayerLoadingIndicator');
    const error = document.getElementById('watchPlayerError');
    if (!overlay) return;

    if (isLoading) {
        indicator?.classList.remove('hidden');
        error?.classList.add('hidden');
        overlay.classList.remove('hidden');
    } else {
        overlay.classList.add('hidden');
    }
}

function showVideoLoadError() {
    const overlay = document.getElementById('watchPlayerLoading');
    const indicator = document.getElementById('watchPlayerLoadingIndicator');
    const error = document.getElementById('watchPlayerError');
    if (!overlay || !error) return;

    indicator?.classList.add('hidden');
    error.classList.remove('hidden');
    overlay.classList.remove('hidden');
}

function toggleVideoPlayback() {
    const video = document.getElementById('watchVideo');
    if (!video) return;
    if (video.paused || video.ended) {
        const playRequest = video.play();
        if (playRequest) playRequest.catch(showError);
    } else {
        video.pause();
    }
    syncVideoControls(video);
}

function skipVideo(seconds) {
    const video = document.getElementById('watchVideo');
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = Math.min(video.duration, Math.max(0, video.currentTime + seconds));
    syncVideoControls(video);
    showVideoSeekFeedback(seconds);
}

function showVideoSeekFeedback(seconds) {
    const frame = document.querySelector('.watch-player-frame');
    if (!frame) return;
    const existing = frame.querySelector('.watch-seek-feedback');
    if (existing) existing.remove();
    const feedback = document.createElement('div');
    feedback.className = `watch-seek-feedback ${seconds < 0 ? 'is-left' : 'is-right'}`;
    feedback.innerHTML = `<i class="fas ${seconds < 0 ? 'fa-rotate-left' : 'fa-rotate-right'}"></i><strong>${seconds > 0 ? '+' : ''}${seconds} detik</strong>`;
    frame.appendChild(feedback);
    window.setTimeout(() => feedback.remove(), 650);
}

function handleVideoDoubleTap(event) {
    const zone = event.currentTarget;
    const side = zone.dataset.side;
    skipVideo(side === 'left' ? -10 : 10);
}

function handleVideoZonePointerUp(event) {
    if (event.pointerType === 'mouse') return;
    const zone = event.currentTarget;
    const now = Date.now();
    const previous = Number(zone.dataset.lastTap || 0);
    if (now - previous < 350) {
        handleVideoDoubleTap(event);
        zone.dataset.lastTap = '0';
    } else {
        zone.dataset.lastTap = String(now);
    }
}

function handleVideoPlayerKeydown(event) {
    if (state.view !== 'watch' || !document.getElementById('watchVideo')) return;
    if (event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (event.key === 'ArrowRight') {
        event.preventDefault();
        skipVideo(10);
    } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        skipVideo(-10);
    } else if (event.key.toLowerCase() === 'f') {
        event.preventDefault();
        togglePlayerFullscreen();
    } else if (event.key === 'Escape') {
        if (document.fullscreenElement) {
            document.exitFullscreen?.();
        } else if (document.querySelector('.watch-player-frame.watch-player-fullscreen')) {
            document.querySelector('.watch-player-frame.watch-player-fullscreen').classList.remove('watch-player-fullscreen');
            syncPlayerFullscreenState();
        }
    }
}

function seekVideoTo(value) {
    const video = document.getElementById('watchVideo');
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return;
    const position = Math.min(1000, Math.max(0, Number(value))) / 1000;
    video.currentTime = video.duration * position;
    syncVideoControls(video);
}

function renderWatch() {
    const anime = state.animes.find(a => a.id === state.currentAnimeId);
    if (!anime) return '<div class="text-center py-20">Anime tidak ditemukan.</div>';
    const episodes = Array.isArray(anime.episodes) ? anime.episodes : [];
    const trailerEpisode = anime.embedUrl
        ? { ep: 0, title: 'Trailer resmi', url: anime.embedUrl, isTrailer: true }
        : null;
    const watchEpisodes = [...episodes, ...(trailerEpisode ? [trailerEpisode] : [])];
    const currentEp = watchEpisodes.find(ep => ep.ep === state.currentEpisodeNumber) || watchEpisodes[0];
    const isDirectVideo = !currentEp?.embedUrl && isDirectVideoEpisode(currentEp);
    const playerUrl = currentEp
        ? (currentEp.embedUrl || getEmbedUrl(currentEp.url))
        : '';

    return `
    <div class="watch-page player-container mx-auto max-w-6xl">
        <div class="watch-player-frame relative mb-5 aspect-video w-full overflow-hidden rounded-xl border border-white/5 bg-black shadow-xl shadow-primary-500/10">
            ${currentEp ? (isDirectVideo
                ? `<video id="watchVideo" src="${escapeHtml(currentEp.url)}" class="watch-video h-full w-full" playsinline preload="metadata" onloadedmetadata="handleVideoMetadata(this)" oncanplay="setPlayerLoading(false)" onwaiting="setPlayerLoading(true)" onplaying="syncVideoControls(this); setPlayerLoading(false)" onpause="syncVideoControls(this)" ontimeupdate="syncVideoControls(this)" onerror="showVideoLoadError()" onwebkitbeginfullscreen="syncPlayerFullscreenState()" onwebkitendfullscreen="syncPlayerFullscreenState()"></video>`
                : `<iframe src="${escapeHtml(playerUrl)}" class="watch-embed-frame" frameborder="0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" onload="setPlayerLoading(false)"></iframe>`)
                : '<div class="w-full h-full flex items-center justify-center text-gray-400">Episode belum tersedia. Admin dapat menambahkan episode dari dashboard.</div>'}
            ${currentEp ? `
                <div id="watchPlayerLoading" class="watch-player-loading" role="status" aria-live="polite">
                    <div id="watchPlayerLoadingIndicator" class="watch-player-loading-content">
                        <span class="app-loading-spinner" aria-hidden="true"></span>
                        <p>Memuat episode...</p>
                    </div>
                    <p id="watchPlayerError" class="hidden text-sm text-red-200">Video gagal dimuat. Periksa tautan atau format file video.</p>
                </div>
            ` : ''}
            ${isDirectVideo ? `
                <div class="watch-double-tap-zone watch-double-tap-left" data-side="left" ondblclick="handleVideoDoubleTap(event)" onpointerup="handleVideoZonePointerUp(event)" aria-hidden="true"></div>
                <div class="watch-double-tap-zone watch-double-tap-right" data-side="right" ondblclick="handleVideoDoubleTap(event)" onpointerup="handleVideoZonePointerUp(event)" aria-hidden="true"></div>
                <div class="watch-video-controls">
                    <input id="watchVideoProgress" type="range" min="0" max="1000" value="0" step="1" aria-label="Posisi video" oninput="seekVideoTo(this.value)">
                    <div class="watch-video-control-row">
                        <div class="flex items-center gap-3">
                            <button id="watchVideoPlayPause" type="button" onclick="toggleVideoPlayback()" aria-label="Putar video">
                                <i id="watchVideoPlayPauseIcon" class="fas fa-play" aria-hidden="true"></i>
                            </button>
                            <button type="button" onclick="skipVideo(-10)" aria-label="Mundur 10 detik" title="Mundur 10 detik">
                                <i class="fas fa-backward" aria-hidden="true"></i><span>-10</span>
                            </button>
                            <button type="button" onclick="skipVideo(10)" aria-label="Maju 10 detik" title="Maju 10 detik">
                                <i class="fas fa-forward" aria-hidden="true"></i><span>+10</span>
                            </button>
                            <span id="watchVideoTime" class="watch-video-time">0:00 / 0:00</span>
                        </div>
                        <span id="watchVideoResolution" class="watch-video-resolution" aria-label="Resolusi sumber video">--p</span>
                    </div>
                </div>
            ` : ''}
            <div class="watch-fullscreen-button-wrap absolute top-4 right-4 z-[40] flex gap-2">
                <button id="watchFullscreenButton" type="button" onclick="togglePlayerFullscreen()" class="bg-black/50 hover:bg-black/80 text-white p-2 rounded-lg backdrop-blur-sm transition-colors" aria-label="Layar penuh" title="Layar penuh">
                    <i id="watchFullscreenIcon" class="fas fa-expand" aria-hidden="true"></i>
                </button>
            </div>
        </div>

        <div class="watch-content-grid grid grid-cols-1 gap-5">
            <section class="watch-details">
                <h1 class="mb-1.5 text-xl font-bold text-white md:text-2xl">${escapeHtml(anime.title)}${currentEp ? ` - ${escapeHtml(currentEp.title || `Episode ${currentEp.ep}`)}` : ''}</h1>
                <div class="mb-3 flex flex-wrap items-center gap-3 text-sm text-gray-400">
                    <span class="text-primary-500 font-semibold">${escapeHtml(anime.genre.join(', '))}</span>
                    <span>•</span>
                    ${getAnimeStatusBadge(anime.status)}
                    <button onclick="toggleBookmark(${anime.id})" ${state.user ? '' : 'disabled aria-disabled="true" title="Masuk untuk menyimpan anime"'} class="ml-auto flex items-center gap-2 text-gray-300 ${state.user ? 'hover:text-primary-500' : 'cursor-not-allowed opacity-50'} transition-colors">
                        <i class="${state.bookmarks.includes(anime.id) ? 'fas text-primary-500' : 'far'} fa-bookmark"></i> 
                        ${state.bookmarks.includes(anime.id) ? 'Tersimpan' : 'Simpan'}
                    </button>
                </div>
                <p class="text-gray-300 text-sm leading-relaxed">${escapeHtml(anime.synopsis)}</p>
            </section>

            <section class="watch-panel watch-episode-panel glass rounded-xl p-4">
                <div class="mb-3 flex items-center justify-between gap-3">
                    <h2 class="font-bold text-base">Daftar Episode</h2>
                    <span class="text-xs text-gray-500">${episodes.length} episode${trailerEpisode ? ' · trailer tersedia' : ''}</span>
                </div>
                <div class="watch-episode-list flex flex-wrap gap-2 overflow-y-auto scrollbar-hide">
                    ${watchEpisodes.length ? watchEpisodes.map(ep => `
                        <button type="button" onclick="selectEpisode(${ep.ep})" class="watch-episode-item h-9 min-w-9 px-2 rounded-lg border text-sm font-bold ${currentEp && ep.ep === currentEp.ep ? 'border-primary-500 bg-primary-600/25 text-primary-300' : 'border-white/10 bg-dark-900/50 text-gray-300 hover:border-primary-500/50 hover:bg-dark-700 hover:text-white'} cursor-pointer transition-colors" title="${escapeHtml(ep.title || `Episode ${ep.ep}`)}" aria-label="${ep.isTrailer ? 'Tonton trailer' : `Pilih episode ${ep.ep}`}">
                            ${ep.isTrailer ? 'Trailer' : ep.ep}
                        </button>
                    `).join('') : '<p class="text-sm text-gray-500">Belum ada episode.</p>'}
                </div>
            </section>

            <section class="watch-panel glass rounded-xl p-4">
                <h2 class="mb-3 font-bold text-base">Komentar (${state.comments.length})</h2>
                ${state.user ? `
                    <form onsubmit="handleAddComment(event, ${anime.id})" class="mb-4 flex gap-3">
                        ${renderUserAvatar(state.user, 'w-10 h-10 flex-shrink-0')}
                        <div class="flex-grow">
                            <textarea name="commentText" required maxlength="2000" rows="2" placeholder="Tulis komentar..." class="w-full bg-dark-900 border border-gray-700 rounded-lg p-3 text-sm focus:outline-none focus:border-primary-500 resize-y"></textarea>
                            <p class="mt-1 text-xs text-gray-500">Komentar dengan kata kasar atau penyamaran huruf akan ditolak.</p>
                            <button type="submit" class="mt-2 bg-primary-600 hover:bg-primary-500 text-white px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors">Kirim</button>
                        </div>
                    </form>
                ` : `
                    <div class="mb-5 space-y-2" aria-label="Komentar hanya untuk pengguna yang masuk">
                        <textarea disabled rows="2" placeholder="Masuk untuk menulis komentar..." class="w-full cursor-not-allowed resize-none rounded-lg border border-gray-700 bg-dark-900/70 p-3 text-sm text-gray-500 opacity-70"></textarea>
                        <button type="button" disabled class="cursor-not-allowed rounded-lg bg-primary-600/50 px-4 py-1.5 text-sm font-semibold text-white/60 opacity-70" aria-disabled="true">Kirim</button>
                        <p class="text-sm text-gray-500">Masuk untuk menulis komentar atau balasan.</p>
                    </div>
                `}
                <div class="space-y-5">
                    ${state.comments.filter(comment => comment.parentId === null)
                        .map(comment => renderCommentEntry(
                            comment,
                            state.comments.filter(reply => reply.parentId === comment.id),
                            anime.id
                        )).join('') || '<p class="text-sm text-gray-500">Belum ada komentar.</p>'}
                </div>
            </section>
        </div>
    </div>
    `;
}

function getEmbedUrl(source) {
    try {
        const url = new URL(source);
        const host = url.hostname.replace(/^www\./, '');
        if (host === 'youtu.be') {
            return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(url.pathname.slice(1))}`;
        }
        if (host === 'youtube.com' || host === 'm.youtube.com') {
            const videoId = url.searchParams.get('v');
            if (videoId) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`;
            if (url.pathname.startsWith('/embed/')) return `https://www.youtube-nocookie.com${url.pathname}`;
        }
        return source;
    } catch {
        return source;
    }
}

function renderProfile() {
    if (!state.user) { navigate('home'); toggleAuthModal(); return ''; }
    const bookmarkedAnimes = state.animes.filter(a => state.bookmarks.includes(a.id));
    const profileName = getUserDisplayName(state.user);
    const preferredGenres = Array.isArray(state.user.preferredGenres) ? state.user.preferredGenres : [];
    const aboutMeHasData = Boolean(
        state.user.gender || state.user.hobbies || preferredGenres.length
        || state.user.favoriteCharacter || state.user.favoriteQuote
        || state.user.viewerType || state.user.bio
    );
    const isEditingAboutMe = state.profileEditing ?? !aboutMeHasData;
    const aboutMeValue = value => escapeHtml(value || 'Belum diisi');

    return `
    <div class="profile-page max-w-4xl mx-auto">
        <div class="profile-card glass rounded-2xl p-6 md:p-8 mb-8">
            <div class="profile-header flex flex-col md:flex-row items-center gap-6 mb-8">
                <div class="relative">
                    ${renderUserAvatar(state.user, 'w-24 h-24 text-3xl shadow-lg shadow-primary-500/30')}
                    <button type="button" onclick="toggleDefaultAvatarPicker()" aria-label="Ganti foto profil" title="Ganti foto profil" class="absolute -right-1 -top-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-dark-800 bg-primary-600 text-white shadow-lg transition hover:bg-primary-500">
                        <i class="fas fa-pencil-alt text-sm"></i>
                    </button>
                    <input id="profileAvatar" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" class="sr-only">
                    <div id="defaultAvatarPicker" class="glass-modal absolute left-1/2 top-full z-50 mt-3 hidden w-72 -translate-x-1/2 rounded-xl p-4 shadow-xl">
                        <div class="mb-3 flex items-center justify-between">
                            <h3 class="font-semibold text-white">Pilih avatar</h3>
                            <button type="button" onclick="toggleDefaultAvatarPicker()" class="text-gray-400 hover:text-white" aria-label="Tutup pilihan avatar"><i class="fas fa-times"></i></button>
                        </div>
                        <div class="grid grid-cols-3 gap-2">
                            ${defaultAvatarPresets.map(preset => `
                                <button type="button" onclick="setDefaultAvatar('${preset.id}')" class="flex flex-col items-center gap-2 rounded-lg border border-white/5 bg-dark-900/70 p-3 transition hover:border-primary-500/50 hover:bg-dark-700" aria-label="Gunakan avatar ${preset.label}">
                                    <span class="flex h-11 w-11 items-center justify-center rounded-full ${preset.background} ${preset.color}"><i class="fas ${preset.icon} text-lg"></i></span>
                                    <span class="text-xs text-gray-300">${preset.label}</span>
                                </button>
                            `).join('')}
                        </div>
                        <label for="profileAvatar" class="mt-3 flex w-full cursor-pointer items-center justify-center rounded-lg border border-primary-500/30 px-3 py-2 text-sm text-primary-300 transition hover:bg-primary-500/10">
                            <i class="fas fa-upload mr-2"></i>Unggah foto sendiri
                        </label>
                        <p class="mt-2 text-center text-xs text-gray-500">Foto JPG, PNG, atau WebP, maksimal 1 MB.</p>
                    </div>
                </div>
                <div class="profile-identity text-center md:text-left flex-grow">
                    <h1 class="text-2xl font-bold text-white mb-1">${escapeHtml(profileName)}</h1>
                    <p class="text-primary-500 font-medium mb-3">${state.user.role === 'admin' ? 'ADMIN' : 'MEMBER'}</p>
                    <span class="text-sm text-gray-400"><strong class="text-white">${state.bookmarks.length}</strong> Bookmark</span>
                </div>
                <div class="flex gap-2">
                    <button type="button" onclick="navigate('${state.user.role === 'admin' ? 'admin' : 'home'}')" class="rounded-lg border border-primary-500/30 px-4 py-2 text-sm text-primary-300 transition-colors hover:bg-primary-500/10"><i class="fas fa-arrow-left mr-2"></i>Kembali</button>
                    <button onclick="logout()" class="px-6 py-2 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-colors">Keluar</button>
                </div>
            </div>

            <div class="profile-section border-t border-white/10 pt-6">
                <div class="mb-4 flex items-center justify-between gap-3">
                    <h2 class="flex items-center gap-2 text-lg font-bold text-white"><i class="fas fa-id-card text-primary-400"></i>AboutMe</h2>
                    ${isEditingAboutMe ? '' : '<button type="button" onclick="editAboutMe()" class="rounded-lg border border-primary-500/40 px-4 py-2 text-sm font-semibold text-primary-300 transition-colors hover:bg-primary-500/10"><i class="fas fa-pen mr-2"></i>Edit</button>'}
                </div>
                ${isEditingAboutMe ? `
                <form onsubmit="handleSaveProfile(event)" class="profile-editor space-y-4">
                    <div class="profile-editor-intro">
                        <span class="profile-editor-kicker"><i class="fas fa-sparkles"></i> Ruang personalmu</span>
                        <h3>Kenalan lebih dekat</h3>
                        <p>Isi hal-hal yang kamu suka. Profil ini membantu komunitas anime mengenal seleramu.</p>
                    </div>
                    <div class="profile-form-grid">
                        <label class="profile-field block text-sm font-medium text-gray-300">Gender
                            <select name="gender" class="mt-1.5 w-full rounded-lg border border-gray-700 bg-dark-900 px-4 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                                <option value="" ${!state.user.gender ? 'selected' : ''}>Pilih gender (opsional)</option>
                                <option value="Perempuan" ${state.user.gender === 'Perempuan' ? 'selected' : ''}>Perempuan</option>
                                <option value="Laki-laki" ${state.user.gender === 'Laki-laki' ? 'selected' : ''}>Laki-laki</option>
                                <option value="Tidak ingin menyebutkan" ${state.user.gender === 'Tidak ingin menyebutkan' ? 'selected' : ''}>Tidak ingin menyebutkan</option>
                            </select>
                        </label>
                        <label class="profile-field block text-sm font-medium text-gray-300">Hobi
                            <input name="hobbies" type="text" maxlength="500" value="${escapeHtml(state.user.hobbies || '')}" placeholder="Contoh: menggambar, membaca manga" class="mt-1.5 w-full rounded-lg border border-gray-700 bg-dark-900 px-4 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                        </label>
                    </div>
                    <fieldset class="profile-fieldset profile-genre-fieldset">
                        <legend class="profile-legend mb-2 text-sm font-medium text-gray-300">Genre anime favorit <span class="font-normal text-gray-500">(boleh pilih beberapa)</span></legend>
                        <div class="profile-genre-grid">
                            ${animeGenres.map(genre => `
                                <label class="profile-genre-pill flex cursor-pointer items-center gap-2 rounded-lg border border-white/5 bg-dark-900/60 px-3 py-2 text-sm text-gray-300 transition hover:border-primary-500/40">
                                    <input type="checkbox" name="preferredGenres" value="${genre}" ${Array.isArray(state.user.preferredGenres) && state.user.preferredGenres.includes(genre) ? 'checked' : ''} class="accent-primary-500">
                                    <span>${genre}</span>
                                </label>
                            `).join('')}
                        </div>
                    </fieldset>
                    <div class="profile-form-grid">
                        <label class="profile-field block text-sm font-medium text-gray-300">Waifu/Husbando (Karakter Favorit) Sepanjang Masa
                            <input name="favoriteCharacter" type="text" maxlength="120" value="${escapeHtml(state.user.favoriteCharacter || '')}" placeholder="Contoh: Frieren" class="mt-1.5 w-full rounded-lg border border-gray-700 bg-dark-900 px-4 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                        </label>
                        <label class="profile-field block text-sm font-medium text-gray-300">Kutipan (Quote) Anime Favorit
                            <input name="favoriteQuote" type="text" maxlength="500" value="${escapeHtml(state.user.favoriteQuote || '')}" placeholder="Kutipan yang selalu kamu ingat..." class="mt-1.5 w-full rounded-lg border border-gray-700 bg-dark-900 px-4 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                        </label>
                    </div>
                    <fieldset class="profile-fieldset profile-viewer-fieldset">
                        <legend class="profile-legend mb-2 text-sm font-medium text-gray-300">Tipe penonton anime kamu</legend>
                        <div class="profile-viewer-grid">
                            ${[
                                ['Binge-watcher', 'fa-fire', 'Sekali duduk, tamat!'],
                                ['Casual', 'fa-mug-hot', 'Santai, ikut mood'],
                                ['On-going hunter', 'fa-clock', 'Rilis baru wajib cek']
                            ].map(([type, icon, description]) => `
                                <label class="profile-viewer-option flex cursor-pointer items-start gap-3 rounded-lg border border-white/5 bg-dark-900/60 p-3 transition hover:border-primary-500/40">
                                    <input type="radio" name="viewerType" value="${type}" ${state.user.viewerType === type ? 'checked' : ''} class="mt-1 accent-primary-500">
                                    <span><span class="block text-sm font-medium text-white"><i class="fas ${icon} mr-1 text-primary-400"></i>${type}</span><span class="text-xs text-gray-500">${description}</span></span>
                                </label>
                            `).join('')}
                            <label class="profile-viewer-option flex cursor-pointer items-start gap-3 rounded-lg border border-white/5 bg-dark-900/60 p-3 transition hover:border-primary-500/40">
                                <input type="radio" name="viewerType" value="" ${!state.user.viewerType ? 'checked' : ''} class="mt-1 accent-primary-500">
                                <span><span class="block text-sm font-medium text-white">Rahasia dulu</span><span class="text-xs text-gray-500">Belum menentukan tipe</span></span>
                            </label>
                        </div>
                    </fieldset>
                    <label class="profile-field profile-bio-field block text-sm font-medium text-gray-300">Tentang saya
                        <textarea name="bio" maxlength="500" rows="3" placeholder="Ceritakan hal menarik tentang dirimu..." class="mt-1.5 w-full resize-y rounded-lg border border-gray-700 bg-dark-900 px-4 py-2.5 text-white focus:border-primary-500 focus:outline-none">${escapeHtml(state.user.bio || '')}</textarea>
                    </label>
                    <div class="profile-form-footer">
                        <span><i class="fas fa-lock"></i> Hanya kamu yang dapat mengubah data ini.</span>
                        <button type="submit" class="rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-500"><i class="fas fa-check mr-2"></i>Simpan profil</button>
                    </div>
                </form>
                ` : `
                <dl class="grid gap-4 sm:grid-cols-2">
                    <div class="rounded-lg bg-dark-900/60 p-4"><dt class="text-xs font-medium uppercase tracking-wide text-gray-500">Gender</dt><dd class="mt-1 text-sm text-white">${aboutMeValue(state.user.gender)}</dd></div>
                    <div class="rounded-lg bg-dark-900/60 p-4"><dt class="text-xs font-medium uppercase tracking-wide text-gray-500">Hobi</dt><dd class="mt-1 text-sm text-white">${aboutMeValue(state.user.hobbies)}</dd></div>
                    <div class="rounded-lg bg-dark-900/60 p-4 sm:col-span-2"><dt class="text-xs font-medium uppercase tracking-wide text-gray-500">Genre anime favorit</dt><dd class="mt-2 flex flex-wrap gap-2">${preferredGenres.length ? preferredGenres.map(genre => `<span class="rounded-full bg-primary-500/15 px-3 py-1 text-xs text-primary-300">${escapeHtml(genre)}</span>`).join('') : '<span class="text-sm text-gray-400">Belum diisi</span>'}</dd></div>
                    <div class="rounded-lg bg-dark-900/60 p-4"><dt class="text-xs font-medium uppercase tracking-wide text-gray-500">Karakter favorit</dt><dd class="mt-1 text-sm text-white">${aboutMeValue(state.user.favoriteCharacter)}</dd></div>
                    <div class="rounded-lg bg-dark-900/60 p-4"><dt class="text-xs font-medium uppercase tracking-wide text-gray-500">Quote anime favorit</dt><dd class="mt-1 whitespace-pre-wrap text-sm text-white">${aboutMeValue(state.user.favoriteQuote)}</dd></div>
                    <div class="rounded-lg bg-dark-900/60 p-4"><dt class="text-xs font-medium uppercase tracking-wide text-gray-500">Tipe penonton</dt><dd class="mt-1 text-sm text-white">${aboutMeValue(state.user.viewerType)}</dd></div>
                    <div class="rounded-lg bg-dark-900/60 p-4 sm:col-span-2"><dt class="text-xs font-medium uppercase tracking-wide text-gray-500">Tentang saya</dt><dd class="mt-1 whitespace-pre-wrap text-sm text-white">${aboutMeValue(state.user.bio)}</dd></div>
                </dl>
                `}
            </div>
        </div>

        <h2 class="profile-bookmarks-title text-xl font-bold mb-4 flex items-center gap-2"><i class="fas fa-bookmark text-primary-500"></i> Anime Tersimpan</h2>
        ${bookmarkedAnimes.length > 0 ? `
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                ${bookmarkedAnimes.map(anime => renderAnimeCard(anime)).join('')}
            </div>
        ` : '<div class="glass rounded-xl p-8 text-center text-gray-500">Belum ada anime yang disimpan.</div>'}
    </div>
    `;
}

const releaseDayLabels = {
    Monday: 'Senin',
    Tuesday: 'Selasa',
    Wednesday: 'Rabu',
    Thursday: 'Kamis',
    Friday: 'Jumat',
    Saturday: 'Sabtu',
    Sunday: 'Minggu'
};

function renderReleaseSchedule() {
    const scheduledAnimes = state.animes.filter(anime => anime.releaseDay && anime.releaseTime);
    const days = Object.keys(releaseDayLabels);
    return `
    <div class="mx-auto max-w-6xl">
        <div class="mb-6">
            <h1 class="text-2xl font-bold text-white"><i class="fas fa-calendar-days mr-2 text-primary-400"></i>Jadwal Rilis Anime</h1>
            <p class="mt-2 text-sm text-gray-400">Jadwal dan status episode diumumkan serta diperbarui oleh admin.</p>
        </div>
        ${scheduledAnimes.length ? `
            <div class="grid gap-4 md:grid-cols-2">
                ${days.map(day => {
                    const animes = scheduledAnimes.filter(anime => anime.releaseDay === day)
                        .sort((left, right) => String(left.releaseTime).localeCompare(String(right.releaseTime)));
                    return `
                        <section class="glass rounded-xl p-5">
                            <h2 class="mb-4 border-b border-white/10 pb-3 text-lg font-bold text-white">${releaseDayLabels[day]}</h2>
                            ${animes.length ? `<div class="space-y-3">
                                ${animes.map(anime => `
                                    <article class="flex items-center gap-3 rounded-lg bg-dark-900/60 p-3">
                                        ${renderPoster(anime.poster, anime.title, 'h-16 w-12 rounded object-cover')}
                                        <div class="min-w-0 flex-grow">
                                            <h3 class="truncate font-semibold text-white">${escapeHtml(anime.title)}</h3>
                                            <p class="mt-1 text-sm text-primary-300"><i class="far fa-clock mr-1"></i>${escapeHtml(String(anime.releaseTime).slice(0, 5))} WIB${anime.nextEpisode ? ` · Episode ${anime.nextEpisode}` : ''}</p>
                                            <span class="mt-1">${getAnimeStatusBadge(anime.status)}</span>
                                        </div>
                                        <button type="button" onclick="navigate('watch', ${anime.id})" class="rounded-lg bg-primary-600 px-3 py-2 text-sm text-white hover:bg-primary-500">Lihat</button>
                                    </article>
                                `).join('')}
                            </div>` : '<p class="text-sm text-gray-500">Belum ada jadwal rilis.</p>'}
                        </section>`;
                }).join('')}
            </div>
        ` : '<div class="glass rounded-xl p-8 text-center text-gray-400">Belum ada jadwal rilis. Admin akan mengumumkan jadwal anime di sini.</div>'}
    </div>`;
}

function renderAdmin() {
    if (!state.user || state.user.role !== 'admin') {
        return `<div class="text-center py-20 text-red-400"><i class="fas fa-lock text-4xl mb-4"></i><br>Akses Ditolak. Hanya Admin yang dapat melihat halaman ini.</div>`;
    }

    const totalViews = state.animes.reduce((total, anime) => total + (Number(anime.views) || 0), 0);
    const activeOngoing = state.animes.filter(a => a.status === 'Ongoing').length;
    const filteredAnimes = searchAdminAnimes(state.animes, state.adminSearchQuery);

    return `
    <div class="max-w-7xl mx-auto space-y-6">
        <div class="flex items-center justify-between gap-4">
            <h1 class="text-2xl font-bold text-white">Admin Dashboard</h1>
            <button type="button" onclick="openAddAnimeModal()" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-500">
                <i class="fas fa-plus mr-2" aria-hidden="true"></i>Tambah Anime
            </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div class="glass rounded-xl p-5 border-l-4 border-primary-500">
                <div class="text-gray-400 text-sm mb-1">Total Anime</div>
                <div class="text-3xl font-bold text-white">${state.animes.length}</div>
            </div>
            <div class="glass rounded-xl p-5 border-l-4 border-accent-500">
                <div class="text-gray-400 text-sm mb-1">Mode Penyimpanan</div>
                <div class="text-xl font-bold text-white">Browser lokal</div>
            </div>
            <div class="glass rounded-xl p-5 border-l-4 border-green-500">
                <div class="text-gray-400 text-sm mb-1">Total Views</div>
                <div class="text-3xl font-bold text-white">${totalViews.toLocaleString()}</div>
            </div>
            <div class="glass rounded-xl p-5 border-l-4 border-yellow-500">
                <div class="text-gray-400 text-sm mb-1">Active Ongoing</div>
                <div class="text-3xl font-bold text-white">${activeOngoing}</div>
            </div>
        </div>

        <div class="glass rounded-xl overflow-hidden">
            <div class="flex flex-col gap-3 border-b border-white/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div class="font-semibold text-lg">Manajemen Anime</div>
                <div class="header-live-search admin-live-search ${state.adminSearchExpanded ? 'is-expanded' : ''}">
                    <button type="button" class="header-search-trigger" onclick="toggleAdminLiveSearch()" aria-expanded="${state.adminSearchExpanded}" aria-label="${state.adminSearchExpanded ? 'Tutup pencarian admin' : 'Buka pencarian admin'}">
                        <i class="fas ${state.adminSearchExpanded ? 'fa-times' : 'fa-search'}" aria-hidden="true"></i>
                    </button>
                    <input id="adminAnimeSearch" type="text" value="${escapeHtml(state.adminSearchQuery)}" placeholder="Cari judul, genre, status..." autocomplete="off" aria-label="Cari anime admin">
                    ${state.adminSearchLoading ? '<span class="header-search-loading" aria-label="Memuat hasil pencarian"></span>' : ''}
                    ${state.adminSearchQuery ? `
                        <button type="button" onclick="clearAdminAnimeSearch()" class="admin-search-clear" aria-label="Hapus pencarian">
                            <i class="fas fa-times"></i>
                        </button>
                    ` : ''}
                    <div class="live-search-suggestions admin-live-search-suggestions" data-search-input="adminAnimeSearch" aria-hidden="${normalizeSearchText(state.adminSearchQuery) ? 'false' : 'true'}">
                        ${renderAdminLiveSearchSuggestions()}
                    </div>
                </div>
            </div>
            <div class="overflow-x-auto">
                <table class="w-full text-left text-sm text-gray-400">
                    <thead class="bg-dark-900/50 text-gray-200 uppercase text-xs">
                        <tr>
                            <th class="px-6 py-3">Judul</th>
                            <th class="px-6 py-3">Genre</th>
                            <th class="px-6 py-3">Status</th>
                            <th class="px-6 py-3">Jadwal</th>
                            <th class="px-6 py-3">Rating</th>
                            <th class="px-6 py-3 text-right">Aksi</th>
                        </tr>
                    </thead>
                    <tbody id="adminAnimeTableBody" class="divide-y divide-white/5">
                        ${filteredAnimes.length ? filteredAnimes.map(anime => `
                            <tr class="hover:bg-dark-700/30 transition-colors">
                                <td class="px-6 py-4 font-medium text-white flex items-center gap-3">
                                    ${renderPoster(anime.poster, anime.title, 'w-10 h-14 object-cover rounded')}
                                    ${escapeHtml(anime.title)}
                                </td>
                                <td class="px-6 py-4">${escapeHtml(anime.genre.slice(0, 2).join(', '))}</td>
                                <td class="px-6 py-4">${getAnimeStatusBadge(anime.status)}</td>
                                <td class="px-6 py-4">${anime.releaseDay && anime.releaseTime ? `${releaseDayLabels[anime.releaseDay] || escapeHtml(anime.releaseDay)} ${escapeHtml(String(anime.releaseTime).slice(0, 5))}` : '<span class="text-gray-500">Belum dijadwalkan</span>'}</td>
                                <td class="px-6 py-4 text-yellow-400"><i class="fas fa-star mr-1"></i>${anime.rating}</td>
                                <td class="px-6 py-4 text-right space-x-2">
                                    <button onclick="openManageScheduleModal(${anime.id})" class="text-emerald-400 hover:text-emerald-300" title="Atur jadwal rilis dan status"><i class="fas fa-calendar-days"></i></button>
                                    <button onclick="openManageEpisodesModal(${anime.id})" class="text-primary-400 hover:text-primary-300" title="Kelola episode"><i class="fas fa-film"></i></button>
                                    <button type="button" onclick="deleteAnime(${anime.id})" class="text-red-400 hover:text-red-300" title="Hapus anime" aria-label="Hapus ${escapeHtml(anime.title)}"><i class="fas fa-trash"></i></button>
                                </td>
                            </tr>
                        `).join('') : `
                            <tr>
                                <td colspan="6" class="px-6 py-10 text-center text-gray-500">
                                    <i class="fas fa-search mb-3 text-2xl"></i>
                                    <p>${state.adminSearchQuery ? `Tidak ada anime yang cocok dengan "${escapeHtml(state.adminSearchQuery)}".` : 'Belum ada anime di katalog.'}</p>
                                </td>
                            </tr>
                        `}
                    </tbody>
                </table>
            </div>
        </div>
    </div>

    ${state.addAnimeModalOpen ? renderAddAnimeModal() : ''}
    ${state.manageEpisodesAnimeId !== null ? renderManageEpisodesModal(state.manageEpisodesAnimeId) : ''}
    ${state.manageScheduleAnimeId !== null ? renderManageScheduleModal(state.manageScheduleAnimeId) : ''}
    `;
}

function renderAddAnimeModal() {
    return `
    <div class="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
        <div class="glass-modal relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6">
            <button type="button" onclick="closeAddAnimeModal()" class="absolute right-4 top-4 text-gray-400 hover:text-white" aria-label="Tutup">
                <i class="fas fa-times text-xl"></i>
            </button>
            <h2 class="mb-1 text-xl font-bold text-white">Tambah Anime</h2>
            <p class="mb-5 text-sm text-gray-400">Anime baru disimpan di browser ini.</p>
            <form onsubmit="handleAddAnime(event)" class="space-y-4">
                <label class="block text-sm text-gray-300">Judul
                    <input type="text" name="title" required maxlength="100" class="mt-1 w-full rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                </label>
                <label class="block text-sm text-gray-300">Sinopsis
                    <textarea name="synopsis" required maxlength="1000" rows="3" class="mt-1 w-full rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-white focus:border-primary-500 focus:outline-none"></textarea>
                </label>
                <label class="block text-sm text-gray-300">Genre
                    <input type="text" name="genre" required maxlength="300" placeholder="Contoh: Drama, Romance" class="mt-1 w-full rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                </label>
                <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label class="block text-sm text-gray-300">Status
                        <select name="status" required class="mt-1 w-full rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                            <option value="Upcoming">Upcoming</option>
                            <option value="Ongoing">Ongoing</option>
                            <option value="Hiatus">Libur/Tamat</option>
                            <option value="Completed">Completed</option>
                        </select>
                    </label>
                    <label class="block text-sm text-gray-300">Tipe
                        <select name="type" required class="mt-1 w-full rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                            <option value="Movie">Movie</option>
                            <option value="TV Series">TV Series</option>
                            <option value="OVA">OVA</option>
                        </select>
                    </label>
                </div>
                <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label class="block text-sm text-gray-300">Season / Tahun
                        <input type="text" name="season" maxlength="40" placeholder="Contoh: Fall 2024" class="mt-1 w-full rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                    </label>
                    <label class="block text-sm text-gray-300">Rating (0-5)
                        <input type="number" name="rating" min="0" max="5" step="0.1" value="0" required class="mt-1 w-full rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                    </label>
                </div>
                <label class="block text-sm text-gray-300">Poster (opsional)
                    <input type="text" name="poster" maxlength="2048" placeholder="assets/poster.jpg atau https://..." class="mt-1 w-full rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                </label>
                <div class="flex justify-end gap-3 pt-2">
                    <button type="button" onclick="closeAddAnimeModal()" class="rounded-lg border border-gray-600 px-4 py-2 text-sm text-gray-300 hover:bg-white/5">Batal</button>
                    <button type="submit" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-500">Simpan Anime</button>
                </div>
            </form>
        </div>
    </div>`;
}

function renderLoadingSkeleton(label, rows = 3) {
    const cards = Array.from({ length: rows }, () => `
        <div class="loading-skeleton-card" aria-hidden="true">
            <span class="skeleton-block loading-skeleton-title"></span>
            <span class="skeleton-block loading-skeleton-line"></span>
            <span class="skeleton-block loading-skeleton-line loading-skeleton-line-short"></span>
        </div>
    `).join('');
    return `<div class="loading-skeleton-list" role="status" aria-label="${escapeHtml(label)}"><span class="sr-only">${escapeHtml(label)}...</span>${cards}</div>`;
}

function renderAdminReports() {
    if (!state.user || state.user.role !== 'admin') {
        return '<div class="py-20 text-center text-red-400"><i class="fas fa-lock mb-4 text-4xl"></i><br>Akses Ditolak.</div>';
    }
    if (!state.adminReportsLoaded) {
        return renderLoadingSkeleton('Memuat laporan');
    }
    if (state.adminReportsError) {
        return `<div class="glass rounded-xl p-8 text-center text-red-300">${escapeHtml(state.adminReportsError)}</div>`;
    }
    const reasonLabels = {
        spam: 'Spam atau promosi',
        harassment: 'Pelecehan atau perundungan',
        hate_speech: 'Ujaran kebencian',
        inappropriate: 'Konten tidak pantas',
        other: 'Lainnya'
    };
    const statusLabels = { pending: 'Menunggu', reviewed: 'Ditinjau', dismissed: 'Diabaikan' };
    const reports = state.adminReports;
    return `
        <section class="mx-auto max-w-5xl space-y-5">
            <header>
                <h1 class="text-2xl font-bold text-white"><i class="fas fa-flag mr-2 text-amber-400"></i>Laporan Pengguna</h1>
                <p class="mt-2 text-sm text-gray-400">${reports.filter(report => report.status === 'pending').length} laporan menunggu ditinjau · ${reports.length} laporan tersimpan.</p>
            </header>
            ${reports.length ? reports.map(report => `
                <article class="glass space-y-4 rounded-xl p-5">
                    <div class="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <h2 class="font-semibold text-white">${escapeHtml(report.animeTitle)}</h2>
                            <p class="mt-1 text-xs text-gray-500">${escapeHtml(reasonLabels[report.reason] || report.reason)} · ${escapeHtml(formatCommentDate(report.createdAt))}</p>
                        </div>
                        <span class="rounded-full px-3 py-1 text-xs font-medium ${report.status === 'pending' ? 'bg-amber-500/10 text-amber-300' : 'bg-white/10 text-gray-300'}">${statusLabels[report.status] || escapeHtml(report.status)}</span>
                    </div>
                    <blockquote class="rounded-lg border-l-2 border-primary-500 bg-dark-900/60 p-3 text-sm text-gray-200">${escapeHtml(report.commentText)}</blockquote>
                    <p class="text-sm text-gray-400">Dilaporkan oleh <span class="text-gray-200">${escapeHtml(report.reporter.displayName)}</span> · Penulis: <span class="text-gray-200">${escapeHtml(report.author.displayName)}</span></p>
                    ${report.details ? `<p class="text-sm text-gray-300"><span class="text-gray-500">Keterangan:</span> ${escapeHtml(report.details)}</p>` : ''}
                    ${report.status === 'pending' ? `<div class="flex flex-wrap gap-2 border-t border-white/5 pt-4">
                        <button type="button" onclick="updateCommentReport(${report.id}, 'reviewed')" class="rounded-lg bg-emerald-600/20 px-3 py-2 text-sm text-emerald-300 transition hover:bg-emerald-600/30"><i class="fas fa-check mr-1"></i>Tandai ditinjau</button>
                        <button type="button" onclick="updateCommentReport(${report.id}, 'dismissed')" class="rounded-lg border border-white/10 px-3 py-2 text-sm text-gray-300 transition hover:bg-white/5">Abaikan laporan</button>
                        <button type="button" onclick="deleteReportedComment(${report.animeId}, ${report.commentId})" class="rounded-lg bg-red-600/15 px-3 py-2 text-sm text-red-300 transition hover:bg-red-600/25"><i class="fas fa-trash-can mr-1"></i>Hapus komentar</button>
                    </div>` : ''}
                </article>
            `).join('') : '<div class="glass rounded-xl p-8 text-center text-gray-400">Tidak ada laporan baru.</div>'}
        </section>`;
}

function renderAdminInbox() {
    if (!state.user || state.user.role !== 'admin') {
        return '<div class="py-20 text-center text-red-400"><i class="fas fa-lock mb-4 text-4xl"></i><br>Akses Ditolak.</div>';
    }
    if (!state.adminComplaintsLoaded) {
        return renderLoadingSkeleton('Memuat kotak masuk');
    }
    if (state.adminComplaintsError) {
        return `<div class="glass rounded-xl p-8 text-center text-red-300">${escapeHtml(state.adminComplaintsError)}</div>`;
    }
    const statusLabels = { pending: 'Baru', in_progress: 'Diproses', resolved: 'Selesai' };
    const openCount = state.adminComplaints.filter(item => item.status !== 'resolved').length;
    return `
        <section class="inbox-page mx-auto max-w-5xl">
            <header class="inbox-header">
                <div>
                    <span class="inbox-eyebrow"><i class="fas fa-shield-halved"></i> Pusat bantuan</span>
                    <h1 class="mt-2 text-2xl font-bold text-white">Kotak Masuk Admin</h1>
                    <p class="mt-1 text-sm text-gray-400">Kelola pesan dan tindak lanjut dari pengguna.</p>
                </div>
                <div class="inbox-summary"><strong>${openCount}</strong><span>Belum selesai</span></div>
            </header>
            <div class="inbox-list" aria-label="Daftar keluhan pengguna">
                ${state.adminComplaints.length ? state.adminComplaints.map(complaint => `
                    <article class="inbox-item glass">
                        <div class="inbox-item-heading">
                            ${renderUserAvatar(complaint.user, 'h-11 w-11 flex-shrink-0')}
                            <div class="min-w-0 flex-grow">
                                <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                                    <h2 class="font-semibold text-white">${escapeHtml(complaint.user.displayName)}</h2>
                                    <span class="text-xs text-gray-500">${escapeHtml(formatCommentDate(complaint.createdAt))}</span>
                                </div>
                                <p class="mt-1 truncate text-sm font-medium text-gray-200">${escapeHtml(complaint.subject)}</p>
                            </div>
                            <span class="inbox-status inbox-status-${escapeHtml(complaint.status)}">${statusLabels[complaint.status] || escapeHtml(complaint.status)}</span>
                        </div>
                        <div class="inbox-message">
                            <p class="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-300">${escapeHtml(complaint.message)}</p>
                        </div>
                        <form onsubmit="saveComplaintResponse(event, ${complaint.id})" class="inbox-reply-form">
                            <div class="grid gap-3 sm:grid-cols-[12rem_1fr]">
                                <label class="text-xs font-medium text-gray-400">Status
                                    <select name="status" class="mt-1 w-full rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-sm text-white">
                                        <option value="pending" ${complaint.status === 'pending' ? 'selected' : ''}>Baru</option>
                                        <option value="in_progress" ${complaint.status === 'in_progress' ? 'selected' : ''}>Diproses</option>
                                        <option value="resolved" ${complaint.status === 'resolved' ? 'selected' : ''}>Selesai</option>
                                    </select>
                                </label>
                                <label class="text-xs font-medium text-gray-400">Balasan admin
                                    <textarea name="adminResponse" maxlength="3000" rows="2" class="mt-1 w-full resize-y rounded-lg border border-gray-700 bg-dark-900 p-3 text-sm text-white focus:border-primary-500 focus:outline-none" placeholder="Tulis tindak lanjut...">${escapeHtml(complaint.adminResponse || '')}</textarea>
                                </label>
                            </div>
                            <div class="flex justify-end">
                                <button type="submit" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-500"><i class="fas fa-paper-plane mr-1"></i>Simpan balasan</button>
                            </div>
                        </form>
                    </article>
                `).join('') : '<div class="inbox-empty glass"><i class="fas fa-inbox"></i><h2>Belum ada pesan</h2><p>Keluhan dari pengguna akan muncul di sini.</p></div>'}
            </div>
        </section>`;
}

function renderUserInbox() {
    if (!state.user || state.user.role === 'admin') {
        return '<div class="py-20 text-center text-red-400"><i class="fas fa-lock mb-4 text-4xl"></i><br>Akses Ditolak.</div>';
    }
    if (!state.userComplaintsLoaded) {
        return renderLoadingSkeleton('Memuat kotak masuk');
    }
    if (state.userComplaintsError) {
        return `<div class="glass rounded-xl p-8 text-center text-red-300">${escapeHtml(state.userComplaintsError)}</div>`;
    }
    const statusLabels = { pending: 'Menunggu', in_progress: 'Diproses', resolved: 'Selesai' };
    return `
        <section class="inbox-page mx-auto max-w-4xl">
            <header class="inbox-header">
                <div>
                    <span class="inbox-eyebrow"><i class="fas fa-envelope-open-text"></i> Pesan bantuan</span>
                    <h1 class="mt-2 text-2xl font-bold text-white">Kotak Masuk Saya</h1>
                    <p class="mt-1 text-sm text-gray-400">Lihat keluhan yang Anda kirim dan balasan dari admin.</p>
                </div>
                <button type="button" onclick="openComplaintModal()" class="inbox-compose-button"><i class="fas fa-pen-to-square"></i><span>Kirim keluhan</span></button>
            </header>
            <div class="inbox-list" aria-label="Pesan bantuan saya">
                ${state.userComplaints.length ? state.userComplaints.map(complaint => `
                    <article class="inbox-item glass">
                        <div class="inbox-item-heading">
                            <div class="inbox-support-avatar"><i class="fas fa-headset"></i></div>
                            <div class="min-w-0 flex-grow">
                                <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                                    <h2 class="font-semibold text-white">Tim AniStream</h2>
                                    <span class="text-xs text-gray-500">${escapeHtml(formatCommentDate(complaint.updatedAt || complaint.createdAt))}</span>
                                </div>
                                <p class="mt-1 truncate text-sm font-medium text-gray-200">${escapeHtml(complaint.subject)}</p>
                            </div>
                            <span class="inbox-status inbox-status-${escapeHtml(complaint.status)}">${statusLabels[complaint.status] || escapeHtml(complaint.status)}</span>
                        </div>
                        <div class="inbox-message">
                            <p class="inbox-message-label">Pesan Anda</p>
                            <p class="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-300">${escapeHtml(complaint.message)}</p>
                        </div>
                        ${complaint.adminResponse ? `
                            <div class="inbox-response">
                                <p class="inbox-message-label"><i class="fas fa-reply mr-1"></i>Balasan admin</p>
                                <p class="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-200">${escapeHtml(complaint.adminResponse)}</p>
                            </div>
                        ` : '<p class="inbox-pending-note"><i class="fas fa-clock mr-1"></i>Menunggu balasan dari admin.</p>'}
                    </article>
                `).join('') : `
                    <div class="inbox-empty glass">
                        <i class="fas fa-inbox"></i>
                        <h2>Inbox masih kosong</h2>
                        <p>Pesan dan balasan admin akan tampil di sini.</p>
                        <button type="button" onclick="openComplaintModal()" class="inbox-compose-button mt-4"><i class="fas fa-pen-to-square"></i><span>Kirim keluhan pertama</span></button>
                    </div>
                `}
            </div>
        </section>`;
}

function renderManageScheduleModal(animeId) {
    const anime = state.animes.find(item => item.id === animeId);
    if (!anime) return '';
    const releaseDays = Object.entries(releaseDayLabels);
    return `
    <div class="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
        <div class="glass-modal relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl p-6">
            <button type="button" onclick="closeManageScheduleModal()" class="absolute right-4 top-4 text-gray-400 hover:text-white" aria-label="Tutup"><i class="fas fa-times text-xl"></i></button>
            <h2 class="mb-1 text-xl font-bold text-white">Atur Status & Jadwal</h2>
            <p class="mb-5 text-sm text-gray-400">${escapeHtml(anime.title)}</p>
            <form onsubmit="handleSaveSchedule(event, ${anime.id})" class="space-y-4">
                <label class="block text-sm text-gray-300">Status anime
                    <select name="status" required class="mt-1 w-full rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                        ${['Upcoming', 'Ongoing', 'Libur/Tamat', 'Completed'].map(status => `<option value="${status}" ${getAnimeStatusLabel(anime.status) === status ? 'selected' : ''}>${status}</option>`).join('')}
                    </select>
                </label>
                <div class="grid grid-cols-2 gap-3">
                    <label class="block text-sm text-gray-300">Hari rilis
                        <select name="releaseDay" class="mt-1 w-full rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                            <option value="">Belum dijadwalkan</option>
                            ${releaseDays.map(([day, label]) => `<option value="${day}" ${anime.releaseDay === day ? 'selected' : ''}>${label}</option>`).join('')}
                        </select>
                    </label>
                    <label class="block text-sm text-gray-300">Jam rilis (WIB)
                        <input type="time" name="releaseTime" value="${escapeHtml(anime.releaseTime ? String(anime.releaseTime).slice(0, 5) : '')}" class="mt-1 w-full rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                    </label>
                </div>
                <label class="block text-sm text-gray-300">Episode berikutnya
                    <input type="number" name="nextEpisode" min="1" max="10000" step="1" value="${anime.nextEpisode || ''}" placeholder="Contoh: 8 (opsional)" class="mt-1 w-full rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                </label>
                <p class="text-xs text-gray-500">Perubahan hanya tersimpan di browser ini.</p>
                <div class="flex justify-end gap-3">
                    <button type="button" onclick="closeManageScheduleModal()" class="rounded-lg border border-gray-600 px-4 py-2 text-sm text-gray-300 hover:bg-white/5">Batal</button>
                    <button type="submit" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-500">Simpan Jadwal</button>
                </div>
            </form>
        </div>
    </div>`;
}

function renderManageEpisodesModal(animeId) {
    const anime = state.animes.find(item => item.id === animeId);
    if (!anime) return '';
    const episodes = Array.isArray(anime.episodes) ? anime.episodes : [];

    return `
    <div id="manageEpisodesModal" class="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
        <div class="glass-modal p-6 rounded-2xl w-full max-w-lg relative max-h-[90vh] overflow-y-auto">
            <button onclick="closeManageEpisodesModal()" class="absolute top-4 right-4 text-gray-400 hover:text-white" aria-label="Tutup"><i class="fas fa-times text-xl"></i></button>
            <h2 class="text-xl font-bold mb-1">Kelola Episode</h2>
            <p class="text-sm text-gray-400 mb-5">${escapeHtml(anime.title)}</p>
            <div class="flex flex-wrap gap-2 mb-6">
                ${episodes.length ? episodes.map(ep => `
                    <div class="relative flex h-16 w-16 items-center justify-center rounded-lg border border-gray-700 bg-dark-900/70 text-sm font-semibold text-white" title="Episode ${ep.ep}: ${escapeHtml(ep.title)}">
                        <span>${ep.ep}</span>
                        <button type="button" onclick="deleteEpisode(${anime.id}, ${ep.ep})" class="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded text-red-400 hover:bg-red-500/10 hover:text-red-300" aria-label="Hapus episode ${ep.ep}" title="Hapus episode"><i class="fas fa-trash text-[10px]"></i></button>
                    </div>
                `).join('') : '<p class="text-sm text-gray-500">Belum ada episode.</p>'}
            </div>
            <form onsubmit="handleAddEpisode(event, ${anime.id})" class="space-y-4">
                <h3 class="font-semibold">Tambah episode</h3>
                <div class="grid grid-cols-2 gap-3">
                    <label class="text-sm text-gray-400">Nomor episode
                        <input type="number" name="episodeNumber" min="1" step="1" required class="mt-1 w-full bg-dark-900 border border-gray-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-primary-500">
                    </label>
                    <label class="text-sm text-gray-400">Judul episode
                        <input type="text" name="episodeTitle" required maxlength="120" class="mt-1 w-full bg-dark-900 border border-gray-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-primary-500">
                    </label>
                </div>
                <div id="episodeLinkField">
                    <label class="block text-sm text-gray-400">URL video / embed
                        <input type="url" name="videoUrl" required placeholder="https://..." class="mt-1 w-full bg-dark-900 border border-gray-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-primary-500">
                    </label>
                    <p class="text-xs text-gray-500 mt-1">Masukkan tautan video atau embed yang dapat dibuka dari perangkat ini.</p>
                </div>
                <button type="submit" class="w-full bg-primary-600 hover:bg-primary-500 text-white font-semibold py-2.5 rounded-lg transition-all">Simpan Episode</button>
            </form>
        </div>
    </div>
    `;
}

// ==========================================
// 4. ACTIONS & EVENT HANDLERS
// ==========================================
function recordAnimeWatch(animeId) {
    const anime = state.animes.find(item => Number(item.id) === Number(animeId));
    if (anime) anime.views = (Number(anime.views) || 0) + 1;
    const historyEntry = state.watchHistory.find(item => item.animeId === animeId);
    if (historyEntry) {
        historyEntry.lastWatchedAt = new Date().toISOString();
    } else {
        state.watchHistory.push({
            animeId,
            lastWatchedAt: new Date().toISOString()
        });
    }

    try {
        localStorage.setItem(watchHistoryStorageKey(state.user), JSON.stringify(state.watchHistory));
    } catch (error) {
        console.error('Riwayat tontonan tidak dapat disimpan.', error);
        showError(new Error('Riwayat tontonan tidak dapat disimpan di browser ini.'));
    }
    persistLocalData();
}

function setTrendingSlide(index) {
    const carousel = document.getElementById('trendingCarousel');
    if (!carousel) return;
    const slides = [...carousel.querySelectorAll('.trending-slide')];
    if (!slides.length) return;
    state.trendingIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, slideIndex) => {
        const active = slideIndex === state.trendingIndex;
        slide.classList.toggle('is-active', active);
        slide.setAttribute('aria-hidden', active ? 'false' : 'true');
    });
    carousel.querySelectorAll('.trending-dot').forEach((dot, dotIndex) => {
        dot.classList.toggle('is-active', dotIndex === state.trendingIndex);
    });
    restartTrendingCarousel();
}

function changeTrendingSlide(delta) {
    setTrendingSlide(state.trendingIndex + delta);
}

function startTrendingCarousel() {
    if (!document.getElementById('trendingCarousel')) return;
    restartTrendingCarousel();
}

function restartTrendingCarousel() {
    if (state.trendingTimer) window.clearInterval(state.trendingTimer);
    const carousel = document.getElementById('trendingCarousel');
    if (!carousel) return;
    const slideCount = carousel.querySelectorAll('.trending-slide').length;
    if (slideCount > 1) {
        state.trendingTimer = window.setInterval(() => {
            changeTrendingSlide(1);
        }, 5000);
    }
}

function navigate(view, animeId = null) {
    if (view === 'watch' && animeId !== state.currentAnimeId) {
        state.currentEpisodeNumber = null;
        state.comments = [];
        state.replyToCommentId = null;
    }
    if (view === 'watch' && animeId !== null) recordAnimeWatch(animeId);
    state.view = view;
    state.currentAnimeId = animeId;
    state.mobileMenuOpen = false;
    state.manageEpisodesAnimeId = null;
    state.manageScheduleAnimeId = null;
    state.errorMessage = '';
    state.theaterMode = false; 
    if (view === 'reports') {
        state.adminReportsLoaded = false;
        state.adminReportsError = '';
    }
    if (view === 'inbox') {
        state.adminComplaintsLoaded = false;
        state.adminComplaintsError = '';
    }
    if (view === 'userInbox') {
        state.userComplaintsLoaded = false;
        state.userComplaintsError = '';
    }
    window.scrollTo(0, 0);
    render();
    if (view === 'watch' && animeId !== null) loadAnimeComments(animeId);
    if (view === 'reports') loadAdminReports();
    if (view === 'inbox') loadAdminComplaints();
    if (view === 'userInbox') loadUserComplaints();
}

function loadAdminReports() {
    state.adminReports = readLocalData(localStorageKeys.reports, []);
    state.adminReportsLoaded = true;
    state.adminReportsError = '';
    if (state.view === 'reports') render();
}

function loadAdminComplaints() {
    state.adminComplaints = readLocalData(localStorageKeys.complaints, []);
    state.adminComplaintsLoaded = true;
    state.adminComplaintsError = '';
    if (state.view === 'inbox') render();
}

function loadUserComplaints() {
    state.userComplaints = readLocalData(localStorageKeys.complaints, [])
        .filter(complaint => Number(complaint.user.id) === Number(state.user?.id));
    state.userComplaintsLoaded = true;
    state.userComplaintsError = '';
    if (state.view === 'userInbox') render();
}

function openComplaintModal() {
    if (!state.user) {
        toggleAuthModal();
        return;
    }
    const existing = document.getElementById('appComplaintModal');
    if (existing) existing.remove();
    const modal = document.createElement('div');
    modal.id = 'appComplaintModal';
    modal.className = 'fixed inset-0 z-[200] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm';
    modal.innerHTML = `
        <form class="glass-modal w-full max-w-lg space-y-4 rounded-2xl p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="complaintTitle">
            <div class="flex items-start justify-between gap-4">
                <div>
                    <h2 id="complaintTitle" class="text-xl font-bold text-white">Kirim keluhan</h2>
                    <p class="mt-1 text-sm text-gray-400">Pesan ini akan masuk ke kotak masuk admin.</p>
                </div>
                <button type="button" data-action="close" class="text-gray-400 hover:text-white" aria-label="Tutup"><i class="fas fa-times"></i></button>
            </div>
            <label class="block text-sm font-medium text-gray-300">Subjek
                <input name="subject" required minlength="3" maxlength="120" class="mt-1.5 w-full rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-white focus:border-primary-500 focus:outline-none" placeholder="Ringkasan keluhan">
            </label>
            <label class="block text-sm font-medium text-gray-300">Pesan
                <textarea name="message" required minlength="10" maxlength="3000" rows="5" class="mt-1.5 w-full resize-y rounded-lg border border-gray-700 bg-dark-900 p-3 text-white focus:border-primary-500 focus:outline-none" placeholder="Jelaskan masalah atau masukan Anda..."></textarea>
            </label>
            <div class="flex justify-end gap-3">
                <button type="button" data-action="cancel" class="rounded-lg border border-gray-600 px-4 py-2 text-sm text-gray-300 hover:bg-white/5">Batal</button>
                <button type="submit" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-500">Kirim keluhan</button>
            </div>
        </form>`;
    modal.querySelector('[data-action="close"]').addEventListener('click', () => modal.remove());
    modal.querySelector('[data-action="cancel"]').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', event => {
        if (event.target === modal) modal.remove();
    });
    modal.querySelector('form').addEventListener('submit', event => {
        event.preventDefault();
        const form = event.currentTarget;
        const submitButton = form.querySelector('[type="submit"]');
        const formData = new FormData(form);
        submitButton.disabled = true;
        const complaints = readLocalData(localStorageKeys.complaints, []);
        complaints.unshift({
            id: Date.now(),
            user: { ...state.user },
            subject: String(formData.get('subject') || '').trim(),
            message: String(formData.get('message') || '').trim(),
            status: 'pending',
            adminResponse: '',
            createdAt: new Date().toISOString()
        });
        state.adminComplaints = complaints;
        try {
            localStorage.setItem(localStorageKeys.complaints, JSON.stringify(complaints));
            modal.remove();
            showNotification('Keluhan disimpan di browser ini.');
            if (state.user.role !== 'admin') navigate('userInbox');
            else if (state.view === 'inbox') loadAdminComplaints();
        } catch (error) {
            submitButton.disabled = false;
            showError(new Error('Keluhan tidak dapat disimpan di browser ini.'));
        }
    });
    document.body.appendChild(modal);
}

function updateCommentReport(reportId, status) {
    state.adminReports = state.adminReports.map(report =>
        report.id === reportId ? { ...report, status } : report
    );
    persistLocalData();
    loadAdminReports();
    showNotification(status === 'reviewed' ? 'Laporan ditandai sudah ditinjau.' : 'Laporan diabaikan.');
}

function deleteReportedComment(animeId, commentId) {
    showConfirmation('Hapus komentar yang dilaporkan beserta balasannya?', () => {
        state.allComments = state.allComments.filter(comment =>
            !(Number(comment.animeId) === Number(animeId)
                && (comment.id === commentId || comment.parentId === commentId))
        );
        state.comments = state.allComments.filter(comment => Number(comment.animeId) === Number(animeId));
        persistLocalData();
        loadAdminReports();
        showNotification('Komentar yang dilaporkan berhasil dihapus.');
    });
}

function saveComplaintResponse(event, complaintId) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    state.adminComplaints = state.adminComplaints.map(complaint => complaint.id === complaintId
        ? {
            ...complaint,
            status: String(formData.get('status') || ''),
            adminResponse: String(formData.get('adminResponse') || '').trim(),
            updatedAt: new Date().toISOString()
        }
        : complaint);
    persistLocalData();
    loadAdminComplaints();
    showNotification('Tindak lanjut keluhan berhasil disimpan.');
}

function loadAnimeComments(animeId) {
    state.allComments = readLocalData(localStorageKeys.comments, []);
    state.comments = state.allComments.filter(comment => Number(comment.animeId) === Number(animeId));
    if (state.view === 'watch' && state.currentAnimeId === animeId) render();
}

function selectEpisode(episodeNumber) {
    state.currentEpisodeNumber = episodeNumber;
    render();
}

function openManageEpisodesModal(animeId) {
    state.errorMessage = '';
    state.manageEpisodesAnimeId = animeId;
    render();
}

function closeManageEpisodesModal() {
    state.manageEpisodesAnimeId = null;
    state.errorMessage = '';
    render();
}

function updateFilter(key, value) {
    const mobileMenu = document.getElementById('mobileMenu');
    const keepMobileMenuOpen = mobileMenu && !mobileMenu.classList.contains('hidden');
    state.filters[key] = value;
    render();
    if (keepMobileMenuOpen) document.getElementById('mobileMenu')?.classList.remove('hidden');
}

function toggleGenrePicker(idPrefix) {
    const button = document.getElementById(`${idPrefix}GenrePickerToggle`);
    const panel = document.getElementById(`${idPrefix}GenrePickerPanel`);
    if (!button || !panel) return;

    const isOpening = panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !isOpening);
    button.setAttribute('aria-expanded', String(isOpening));
    button.querySelector('.genre-picker-chevron')?.classList.toggle('is-open', isOpening);
    if (isOpening) {
        panel.classList.remove('genre-picker-enter');
        void panel.offsetWidth;
        panel.classList.add('genre-picker-enter');
    }
}

function toggleCommentMenu(commentId) {
    const nextOpenId = state.openCommentMenuId === commentId ? null : commentId;
    document.querySelectorAll('.comment-action-group').forEach(group => {
        const isOpen = nextOpenId !== null && Number(group.dataset.commentId) === nextOpenId;
        group.querySelector('.comment-action-toggle')?.setAttribute('aria-expanded', String(isOpen));
        group.querySelector('.comment-action-menu')?.classList.toggle('hidden', !isOpen);
    });
    state.openCommentMenuId = nextOpenId;
}

function deleteComment(animeId, commentId) {
    state.openCommentMenuId = null;
    render();
    showConfirmation('Hapus komentar ini? Jika ini komentar utama, balasannya juga akan dihapus.', () => {
        state.allComments = state.allComments.filter(comment =>
            !(Number(comment.animeId) === Number(animeId)
                && (comment.id === commentId || comment.parentId === commentId))
        );
        state.comments = state.allComments.filter(comment => Number(comment.animeId) === Number(animeId));
        if (state.replyToCommentId === commentId) state.replyToCommentId = null;
        persistLocalData();
        render();
        showNotification('Komentar berhasil dihapus.', 'delete-success');
    });
}

function openCommentReport(animeId, commentId) {
    state.openCommentMenuId = null;
    render();
    const existing = document.getElementById('appCommentReport');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'appCommentReport';
    modal.className = 'fixed inset-0 z-[200] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm';
    modal.innerHTML = `
        <form class="glass-modal w-full max-w-md rounded-2xl p-6 shadow-2xl">
            <h2 class="mb-2 text-lg font-bold text-white">Laporkan komentar</h2>
            <p class="mb-4 text-sm text-gray-400">Pilih alasan agar laporan dapat ditinjau dengan tepat.</p>
            <label class="block text-sm font-medium text-gray-300">Alasan
                <select name="reason" required class="mt-1.5 w-full rounded-lg border border-gray-700 bg-dark-900 px-3 py-2.5 text-white focus:border-primary-500 focus:outline-none">
                    <option value="spam">Spam atau promosi</option>
                    <option value="harassment">Pelecehan atau perundungan</option>
                    <option value="hate_speech">Ujaran kebencian</option>
                    <option value="inappropriate">Konten tidak pantas</option>
                    <option value="other">Lainnya</option>
                </select>
            </label>
            <label class="mt-4 block text-sm font-medium text-gray-300">Keterangan (opsional)
                <textarea name="details" maxlength="500" rows="3" class="mt-1.5 w-full resize-y rounded-lg border border-gray-700 bg-dark-900 p-3 text-white focus:border-primary-500 focus:outline-none" placeholder="Tambahkan konteks singkat..."></textarea>
            </label>
            <div class="mt-6 flex justify-end gap-3">
                <button type="button" data-action="cancel" class="rounded-lg border border-gray-600 px-4 py-2 text-sm text-gray-300 hover:bg-white/5">Batal</button>
                <button type="submit" class="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-500">Kirim laporan</button>
            </div>
        </form>`;
    modal.querySelector('[data-action="cancel"]').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', event => {
        if (event.target === modal) modal.remove();
    });
    modal.querySelector('form').addEventListener('submit', event => {
        event.preventDefault();
        const form = event.currentTarget;
        const submitButton = form.querySelector('[type="submit"]');
        const formData = new FormData(form);
        submitButton.disabled = true;
        const reportedComment = state.comments.find(comment => comment.id === commentId);
        const anime = state.animes.find(item => Number(item.id) === Number(animeId));
        const reports = readLocalData(localStorageKeys.reports, []);
        reports.unshift({
            id: Date.now(),
            animeId,
            animeTitle: anime?.title || 'Anime tidak diketahui',
            commentId,
            commentText: reportedComment?.text || '',
            reporter: { ...state.user, displayName: getUserDisplayName(state.user) },
            author: {
                ...reportedComment?.user,
                displayName: reportedComment ? getUserDisplayName(reportedComment.user) : 'Pengguna'
            },
            reason: String(formData.get('reason') || ''),
            details: String(formData.get('details') || '').trim(),
            status: 'pending',
            createdAt: new Date().toISOString()
        });
        state.adminReports = reports;
        try {
            localStorage.setItem(localStorageKeys.reports, JSON.stringify(reports));
            modal.remove();
            showNotification('Laporan komentar disimpan di browser ini.');
        } catch (error) {
            submitButton.disabled = false;
            showError(new Error('Laporan komentar tidak dapat disimpan di browser ini.'));
        }
    });
    document.body.appendChild(modal);
}

function openPublicProfile(userId) {
    state.openCommentMenuId = null;
    render();
    const existing = document.getElementById('appPublicProfile');
    if (existing) existing.remove();
    const modal = document.createElement('div');
    modal.id = 'appPublicProfile';
    modal.className = 'fixed inset-0 z-[200] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm';
    const profile = Number(state.user?.id) === Number(userId)
        ? state.user
        : state.allComments.find(comment => Number(comment.user.id) === Number(userId))?.user;
    if (!profile) {
        showNotification('Profil ini belum tersedia di penyimpanan browser.', 'error');
        return;
    }
    const preferredGenres = Array.isArray(profile.preferredGenres) ? profile.preferredGenres : [];
    const profileDetails = [
        profile.bio && ['Tentang saya', profile.bio],
        profile.hobbies && ['Hobi', profile.hobbies],
        preferredGenres.length && ['Genre favorit', preferredGenres.join(', ')],
        profile.favoriteCharacter && ['Karakter favorit', profile.favoriteCharacter],
        profile.favoriteQuote && ['Kutipan favorit', profile.favoriteQuote],
        profile.viewerType && ['Tipe penonton', profile.viewerType]
    ].filter(Boolean);
    modal.innerHTML = `
        <div class="glass-modal w-full max-w-lg rounded-2xl p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="publicProfileTitle">
            <div class="flex items-start justify-between gap-4">
                <h2 id="publicProfileTitle" class="text-lg font-bold text-white">Profil pengguna</h2>
                <button type="button" data-action="close" class="text-gray-400 hover:text-white" aria-label="Tutup profil"><i class="fas fa-times"></i></button>
            </div>
            <div class="mt-5 flex items-center gap-4">
                ${renderUserAvatar(profile, 'h-16 w-16')}
                <div class="min-w-0">
                    <p class="truncate text-xl font-bold text-white">${escapeHtml(profile.displayName || profile.username)}</p>
                    <p class="mt-1 text-xs uppercase tracking-wide text-primary-300">${escapeHtml(profile.role)}</p>
                </div>
            </div>
            ${profileDetails.length ? `
                <dl class="mt-6 space-y-4">
                    ${profileDetails.map(([label, value]) => `
                        <div>
                            <dt class="text-xs font-semibold uppercase tracking-wide text-gray-500">${escapeHtml(label)}</dt>
                            <dd class="mt-1 whitespace-pre-wrap break-words text-sm text-gray-200">${escapeHtml(value)}</dd>
                        </div>
                    `).join('')}
                </dl>
            ` : '<p class="mt-6 text-sm text-gray-400">Pengguna ini belum mengisi informasi profil.</p>'}`;
    modal.querySelector('[data-action="close"]').addEventListener('click', () => modal.remove());
    modal.addEventListener('click', event => {
        if (event.target === modal) modal.remove();
    });
    document.body.appendChild(modal);
}

function toggleBookmark(animeId) {
    if (!state.user) {
        toggleAuthModal();
        return;
    }
    const index = state.bookmarks.indexOf(animeId);
    if (index > -1) {
        state.bookmarks.splice(index, 1);
    } else {
        state.bookmarks.push(animeId);
    }
    if (state.user) {
        try {
            localStorage.setItem(`${localStorageKeys.bookmarks}:${state.user.id}`, JSON.stringify(state.bookmarks));
        } catch (error) {
            showError(new Error('Bookmark tidak dapat disimpan di browser ini.'));
        }
    }
    render();
}

function isPlayerFullscreen(frame, video) {
    return document.fullscreenElement === frame
        || document.webkitFullscreenElement === frame
        || Boolean(video && video.webkitDisplayingFullscreen)
        || frame.classList.contains('watch-player-fullscreen');
}

function syncPlayerFullscreenState() {
    const frame = document.querySelector('.watch-player-frame');
    const video = document.getElementById('watchVideo');
    const button = document.getElementById('watchFullscreenButton');
    const icon = document.getElementById('watchFullscreenIcon');
    if (!frame) return;

    const isFullscreen = isPlayerFullscreen(frame, video);
    state.theaterMode = isFullscreen;
    document.querySelector('main')?.classList.toggle('theater-mode', isFullscreen);
    document.body.classList.toggle(
        'watch-fullscreen-active',
        frame.classList.contains('watch-player-fullscreen') || Boolean(document.fullscreenElement)
    );
    if (button) {
        button.setAttribute('aria-label', isFullscreen ? 'Keluar dari layar penuh' : 'Layar penuh');
        button.title = isFullscreen ? 'Keluar dari layar penuh' : 'Layar penuh';
    }
    if (icon) icon.className = `fas fa-${isFullscreen ? 'compress' : 'expand'}`;
}

async function togglePlayerFullscreen() {
    const frame = document.querySelector('.watch-player-frame');
    const video = document.getElementById('watchVideo');
    if (!frame) return;

    closeNavigationMenu();

    if (frame.classList.contains('watch-player-fullscreen')) {
        frame.classList.remove('watch-player-fullscreen');
        syncPlayerFullscreenState();
        return;
    }

    if (isPlayerFullscreen(frame, video)) {
        if (video?.webkitDisplayingFullscreen && video.webkitExitFullscreen) {
            video.webkitExitFullscreen();
        } else if (document.exitFullscreen) {
            await document.exitFullscreen();
        }
        syncPlayerFullscreenState();
        return;
    }

    if (frame.requestFullscreen) {
        try {
            await frame.requestFullscreen();
        } catch (error) {
            if (video?.webkitEnterFullscreen) {
                video.webkitEnterFullscreen();
            } else {
                frame.classList.add('watch-player-fullscreen');
                syncPlayerFullscreenState();
            }
        }
    } else if (video?.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
    } else {
        frame.classList.add('watch-player-fullscreen');
    }
    syncPlayerFullscreenState();
}

function toggleAuthModal() {
    const modal = document.getElementById('authModal');
    modal.classList.toggle('hidden');
    if (!modal.classList.contains('hidden')) {
        document.getElementById('localLoginPanel').classList.remove('hidden');
        document.getElementById('adminLoginPanel').classList.add('hidden');
        document.getElementById('authTitle').textContent = 'Masuk ke AniStream';
        document.getElementById('adminModeToggle').textContent = 'Mode Admin Lokal';
        updateAdminPasswordSetupUI();
    }
}

function toggleAdminMode() {
    const showAdminLogin = document.getElementById('adminLoginPanel').classList.contains('hidden');
    document.getElementById('localLoginPanel').classList.toggle('hidden', showAdminLogin);
    document.getElementById('adminLoginPanel').classList.toggle('hidden', !showAdminLogin);
    document.getElementById('authTitle').textContent = showAdminLogin ? 'Admin Lokal' : 'Masuk ke AniStream';
    document.getElementById('adminModeToggle').textContent = showAdminLogin
        ? 'Kembali ke masuk pengguna'
        : 'Mode Admin Lokal';
    updateAdminPasswordSetupUI();
}

function updateAdminPasswordSetupUI() {
    const credential = readLocalData(localStorageKeys.adminCredential, null);
    const isConfigured = Boolean(credential && credential.salt && credential.hash);
    const confirmField = document.getElementById('adminPasswordConfirmField');
    const confirmInput = document.querySelector('#adminAuthForm [name="passwordConfirm"]');
    const help = document.getElementById('adminPasswordHelp');
    if (confirmField) confirmField.classList.toggle('hidden', isConfigured);
    if (confirmInput) confirmInput.required = !isConfigured;
    if (help) {
        help.textContent = isConfigured
            ? 'Masukkan password admin yang sudah dibuat di browser ini.'
            : 'Buat password admin pertama kali (minimal 10 karakter).';
    }
}

function createLocalUser(name, role = 'user') {
    const username = name.trim();
    let id = 1;
    for (const character of username.toLowerCase()) {
        id = (id * 31 + character.charCodeAt(0)) >>> 0;
    }
    return {
        id: role === 'admin' ? 0 : id || 1,
        username,
        displayName: username,
        role,
        avatarUrl: '',
        preferredGenres: []
    };
}

function finishLocalLogin(user, form) {
    setCurrentUser(user);
    state.errorMessage = '';
    form.reset();
    document.getElementById('authModal').classList.add('hidden');
    persistLocalData();
    render();
}

function handleLocalLogin(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    finishLocalLogin(createLocalUser(String(formData.get('username') || '')), e.target);
}

async function handleAdminLogin(e) {
    e.preventDefault();
    const formData = new FormData(e.target);
    const password = String(formData.get('password') || '');
    const passwordConfirm = String(formData.get('passwordConfirm') || '');
    try {
        const credential = readLocalData(localStorageKeys.adminCredential, null);
        if (credential) {
            const hash = await hashAdminPassword(password, credential.salt);
            if (hash !== credential.hash) {
                showError(new Error('Password admin salah.'));
                return;
            }
        } else {
            if (password.length < 10) {
                showError(new Error('Password admin harus minimal 10 karakter.'));
                return;
            }
            if (password !== passwordConfirm) {
                showError(new Error('Password dan konfirmasi password tidak sama.'));
                return;
            }
            const salt = createAdminPasswordSalt();
            const hash = await hashAdminPassword(password, salt);
            localStorage.setItem(localStorageKeys.adminCredential, JSON.stringify({ salt, hash }));
        }
        finishLocalLogin(createLocalUser(String(formData.get('username') || ''), 'admin'), e.target);
    } catch (error) {
        showError(error instanceof Error ? error : new Error('Password admin tidak dapat diverifikasi di browser ini.'));
    }
}

function createAdminPasswordSalt() {
    if (!window.crypto?.getRandomValues || !window.crypto?.subtle) {
        throw new Error('Browser ini tidak mendukung verifikasi password yang aman. Buka aplikasi melalui localhost atau HTTPS.');
    }
    const bytes = window.crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function hashAdminPassword(password, salt) {
    if (!window.crypto?.subtle) {
        throw new Error('Browser ini tidak mendukung verifikasi password. Buka aplikasi melalui localhost atau HTTPS.');
    }
    const data = new TextEncoder().encode(`${salt}:${password}`);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function logout() {
    setCurrentUser(null);
    state.comments = [];
    navigate('home');
}

function startReply(commentId) {
    if (!state.user) {
        toggleAuthModal();
        return;
    }
    state.replyToCommentId = commentId;
    render();
}

function handleAddComment(e, animeId, parentId = null) {
    e.preventDefault();
    if (!state.user) {
        toggleAuthModal();
        return;
    }
    const formData = new FormData(e.target);
    const text = String(formData.get('commentText') || '').trim();
    const comment = {
        id: Date.now(),
        animeId,
        parentId,
        text,
        user: { ...state.user },
        createdAt: new Date().toISOString()
    };
    state.comments.push(comment);
    state.allComments.push(comment);
    state.replyToCommentId = null;
    state.errorMessage = '';
    persistLocalData();
    render();
}

function handleSaveProfile(e) {
    e.preventDefault();
    if (!state.user) return;
    const formData = new FormData(e.target);
    const profile = {
        gender: String(formData.get('gender') || ''),
        hobbies: String(formData.get('hobbies') || '').trim(),
        preferredGenres: formData.getAll('preferredGenres').map(String),
        favoriteCharacter: String(formData.get('favoriteCharacter') || '').trim(),
        favoriteQuote: String(formData.get('favoriteQuote') || '').trim(),
        viewerType: String(formData.get('viewerType') || ''),
        bio: String(formData.get('bio') || '').trim()
    };
    state.user = { ...state.user, ...profile };
    state.allComments = state.allComments.map(comment => Number(comment.user.id) === Number(state.user.id)
        ? { ...comment, user: { ...comment.user, ...state.user } }
        : comment);
    state.profileEditing = false;
    state.errorMessage = '';
    persistLocalData();
    render();
    showNotification('Profil disimpan di browser ini.');
}

function toggleDefaultAvatarPicker() {
    const picker = document.getElementById('defaultAvatarPicker');
    if (picker) picker.classList.toggle('hidden');
}

function editAboutMe() {
    state.profileEditing = true;
    render();
}

function setDefaultAvatar(avatar) {
    state.user = { ...state.user, avatarUrl: `default:${avatar}` };
    persistLocalData();
    render();
    showNotification('Avatar profil diperbarui.');
}

function handleAvatarUpload(event) {
    const input = event.target;
    const file = input.files[0];
    if (!state.user) {
        input.value = '';
        showError(new Error('Silakan masuk kembali sebelum mengganti foto profil.'));
        return;
    }
    const extension = file && file.name.split('.').pop().toLowerCase();
    const contentTypeByExtension = {
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
        webp: 'image/webp'
    };
    const contentType = file && file.type === 'image/pjpeg'
        ? 'image/jpeg'
        : file && file.type === 'image/x-png'
            ? 'image/png'
            : file && file.type
                ? file.type
                : contentTypeByExtension[extension];
    input.value = '';
    if (!file || typeof file.name !== 'string' || !file.name
        || !['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
        showError(new Error('Pilih foto JPG, PNG, atau WebP yang valid.'));
        return;
    }
    if (file.size > 1024 * 1024) {
        showError(new Error('Ukuran foto profil maksimal 1 MB agar dapat disimpan di browser.'));
        return;
    }
    const reader = new FileReader();
    reader.addEventListener('load', () => {
        state.user = { ...state.user, avatarUrl: String(reader.result || '') };
        persistLocalData();
        render();
        showNotification('Foto profil disimpan di browser ini.');
    });
    reader.addEventListener('error', () => showError(new Error('Foto profil tidak dapat dibaca.')));
    reader.readAsDataURL(file);
}

function openAddAnimeModal() {
    if (!state.user || state.user.role !== 'admin') {
        showError(new Error('Hanya admin yang dapat menambahkan anime.'));
        return;
    }
    state.addAnimeModalOpen = true;
    render();
}

function closeAddAnimeModal() {
    state.addAnimeModalOpen = false;
    render();
}

function handleAddAnime(event) {
    event.preventDefault();
    if (!state.user || state.user.role !== 'admin') {
        showError(new Error('Hanya admin yang dapat menambahkan anime.'));
        return;
    }

    const formData = new FormData(event.currentTarget);
    const title = String(formData.get('title') || '').trim();
    const synopsis = String(formData.get('synopsis') || '').trim();
    const genres = [...new Set(String(formData.get('genre') || '')
        .split(',')
        .map(genre => genre.trim())
        .filter(Boolean))];
    const status = String(formData.get('status') || '');
    const type = String(formData.get('type') || '');
    const season = String(formData.get('season') || '').trim();
    const rating = Number(formData.get('rating'));
    const posterInput = String(formData.get('poster') || '').trim();

    if (!title || !synopsis || title.length > 100 || synopsis.length > 1000) {
        showError(new Error('Judul dan sinopsis wajib diisi dengan panjang yang valid.'));
        return;
    }
    if (state.animes.some(anime => normalizeSearchText(anime.title) === normalizeSearchText(title))) {
        showError(new Error('Anime dengan judul tersebut sudah ada.'));
        return;
    }
    if (!genres.length || genres.length > 8 || genres.some(genre => genre.length > 40)) {
        showError(new Error('Masukkan 1 sampai 8 genre, masing-masing maksimal 40 karakter.'));
        return;
    }
    if (!['Upcoming', 'Ongoing', 'Hiatus', 'Completed'].includes(status)
        || !['Movie', 'TV Series', 'OVA'].includes(type)) {
        showError(new Error('Status atau tipe anime tidak valid.'));
        return;
    }
    if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
        showError(new Error('Rating harus berupa angka antara 0 dan 5.'));
        return;
    }

    let poster = null;
    if (posterInput) {
        let posterUrl;
        try {
            posterUrl = new URL(posterInput, window.location.href);
        } catch {
            showError(new Error('URL poster tidak valid.'));
            return;
        }
        if (!['http:', 'https:', 'file:'].includes(posterUrl.protocol)) {
            showError(new Error('Poster harus menggunakan URL HTTP/HTTPS atau file lokal.'));
            return;
        }
        poster = posterInput;
    }

    const id = Math.max(3, ...state.animes.map(anime => Number(anime.id) || 0)) + 1;
    state.animes.push({
        id,
        title,
        poster,
        synopsis,
        genre: genres,
        rating,
        status,
        type,
        season: season || 'Unknown',
        episodes: [],
        views: 0,
        releaseDay: '',
        releaseTime: '',
        nextEpisode: null,
        isCustomAnime: true
    });
    state.addAnimeModalOpen = false;
    state.errorMessage = '';
    persistLocalData();
    render();
}

function removeAnimeFromStoredUserCollections(animeId) {
    const errors = [];
    const bookmarkPrefix = `${localStorageKeys.bookmarks}:`;
    const historyPrefix = 'anistreamWatchHistory:';
    const collectionKeys = [];

    try {
        for (let index = 0; index < localStorage.length; index += 1) {
            const key = localStorage.key(index);
            if (key && (key.startsWith(bookmarkPrefix) || key.startsWith(historyPrefix))) {
                collectionKeys.push(key);
            }
        }
    } catch (error) {
        console.error('Penyimpanan lokal tidak dapat diperiksa untuk menghapus referensi anime.', error);
        return ['Sebagian bookmark atau riwayat tontonan tidak dapat diperiksa.'];
    }

    collectionKeys.forEach(key => {
        const isBookmark = key.startsWith(bookmarkPrefix);
        let entries;
        try {
            entries = JSON.parse(localStorage.getItem(key) || '[]');
        } catch (error) {
            console.error(`Data lokal "${key}" tidak dapat dibaca saat menghapus anime.`, error);
            errors.push('Sebagian bookmark atau riwayat tontonan tidak dapat dibaca.');
            return;
        }
        if (!Array.isArray(entries)) {
            errors.push('Sebagian bookmark atau riwayat tontonan memiliki format yang tidak valid.');
            return;
        }

        const remainingEntries = entries.filter(entry => isBookmark
            ? Number(entry) !== Number(animeId)
            : Number(entry?.animeId) !== Number(animeId));
        if (remainingEntries.length === entries.length) return;

        try {
            localStorage.setItem(key, JSON.stringify(remainingEntries));
        } catch (error) {
            console.error(`Data lokal "${key}" tidak dapat diperbarui saat menghapus anime.`, error);
            errors.push('Sebagian bookmark atau riwayat tontonan tidak dapat diperbarui.');
        }
    });

    return errors;
}

function deleteAnime(animeId) {
    if (!state.user || state.user.role !== 'admin') {
        showError(new Error('Hanya admin yang dapat menghapus anime.'));
        return;
    }
    const anime = state.animes.find(item => Number(item.id) === Number(animeId));
    if (!anime) {
        showError(new Error('Anime tidak ditemukan di katalog lokal.'));
        return;
    }

    showConfirmation(`Yakin ingin menghapus "${anime.title}" beserta episode, komentar, laporan, bookmark, dan riwayat tontonnya?`, () => {
        if (anime.isCustomAnime !== true) {
            let deletedTitles;
            try {
                const storedTitles = localStorage.getItem(localStorageKeys.deletedAnimeTitles);
                deletedTitles = storedTitles === null ? [] : JSON.parse(storedTitles);
            } catch (error) {
                console.error('Daftar anime yang dihapus tidak dapat dibaca.', error);
                showError(new Error('Anime tidak dapat dihapus karena daftar katalog lokal tidak dapat dibaca.'));
                return;
            }
            if (!Array.isArray(deletedTitles)) {
                showError(new Error('Anime tidak dapat dihapus karena daftar katalog lokal memiliki format yang tidak valid.'));
                return;
            }
            const normalizedTitle = normalizeSearchText(anime.title);
            if (!deletedTitles.includes(normalizedTitle)) deletedTitles.push(normalizedTitle);
            try {
                localStorage.setItem(localStorageKeys.deletedAnimeTitles, JSON.stringify(deletedTitles));
            } catch (error) {
                console.error('Daftar anime yang dihapus tidak dapat disimpan.', error);
                showError(new Error('Anime tidak dapat dihapus karena perubahan katalog gagal disimpan.'));
                return;
            }
        }

        const storageErrors = removeAnimeFromStoredUserCollections(anime.id);
        state.animes = state.animes.filter(item => Number(item.id) !== Number(anime.id));
        state.allComments = state.allComments.filter(comment => Number(comment.animeId) !== Number(anime.id));
        state.comments = state.comments.filter(comment => Number(comment.animeId) !== Number(anime.id));
        const storedReports = readLocalData(localStorageKeys.reports, state.adminReports);
        state.adminReports = (Array.isArray(storedReports) ? storedReports : [])
            .filter(report => Number(report.animeId) !== Number(anime.id));
        state.watchHistory = state.watchHistory.filter(entry => Number(entry.animeId) !== Number(anime.id));
        state.bookmarks = state.bookmarks.filter(bookmarkId => Number(bookmarkId) !== Number(anime.id));
        if (Number(state.currentAnimeId) === Number(anime.id)) {
            state.currentAnimeId = null;
            state.currentEpisodeNumber = null;
            state.view = 'home';
        }
        if (Number(state.manageEpisodesAnimeId) === Number(anime.id)) state.manageEpisodesAnimeId = null;
        if (Number(state.manageScheduleAnimeId) === Number(anime.id)) state.manageScheduleAnimeId = null;
        const saved = persistLocalData();
        render();
        if (!saved) return;
        if (storageErrors.length) {
            showError(new Error(`Anime dihapus, tetapi ${storageErrors[0].toLowerCase()}`));
            return;
        }
        showNotification(`Anime "${anime.title}" berhasil dihapus beserta data terkait.`, 'delete-success');
    });
}

function openManageScheduleModal(animeId) {
    if (!state.user || state.user.role !== 'admin') {
        showError(new Error('Hanya admin yang dapat mengubah status dan jadwal anime.'));
        return;
    }
    state.manageScheduleAnimeId = animeId;
    render();
}

function closeManageScheduleModal() {
    state.manageScheduleAnimeId = null;
    render();
}

function clearAdminAnimeSearch() {
    state.adminSearchQuery = '';
    state.adminSearchLoading = false;
    state.adminSearchSuggestionsOpen = false;
    const shell = document.querySelector('.admin-live-search');
    if (!shell) return;
    shell.querySelector('.header-search-loading')?.remove();
    shell.querySelector('.admin-search-clear')?.remove();
    const input = shell.querySelector('#adminAnimeSearch');
    if (input) {
        input.value = '';
        input.focus();
    }
    const panel = shell.querySelector('.live-search-suggestions');
    if (panel) {
        panel.innerHTML = '';
        panel.setAttribute('aria-hidden', 'true');
    }
    updateAdminTableResults();
}

function handleSaveSchedule(event, animeId) {
    event.preventDefault();
    if (!state.user || state.user.role !== 'admin') {
        showError(new Error('Hanya admin yang dapat mengubah status dan jadwal anime.'));
        return;
    }
    const formData = new FormData(event.target);
    const episodeValue = String(formData.get('nextEpisode') || '').trim();
    if (episodeValue && (!/^\d+$/.test(episodeValue) || Number(episodeValue) < 1 || Number(episodeValue) > 10000)) {
        showError(new Error('Nomor episode harus berupa angka antara 1 dan 10000.'));
        return;
    }
    const schedule = {
        status: String(formData.get('status') || ''),
        releaseDay: String(formData.get('releaseDay') || ''),
        releaseTime: String(formData.get('releaseTime') || ''),
        nextEpisode: episodeValue ? Number(episodeValue) : null
    };
    const anime = state.animes.find(item => Number(item.id) === Number(animeId));
    if (!anime) {
        showError(new Error('Anime tidak ditemukan di katalog lokal.'));
        return;
    }
    Object.assign(anime, schedule);
    state.manageScheduleAnimeId = null;
    state.errorMessage = '';
    persistLocalData();
    render();
    showNotification('Status dan jadwal rilis diperbarui di browser ini.');
}

function handleAddEpisode(e, animeId) {
    e.preventDefault();
    if (!state.user || state.user.role !== 'admin') {
        showError(new Error('Hanya admin yang dapat menambahkan episode.'));
        return;
    }
    const form = e.target;
    const formData = new FormData(form);
    const anime = state.animes.find(item => item.id === animeId);
    if (!anime) {
        showError(new Error('Anime tidak ditemukan.'));
        return;
    }

    const episodeNumber = Number(formData.get('episodeNumber'));
    if (anime.episodes.some(item => Number(item.ep) === episodeNumber)) {
        showError(new Error('Nomor episode tersebut sudah digunakan.'));
        return;
    }

    const url = String(formData.get('videoUrl') || '').trim();
    if (!url) {
        showError(new Error('Masukkan tautan video atau embed.'));
        return;
    }
    anime.episodes.push({
        ep: episodeNumber,
        title: String(formData.get('episodeTitle') || '').trim(),
        url,
        kind: 'link'
    });
    anime.episodes.sort((left, right) => left.ep - right.ep);
    state.manageEpisodesAnimeId = null;
    state.errorMessage = '';
    persistLocalData();
    render();
}

function deleteEpisode(animeId, episodeNumber) {
    showConfirmation(`Yakin ingin menghapus episode ${episodeNumber}?`, () => {
        const anime = state.animes.find(item => Number(item.id) === Number(animeId));
        if (anime) anime.episodes = anime.episodes.filter(episode => Number(episode.ep) !== Number(episodeNumber));
        if (Number(state.currentEpisodeNumber) === Number(episodeNumber) && Number(state.currentAnimeId) === Number(animeId)) {
            state.currentEpisodeNumber = null;
        }
        state.errorMessage = '';
        persistLocalData();
        render();
        showNotification(`Episode ${episodeNumber} berhasil dihapus.`);
    });
}

// ==========================================
// 5. INITIALIZATION
// ==========================================
function hideInitialAppLoadingScreen() {
    const loadingScreen = document.getElementById('initialLoadingScreen');
    if (!loadingScreen) return;
    loadingScreen.remove();
}

document.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('fullscreenchange', syncPlayerFullscreenState);
    document.addEventListener('webkitfullscreenchange', syncPlayerFullscreenState);
    document.addEventListener('pointerdown', handleNavigationOutsideClick);
    document.addEventListener('keydown', handleNavigationEscape);
    document.addEventListener('keydown', handleVideoPlayerKeydown);
    const savedAnimes = readLocalData(localStorageKeys.animes, null);
    const savedUser = readLocalData(localStorageKeys.user, null);
    const savedComments = readLocalData(localStorageKeys.comments, []);
    const savedReports = readLocalData(localStorageKeys.reports, []);
    const savedComplaints = readLocalData(localStorageKeys.complaints, []);
    const savedDeletedAnimeTitles = readLocalData(localStorageKeys.deletedAnimeTitles, []);
    const deletedAnimeTitles = new Set(Array.isArray(savedDeletedAnimeTitles)
        ? savedDeletedAnimeTitles.filter(title => typeof title === 'string').map(normalizeSearchText)
        : []);
    state.animes = state.animes.filter(anime => !deletedAnimeTitles.has(normalizeSearchText(anime.title)));
    if (Array.isArray(savedAnimes)) {
        const curatedAnimes = state.animes;
        state.animes = curatedAnimes.map(defaultAnime => {
            const title = normalizeSearchText(defaultAnime.title);
            const savedAnime = savedAnimes.find(anime => {
                const savedTitle = normalizeSearchText(anime.title);
                return savedTitle === title || (defaultAnime.id === 1 && savedTitle === 'your name');
            });
            if (!savedAnime) return defaultAnime;
            return {
                ...defaultAnime,
                ...savedAnime,
                id: defaultAnime.id,
                title: defaultAnime.title,
                synopsis: defaultAnime.synopsis,
                genre: defaultAnime.genre,
                type: defaultAnime.type,
                season: defaultAnime.season,
                poster: savedAnime.poster || defaultAnime.poster,
                banner: savedAnime.banner || defaultAnime.banner,
                embedUrl: savedAnime.embedUrl || defaultAnime.embedUrl,
                episodes: Array.isArray(savedAnime.episodes) ? savedAnime.episodes : defaultAnime.episodes
            };
        });

        const existingTitles = new Set(state.animes.map(anime => normalizeSearchText(anime.title)));
        const usedIds = new Set(state.animes.map(anime => Number(anime.id)));
        let nextId = state.animes.reduce((maxId, anime) => Math.max(maxId, Number(anime.id) || 0), 0) + 1;
        savedAnimes
            .filter(anime => anime && anime.isCustomAnime === true && typeof anime.title === 'string' && Array.isArray(anime.genre))
            .forEach(savedAnime => {
                const title = savedAnime.title.trim();
                const normalizedTitle = normalizeSearchText(title);
                const genre = savedAnime.genre.filter(item => typeof item === 'string' && item.trim()).slice(0, 8);
                if (!normalizedTitle || existingTitles.has(normalizedTitle) || !genre.length) return;

                let id = Number(savedAnime.id);
                if (!Number.isSafeInteger(id) || id < 1 || usedIds.has(id)) {
                    id = nextId;
                }
                nextId = Math.max(nextId, id + 1);
                usedIds.add(id);
                existingTitles.add(normalizedTitle);
                state.animes.push({
                    ...savedAnime,
                    id,
                    title,
                    genre,
                    episodes: Array.isArray(savedAnime.episodes) ? savedAnime.episodes : []
                });
            });
    }
    state.allComments = Array.isArray(savedComments) ? savedComments : [];
    state.adminReports = Array.isArray(savedReports) ? savedReports : [];
    state.adminComplaints = Array.isArray(savedComplaints) ? savedComplaints : [];
    if (savedUser && savedUser.role === 'admin') {
        localStorage.removeItem(localStorageKeys.user);
    }
    setCurrentUser(savedUser && typeof savedUser === 'object' && savedUser.role !== 'admin' ? savedUser : null);
    persistLocalData();
    render();
    window.setTimeout(startTrendingCarousel, 100);
    hideInitialAppLoadingScreen();
});