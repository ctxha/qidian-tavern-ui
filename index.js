/**
 * 起点中文网 · 起点酒馆阅读端 (Qidian Tavern UI for SillyTavern 1.19+)
 * Authentic Qidian Bookstore Lobby + Qidian Chapter Reader
 * 120fps Zero-Blur Pure Paper & Ink Engine
 */

const EXT_KEY = 'qidian_tavern_ui';

const DEFAULTS = {
    enabled: true,
    viewMode: 'auto',         // auto | desktop | mobile
    paper: 'parchment',       // parchment | green | white | night
    lastDayPaper: 'parchment',
    shelfView: 'list',
    useSceneBg: false,        // layer ST scene background behind Qidian reading sheet
    sheetOpacity: 92,         // 70 - 100 (%) when scene background is active
    font: 'yahei',            // yahei | songti | kaiti
    fontSize: 18,             // px (14 - 24)
    width: 900,               // px (760 | 900 | 1060)
    indent: true,             // 2em classic Chinese paragraph indent
    stealth: false,           // hide avatars for 100% pure Qidian novel look
    quoteColor: false,        // subtle crimson dialogue accent
    showReaderNav: false,     // show dark charcoal nav bar inside chapter reader
    isolateCustomCss: true,   // pause conflicting ST #custom-style themes while Qidian UI is active
};

const PAPERS = {
    parchment: {
        name: '羊皮纸',
        swatch: '#f6f1e7',
        smart: {
            body: 'rgb(38, 38, 38)',
            em: 'rgb(107, 97, 84)',
            underline: 'rgb(191, 44, 36)',
            quote: 'rgb(38, 38, 38)',
            blurTint: 'rgba(252, 250, 245, 0.98)',
            chatTint: 'rgba(246, 241, 231, 1)',
            userTint: 'rgba(243, 235, 224, 1)',
            botTint: 'rgba(246, 241, 231, 1)',
            border: 'rgba(212, 205, 192, 1)',
            shadow: 'rgba(0, 0, 0, 0)',
        },
    },
    green: {
        name: '护眼绿',
        swatch: '#e3edcd',
        smart: {
            body: 'rgb(34, 43, 32)',
            em: 'rgb(82, 99, 78)',
            underline: 'rgb(191, 44, 36)',
            quote: 'rgb(34, 43, 32)',
            blurTint: 'rgba(240, 246, 228, 0.98)',
            chatTint: 'rgba(227, 237, 205, 1)',
            userTint: 'rgba(217, 230, 193, 1)',
            botTint: 'rgba(227, 237, 205, 1)',
            border: 'rgba(182, 201, 158, 1)',
            shadow: 'rgba(0, 0, 0, 0)',
        },
    },
    white: {
        name: '素白纸',
        swatch: '#ffffff',
        smart: {
            body: 'rgb(34, 34, 34)',
            em: 'rgb(102, 102, 102)',
            underline: 'rgb(191, 44, 36)',
            quote: 'rgb(34, 34, 34)',
            blurTint: 'rgba(255, 255, 255, 0.98)',
            chatTint: 'rgba(255, 255, 255, 1)',
            userTint: 'rgba(248, 245, 245, 1)',
            botTint: 'rgba(255, 255, 255, 1)',
            border: 'rgba(214, 214, 214, 1)',
            shadow: 'rgba(0, 0, 0, 0)',
        },
    },
    night: {
        name: '夜间黑',
        swatch: '#1c1c1f',
        smart: {
            body: 'rgb(203, 199, 190)',
            em: 'rgb(155, 150, 160)',
            underline: 'rgb(229, 115, 110)',
            quote: 'rgb(203, 199, 190)',
            blurTint: 'rgba(34, 34, 38, 0.98)',
            chatTint: 'rgba(28, 28, 31, 1)',
            userTint: 'rgba(40, 33, 36, 1)',
            botTint: 'rgba(28, 28, 31, 1)',
            border: 'rgba(61, 61, 68, 1)',
            shadow: 'rgba(0, 0, 0, 0)',
        },
    },
};

const NAV_LABELS = [
    ['#leftNavDrawerIcon', 'AI 采样'],
    ['#API-status-top', 'API 接口'],
    ['#advanced-formatting-button .drawer-icon', '格式排版'],
    ['#WIDrawerIcon', '世界书'],
    ['#user-settings-button .drawer-icon', '用户设置'],
    ['#backgrounds-button .drawer-icon', '场景背景'],
    ['#extensions-settings-button .drawer-icon', '扩展程序'],
    ['#persona-management-button .drawer-icon', '人设管理'],
    ['#rightNavDrawerIcon', '角色书架'],
];

function getContextSafe() {
    try {
        return window.SillyTavern?.getContext?.() || null;
    } catch {
        return null;
    }
}

function getSettings() {
    const ctx = getContextSafe();
    if (!ctx) return { ...DEFAULTS };
    const store = ctx.extensionSettings;
    if (!store[EXT_KEY] || typeof store[EXT_KEY] !== 'object') {
        store[EXT_KEY] = { ...DEFAULTS };
    } else {
        for (const [k, v] of Object.entries(DEFAULTS)) {
            if (store[EXT_KEY][k] === undefined) store[EXT_KEY][k] = v;
        }
        if (!PAPERS[store[EXT_KEY].paper]) store[EXT_KEY].paper = 'parchment';
    }
    return store[EXT_KEY];
}

function pauseCompetingAtelierUI() {
    // Cleanly yield from hajimi-atelier-ui so both never fight over CSS
    if (window.__hajimiAtelierUI?.setEnabled) {
        window.__hajimiAtelierUI.setEnabled(false, { silent: true });
    } else {
        document.documentElement.classList.remove('hajimi-ui-active', 'hajimi-zen-mode');
        document.getElementById('hajimi-smarttheme-bridge')?.remove();
        const ctx = getContextSafe();
        if (ctx?.extensionSettings?.hajimi_atelier_ui) {
            ctx.extensionSettings.hajimi_atelier_ui.enabled = false;
        }
    }
}

function saveSettings(patch = {}) {
    const cfg = getSettings();
    if (patch.paper && patch.paper !== 'night') {
        patch.lastDayPaper = patch.paper;
    }
    Object.assign(cfg, patch);
    if (cfg.enabled) {
        pauseCompetingAtelierUI();
    }
    applyAll(cfg);
    syncControlsUI(cfg);
    try {
        getContextSafe()?.saveSettingsDebounced?.();
    } catch {
        // ignore
    }
}

function syncCustomStyleIsolation(cfg) {
    const customStyle = document.getElementById('custom-style');
    if (!customStyle) return;
    const shouldPause = !!(cfg.enabled && cfg.isolateCustomCss !== false);
    if (shouldPause) {
        if (customStyle.getAttribute('media') !== 'not all') {
            customStyle.setAttribute('data-qd-orig-media', customStyle.getAttribute('media') || '');
            customStyle.setAttribute('media', 'not all');
        }
        customStyle.disabled = true;
    } else {
        if (customStyle.hasAttribute('data-qd-orig-media')) {
            const orig = customStyle.getAttribute('data-qd-orig-media');
            if (orig) customStyle.setAttribute('media', orig);
            else customStyle.removeAttribute('media');
            customStyle.removeAttribute('data-qd-orig-media');
        }
        customStyle.disabled = false;
    }
}

function updateSmartThemeBridge(cfg) {
    syncCustomStyleIsolation(cfg);
    const id = 'qidian-smarttheme-bridge';
    let el = document.getElementById(id);
    if (!cfg.enabled) {
        if (el) el.remove();
        return;
    }
    const p = (PAPERS[cfg.paper] || PAPERS.parchment).smart;
    if (!el) {
        el = document.createElement('style');
        el.id = id;
        document.head.appendChild(el);
    } else if (el.nextElementSibling) {
        // Keep bridge at the very end of <head> so Qidian variables always win cleanly
        document.head.appendChild(el);
    }
    el.textContent = `
html.qidian-ui-active {
    --SmartThemeBodyColor: ${p.body} !important;
    --SmartThemeEmColor: ${p.em} !important;
    --SmartThemeUnderlineColor: ${p.underline} !important;
    --SmartThemeQuoteColor: ${p.quote} !important;
    --SmartThemeBlurTintColor: ${p.blurTint} !important;
    --SmartThemeChatTintColor: ${p.chatTint} !important;
    --SmartThemeUserMesBlurTintColor: ${p.userTint} !important;
    --SmartThemeBotMesBlurTintColor: ${p.botTint} !important;
    --SmartThemeBorderColor: ${p.border} !important;
    --SmartThemeShadowColor: ${p.shadow} !important;
    --SmartThemeBlurStrength: 0px !important;
    --qd-prose-size: ${cfg.fontSize}px;
    --qd-sheet-w: ${cfg.width}px;
    --qd-sheet-pct: ${cfg.sheetOpacity ?? 92}%;
}
`;
}

function attachNavLabels() {
    for (const [sel, label] of NAV_LABELS) {
        const el = document.querySelector(sel);
        if (el && el.getAttribute('data-qd-label') !== label) {
            el.setAttribute('data-qd-label', label);
        }
    }
}

function hasAtelierExtension() {
    return !!(window.__hajimiAtelierUI && typeof window.__hajimiAtelierUI.setEnabled === 'function');
}

function returnToBookshelfLobby() {
    closeAllOpenDrawers();
    toggleSettingsPanel(false);
    toggleMobileTocSheet(false);
    document.documentElement.classList.remove('qd-mobile-tools-open', 'qd-mob-immersive');
    const hasWelcome = !!document.querySelector('#chat .welcomePanel');
    if (hasWelcome && !document.documentElement.classList.contains('qd-in-chat')) {
        const chat = document.getElementById('chat');
        if (chat) chat.scrollTop = 0;
        syncMobileTabState();
        return;
    }
    // ST has a hidden duplicate #option_close_chat earlier in index.html; always click the real visible one!
    const closeLinks = Array.from(document.querySelectorAll('#options a#option_close_chat'));
    const realClose = closeLinks.find(el => !el.classList.contains('displayNone')) || closeLinks[closeLinks.length - 1];
    if (realClose) {
        realClose.click();
    }
}

function getCurrentBookName() {
    const ctx = getContextSafe();
    const ch = ctx?.characters?.[ctx?.characterId];
    const grp = ctx?.groups?.find?.(g => g.id === ctx?.groupId);
    let n = grp?.name || ch?.name || ctx?.name2 || '';
    if (!n || n === 'Assistant') n = '';
    return n;
}

function openChapterCatalog() {
    const inChat = document.documentElement.classList.contains('qd-in-chat');
    if (inChat) {
        toggleMobileTocSheet();
        return;
    }
    // In Bookshelf Lobby: open Character Library so user can browse all books
    document.getElementById('rightNavDrawerIcon')?.click();
}

