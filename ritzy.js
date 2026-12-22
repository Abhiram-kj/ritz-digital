/* Ritzy chat widget — Ritz Digital
   Add to any page:
     <link rel="stylesheet" href="ritzy.css">      (inside <head>)
     <script src="ritzy.js" defer></script>         (before </body>)
*/
(function () {
    'use strict';

    if (window.__ritzyLoaded) return;
    window.__ritzyLoaded = true;

    var ENDPOINT = '/.netlify/functions/ritzy';
    var STORE_KEY = 'ritzy_chat_v1';
    var TEASED_KEY = 'ritzy_teased_v1';
    var MAX_SENT = 12;      // messages sent to the server each turn
    var MAX_LENGTH = 500;   // characters per visitor message

    var GREETING = "Hi, I'm Ritzy, the Ritz Digital assistant! I can help with SEO, web design, branding, or getting a free audit. What would you like to know?";
    var FALLBACK = "Sorry, I can't answer right now. Please message the team on WhatsApp at +91 73068 61027 or email ritzdigitalpta@gmail.com.";
    var CHIPS = [
        'What services do you offer?',
        'How do I get a free audit?',
        'Can I book a call?',
        'How can I contact you?'
    ];

    var history = [];   // { role: 'user' | 'model', text: string }
    var busy = false;

    /* ---------- storage (fails quietly if the browser blocks it) ---------- */
    function load() {
        try {
            var raw = sessionStorage.getItem(STORE_KEY);
            var parsed = raw ? JSON.parse(raw) : [];
            if (Array.isArray(parsed)) {
                history = parsed.filter(function (m) {
                    return m && typeof m.text === 'string' && (m.role === 'user' || m.role === 'model');
                });
            }
        } catch (e) { history = []; }
    }

    function save() {
        try { sessionStorage.setItem(STORE_KEY, JSON.stringify(history.slice(-40))); } catch (e) { /* ignore */ }
    }

    function wasTeased() {
        try { return sessionStorage.getItem(TEASED_KEY) === '1'; } catch (e) { return true; }
    }

    function markTeased() {
        try { sessionStorage.setItem(TEASED_KEY, '1'); } catch (e) { /* ignore */ }
    }

    /* ---------- build the widget ---------- */
    var root = document.createElement('div');
    root.className = 'ritzy-root';
    root.innerHTML =
        '<div class="ritzy-teaser" hidden>' +
            '<button type="button" class="ritzy-teaser-text">Hi, I&rsquo;m Ritzy! Need any help?</button>' +
            '<button type="button" class="ritzy-teaser-close" aria-label="Dismiss message">&times;</button>' +
        '</div>' +
        '<section class="ritzy-window" role="dialog" aria-label="Chat with Ritzy" hidden>' +
            '<div class="ritzy-header">' +
                '<div class="ritzy-avatar" aria-hidden="true">R</div>' +
                '<div class="ritzy-title">' +
                    '<span class="ritzy-name">Ritzy</span>' +
                    '<span class="ritzy-status">Ritz Digital assistant</span>' +
                '</div>' +
                '<button type="button" class="ritzy-close" aria-label="Close chat">&times;</button>' +
            '</div>' +
            '<div class="ritzy-messages" aria-live="polite"></div>' +
            '<form class="ritzy-form" autocomplete="off">' +
                '<input class="ritzy-input" type="text" maxlength="' + MAX_LENGTH + '" placeholder="Type your question..." aria-label="Your message">' +
                '<button type="submit" class="ritzy-send" aria-label="Send message">' +
                    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg>' +
                '</button>' +
            '</form>' +
            '<p class="ritzy-note">Ritzy is an AI assistant. For quotes and project details, our team replies on WhatsApp.</p>' +
        '</section>' +
        '<button type="button" class="ritzy-launcher" aria-label="Chat with Ritzy" aria-expanded="false">' +
            '<svg class="ritzy-icon-chat" viewBox="0 0 64 64" fill="none" aria-hidden="true">' +
                '<line x1="32" y1="6" x2="32" y2="14" stroke="#E0F2FE" stroke-width="3" stroke-linecap="round"/>' +
                '<circle cx="32" cy="6" r="3.5" fill="#7DD3FC"/>' +
                '<rect x="15" y="14" width="34" height="26" rx="10" fill="#FFFFFF"/>' +
                '<circle cx="25" cy="27" r="3.4" fill="#1D4ED8"/>' +
                '<circle cx="39" cy="27" r="3.4" fill="#1D4ED8"/>' +
                '<path d="M26 34C28.5 36.5 35.5 36.5 38 34" stroke="#0284C7" stroke-width="2.6" stroke-linecap="round"/>' +
                '<rect x="21" y="42" width="22" height="14" rx="6" fill="#EFF6FF"/>' +
                '<g class="ritzy-robot-arm">' +
                    '<path d="M43 46L55 35" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>' +
                    '<circle cx="56.5" cy="33.5" r="3.5" fill="#BAE6FD"/>' +
                '</g>' +
                '<path d="M21 46L13 52" stroke="#DBEAFE" stroke-width="4.5" stroke-linecap="round"/>' +
            '</svg>' +
            '<svg class="ritzy-icon-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>' +
        '</button>';

    document.body.appendChild(root);

    var teaser = root.querySelector('.ritzy-teaser');
    var teaserText = root.querySelector('.ritzy-teaser-text');
    var teaserClose = root.querySelector('.ritzy-teaser-close');
    var win = root.querySelector('.ritzy-window');
    var closeBtn = root.querySelector('.ritzy-close');
    var messages = root.querySelector('.ritzy-messages');
    var form = root.querySelector('.ritzy-form');
    var input = root.querySelector('.ritzy-input');
    var sendBtn = root.querySelector('.ritzy-send');
    var launcher = root.querySelector('.ritzy-launcher');
    var typingEl = null;
    var chipsEl = null;

    /* ---------- helpers ---------- */
    // Escapes HTML first, then turns links, email, phone and **bold** into safe markup.
    function format(text) {
        var s = String(text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        s = s.replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
        s = s.replace(/([A-Za-z0-9._+-]+@[A-Za-z0-9-]+\.[A-Za-z0-9.-]*[A-Za-z0-9])/g, '<a href="mailto:$1">$1</a>');
        s = s.replace(/\+91[\s-]?73068[\s-]?61027/g, '<a href="tel:+917306861027">+91 73068 61027</a>');
        s = s.replace(/\bschedule\.html\b/g, '<a href="schedule.html">schedule.html</a>');
        return s.replace(/\n/g, '<br>');
    }

    function scrollDown() {
        messages.scrollTop = messages.scrollHeight;
    }

    function addMessage(role, text, isError) {
        var el = document.createElement('div');
        el.className = 'ritzy-msg ' + (role === 'user' ? 'ritzy-msg-user' : 'ritzy-msg-bot') + (isError ? ' ritzy-msg-error' : '');
        if (role === 'user') {
            el.textContent = text;
        } else {
            el.innerHTML = format(text);
        }
        messages.appendChild(el);
        scrollDown();
    }

    function showChips() {
        if (chipsEl) return;
        chipsEl = document.createElement('div');
        chipsEl.className = 'ritzy-chips';
        CHIPS.forEach(function (label) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'ritzy-chip';
            b.textContent = label;
            b.addEventListener('click', function () { send(label); });
            chipsEl.appendChild(b);
        });
        messages.appendChild(chipsEl);
        scrollDown();
    }

    function hideChips() {
        if (chipsEl && chipsEl.parentNode) chipsEl.parentNode.removeChild(chipsEl);
        chipsEl = null;
    }

    function showTyping() {
        typingEl = document.createElement('div');
        typingEl.className = 'ritzy-typing';
        typingEl.setAttribute('aria-label', 'Ritzy is typing');
        typingEl.innerHTML = '<span></span><span></span><span></span>';
        messages.appendChild(typingEl);
        scrollDown();
    }

    function hideTyping() {
        if (typingEl && typingEl.parentNode) typingEl.parentNode.removeChild(typingEl);
        typingEl = null;
    }

    function setBusy(value) {
        busy = value;
        sendBtn.disabled = value;
    }

    /* ---------- open / close ---------- */
    function isOpen() {
        return root.classList.contains('is-open');
    }

    function openChat() {
        root.classList.add('is-open');
        win.hidden = false;
        teaser.hidden = true;
        markTeased();
        launcher.setAttribute('aria-expanded', 'true');
        launcher.setAttribute('aria-label', 'Close chat');
        scrollDown();
        input.focus();
    }

    function closeChat() {
        root.classList.remove('is-open');
        win.hidden = true;
        launcher.setAttribute('aria-expanded', 'false');
        launcher.setAttribute('aria-label', 'Chat with Ritzy');
        launcher.focus();
    }

    /* ---------- sending ---------- */
    function send(text) {
        text = String(text || '').trim().slice(0, MAX_LENGTH);
        if (!text || busy) return;

        hideChips();
        addMessage('user', text);
        history.push({ role: 'user', text: text });
        save();
        input.value = '';
        setBusy(true);
        showTyping();

        fetch(ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ messages: history.slice(-MAX_SENT) })
        })
            .then(function (res) {
                return res.json().then(
                    function (data) { return { ok: res.ok, data: data }; },
                    function () { return { ok: false, data: null }; }
                );
            })
            .then(function (result) {
                hideTyping();
                if (result.ok && result.data && result.data.reply) {
                    addMessage('bot', result.data.reply);
                    history.push({ role: 'model', text: result.data.reply });
                    save();
                } else {
                    addMessage('bot', FALLBACK, true);
                }
            })
            .catch(function () {
                hideTyping();
                addMessage('bot', FALLBACK, true);
            })
            .then(function () {
                setBusy(false);
                if (isOpen()) input.focus();
            });
    }

    /* ---------- events ---------- */
    launcher.addEventListener('click', function () {
        if (isOpen()) { closeChat(); } else { openChat(); }
    });
    closeBtn.addEventListener('click', closeChat);
    teaserText.addEventListener('click', openChat);
    teaserClose.addEventListener('click', function () {
        teaser.hidden = true;
        markTeased();
    });
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        send(input.value);
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && isOpen()) closeChat();
    });

    /* ---------- start ---------- */
    load();
    if (history.length) {
        history.forEach(function (m) {
            addMessage(m.role === 'user' ? 'user' : 'bot', m.text);
        });
    } else {
        addMessage('bot', GREETING);
        showChips();
    }

    if (!wasTeased()) {
        setTimeout(function () {
            if (!isOpen() && !wasTeased()) teaser.hidden = false;
        }, 5000);
    }
})();