function cleanRawProseText(raw) {
    if (!raw) return '';
    return String(raw)
        .replace(/<(UpdateVariable|JSONPatch|StatusPlaceHolderImpl|thinking|thought|analysis|status|stat|variables?)[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<(UpdateVariable|JSONPatch|StatusPlaceHolderImpl)[^>]*\/?>/gi, ' ')
        .replace(/<\/?(UpdateVariable|JSONPatch|StatusPlaceHolderImpl|thinking|thought|status)[^>]*>/gi, ' ')
        .replace(/(\.\.\.\s*)?[\[{]\s*"op"\s*:\s*"[^"]+"[\s\S]*$/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function cleanArchivePopupPreviews() {
    const popup = document.getElementById('select_chat_popup');
    if (!popup) return;
    popup.querySelectorAll('.select_chat_block_mes').forEach(el => {
        if (el.dataset.qdCleaned === '1') return;
        const raw = (el.textContent || '').trim();
        if (!raw) return;
        if (/<(UpdateVariable|JSONPatch|StatusPlaceHolderImpl|thinking|thought)|"op"\s*:\s*"(replace|add|remove|delta)"/i.test(raw)) {
            el.dataset.qdCleaned = '1';
            const cleaned = cleanRawProseText(raw).replace(/^\.{2,}\s*/, '').trim();
            el.textContent = cleaned.length >= 6 ? cleaned : '（最新剧情含状态与变量更新，点击进入续读）';
        }
    });
}

function openChatHistoryArchive() {
    const inChat = document.documentElement.classList.contains('qd-in-chat');
    const selectChat = document.getElementById('option_select_chat');
    if (inChat && selectChat && !selectChat.classList.contains('displayNone')) {
        selectChat.click();
        setTimeout(cleanArchivePopupPreviews, 120);
        setTimeout(cleanArchivePopupPreviews, 400);
    } else {
        document.getElementById('rightNavDrawerIcon')?.click();
    }
}

function ensureHeaderAndDock() {
    if (!document.getElementById('qidian-header')) {
        const header = document.createElement('header');
        header.id = 'qidian-header';
        header.innerHTML = `
            <div class="qd-header-inner">
                <div class="qd-brand" id="qd-brand-home" title="SillyTavern · 返回书架大厅">
                    <img class="qd-brand-mark" src="img/apple-icon-192x192.png" alt="SillyTavern">
                    <div class="qd-brand-text">
                        <span class="qd-brand-main">SillyTavern</span>
                    </div>
                </div>
                <div class="qd-header-center">
                    <div class="qd-search-box">
                        <input type="text" id="qd-book-search" placeholder="搜索书架中的作品名或剧情片段..." autocomplete="off">
                        <button type="button" class="qd-search-btn" id="qd-search-clear" title="筛选/清空">
                            <i class="fa-solid fa-magnifying-glass"></i>
                        </button>
                    </div>
                    <nav class="qd-breadcrumb" id="qd-breadcrumb" aria-label="阅读导航">
                        <button type="button" class="qd-bc-btn" id="qd-bc-home" title="返回书架大厅">
                            <i class="fa-solid fa-house" style="font-size:11px;"></i><span>书架</span>
                        </button>
                        <span class="qd-breadcrumb-sep">›</span>
                        <button type="button" class="qd-bc-btn" id="qd-bc-all" title="打开全部作品书架">
                            <span>全部作品</span>
                        </button>
                        <span class="qd-breadcrumb-sep">›</span>
                        <button type="button" class="qd-bc-btn is-current" id="qd-bc-book" title="查看 / 切换历史章节记录">
                            <span class="qd-bc-book-name" id="qd-book-title">当前作品</span>
                            <i class="fa-solid fa-caret-down" style="font-size:10px;opacity:0.65;"></i>
                        </button>
                    </nav>
                </div>
                <div class="qd-header-actions">
                    <div class="qd-api-badge" id="qd-api-badge" title="点击配置 API 连接" style="cursor:pointer;">
                        <span class="qd-api-dot"></span>
                        <span id="qd-api-text">未连接口</span>
                    </div>
                    <button type="button" class="qd-pill-btn" id="qd-head-bookshelf" title="直接回到我的书架大厅">
                        <i class="fa-solid fa-book-bookmark"></i>我的书架
                    </button>
                    <button type="button" class="qd-mob-hot-pill" id="qd-mob-hot-pill" title="打开本章章节目录">
                        <span id="qd-mob-hot-text">目录</span>
                    </button>
                    <button type="button" class="qd-mobile-icon-btn" id="qd-mob-night-btn" title="一键切换夜间 / 日间模式">
                        <i class="fa-regular fa-moon"></i>
                    </button>
                    <button type="button" class="qd-mobile-icon-btn" id="qd-mobile-nav-btn" title="展开 / 收起酒馆工具栏">
                        <i class="fa-solid fa-bars"></i>
                    </button>
                    <button type="button" class="qd-cta-red" id="qd-head-settings">
                        <i class="fa-solid fa-sliders"></i><span class="qd-cta-label">阅读设置</span>
                    </button>
                </div>
            </div>
        `;
        document.body.prepend(header);

        const searchInput = header.querySelector('#qd-book-search');
        searchInput?.addEventListener('input', () => filterBookshelf(searchInput.value));
        header.querySelector('#qd-search-clear')?.addEventListener('click', () => {
            if (searchInput && searchInput.value) {
                searchInput.value = '';
                filterBookshelf('');
            }
            searchInput?.focus();
        });
        header.querySelector('#qd-api-badge')?.addEventListener('click', () => {
            document.getElementById('API-status-top')?.click();
        });
        header.querySelector('#qd-head-bookshelf')?.addEventListener('click', () => {
            returnToBookshelfLobby();
        });
        header.querySelector('#qd-head-settings')?.addEventListener('click', e => {
            e.stopPropagation();
            toggleSettingsPanel();
        });
        header.querySelector('#qd-mob-hot-pill')?.addEventListener('click', e => {
            e.stopPropagation();
            openChapterCatalog();
        });
        header.querySelector('#qd-mob-night-btn')?.addEventListener('click', e => {
            e.stopPropagation();
            const cur = getSettings();
            const nextPaper = cur.paper === 'night' ? (cur.lastDayPaper || 'parchment') : 'night';
            saveSettings({ enabled: true, paper: nextPaper });
        });
        header.querySelector('#qd-mobile-nav-btn')?.addEventListener('click', e => {
            e.stopPropagation();
            toggleMobileToolsBar();
        });
        header.querySelector('#qd-brand-home')?.addEventListener('click', () => {
            returnToBookshelfLobby();
        });
        header.querySelector('#qd-bc-home')?.addEventListener('click', () => {
            returnToBookshelfLobby();
        });
        header.querySelector('#qd-bc-all')?.addEventListener('click', () => {
            document.getElementById('rightNavDrawerIcon')?.click();
        });
        header.querySelector('#qd-bc-book')?.addEventListener('click', () => {
            openChapterCatalog();
        });
    }

    if (!document.getElementById('qidian-side-dock')) {
        const dock = document.createElement('nav');
        dock.id = 'qidian-side-dock';
        dock.setAttribute('aria-label', '起点阅读工具栏');
        dock.innerHTML = `
            <button type="button" class="qd-dock-tile" id="qd-dock-toc" title="打开本章章节目录">
                <i class="fa-solid fa-list-ul"></i><span>目录</span>
            </button>
            <button type="button" class="qd-dock-tile" data-qd-click="#rightNavDrawerIcon" title="打开全部作品书库（角色管理）">
                <i class="fa-solid fa-book-open"></i><span>书库</span>
            </button>
            <button type="button" class="qd-dock-tile" id="qd-dock-shelf" title="直接返回我的书架大厅">
                <i class="fa-regular fa-circle-check"></i><span>在书架</span>
            </button>
            <button type="button" class="qd-dock-tile" data-qd-click="#WIDrawerIcon" title="打开世界书设定">
                <i class="fa-solid fa-book-atlas"></i><span>世界</span>
            </button>
            <button type="button" class="qd-dock-tile" id="qd-dock-night" title="一键切换夜间 / 日间纸色">
                <i class="fa-regular fa-moon"></i><span id="qd-dock-night-label">夜间</span>
            </button>
            <button type="button" class="qd-dock-tile" id="qd-dock-settings" title="打开起点阅读设置 (Alt+Shift+Q)">
                <i class="fa-solid fa-sliders"></i><span>设置</span>
            </button>
            <button type="button" class="qd-dock-tile" id="qd-dock-nav" title="显示 / 隐藏顶部全部导航栏">
                <i class="fa-solid fa-bars"></i><span>导航</span>
            </button>
            <button type="button" class="qd-dock-tile qd-dock-top-tile" id="qd-dock-top" title="回到顶部 / 跳至最新章节">
                <i class="fa-solid fa-arrow-up"></i>
            </button>
        `;
        document.body.appendChild(dock);

        dock.addEventListener('click', e => {
            if (e.target.closest('#qd-dock-toc')) {
                openChapterCatalog();
                return;
            }
            if (e.target.closest('#qd-dock-shelf')) {
                returnToBookshelfLobby();
                return;
            }
            if (e.target.closest('#qd-dock-top')) {
                const chat = document.getElementById('chat');
                if (chat) {
                    if (chat.scrollTop > 40) chat.scrollTop = 0;
                    else chat.scrollTop = chat.scrollHeight;
                }
                return;
            }
            const proxyBtn = e.target.closest('[data-qd-click]');
            if (proxyBtn) {
                const targetSel = proxyBtn.getAttribute('data-qd-click');
                document.querySelector(targetSel)?.click();
                return;
            }
            if (e.target.closest('#qd-dock-night')) {
                const cfg = getSettings();
                const nextPaper = cfg.paper === 'night' ? (cfg.lastDayPaper || 'parchment') : 'night';
                saveSettings({ enabled: true, paper: nextPaper });
                return;
            }
            if (e.target.closest('#qd-dock-settings')) {
                e.stopPropagation();
                toggleSettingsPanel();
                return;
            }
            if (e.target.closest('#qd-dock-nav')) {
                const cfg = getSettings();
                saveSettings({ showReaderNav: !cfg.showReaderNav });
            }
        });
    }

    if (!document.getElementById('qidian-mobile-tabbar')) {
        const tabbar = document.createElement('nav');
        tabbar.id = 'qidian-mobile-tabbar';
        tabbar.setAttribute('aria-label', '移动端底部导航');
        tabbar.innerHTML = `
            <button type="button" class="qd-mtab is-active" id="qd-mtab-shelf" data-qd-mtab="shelf">
                <i class="fa-solid fa-book-open"></i><span>书架</span>
            </button>
            <button type="button" class="qd-mtab" id="qd-mtab-chars" data-qd-mtab="chars">
                <i class="fa-solid fa-book-bookmark"></i><span>书库</span>
            </button>
            <button type="button" class="qd-mtab" id="qd-mtab-bg" data-qd-mtab="bg">
                <i class="fa-solid fa-image"></i><span>背景</span>
            </button>
            <button type="button" class="qd-mtab" id="qd-mtab-tools" data-qd-mtab="tools">
                <i class="fa-solid fa-sliders"></i><span>工具</span>
            </button>
            <button type="button" class="qd-mtab" id="qd-mtab-settings" data-qd-mtab="settings">
                <i class="fa-solid fa-gear"></i><span>设置</span>
            </button>
        `;
        document.body.appendChild(tabbar);

        tabbar.addEventListener('click', e => {
            const btn = e.target.closest('[data-qd-mtab]');
            if (!btn) return;
            e.stopPropagation();
            const key = btn.getAttribute('data-qd-mtab');
            if (key === 'shelf') {
                closeAllOpenDrawers();
                toggleSettingsPanel(false);
                document.documentElement.classList.remove('qd-mobile-tools-open');
                syncMobileTabState();
            } else if (key === 'chars') {
                toggleSettingsPanel(false);
                document.getElementById('rightNavDrawerIcon')?.click();
                setTimeout(syncMobileTabState, 60);
            } else if (key === 'bg') {
                toggleSettingsPanel(false);
                document.querySelector('#backgrounds-button .drawer-icon')?.click();
                setTimeout(() => {
                    syncBackgroundDrawerShelf(getSettings());
                    syncMobileTabState();
                }, 60);
            } else if (key === 'tools') {
                toggleSettingsPanel(false);
                toggleMobileToolsBar();
            } else if (key === 'settings') {
                toggleSettingsPanel();
                syncMobileTabState();
            }
        });
    }

    if (!document.getElementById('qidian-view-switcher')) {
        const sw = document.createElement('div');
        sw.id = 'qidian-view-switcher';
        sw.setAttribute('role', 'group');
        sw.setAttribute('aria-label', '电脑版与手机版切换');
        sw.innerHTML = `
            <button type="button" class="qd-vs-btn" data-qd-view="desktop" title="切换至起点电脑版布局">
                <i class="fa-solid fa-desktop"></i><span>电脑版</span>
            </button>
            <button type="button" class="qd-vs-btn" data-qd-view="mobile" title="切换至起点手机版布局">
                <i class="fa-solid fa-mobile-screen-button"></i><span>手机版</span>
            </button>
        `;
        document.body.appendChild(sw);

        sw.addEventListener('click', e => {
            const btn = e.target.closest('[data-qd-view]');
            if (!btn) return;
            const mode = btn.getAttribute('data-qd-view');
            if (mode === 'desktop' || mode === 'mobile') {
                document.documentElement.classList.remove('qd-mobile-tools-open');
                saveSettings({ viewMode: mode });
            }
        });
    }
}

function closeAllOpenDrawers() {
    document.querySelectorAll('#top-settings-holder .drawer-icon.openIcon').forEach(icon => {
        icon.click();
    });
}

function toggleMobileToolsBar(force) {
    const html = document.documentElement;
    const next = typeof force === 'boolean' ? force : !html.classList.contains('qd-mobile-tools-open');
    html.classList.toggle('qd-mobile-tools-open', next);
    syncMobileTabState();
}

function isMobileLayout(cfg) {
    if (cfg.viewMode === 'mobile') return true;
    if (cfg.viewMode === 'desktop') return false;
    return window.matchMedia('(max-width: 680px)').matches;
}

function syncViewSwitcherUI(cfg) {
    const isMob = isMobileLayout(cfg);
    const sw = document.getElementById('qidian-view-switcher');
    if (sw) {
        sw.querySelector('[data-qd-view="desktop"]')?.classList.toggle('is-active', !isMob);
        sw.querySelector('[data-qd-view="mobile"]')?.classList.toggle('is-active', isMob);
    }
    const inlineBtn = document.getElementById('qd-inline-switch-desktop');
    if (inlineBtn) {
        inlineBtn.textContent = isMob ? '切换电脑版' : '切换手机版';
    }
}

function syncMobileTabState() {
    const tabbar = document.getElementById('qidian-mobile-tabbar');
    const html = document.documentElement;
    const toolsOpen = html.classList.contains('qd-mobile-tools-open');
    const navBtn = document.getElementById('qd-mobile-nav-btn');
    if (navBtn) navBtn.classList.toggle('is-active', toolsOpen);
    if (!tabbar) return;

    const rightOpen = document.getElementById('right-nav-panel')?.classList.contains('openDrawer');
    const bgOpen = document.getElementById('Backgrounds')?.classList.contains('openDrawer');
    const settingsOpen = document.getElementById('qidian-settings-panel')?.classList.contains('is-open');
    const anyDrawerOpen = !!document.querySelector('#top-settings-holder .drawer-content.openDrawer');

    let activeKey = 'shelf';
    if (settingsOpen) activeKey = 'settings';
    else if (rightOpen) activeKey = 'chars';
    else if (bgOpen) activeKey = 'bg';
    else if (toolsOpen || anyDrawerOpen) activeKey = 'tools';

    tabbar.querySelectorAll('.qd-mtab').forEach(btn => {
        btn.classList.toggle('is-active', btn.getAttribute('data-qd-mtab') === activeKey);
    });
}

function filterBookshelf(query) {
    const q = (query || '').trim().toLowerCase();
    document.querySelectorAll('.welcomeRecent .recentChat').forEach(card => {
        if (!q) {
            card.classList.remove('qd-search-hidden');
            return;
        }
        const hay = (card.textContent || '').toLowerCase();
        card.classList.toggle('qd-search-hidden', !hay.includes(q));
    });
}

function updateContextState(cfg) {
    const isWelcome = !!document.querySelector('#chat .welcomePanel');
    const inChat = !isWelcome && !!document.querySelector('#chat .mes:not([type="assistant_message"]):not([is_system="true"])');
    document.documentElement.classList.toggle('qd-in-chat', cfg.enabled && inChat);
    document.documentElement.classList.toggle('qd-show-nav', cfg.enabled && !!cfg.showReaderNav);

    // Breadcrumb book name (human-friendly fallback instead of raw "Assistant")
    const titleEl = document.getElementById('qd-book-title');
    if (titleEl && inChat) {
        const ctx = getContextSafe();
        const ch = ctx?.characters?.[ctx?.characterId];
        const grp = ctx?.groups?.find?.(g => g.id === ctx?.groupId);
        let name = grp?.name || ch?.name || ctx?.name2 || '';
        if (!name || name === 'Assistant') name = '临时对话';
        titleEl.textContent = name;
    }

    // Mirror API connection state
    const apiIcon = document.getElementById('API-status-top');
    const online = apiIcon && !apiIcon.classList.contains('fa-plug-circle-exclamation');
    const badge = document.getElementById('qd-api-badge');
    const text = document.getElementById('qd-api-text');
    if (badge && text) {
        badge.classList.toggle('is-online', !!online);
        text.textContent = online ? '接口在线' : '未连接口';
    }

    // Night tile icon & label
    const nightTile = document.getElementById('qd-dock-night');
    const nightLabel = document.getElementById('qd-dock-night-label');
    const nightIcon = nightTile?.querySelector('i');
    const isNight = cfg.paper === 'night';
    if (nightTile && nightLabel) {
        nightTile.classList.toggle('is-active', isNight);
        if (nightIcon) nightIcon.className = isNight ? 'fa-regular fa-sun' : 'fa-regular fa-moon';
        nightLabel.textContent = isNight ? '日间' : '夜间';
    }
    const mobNightIcon = document.querySelector('#qd-mob-night-btn i');
    if (mobNightIcon) {
        mobNightIcon.className = isNight ? 'fa-regular fa-sun' : 'fa-regular fa-moon';
    }

    const navTile = document.getElementById('qd-dock-nav');
    if (navTile) navTile.classList.toggle('is-active', !!cfg.showReaderNav);

    syncMobileTabState();
}

function cleanBookTitle(raw) {
    const timeMatch = raw.match(/@(\d{1,2})h(\d{2})m/);
    let cleaned = raw
        .replace(/\s*[-–—]\s*\d{4}-\d{2}-\d{2}@\d{1,2}h\d{2}m[^\s]*/g, '')
        .replace(/\.\.\.$/, '')
        .trim();
    const parts = cleaned.split(/\s+[-–]\s+/);
    if (parts.length >= 2 && parts[0].trim() === parts[1].trim()) {
        cleaned = parts[0].trim();
    }
    return {
        title: cleaned || raw,
        timeStr: timeMatch ? `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}` : '',
    };
}

function ensureAppBookshelfHeader(cfg) {
    const wp = document.querySelector('#chat .welcomePanel');
    if (!wp) return;

    if (!cfg.enabled) {
        wp.querySelector('.qd-app-canopy')?.remove();
        wp.querySelector('.qd-app-shelfbar')?.remove();
        wp.querySelector('.qd-mob-inline-footer')?.remove();
        return;
    }

    const firstCard = wp.querySelector('.welcomeRecent .recentChat');
    const firstImg = firstCard?.querySelector('.avatar img')?.getAttribute('src') || 'img/ai4.png';
    const firstRawName = firstCard?.querySelector('.chatName')?.dataset?.qdOrigName || firstCard?.querySelector('.chatName')?.textContent || '暂无最近阅读';
    const firstBook = cleanBookTitle(firstRawName);
    const firstCount = firstCard?.querySelector('.chatStats .counterBlock')?.textContent?.trim() || '';

    let canopy = wp.querySelector('.qd-app-canopy');
    if (!canopy) {
        canopy = document.createElement('div');
        canopy.className = 'qd-app-canopy';
        canopy.innerHTML = `
            <div class="qd-canopy-top">
                <button type="button" class="qd-canopy-pill" id="qd-canopy-brand">
                    <span>SillyTavern · 书架</span>
                    <i class="fa-solid fa-chevron-down" style="font-size:10px;"></i>
                </button>
                <div class="qd-canopy-icons">
                    <button type="button" class="qd-canopy-circle" id="qd-canopy-search" title="搜索书架作品">
                        <i class="fa-solid fa-magnifying-glass"></i>
                    </button>
                    <button type="button" class="qd-canopy-circle" id="qd-canopy-night" title="一键切换日夜模式">
                        <i class="fa-solid fa-moon"></i>
                    </button>
                    <button type="button" class="qd-canopy-circle" id="qd-canopy-more" title="打开阅读设置">
                        <i class="fa-solid fa-ellipsis"></i>
                    </button>
                </div>
            </div>
            <div class="qd-canopy-search-row" id="qd-canopy-search-row">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input type="text" id="qd-mobile-book-search" placeholder="搜索书架中的作品名或剧情..." autocomplete="off">
                <button type="button" id="qd-mobile-search-clear" title="清空/收起">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
            <div class="qd-spotlight-bar">
                <div class="qd-spot-cover-wrap">
                    <img id="qd-spot-img" src="" alt="">
                    <span class="qd-spot-tag">最近在追</span>
                </div>
                <div class="qd-spot-info">
                    <div class="qd-spot-title" id="qd-spot-title"></div>
                    <div class="qd-spot-sub" id="qd-spot-sub"></div>
                </div>
                <button type="button" class="qd-spot-cta" id="qd-spot-continue">继续读</button>
            </div>
        `;
        wp.prepend(canopy);

        canopy.querySelector('#qd-canopy-brand')?.addEventListener('click', e => {
            e.stopPropagation();
            toggleSettingsPanel();
        });
        canopy.querySelector('#qd-canopy-search')?.addEventListener('click', () => {
            if (document.documentElement.classList.contains('qd-mobile-layout')) {
                const row = canopy.querySelector('#qd-canopy-search-row');
                const mobileInput = canopy.querySelector('#qd-mobile-book-search');
                if (row) {
                    const opening = !row.classList.contains('is-open');
                    row.classList.toggle('is-open', opening);
                    if (opening) {
                        mobileInput?.focus();
                    } else if (mobileInput && mobileInput.value) {
                        mobileInput.value = '';
                        filterBookshelf('');
                    }
                }
            } else {
                document.getElementById('qd-book-search')?.focus();
            }
        });
        const mobileSearchInput = canopy.querySelector('#qd-mobile-book-search');
        mobileSearchInput?.addEventListener('input', () => {
            const deskSearch = document.getElementById('qd-book-search');
            if (deskSearch) deskSearch.value = mobileSearchInput.value;
            filterBookshelf(mobileSearchInput.value);
        });
        canopy.querySelector('#qd-mobile-search-clear')?.addEventListener('click', () => {
            if (mobileSearchInput && mobileSearchInput.value) {
                mobileSearchInput.value = '';
                const deskSearch = document.getElementById('qd-book-search');
                if (deskSearch) deskSearch.value = '';
                filterBookshelf('');
                mobileSearchInput.focus();
            } else {
                canopy.querySelector('#qd-canopy-search-row')?.classList.remove('is-open');
            }
        });
        canopy.querySelector('#qd-canopy-night')?.addEventListener('click', () => {
            const cur = getSettings();
            const next = cur.paper === 'night' ? (cur.lastDayPaper || 'parchment') : 'night';
            saveSettings({ enabled: true, paper: next });
        });
        canopy.querySelector('#qd-canopy-more')?.addEventListener('click', e => {
            e.stopPropagation();
            toggleSettingsPanel();
        });
        canopy.querySelector('#qd-spot-continue')?.addEventListener('click', () => {
            const target = document.querySelector('#chat .welcomeRecent .recentChat');
            if (target) target.click();
            else document.getElementById('rightNavDrawerIcon')?.click();
        });
    }

    const spotImg = canopy.querySelector('#qd-spot-img');
    if (spotImg && spotImg.getAttribute('src') !== firstImg) spotImg.setAttribute('src', firstImg);
    const spotTitle = canopy.querySelector('#qd-spot-title');
    if (spotTitle) spotTitle.textContent = `${firstBook.title}  ›`;
    const spotSub = canopy.querySelector('#qd-spot-sub');
    if (spotSub) {
        spotSub.textContent = firstCount
            ? `已追更 ${firstCount} 幕 · 点击右侧继续上次阅读进度`
            : '从书架挑一本故事，或点右侧直接开读';
    }
    const nightIcon = canopy.querySelector('#qd-canopy-night i');
    if (nightIcon) nightIcon.className = cfg.paper === 'night' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';

    let shelfbar = wp.querySelector('.qd-app-shelfbar');
    if (!shelfbar) {
        shelfbar = document.createElement('div');
        shelfbar.className = 'qd-app-shelfbar';
        shelfbar.innerHTML = `
            <div class="qd-shelf-tabs">
                <button type="button" class="qd-shelf-tab is-active" id="qd-tab-shelf">书架</button>
                <button type="button" class="qd-shelf-tab" id="qd-tab-all">全部作品</button>
                <button type="button" class="qd-shelf-tab" id="qd-tab-temp">临时开书</button>
            </div>
            <div class="qd-shelf-utils">
                <button type="button" class="qd-shelf-util" id="qd-util-view" title="切换列表 / 封面书格">
                    <i class="fa-solid fa-table-cells-large"></i><span id="qd-util-view-text">封面书格</span>
                </button>
                <button type="button" class="qd-shelf-util" id="qd-util-more" title="展开 / 收起更多记录">
                    <span>展开更多</span>
                </button>
                <button type="button" class="qd-shelf-util" id="qd-util-manage" title="书架与阅读设置">
                    <span>管理</span>
                </button>
            </div>
        `;
        canopy.insertAdjacentElement('afterend', shelfbar);

        shelfbar.querySelector('#qd-tab-all')?.addEventListener('click', () => {
            document.getElementById('rightNavDrawerIcon')?.click();
        });
        shelfbar.querySelector('#qd-tab-temp')?.addEventListener('click', () => {
            document.querySelector('.welcomePanel button.openTemporaryChat')?.click();
        });
        shelfbar.querySelector('#qd-util-view')?.addEventListener('click', () => {
            const cur = getSettings();
            saveSettings({ shelfView: cur.shelfView === 'grid' ? 'list' : 'grid' });
        });
        shelfbar.querySelector('#qd-util-more')?.addEventListener('click', () => {
            document.querySelector('.welcomeRecent button.showMoreChats')?.click();
        });
        shelfbar.querySelector('#qd-util-manage')?.addEventListener('click', e => {
            e.stopPropagation();
            toggleSettingsPanel();
        });
    }

    const viewBtn = shelfbar.querySelector('#qd-util-view');
    const viewText = shelfbar.querySelector('#qd-util-view-text');
    if (viewBtn && viewText) {
        const isGrid = cfg.shelfView === 'grid';
        viewBtn.classList.toggle('is-active', isGrid);
        viewText.textContent = isGrid ? '列表视图' : '封面书格';
    }

    let mobFooter = wp.querySelector('.qd-mob-inline-footer');
    if (!mobFooter) {
        mobFooter = document.createElement('div');
        mobFooter.className = 'qd-mob-inline-footer';
        mobFooter.innerHTML = `
            <span class="qd-mob-footer-hint">起点风格视图</span>
            <span class="qd-mob-footer-dot">·</span>
            <button type="button" class="qd-mob-footer-link" id="qd-inline-switch-desktop">切换电脑版</button>
        `;
        wp.appendChild(mobFooter);
        mobFooter.querySelector('#qd-inline-switch-desktop')?.addEventListener('click', () => {
            const cur = getSettings();
            const nextMode = isMobileLayout(cur) ? 'desktop' : 'mobile';
            document.documentElement.classList.remove('qd-mobile-tools-open');
            saveSettings({ viewMode: nextMode });
        });
    }
}

function extractProseSummary(mes) {
    const textEl = mes?.querySelector('.mes_text');
    if (!textEl) return { wordCount: 0, preview: '' };
    const clone = textEl.cloneNode(true);
    clone.querySelectorAll(
        'pre, code, style, script, iframe, details, summary, button, table, .TH-render, .TH-collapse-code-block-button, .code-block-header, [hidden], .mes_reasoning_details'
    ).forEach(n => n.remove());
    const heading = clone.querySelector('h1, h2, h3, h4');
    let preview = cleanRawProseText(heading?.textContent || '');
    if (!preview) {
        const firstP = Array.from(clone.querySelectorAll('p'))
            .map(p => cleanRawProseText(p.textContent || ''))
            .find(t => t.length >= 2);
        preview = firstP || (clone.textContent || '')
            .split(/\n+/)
            .map(l => cleanRawProseText(l))
            .find(l => l.length >= 2) || '';
    }
    preview = preview.replace(/^第\s*[0-9一二三四五六七八九十百千万两零]+\s*[章回节幕]\s*[:：\-—·]?\s*/, '').trim() || preview;
    preview = preview.replace(/\s+/g, ' ').slice(0, 32);
    const wordCount = cleanRawProseText(clone.textContent || '').replace(/\s+/g, '').length;
    return { wordCount, preview };
}

function enhanceQidianDOM(cfg) {
    ensureAppBookshelfHeader(cfg);

    let cardIndex = 0;
    document.querySelectorAll('.welcomeRecent .recentChat').forEach(card => {
        cardIndex += 1;
        const nameEl = card.querySelector('.chatName');
        const infoEl = card.querySelector('.recentChatInfo');
        const msgContainer = card.querySelector('.chatMessageContainer');

        if (!cfg.enabled) {
            card.removeAttribute('data-qd-formatted');
            infoEl?.querySelector('.qd-app-subline')?.remove();
            if (nameEl && nameEl.dataset.qdOrigName !== undefined) {
                nameEl.textContent = nameEl.dataset.qdOrigName;
                delete nameEl.dataset.qdOrigName;
            }
            const msgEl = card.querySelector('.chatMessage');
            if (msgEl && msgEl.dataset.qdOrigMsg !== undefined) {
                msgEl.textContent = msgEl.dataset.qdOrigMsg;
                delete msgEl.dataset.qdOrigMsg;
            }
            return;
        }

        if (card.getAttribute('data-qd-formatted') !== '1') {
            card.setAttribute('data-qd-formatted', '1');
            let timeStr = '';
            if (nameEl) {
                const raw = (nameEl.dataset.qdOrigName || nameEl.dataset.hjOrigName || nameEl.textContent || '').trim();
                nameEl.dataset.qdOrigName = raw;
                nameEl.title = raw;
                const parsed = cleanBookTitle(raw);
                timeStr = parsed.timeStr;
                nameEl.textContent = parsed.title;

                if (cardIndex <= 2 || card.querySelector('.recentChatPinned')) {
                    const dot = document.createElement('span');
                    dot.className = 'qd-red-dot';
                    dot.title = '最近追更';
                    nameEl.appendChild(dot);
                }
            }

            if (infoEl && msgContainer && !infoEl.querySelector('.qd-app-subline')) {
                const dateText = (card.querySelector('.chatDate')?.textContent || '').trim();
                const countText = (card.querySelector('.chatStats .counterBlock')?.textContent || '').trim();
                const sizeText = (card.querySelector('.chatStats .fileSize')?.textContent || '').trim();
                const pieces = [];
                if (countText) pieces.push(`已读 ${countText} 幕`);
                if (dateText) pieces.push(timeStr ? `${dateText} ${timeStr}` : dateText);
                if (sizeText) pieces.push(sizeText);
                const sub = document.createElement('div');
                sub.className = 'qd-app-subline';
                sub.textContent = pieces.join(' · ') || '互动连载中';
                infoEl.insertBefore(sub, msgContainer);
            }

            const msgEl = card.querySelector('.chatMessage');
            if (msgEl && msgEl.dataset.qdOrigMsg === undefined) {
                const rawMsg = msgEl.dataset.hjOrigMsg || msgEl.textContent || '';
                msgEl.dataset.qdOrigMsg = rawMsg;
                const isThink = /^\s*<think[^>]*>/i.test(rawMsg);
                const stripped = rawMsg.replace(/^\s*<think[^>]*>\s*/i, '').trim();
                msgEl.textContent = '';
                const prefix = document.createElement('span');
                prefix.className = 'qd-prefix-muted';
                prefix.textContent = isThink ? '思考 ·' : '连载 ·';
                msgEl.appendChild(prefix);
                msgEl.appendChild(document.createTextNode(stripped));
            }
        }
    });

    const isWelcome = !!document.querySelector('#chat .welcomePanel');
    const ctx = getContextSafe();
    const curBookName = (() => {
        const ch = ctx?.characters?.[ctx?.characterId];
        const grp = ctx?.groups?.find?.(g => g.id === ctx?.groupId);
        let n = grp?.name || ch?.name || ctx?.name2 || '';
        if (!n || n === 'Assistant') n = '互动连载';
        return n;
    })();

    // Clean any stray chapter markers from Lobby or system messages
    document.querySelectorAll('#chat .mes').forEach(mes => {
        const isSys = mes.getAttribute('is_system') === 'true' ||
            mes.getAttribute('type') === 'assistant_message' ||
            mes.getAttribute('ch_name') === 'SillyTavern System';
        if (!cfg.enabled || isWelcome || isSys) {
            const n = mes.querySelector('.name_text');
            if (n && n.hasAttribute('data-qd-ch')) n.removeAttribute('data-qd-ch');
            mes.querySelector('.qd-chapter-meta')?.remove();
        }
    });

    let chapterIdx = 0;
    let totalWords = 0;
    let firstDateStr = '';
    let firstAvatarSrc = '';
    if (cfg.enabled && !isWelcome) {
        document.querySelectorAll('#chat .mes[is_user="false"][mesid]:not([type="assistant_message"]):not([is_system="true"])').forEach(mes => {
            if (mes.getAttribute('ch_name') === 'SillyTavern System') return;
            chapterIdx += 1;
            const nameEl = mes.querySelector('.name_text');
            const chNameRow = mes.querySelector('.ch_name');
            if (!nameEl) return;
            const ch = String(chapterIdx);
            if (nameEl.getAttribute('data-qd-ch') !== ch) {
                nameEl.setAttribute('data-qd-ch', ch);
            }

            // Authentic Qidian chapter meta strip right below chapter title (book · word count · timestamp)
            const { wordCount } = extractProseSummary(mes);
            totalWords += wordCount;
            const tsText = (mes.querySelector('.timestamp')?.textContent || '').trim();
            const avatarSrc = mes.querySelector('.avatar img')?.getAttribute('src') || '';
            if (!firstAvatarSrc && avatarSrc) firstAvatarSrc = avatarSrc;
            if (!firstDateStr && tsText) {
                const m = tsText.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
                firstDateStr = m ? `${m[1]}.${m[2].padStart(2, '0')}.${m[3].padStart(2, '0')}` : tsText.slice(0, 10);
            }
            const metaKey = `${curBookName}|${wordCount}|${tsText}|${avatarSrc}`;

            let metaEl = mes.querySelector('.qd-chapter-meta');
            if (!metaEl && chNameRow) {
                metaEl = document.createElement('div');
                metaEl.className = 'qd-chapter-meta';
                chNameRow.insertAdjacentElement('afterend', metaEl);
            }
            if (metaEl && metaEl.dataset.qdMetaKey !== metaKey) {
                metaEl.dataset.qdMetaKey = metaKey;
                metaEl.innerHTML = `
                    <span class="qd-cm-item">
                        ${avatarSrc ? '<img class="qd-cm-mini-av" alt="">' : '<i class="fa-regular fa-file-lines"></i>'}
                        <span class="qd-cm-book"></span>
                    </span>
                    <span class="qd-cm-item"><i class="fa-regular fa-pen-to-square"></i><span>${wordCount}字</span></span>
                    ${tsText ? '<span class="qd-cm-item"><i class="fa-regular fa-clock"></i><span class="qd-cm-ts"></span></span>' : ''}
                `;
                const avImg = metaEl.querySelector('.qd-cm-mini-av');
                if (avImg && avatarSrc) avImg.setAttribute('src', avatarSrc);
                const bSpan = metaEl.querySelector('.qd-cm-book');
                if (bSpan) bSpan.textContent = curBookName;
                const tsSpan = metaEl.querySelector('.qd-cm-ts');
                if (tsSpan) tsSpan.textContent = tsText;
            }
        });
    }

    const totalTurns = isWelcome ? 0 : document.querySelectorAll('#chat .mes:not([type="assistant_message"]):not([is_system="true"])').length;
    const hotText = document.getElementById('qd-mob-hot-text');
    if (hotText) hotText.textContent = chapterIdx > 0 ? `目录 ${chapterIdx}章` : '目录';

    ensureMobileBookFlyleaf(cfg, {
        bookName: curBookName,
        avatarSrc: firstAvatarSrc,
        dateStr: firstDateStr || '连载中',
        totalWords,
        chapterCount: chapterIdx,
    });
    ensureChapterFooter(cfg, { chapterCount: chapterIdx, totalTurns });
    ensureMobileReaderStatus(cfg, { chapterCount: chapterIdx });
}

function ensureMobileBookFlyleaf(cfg, info) {
    const chat = document.getElementById('chat');
    if (!chat) return;
    const isWelcome = !!chat.querySelector('.welcomePanel');
    const hasChapters = !isWelcome && !!chat.querySelector('.mes:not([type="assistant_message"])');
    const existing = document.getElementById('qd-mob-flyleaf');

    if (!cfg.enabled || !hasChapters) {
        if (existing) existing.remove();
        return;
    }

    const isWan = info.totalWords >= 10000;
    const wordsVal = isWan
        ? (info.totalWords / 10000).toFixed(1).replace(/\.0$/, '')
        : String(info.totalWords || 0);
    const wordsUnit = isWan ? '万字/连载' : '字/连载';
    const key = `${info.bookName}|${info.avatarSrc}|${info.dateStr}|${wordsVal}|${wordsUnit}|${info.chapterCount}`;

    let fly = existing;
    if (!fly) {
        fly = document.createElement('section');
        fly.id = 'qd-mob-flyleaf';
        fly.innerHTML = `
            <div class="qd-fly-frame">
                <div class="qd-fly-cover"><img id="qd-fly-img" alt=""></div>
                <h2 class="qd-fly-title" id="qd-fly-title"></h2>
                <div class="qd-fly-stats">
                    <div class="qd-fly-stat">
                        <strong id="qd-fly-genre">互动连载</strong>
                        <span>类型</span>
                    </div>
                    <div class="qd-fly-stat">
                        <strong id="qd-fly-date"></strong>
                        <span>开书</span>
                    </div>
                    <div class="qd-fly-stat">
                        <strong id="qd-fly-words"></strong>
                        <span id="qd-fly-words-unit">字/连载</span>
                    </div>
                </div>
                <div class="qd-fly-quote">
                    <p>愿每一段互动与抉择，都不辜负此刻的沉浸。</p>
                    <div class="qd-fly-author" id="qd-fly-author"></div>
                </div>
                <div class="qd-fly-colophon" id="qd-fly-colophon" title="点击进入第一章正文">
                    <div>— 本作品由 SillyTavern 互动阅读端排版与呈献 —</div>
                    <div class="qd-fly-colophon-sub">下滑开始阅读 · 沉浸连载</div>
                </div>
            </div>
        `;
        fly.querySelector('#qd-fly-colophon')?.addEventListener('click', () => {
            const firstMes = document.querySelector('#chat .mes:not([type="assistant_message"])');
            if (firstMes) firstMes.scrollIntoView({ behavior: 'auto', block: 'start' });
        });
        chat.prepend(fly);
    } else if (fly.previousElementSibling) {
        chat.prepend(fly);
    }

    if (fly.dataset.qdFlyKey !== key) {
        fly.dataset.qdFlyKey = key;
        const img = fly.querySelector('#qd-fly-img');
        if (img) {
            if (info.avatarSrc) {
                img.setAttribute('src', info.avatarSrc);
                img.parentElement.style.display = '';
            } else {
                img.parentElement.style.display = 'none';
            }
        }
        const t = fly.querySelector('#qd-fly-title');
        if (t) t.textContent = info.bookName;
        const d = fly.querySelector('#qd-fly-date');
        if (d) d.textContent = info.dateStr;
        const w = fly.querySelector('#qd-fly-words');
        if (w) w.textContent = wordsVal;
        const wu = fly.querySelector('#qd-fly-words-unit');
        if (wu) wu.textContent = wordsUnit;
        const a = fly.querySelector('#qd-fly-author');
        if (a) a.textContent = `— ${info.bookName}`;
    }
}

function ensureChapterFooter(cfg, stats = {}) {
    const chat = document.getElementById('chat');
    if (!chat) return;
    const isWelcome = !!chat.querySelector('.welcomePanel');
    const hasChapters = !isWelcome && !!chat.querySelector('.mes:not([type="assistant_message"])');
    const existing = document.getElementById('qd-chapter-footer');

    if (!cfg.enabled || !hasChapters) {
        if (existing) existing.remove();
        return;
    }

    let footer = existing;
    if (!footer) {
        footer = document.createElement('div');
        footer.id = 'qd-chapter-footer';
        footer.innerHTML = `
            <div class="qd-cf-pill">
                <button type="button" class="qd-cf-btn" id="qd-cf-shelf" title="回到我的书架大厅">返回书架</button>
                <span class="qd-cf-sep"></span>
                <button type="button" class="qd-cf-btn" id="qd-cf-toc" title="查看 / 切换历史章节">目录</button>
                <span class="qd-cf-sep"></span>
                <button type="button" class="qd-cf-btn" id="qd-cf-continue" title="继续生成下一段剧情">续写一章</button>
            </div>
            <div class="qd-mob-end-wrap">
                <div class="qd-mob-end-card">
                    <div class="qd-mob-end-head">
                        <span class="qd-mob-end-title">本章互动</span>
                        <button type="button" class="qd-mob-end-more" id="qd-mob-end-more">
                            <span id="qd-mob-end-count">共 0 幕</span>
                            <i class="fa-solid fa-chevron-right" style="font-size:10px;"></i>
                        </button>
                    </div>
                    <button type="button" class="qd-mob-end-prompt" id="qd-mob-end-prompt">
                        阅毕留名，写下你的下一段互动剧情...
                    </button>
                </div>
                <div class="qd-mob-end-actions">
                    <button type="button" class="qd-mob-act-btn" id="qd-mob-act-shelf">
                        <i class="fa-regular fa-bookmark"></i><span>返回书架</span>
                    </button>
                    <button type="button" class="qd-mob-act-btn" id="qd-mob-act-toc">
                        <i class="fa-solid fa-list-ul"></i><span>章节目录</span>
                    </button>
                    <button type="button" class="qd-mob-act-btn" id="qd-mob-act-cont">
                        <i class="fa-solid fa-wand-magic-sparkles"></i><span>续写一章</span>
                    </button>
                </div>
            </div>
        `;
        footer.querySelector('#qd-cf-shelf')?.addEventListener('click', () => returnToBookshelfLobby());
        footer.querySelector('#qd-cf-toc')?.addEventListener('click', () => openChapterCatalog());
        footer.querySelector('#qd-cf-continue')?.addEventListener('click', () => {
            const cont = document.getElementById('option_continue');
            if (cont) cont.click();
            else document.getElementById('send_textarea')?.focus();
        });
        footer.querySelector('#qd-mob-end-more')?.addEventListener('click', e => {
            e.stopPropagation();
            openChapterCatalog();
        });
        footer.querySelector('#qd-mob-end-prompt')?.addEventListener('click', () => {
            document.documentElement.classList.remove('qd-mob-immersive');
            syncImmersiveBtnUI();
            document.getElementById('send_textarea')?.focus();
        });
        footer.querySelector('#qd-mob-act-shelf')?.addEventListener('click', () => returnToBookshelfLobby());
        footer.querySelector('#qd-mob-act-toc')?.addEventListener('click', e => {
            e.stopPropagation();
            openChapterCatalog();
        });
        footer.querySelector('#qd-mob-act-cont')?.addEventListener('click', () => {
            const cont = document.getElementById('option_continue');
            if (cont) cont.click();
            else document.getElementById('send_textarea')?.focus();
        });
        chat.appendChild(footer);
    } else if (footer.nextElementSibling) {
        chat.appendChild(footer);
    }

    const cnt = footer.querySelector('#qd-mob-end-count');
    if (cnt) cnt.textContent = `共 ${stats.totalTurns || 0} 幕`;
}

function syncImmersiveBtnUI() {
    const btn = document.getElementById('qd-mob-immersive-btn');
    if (!btn) return;
    const isPure = document.documentElement.classList.contains('qd-mob-immersive');
    btn.classList.toggle('is-active', isPure);
    btn.textContent = isPure ? '写互动' : '纯读';
    btn.title = isPure ? '展开底部输入框' : '隐藏底部输入框，进入沉浸阅读';
}

function syncSheetScrim() {
    let scrim = document.getElementById('qd-sheet-scrim');
    const isMob = document.documentElement.classList.contains('qd-mobile-layout');
    const settingsOpen = !!document.getElementById('qidian-settings-panel')?.classList.contains('is-open');
    const tocOpen = !!document.getElementById('qd-mob-toc-sheet')?.classList.contains('is-open');
    const needScrim = tocOpen || (isMob && settingsOpen);
    if (needScrim && !scrim) {
        scrim = document.createElement('div');
        scrim.id = 'qd-sheet-scrim';
        scrim.addEventListener('click', () => {
            toggleSettingsPanel(false);
            toggleMobileTocSheet(false);
        });
        document.body.appendChild(scrim);
    }
    if (scrim) scrim.classList.toggle('is-open', needScrim);
    const dockToc = document.getElementById('qd-dock-toc');
    if (dockToc) dockToc.classList.toggle('is-active', tocOpen);
}

let tocReverseOrder = false;
let tocSearchQuery = '';

function findCurrentVisibleChapter(chapters) {
    const chat = document.getElementById('chat');
    if (!chat || !chapters.length) return null;
    const chatRect = chat.getBoundingClientRect();
    const anchorY = chatRect.top + Math.min(180, chatRect.height * 0.28);
    let best = chapters[0];
    let bestDist = Infinity;
    for (const mes of chapters) {
        const r = mes.getBoundingClientRect();
        if (r.top <= anchorY && r.bottom >= anchorY) return mes;
        const dist = Math.abs(r.top - anchorY);
        if (dist < bestDist) {
            bestDist = dist;
            best = mes;
        }
    }
    return best;
}

function buildMobileTocItems() {
    const list = document.getElementById('qd-toc-list');
    const countBadge = document.getElementById('qd-toc-count');
    const bookBadge = document.getElementById('qd-toc-book');
    if (!list) return;
    const chapters = Array.from(
        document.querySelectorAll('#chat .mes[is_user="false"][mesid]:not([type="assistant_message"]):not([is_system="true"])')
    ).filter(m => m.getAttribute('ch_name') !== 'SillyTavern System');

    const bookName = getCurrentBookName();
    if (bookBadge) bookBadge.textContent = bookName ? `《${bookName}》` : '章节目录';

    let totalWords = 0;
    const items = chapters.map((mes, idx) => {
        const chNum = idx + 1;
        const { wordCount, preview } = extractProseSummary(mes);
        totalWords += wordCount;
        return { chNum, wordCount, preview: preview || `第 ${chNum} 章正文`, mes };
    });

    const wordsLabel = totalWords >= 10000
        ? `${(totalWords / 10000).toFixed(1)}万字`
        : `${totalWords}字`;
    if (countBadge) countBadge.textContent = `共 ${chapters.length} 章 · ${wordsLabel}`;

    const currentMes = findCurrentVisibleChapter(chapters);
    const q = (tocSearchQuery || '').trim().toLowerCase();
    let filtered = q
        ? items.filter(it =>
            `第${it.chNum}章`.includes(q) ||
            String(it.chNum) === q ||
            it.preview.toLowerCase().includes(q)
        )
        : items.slice();

    if (tocReverseOrder) filtered.reverse();

    list.innerHTML = '';

    // If SillyTavern has unloaded earlier messages, expose a 1-click button right inside TOC
    const showMoreBtn = document.getElementById('show_more_messages');
    if (showMoreBtn && showMoreBtn.offsetParent !== null && !q) {
        const moreRow = document.createElement('button');
        moreRow.type = 'button';
        moreRow.className = 'qd-toc-row is-load-more';
        moreRow.innerHTML = `
            <span class="qd-toc-row-main"><i class="fa-solid fa-clock-rotate-left"></i>加载更早章节</span>
            <span class="qd-toc-row-meta">还有更早剧情</span>
        `;
        moreRow.addEventListener('click', () => {
            showMoreBtn.click();
            setTimeout(() => buildMobileTocItems(), 320);
        });
        list.appendChild(moreRow);
    }

    if (!q) {
        const isMob = document.documentElement.classList.contains('qd-mobile-layout');
        const flyBtn = document.createElement('button');
        flyBtn.type = 'button';
        flyBtn.className = 'qd-toc-row is-flyleaf';
        flyBtn.innerHTML = `
            <span class="qd-toc-row-main"><i class="fa-regular fa-bookmark"></i>${isMob ? '封面扉页' : '回到书首'}</span>
            <span class="qd-toc-row-meta">${isMob ? '开书页' : '顶部'}</span>
        `;
        flyBtn.addEventListener('click', () => {
            toggleMobileTocSheet(false);
            const chat = document.getElementById('chat');
            if (chat) chat.scrollTop = 0;
        });
        list.appendChild(flyBtn);
    }

    if (filtered.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'qd-toc-empty';
        empty.textContent = q ? `未找到包含“${tocSearchQuery}”的章节` : '当前尚无章节正文';
        list.appendChild(empty);
        return;
    }

    let currentBtnEl = null;
    filtered.forEach(item => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const isCurrent = item.mes === currentMes;
        btn.className = isCurrent ? 'qd-toc-row is-current' : 'qd-toc-row';
        btn.innerHTML = `
            <span class="qd-toc-row-main">
                <strong>第${item.chNum}章</strong>
                <span class="qd-toc-row-prev"></span>
                ${isCurrent ? '<span class="qd-toc-cur-tag">当前</span>' : ''}
            </span>
            <span class="qd-toc-row-meta">${item.wordCount}字</span>
        `;
        const prev = btn.querySelector('.qd-toc-row-prev');
        if (prev) prev.textContent = item.preview;
        btn.addEventListener('click', () => {
            toggleMobileTocSheet(false);
            item.mes.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        list.appendChild(btn);
        if (isCurrent) currentBtnEl = btn;
    });

    if (currentBtnEl && !q) {
        requestAnimationFrame(() => {
            currentBtnEl.scrollIntoView({ behavior: 'auto', block: 'nearest' });
        });
    }
}

function toggleMobileTocSheet(force) {
    let sheet = document.getElementById('qd-mob-toc-sheet');
    if (!sheet) {
        sheet = document.createElement('aside');
        sheet.id = 'qd-mob-toc-sheet';
        sheet.setAttribute('role', 'dialog');
        sheet.setAttribute('aria-label', '章节目录');
        sheet.innerHTML = `
            <div class="qd-toc-head">
                <div class="qd-toc-title-wrap">
                    <span class="qd-toc-title" id="qd-toc-book">章节目录</span>
                    <span class="qd-toc-count" id="qd-toc-count">共 0 章</span>
                </div>
                <div class="qd-toc-head-acts">
                    <button type="button" class="qd-toc-mini-btn" id="qd-toc-sort" title="切换正序 / 倒序">
                        <i class="fa-solid fa-arrow-down-short-wide"></i><span id="qd-toc-sort-label">正序</span>
                    </button>
                    <button type="button" class="qd-toc-mini-btn" id="qd-toc-archive" title="切换或新建历史聊天存档">
                        <i class="fa-regular fa-folder-open"></i><span>历史存档</span>
                    </button>
                    <button type="button" class="qd-set-close" id="qd-toc-close" title="关闭">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
            </div>
            <div class="qd-toc-search-bar">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input type="search" id="qd-toc-search" placeholder="搜索章节号或剧情关键词..." autocomplete="off">
            </div>
            <div class="qd-toc-list" id="qd-toc-list"></div>
        `;
        document.body.appendChild(sheet);

        sheet.querySelector('#qd-toc-close')?.addEventListener('click', () => toggleMobileTocSheet(false));
        sheet.querySelector('#qd-toc-sort')?.addEventListener('click', () => {
            tocReverseOrder = !tocReverseOrder;
            const lbl = sheet.querySelector('#qd-toc-sort-label');
            if (lbl) lbl.textContent = tocReverseOrder ? '倒序' : '正序';
            buildMobileTocItems();
        });
        sheet.querySelector('#qd-toc-archive')?.addEventListener('click', () => {
            toggleMobileTocSheet(false);
            openChatHistoryArchive();
        });
        sheet.querySelector('#qd-toc-search')?.addEventListener('input', e => {
            tocSearchQuery = e.target.value || '';
            buildMobileTocItems();
        });
    }

    const next = typeof force === 'boolean' ? force : !sheet.classList.contains('is-open');
    if (next) {
        toggleSettingsPanel(false);
        tocSearchQuery = '';
        const searchEl = sheet.querySelector('#qd-toc-search');
        if (searchEl) searchEl.value = '';
        buildMobileTocItems();
    }
    sheet.classList.toggle('is-open', next);
    syncSheetScrim();
}

function updateMobileReaderProgress() {
    const chat = document.getElementById('chat');
    const progEl = document.getElementById('qd-mob-stat-prog');
    const timeEl = document.getElementById('qd-mob-stat-time');
    if (timeEl) {
        const now = new Date();
        timeEl.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    }
    if (!chat || !progEl) return;
    const chapters = chat.querySelectorAll('.mes[is_user="false"][mesid]:not([type="assistant_message"]):not([is_system="true"])').length;
    const maxScroll = Math.max(1, chat.scrollHeight - chat.clientHeight);
    const pct = chat.scrollHeight <= chat.clientHeight
        ? 100
        : Math.min(100, Math.max(0, (chat.scrollTop / maxScroll) * 100));
    const curCh = chapters > 0 ? Math.max(1, Math.min(chapters, Math.ceil((pct / 100) * chapters) || 1)) : 1;
    progEl.textContent = `${curCh}/${Math.max(1, chapters)}   ${pct.toFixed(1)}%`;
}

function ensureMobileReaderStatus(cfg) {
    const formSheld = document.getElementById('form_sheld');
    if (!formSheld) return;
    let bar = document.getElementById('qd-mob-reader-status');
    if (!cfg.enabled) {
        if (bar) bar.remove();
        document.getElementById('qd-mob-toc-sheet')?.remove();
        document.getElementById('qd-sheet-scrim')?.remove();
        return;
    }
    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'qd-mob-reader-status';
        bar.innerHTML = `
            <button type="button" class="qd-mob-stat-prog-btn" id="qd-mob-stat-prog" title="点击打开本章目录">1/1   0.0%</button>
            <button type="button" class="qd-mob-immersive-btn" id="qd-mob-immersive-btn" title="隐藏底部输入框，进入沉浸阅读">纯读</button>
            <span class="qd-mob-stat-right">
                <span id="qd-mob-stat-time">--:--</span>
                <span class="qd-mob-stat-bat" aria-hidden="true"></span>
            </span>
        `;
        formSheld.prepend(bar);

        bar.querySelector('#qd-mob-stat-prog')?.addEventListener('click', e => {
            e.stopPropagation();
            toggleMobileTocSheet();
        });
        bar.querySelector('#qd-mob-immersive-btn')?.addEventListener('click', e => {
            e.stopPropagation();
            document.documentElement.classList.toggle('qd-mob-immersive');
            syncImmersiveBtnUI();
        });

        const chat = document.getElementById('chat');
        if (chat && !chat.dataset.qdScrollHooked) {
            chat.dataset.qdScrollHooked = '1';
            let scrollRaf = 0;
            chat.addEventListener('scroll', () => {
                if (scrollRaf) return;
                scrollRaf = requestAnimationFrame(() => {
                    scrollRaf = 0;
                    if (document.documentElement.classList.contains('qd-mobile-layout')) {
                        updateMobileReaderProgress();
                    }
                });
            }, { passive: true });
        }

        if (!window.__qdClockTimer) {
            window.__qdClockTimer = setInterval(() => {
                if (document.documentElement.classList.contains('qd-mobile-layout') &&
                    document.documentElement.classList.contains('qd-in-chat')) {
                    updateMobileReaderProgress();
                }
            }, 30000);
        }
    }
    syncImmersiveBtnUI();
    updateMobileReaderProgress();
}

function applyAll(cfg) {
    const html = document.documentElement;
    if (cfg.enabled) {
        const isMob = isMobileLayout(cfg);
        html.classList.add('qidian-ui-active');
        html.classList.toggle('qd-mobile-layout', isMob);
        html.setAttribute('data-qd-view-mode', cfg.viewMode || 'auto');
        html.setAttribute('data-qd-paper', cfg.paper);
        html.setAttribute('data-qd-shelf-view', cfg.shelfView || 'list');
        html.setAttribute('data-qd-bg', cfg.useSceneBg ? 'on' : 'off');
        html.setAttribute('data-qd-font', cfg.font);
        html.setAttribute('data-qd-indent', cfg.indent ? 'on' : 'off');
        html.setAttribute('data-qd-stealth', cfg.stealth ? 'on' : 'off');
        html.setAttribute('data-qd-quote-color', cfg.quoteColor ? 'on' : 'off');
    } else {
        html.classList.remove('qidian-ui-active', 'qd-mobile-layout', 'qd-in-chat', 'qd-show-nav', 'qd-mobile-tools-open', 'qd-settings-open', 'qd-mob-immersive');
        html.removeAttribute('data-qd-view-mode');
        html.removeAttribute('data-qd-paper');
        html.removeAttribute('data-qd-shelf-view');
        html.removeAttribute('data-qd-bg');
        html.removeAttribute('data-qd-font');
        html.removeAttribute('data-qd-indent');
        html.removeAttribute('data-qd-stealth');
        html.removeAttribute('data-qd-quote-color');
    }
    updateSmartThemeBridge(cfg);
    if (document.body) {
        ensureHeaderAndDock();
        attachNavLabels();
        enhanceQidianDOM(cfg);
        updateContextState(cfg);
        syncViewSwitcherUI(cfg);
    }
}

function buildSettingsHTML(cfg) {
    const paperBtns = Object.entries(PAPERS).map(([key, p]) => `
        <button type="button" class="qd-paper-circle ${cfg.paper === key ? 'is-active' : ''}" data-qd-set="paper" data-qd-val="${key}" style="background:${p.swatch}" title="${p.name}"></button>
    `).join('');

    return `
        <div class="qd-set-head">
            <div class="qd-set-title">
                <span>阅读设置</span>
                <span class="qd-tag-red">起点风格</span>
            </div>
            <button type="button" class="qd-set-close" id="qd-set-close" title="关闭">
                <i class="fa-solid fa-xmark"></i>
            </button>
        </div>

        <div class="qd-row">
            <span class="qd-row-label">阅读主题</span>
            <div class="qd-row-body">${paperBtns}</div>
        </div>

        <div class="qd-row">
            <span class="qd-row-label">正文字体</span>
            <div class="qd-row-body">
                <button type="button" class="qd-opt-btn ${cfg.font === 'yahei' ? 'is-active' : ''}" data-qd-set="font" data-qd-val="yahei">雅黑</button>
                <button type="button" class="qd-opt-btn ${cfg.font === 'songti' ? 'is-active' : ''}" data-qd-set="font" data-qd-val="songti">宋体</button>
                <button type="button" class="qd-opt-btn ${cfg.font === 'kaiti' ? 'is-active' : ''}" data-qd-set="font" data-qd-val="kaiti">楷体</button>
            </div>
        </div>

        <div class="qd-row">
            <span class="qd-row-label">字体大小</span>
            <div class="qd-row-body">
                <div class="qd-stepper">
                    <button type="button" id="qd-font-dec">A-</button>
                    <span id="qd-font-val">${cfg.fontSize}</span>
                    <button type="button" id="qd-font-inc">A+</button>
                </div>
            </div>
        </div>

        <div class="qd-row">
            <span class="qd-row-label">界面版本</span>
            <div class="qd-row-body">
                <button type="button" class="qd-opt-btn ${cfg.viewMode === 'auto' ? 'is-active' : ''}" data-qd-set="viewMode" data-qd-val="auto">自动</button>
                <button type="button" class="qd-opt-btn ${cfg.viewMode === 'desktop' ? 'is-active' : ''}" data-qd-set="viewMode" data-qd-val="desktop">电脑版</button>
                <button type="button" class="qd-opt-btn ${cfg.viewMode === 'mobile' ? 'is-active' : ''}" data-qd-set="viewMode" data-qd-val="mobile">手机版</button>
            </div>
        </div>

        <div class="qd-row qd-row-width">
            <span class="qd-row-label">页面宽度</span>
            <div class="qd-row-body">
                <button type="button" class="qd-opt-btn ${cfg.width === 780 ? 'is-active' : ''}" data-qd-set="width" data-qd-val="780">780 窄栏</button>
                <button type="button" class="qd-opt-btn ${cfg.width === 900 ? 'is-active' : ''}" data-qd-set="width" data-qd-val="900">900 标准</button>
                <button type="button" class="qd-opt-btn ${cfg.width === 1080 ? 'is-active' : ''}" data-qd-set="width" data-qd-val="1080">1080 宽屏</button>
            </div>
        </div>

        <div class="qd-check-row">
            <label class="qd-check-item">
                <span>正文首行缩进两字符（经典起点排版）</span>
                <input type="checkbox" id="qd-chk-indent" ${cfg.indent ? 'checked' : ''}>
            </label>
            <label class="qd-check-item">
                <span>纯净摸鱼模式（隐藏头像，100% 像看小说）</span>
                <input type="checkbox" id="qd-chk-stealth" ${cfg.stealth ? 'checked' : ''}>
            </label>
            <label class="qd-check-item">
                <span>对话引号暗红高亮</span>
                <input type="checkbox" id="qd-chk-quote" ${cfg.quoteColor ? 'checked' : ''}>
            </label>
            <label class="qd-check-item">
                <span>阅读页常驻顶部深灰导航栏</span>
                <input type="checkbox" id="qd-chk-nav" ${cfg.showReaderNav ? 'checked' : ''}>
            </label>
            <label class="qd-check-item">
                <span>自动暂停酒馆原 Custom CSS（防主题冲突）</span>
                <input type="checkbox" id="qd-chk-isolate" ${cfg.isolateCustomCss !== false ? 'checked' : ''}>
            </label>
        </div>

        <div class="qd-set-foot">
            <button type="button" class="qd-opt-btn qd-only-atelier" id="qd-switch-atelier">切回哈基米工坊</button>
            <button type="button" class="qd-opt-btn" id="qd-switch-vanilla">还原酒馆原版</button>
        </div>
    `;
}

function syncControlsUI(cfg) {
    const panel = document.getElementById('qidian-settings-panel');
    if (panel) {
        panel.querySelectorAll('[data-qd-set]').forEach(btn => {
            const prop = btn.getAttribute('data-qd-set');
            const val = btn.getAttribute('data-qd-val');
            btn.classList.toggle('is-active', String(cfg[prop]) === String(val));
        });
        const fVal = panel.querySelector('#qd-font-val');
        if (fVal) fVal.textContent = String(cfg.fontSize);

        const setChk = (id, v) => {
            const el = panel.querySelector(id);
            if (el) el.checked = !!v;
        };
        setChk('#qd-chk-indent', cfg.indent);
        setChk('#qd-chk-stealth', cfg.stealth);
        setChk('#qd-chk-quote', cfg.quoteColor);
        setChk('#qd-chk-nav', cfg.showReaderNav);
        setChk('#qd-chk-isolate', cfg.isolateCustomCss !== false);

        const atelierBtn = panel.querySelector('#qd-switch-atelier');
        if (atelierBtn) atelierBtn.style.display = hasAtelierExtension() ? '' : 'none';
    }

    const extChk = document.getElementById('qd-ext-enabled-chk');
    if (extChk) extChk.checked = !!cfg.enabled;

    syncViewSwitcherUI(cfg);
    syncBackgroundDrawerShelf(cfg);
}

const FRONTEND_CARDS = [
    { id: 'qd-parchment', label: '起点 · 羊皮纸', top: '#b82921', bg: '#f6f1e7', line: '#4a4338' },
    { id: 'qd-green', label: '起点 · 护眼绿', top: '#2f7a55', bg: '#e3edcd', line: '#3b4f36' },
    { id: 'qd-white', label: '起点 · 素白纸', top: '#ed4259', bg: '#ffffff', line: '#444444' },
    { id: 'qd-night', label: '起点 · 暗夜黑', top: '#7a2216', bg: '#1c1c1f', line: '#b5b0a6' },
    { id: 'atelier', label: '哈基米工坊', top: '#e63946', bg: '#100e16', line: '#f3c46b' },
    { id: 'vanilla', label: '酒馆原版', top: '#2b2b2b', bg: '#171717', line: '#9e9e9e' },
];

function getActiveFrontendId(cfg) {
    if (cfg.enabled) return `qd-${cfg.paper}`;
    if (document.documentElement.classList.contains('hajimi-ui-active')) return 'atelier';
    return 'vanilla';
}

function syncBackgroundDrawerShelf(cfg) {
    const shelf = document.getElementById('qd-bg-frontend-shelf');
    if (!shelf) return;
    const hasAtelier = hasAtelierExtension();
    const atelierCard = shelf.querySelector('[data-qd-fe="atelier"]');
    if (atelierCard) atelierCard.style.display = hasAtelier ? '' : 'none';
    const grid = shelf.querySelector('.qd-bgfs-grid');
    if (grid) grid.classList.toggle('is-5col', !hasAtelier);
    const activeId = getActiveFrontendId(cfg);
    shelf.querySelectorAll('.qd-bgfs-card').forEach(card => {
        card.classList.toggle('is-active', card.getAttribute('data-qd-fe') === activeId);
    });
    const bgChk = shelf.querySelector('#qd-bgfs-use-bg');
    if (bgChk) bgChk.checked = !!cfg.useSceneBg;
    const alphaInput = shelf.querySelector('#qd-bgfs-alpha');
    const alphaVal = shelf.querySelector('#qd-bgfs-alpha-val');
    if (alphaInput) alphaInput.value = String(cfg.sheetOpacity ?? 92);
    if (alphaVal) alphaVal.textContent = `${cfg.sheetOpacity ?? 92}%`;
}

function mountBackgroundDrawerFrontendShelf() {
    const globalTab = document.getElementById('bg_global_tab');
    if (!globalTab || document.getElementById('qd-bg-frontend-shelf')) return;

    const cfg = getSettings();
    const box = document.createElement('section');
    box.id = 'qd-bg-frontend-shelf';
    box.innerHTML = `
        <div class="qd-bgfs-head">
            <div class="qd-bgfs-title">
                <i class="fa-solid fa-layer-group"></i>
                <span>前端外观与阅读端</span>
                <span class="qd-bgfs-title-badge">一键切换</span>
            </div>
            <div class="qd-bgfs-controls">
                <label class="qd-bgfs-toggle" title="开启后点击下方任意背景图即可叠加显示在阅读纸面背后">
                    <input type="checkbox" id="qd-bgfs-use-bg" ${cfg.useSceneBg ? 'checked' : ''}>
                    <span>叠加下方背景图</span>
                </label>
                <label class="qd-bgfs-alpha" title="调节阅读纸面不透明度">
                    <span>纸面</span>
                    <input type="range" id="qd-bgfs-alpha" min="70" max="100" step="1" value="${cfg.sheetOpacity ?? 92}">
                    <span id="qd-bgfs-alpha-val">${cfg.sheetOpacity ?? 92}%</span>
                </label>
            </div>
        </div>
        <div class="qd-bgfs-grid">
            ${FRONTEND_CARDS.map(c => `
                <button type="button" class="qd-bgfs-card" data-qd-fe="${c.id}" title="切换至：${c.label}">
                    <div class="qd-bgfs-preview" style="background:${c.bg};">
                        <div class="qd-bgfs-preview-top" style="background:${c.top};"></div>
                        <div class="qd-bgfs-preview-body">
                            <div class="qd-bgfs-line" style="background:${c.line};width:72%;"></div>
                            <div class="qd-bgfs-line" style="background:${c.line};width:92%;"></div>
                            <div class="qd-bgfs-line" style="background:${c.line};width:58%;"></div>
                        </div>
                        <span class="qd-bgfs-check"><i class="fa-solid fa-check"></i></span>
                    </div>
                    <div class="qd-bgfs-label">${c.label}</div>
                </button>
            `).join('')}
        </div>
    `;
    globalTab.prepend(box);

    box.addEventListener('click', e => {
        const card = e.target.closest('[data-qd-fe]');
        if (!card) return;
        const id = card.getAttribute('data-qd-fe');
        if (id.startsWith('qd-')) {
            const paper = id.slice(3);
            saveSettings({ enabled: true, paper });
        } else if (id === 'atelier') {
            saveSettings({ enabled: false });
            if (window.__hajimiAtelierUI?.setEnabled) {
                window.__hajimiAtelierUI.setEnabled(true);
            }
            syncBackgroundDrawerShelf(getSettings());
        } else if (id === 'vanilla') {
            saveSettings({ enabled: false });
            pauseCompetingAtelierUI();
            syncBackgroundDrawerShelf(getSettings());
        }
    });

    box.querySelector('#qd-bgfs-use-bg')?.addEventListener('change', e => {
        saveSettings({ useSceneBg: !!e.target.checked });
    });

    box.querySelector('#qd-bgfs-alpha')?.addEventListener('input', e => {
        const val = parseInt(e.target.value, 10);
        if (!Number.isNaN(val)) {
            saveSettings({ useSceneBg: true, sheetOpacity: val });
        }
    });

    // Clicking any native background thumbnail automatically reveals #bg1 behind Qidian paper!
    const bgLists = [document.getElementById('bg_menu_content'), document.getElementById('bg_custom_content')];
    bgLists.forEach(list => {
        if (!list || list.dataset.qdBgHooked) return;
        list.dataset.qdBgHooked = '1';
        list.addEventListener('click', e => {
            if (!e.target.closest('.bg_example')) return;
            const cur = getSettings();
            if (cur.enabled && !cur.useSceneBg) {
                saveSettings({ useSceneBg: true });
            }
        });
    });

    // Keep active badge synced whenever the user opens the #Backgrounds drawer
    const bgDrawerBtn = document.getElementById('backgrounds-button');
    if (bgDrawerBtn && !bgDrawerBtn.dataset.qdSyncHooked) {
        bgDrawerBtn.dataset.qdSyncHooked = '1';
        bgDrawerBtn.addEventListener('click', () => {
            setTimeout(() => syncBackgroundDrawerShelf(getSettings()), 40);
        });
    }

    syncBackgroundDrawerShelf(cfg);
}

function toggleSettingsPanel(force) {
    const panel = document.getElementById('qidian-settings-panel');
    const tile = document.getElementById('qd-dock-settings');
    if (!panel) return;
    const next = typeof force === 'boolean' ? force : !panel.classList.contains('is-open');
    if (next) {
        const atelierBtn = panel.querySelector('#qd-switch-atelier');
        if (atelierBtn) atelierBtn.style.display = hasAtelierExtension() ? '' : 'none';
        document.getElementById('qd-mob-toc-sheet')?.classList.remove('is-open');
    }
    panel.classList.toggle('is-open', next);
    document.documentElement.classList.toggle('qd-settings-open', next);
    if (tile) tile.classList.toggle('is-active', next);
    syncMobileTabState();
    syncSheetScrim();
}

function mountSettingsUI() {
    const cfg = getSettings();

    if (!document.getElementById('qidian-settings-panel')) {
        const panel = document.createElement('aside');
        panel.id = 'qidian-settings-panel';
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-label', '起点阅读设置');
        panel.innerHTML = buildSettingsHTML(cfg);
        document.body.appendChild(panel);

        panel.addEventListener('click', e => {
            const btn = e.target.closest('[data-qd-set]');
            if (btn) {
                const prop = btn.getAttribute('data-qd-set');
                const rawVal = btn.getAttribute('data-qd-val');
                const val = prop === 'width' ? Number(rawVal) : rawVal;
                saveSettings({ enabled: true, [prop]: val });
                return;
            }
            if (e.target.closest('#qd-set-close')) {
                toggleSettingsPanel(false);
                return;
            }
            if (e.target.closest('#qd-font-dec')) {
                const cur = getSettings();
                saveSettings({ fontSize: Math.max(14, cur.fontSize - 1) });
                return;
            }
            if (e.target.closest('#qd-font-inc')) {
                const cur = getSettings();
                saveSettings({ fontSize: Math.min(24, cur.fontSize + 1) });
                return;
            }
            if (e.target.closest('#qd-switch-atelier')) {
                toggleSettingsPanel(false);
                saveSettings({ enabled: false });
                if (window.__hajimiAtelierUI?.setEnabled) {
                    window.__hajimiAtelierUI.setEnabled(true);
                }
                return;
            }
            if (e.target.closest('#qd-switch-vanilla')) {
                toggleSettingsPanel(false);
                saveSettings({ enabled: false });
                pauseCompetingAtelierUI();
            }
        });

        panel.querySelector('#qd-chk-indent')?.addEventListener('change', e => saveSettings({ indent: !!e.target.checked }));
        panel.querySelector('#qd-chk-stealth')?.addEventListener('change', e => saveSettings({ stealth: !!e.target.checked }));
        panel.querySelector('#qd-chk-quote')?.addEventListener('change', e => saveSettings({ quoteColor: !!e.target.checked }));
        panel.querySelector('#qd-chk-nav')?.addEventListener('change', e => saveSettings({ showReaderNav: !!e.target.checked }));
        panel.querySelector('#qd-chk-isolate')?.addEventListener('change', e => saveSettings({ isolateCustomCss: !!e.target.checked }));

        document.addEventListener('click', e => {
            if (!panel.classList.contains('is-open')) return;
            if (panel.contains(e.target)) return;
            if (e.target.closest('#qd-dock-settings') || e.target.closest('#qd-head-settings') || e.target.closest('#qd-mtab-settings')) return;
            toggleSettingsPanel(false);
        });

        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                if (panel.classList.contains('is-open')) toggleSettingsPanel(false);
                if (document.getElementById('qd-mob-toc-sheet')?.classList.contains('is-open')) toggleMobileTocSheet(false);
            } else if (e.altKey && e.shiftKey && (e.key === 'Q' || e.key === 'q')) {
                e.preventDefault();
                toggleSettingsPanel();
            }
        });
    }

    // Native Extensions Settings drawer entry
    const extRoot = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (extRoot && !document.getElementById('qidian-ext-drawer')) {
        const block = document.createElement('div');
        block.id = 'qidian-ext-drawer';
        block.className = 'inline-drawer';
        block.innerHTML = `
            <div class="inline-drawer-toggle inline-drawer-header">
                <b>起点风格 · 酒馆阅读端</b>
                <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
            </div>
            <div class="inline-drawer-content">
                <div style="display:flex;flex-direction:column;gap:8px;padding:8px;">
                    <label class="checkbox_label">
                        <input id="qd-ext-enabled-chk" type="checkbox" ${cfg.enabled ? 'checked' : ''}>
                        <span>启用起点风格阅读端界面</span>
                    </label>
                    <div class="flex-container" style="gap:8px;">
                        <button type="button" id="qd-ext-open-btn" class="menu_button menu_button_default">打开起点阅读设置</button>
                    </div>
                </div>
            </div>
        `;
        extRoot.prepend(block);

        block.querySelector('#qd-ext-enabled-chk')?.addEventListener('change', e => {
            saveSettings({ enabled: !!e.target.checked });
        });
        block.querySelector('#qd-ext-open-btn')?.addEventListener('click', e => {
            e.stopPropagation();
            if (!getSettings().enabled) saveSettings({ enabled: true });
            toggleSettingsPanel(true);
        });
    }
}

function attachObservers() {
    const chat = document.getElementById('chat');
    if (!chat || chat.dataset.qdObserved) return;
    chat.dataset.qdObserved = '1';

    let raf = 0;
    new MutationObserver(() => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
            raf = 0;
            const cfg = getSettings();
            if (cfg.enabled) {
                enhanceQidianDOM(cfg);
                updateContextState(cfg);
            }
        });
    }).observe(chat, { childList: true, subtree: false });

    const apiIcon = document.getElementById('API-status-top');
    if (apiIcon) {
        new MutationObserver(() => updateContextState(getSettings())).observe(apiIcon, {
            attributes: true,
            attributeFilter: ['class'],
        });
    }

    const topHolder = document.getElementById('top-settings-holder');
    if (topHolder && !topHolder.dataset.qdMobObserved) {
        topHolder.dataset.qdMobObserved = '1';
        topHolder.addEventListener('click', () => {
            setTimeout(syncMobileTabState, 70);
        });
    }

    const selectChatDiv = document.getElementById('select_chat_div');
    if (selectChatDiv && !selectChatDiv.dataset.qdObserved) {
        selectChatDiv.dataset.qdObserved = '1';
        new MutationObserver(() => {
            if (getSettings().enabled) cleanArchivePopupPreviews();
        }).observe(selectChatDiv, { childList: true, subtree: true });
    }

    if (!window.__qdHeadObserved && document.head) {
        window.__qdHeadObserved = true;
        new MutationObserver(() => {
            const cfg = getSettings();
            if (cfg.enabled) syncCustomStyleIsolation(cfg);
        }).observe(document.head, { childList: true, subtree: false });
    }

    if (!window.__qdViewportWatched) {
        window.__qdViewportWatched = true;
        const mq = window.matchMedia('(max-width: 680px)');
        const onChange = () => {
            const cfg = getSettings();
            if (cfg.enabled && cfg.viewMode === 'auto') {
                applyAll(cfg);
                syncControlsUI(cfg);
            }
        };
        if (mq.addEventListener) mq.addEventListener('change', onChange);
        else if (mq.addListener) mq.addListener(onChange);
    }
}

function initQidianUI() {
    const cfg = getSettings();
    if (cfg.enabled) pauseCompetingAtelierUI();
    applyAll(cfg);
    mountSettingsUI();
    mountBackgroundDrawerFrontendShelf();
    attachObservers();
    syncControlsUI(cfg);
}

// Public bridge for clean 1-click handoff with hajimi-atelier-ui
window.__qidianTavernUI = {
    setEnabled(val) {
        saveSettings({ enabled: !!val });
    },
    openSettings() {
        toggleSettingsPanel(true);
    },
};

try {
    const cfg = getSettings();
    if (cfg.enabled) {
        pauseCompetingAtelierUI();
        applyAll(cfg);
    }
} catch {
    // wait for APP_READY
}

const ctx = getContextSafe();
const events = ctx?.eventTypes ?? ctx?.event_types;
if (ctx?.eventSource && events) {
    ctx.eventSource.on(events.APP_READY ?? events.APP_INITIALIZED, initQidianUI);
    for (const ev of [events.CHAT_CHANGED, events.MESSAGE_RECEIVED, events.MESSAGE_SENT, events.MESSAGE_DELETED, events.SETTINGS_UPDATED]) {
        if (ev) {
            ctx.eventSource.on(ev, () => {
                const cfg = getSettings();
                if (cfg.enabled) {
                    syncCustomStyleIsolation(cfg);
                    enhanceQidianDOM(cfg);
                    updateContextState(cfg);
                }
            });
        }
    }
}

if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(initQidianUI, 150);
} else {
    document.addEventListener('DOMContentLoaded', () => setTimeout(initQidianUI, 150));
}
