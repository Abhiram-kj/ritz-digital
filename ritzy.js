/* Ritzy Rule-Based / Guided FAQ Widget — Ritz Digital
   Instant local replies (no Gemini API / no quota errors).
   Add to any page:
     <link rel="stylesheet" href="ritzy.css">      (inside <head>)
     <script src="ritzy.js" defer></script>         (before </body>)
*/
(function () {
    'use strict';

    if (window.__ritzyLoaded) return;
    window.__ritzyLoaded = true;

    var STORE_KEY = 'ritzy_guided_v1';
    var MAX_LENGTH = 500;

    var POPUP_TEXT = 'Hi, I am Ritsy. How can I help you?';

    var CONTACT_BLOCK =
        '<strong>Connect with Ritz Digital</strong>\n' +
        'WhatsApp & Call: +91 73068 61027\n' +
        'Email: ritzdigitalpta@gmail.com\n' +
        'Book a 30-min call: schedule.html\n' +
        'Instagram: @ritzdigital2022 | Behance: rajeev_graphic';

    var GREETING =
        "Hi, I'm <strong>Ritsy</strong> from Ritz Digital! You can tap a question below or type your name (e.g., <em>My name is Abhiram</em>).";

    var FAQ_ITEMS = [
        {
            id: 'services',
            label: 'Services we offer',
            keywords: ['service', 'services', 'offer', 'what do you do', 'seo', 'web', 'design', 'branding', 'reel', 'video', 'social'],
            answer:
                'We offer <strong>SEO</strong> (Local & Technical), <strong>Website Design & Development</strong>, <strong>Graphics Design</strong>, <strong>Social Media Management</strong>, <strong>Reel & Video Creation</strong>, <strong>Branding & Printing</strong> (packaging/labels), and <strong>Strategy Calls</strong> (schedule.html).'
        },
        {
            id: 'audit',
            label: 'Free audit & pricing',
            keywords: ['audit', 'free audit', 'price', 'pricing', 'cost', 'quote', 'budget', 'rate'],
            answer:
                'We do not list fixed prices because every project is tailored. Request a <strong>free audit or custom quote</strong> on WhatsApp (+91 73068 61027) or via email at ritzdigitalpta@gmail.com.'
        },
        {
            id: 'book_call',
            label: 'Book a strategy call',
            keywords: ['call', 'book', 'meeting', 'schedule', 'consultation', 'slot', 'appointment'],
            answer:
                'You can book a <strong>30-minute strategy call</strong> at schedule.html or call/WhatsApp +91 73068 61027.'
        },
        {
            id: 'locations',
            label: 'Locations & hours',
            keywords: ['location', 'where', 'dubai', 'kerala', 'canada', 'hours', 'timing', 'time', 'open'],
            answer:
                'Active since 2022 across <strong>Kerala & Dubai</strong>, serving clients worldwide including Canada. Hours: <strong>Mon–Sat, 9:30 AM – 6:30 PM</strong> (WhatsApp accepts messages 24/7).'
        },
        {
            id: 'portfolio',
            label: 'Clients & portfolio',
            keywords: ['client', 'clients', 'portfolio', 'work', 'projects'],
            answer:
                'Selected clients & projects include <strong>STJ Construction, ASR Building Supplies, Red Otter Plumbing, Oscar Curtains, Healthcare Project, Idukki Gold, MotoVolt, Anglo, Volta, and Alnaji Soap</strong>.'
        },
        {
            id: 'connect',
            label: 'Connect with us',
            keywords: ['contact', 'connect', 'talk', 'agent', 'human', 'owner', 'whatsapp', 'email', 'phone', 'number', 'none of the above'],
            answer: CONTACT_BLOCK
        }
    ];

    var state = {
        name: '',
        messages: [] // { role: 'user' | 'bot', text: string, showOptions?: boolean }
    };

    var teaserDismissed = false;
    var hoverTimer = null;

    /* ---------- storage ---------- */
    function load() {
        try {
            var raw = sessionStorage.getItem(STORE_KEY);
            if (!raw) return;
            var parsed = JSON.parse(raw);
            if (parsed && typeof parsed.name === 'string') state.name = parsed.name;
            if (parsed && Array.isArray(parsed.messages)) {
                state.messages = parsed.messages.slice(-40);
            }
        } catch (e) { /* ignore */ }
    }

    function save() {
        try {
            sessionStorage.setItem(STORE_KEY, JSON.stringify({
                name: state.name,
                messages: state.messages.slice(-40)
            }));
        } catch (e) { /* ignore */ }
    }

    /* ---------- build widget ---------- */
    var root = document.createElement('div');
    root.className = 'ritzy-root';
    root.innerHTML =
        '<div class="ritzy-teaser" hidden>' +
            '<button type="button" class="ritzy-teaser-text">' + POPUP_TEXT + '</button>' +
            '<button type="button" class="ritzy-teaser-close" aria-label="Dismiss message">&times;</button>' +
        '</div>' +
        '<section class="ritzy-window" role="dialog" aria-label="Chat with Ritsy" hidden>' +
            '<div class="ritzy-header">' +
                '<div class="ritzy-avatar" aria-hidden="true">R</div>' +
                '<div class="ritzy-title">' +
                    '<span class="ritzy-name">Ritsy</span>' +
                    '<span class="ritzy-status">Ritz Digital Quick Guide</span>' +
                '</div>' +
                '<button type="button" class="ritzy-close" aria-label="Close chat">&times;</button>' +
            '</div>' +
            '<div class="ritzy-messages" aria-live="polite"></div>' +
            '<form class="ritzy-form" autocomplete="off">' +
                '<input class="ritzy-input" type="text" maxlength="' + MAX_LENGTH + '" placeholder="Type your name or question..." aria-label="Your message">' +
                '<button type="submit" class="ritzy-send" aria-label="Send message">' +
                    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg>' +
                '</button>' +
            '</form>' +
            '<p class="ritzy-note">Scroll up anytime to read earlier messages. Tap <strong>Connect with us</strong> for WhatsApp &amp; email.</p>' +
        '</section>' +
        '<button type="button" class="ritzy-launcher" aria-label="Chat with Ritsy" aria-expanded="false">' +
            '<svg class="ritzy-icon-chat" viewBox="0 0 64 64" fill="none" aria-hidden="true">' +
                '<rect x="5" y="25" width="6" height="14" rx="3" fill="#7DD3FC"/>' +
                '<rect x="53" y="25" width="6" height="14" rx="3" fill="#7DD3FC"/>' +
                '<path d="M18 19C18 11 46 11 46 19" stroke="#E0F2FE" stroke-width="3" stroke-linecap="round"/>' +
                '<rect x="13" y="18" width="38" height="27" rx="13" fill="#FFFFFF"/>' +
                '<rect x="19" y="24" width="26" height="15" rx="7.5" fill="#0F172A"/>' +
                '<circle cx="26.5" cy="31.5" r="3.2" fill="#38BDF8"/>' +
                '<circle cx="37.5" cy="31.5" r="3.2" fill="#38BDF8"/>' +
                '<circle cx="27.6" cy="30.3" r="1.1" fill="#FFFFFF"/>' +
                '<circle cx="38.6" cy="30.3" r="1.1" fill="#FFFFFF"/>' +
                '<path d="M29 36.2C30.8 37.8 33.2 37.8 35 36.2" stroke="#7DD3FC" stroke-width="2" stroke-linecap="round"/>' +
                '<rect x="21" y="47" width="22" height="11" rx="5.5" fill="#EFF6FF"/>' +
                '<g class="ritzy-robot-arm">' +
                    '<path d="M43 51L56 41" stroke="#FFFFFF" stroke-width="4.8" stroke-linecap="round"/>' +
                    '<circle cx="57.5" cy="39.5" r="3.2" fill="#7DD3FC"/>' +
                '</g>' +
            '</svg>' +
            '<svg class="ritzy-icon-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>' +
        '</button>';

    document.body.appendChild(root);

    var teaser = root.querySelector('.ritzy-teaser');
    var teaserText = root.querySelector('.ritzy-teaser-text');
    var teaserClose = root.querySelector('.ritzy-teaser-close');
    var win = root.querySelector('.ritzy-window');
    var closeBtn = root.querySelector('.ritzy-close');
    var messagesEl = root.querySelector('.ritzy-messages');
    var form = root.querySelector('.ritzy-form');
    var input = root.querySelector('.ritzy-input');
    var launcher = root.querySelector('.ritzy-launcher');

    /* ---------- popup visibility ---------- */
    function showTeaser() {
        if (isOpen() || teaserDismissed) return;
        clearTimeout(hoverTimer);
        teaser.hidden = false;
        requestAnimationFrame(function () {
            teaser.classList.add('is-visible');
        });
    }

    function hideTeaser(delay) {
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(function () {
            teaser.classList.remove('is-visible');
            setTimeout(function () {
                if (!teaser.classList.contains('is-visible')) {
                    teaser.hidden = true;
                }
            }, 200);
        }, delay || 0);
    }

    /* ---------- formatting ---------- */
    function formatSafe(text) {
        var s = String(text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        s = s.replace(/&lt;(\/?)(strong|em)&gt;/g, '<$1$2>');
        s = s.replace(/([A-Za-z0-9._+-]+@[A-Za-z0-9-]+\.[A-Za-z0-9.-]*[A-Za-z0-9])/g, '<a href="mailto:$1">$1</a>');
        s = s.replace(/\+91[\s-]?73068[\s-]?61027/g, '<a href="https://wa.me/917306861027" target="_blank" rel="noopener noreferrer">+91 73068 61027</a>');
        s = s.replace(/\bschedule\.html\b/g, '<a href="schedule.html">schedule.html</a>');
        return s.replace(/\n/g, '<br>');
    }

    function scrollDown() {
        requestAnimationFrame(function () {
            messagesEl.scrollTop = messagesEl.scrollHeight;
        });
    }

    function appendChips() {
        var wrap = document.createElement('div');
        wrap.className = 'ritzy-chips';
        FAQ_ITEMS.forEach(function (item) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ritzy-chip';
            btn.textContent = item.label;
            btn.addEventListener('click', function () {
                handleOptionClick(item);
            });
            wrap.appendChild(btn);
        });
        messagesEl.appendChild(wrap);
        scrollDown();
    }

    function appendMessage(role, text, showOptions) {
        var el = document.createElement('div');
        el.className = 'ritzy-msg ' + (role === 'user' ? 'ritzy-msg-user' : 'ritzy-msg-bot');
        if (role === 'user') {
            el.textContent = text;
        } else {
            el.innerHTML = formatSafe(text);
        }
        messagesEl.appendChild(el);
        if (role === 'bot' && showOptions) {
            appendChips();
        }
        scrollDown();
    }

    function pushBot(text, showOptions) {
        state.messages.push({ role: 'bot', text: text, showOptions: !!showOptions });
        save();
        appendMessage('bot', text, !!showOptions);
    }

    function pushUser(text) {
        state.messages.push({ role: 'user', text: text });
        save();
        appendMessage('user', text, false);
    }

    /* ---------- name & intent matching ---------- */
    function extractName(text) {
        var m =
            text.match(/(?:my name is|i am|i'm|im|this is)\s+([a-zA-Z][a-zA-Z\s.'-]{0,35})/i) ||
            text.match(/(?:എന്റെ പേര്|എന്റെ പേരു|പേര്)\s+([^\s,.;!?]+(?:\s+[^\s,.;!?]+)?)/i);
        if (!m) return '';
        var raw = m[1].trim().replace(/\s+(?:ആണ്|anu|aanu)$/i, '').trim();
        if (!raw) return '';
        return raw.split(/\s+/).slice(0, 3).map(function (part) {
            return part.charAt(0).toUpperCase() + part.slice(1);
        }).join(' ');
    }

    function findFaqMatch(lower) {
        for (var i = 0; i < FAQ_ITEMS.length; i++) {
            var item = FAQ_ITEMS[i];
            for (var j = 0; j < item.keywords.length; j++) {
                if (lower.indexOf(item.keywords[j]) !== -1) {
                    return item;
                }
            }
        }
        return null;
    }

    function handleOptionClick(item) {
        pushUser(item.label);
        var prefix = state.name ? '<strong>' + state.name + '</strong>, ' : '';
        pushBot(prefix + item.answer, true);
    }

    function handleFreeText(rawText) {
        var text = String(rawText || '').trim().slice(0, MAX_LENGTH);
        if (!text) return;

        pushUser(text);
        input.value = '';

        var detectedName = extractName(text);
        if (detectedName) {
            state.name = detectedName;
            save();
            pushBot(
                'Hello <strong>' + state.name + '</strong>! How may I help you today? Please choose an option below:',
                true
            );
            return;
        }

        var lower = text.toLowerCase();
        if (/^(hi|hello|hey|namaskaram|ഹായ്|ഹലോ)\b/.test(lower)) {
            var greetPrefix = state.name ? 'Hello <strong>' + state.name + '</strong>! ' : 'Hello! ';
            pushBot(greetPrefix + 'What would you like to know?', true);
            return;
        }

        var matched = findFaqMatch(lower);
        if (matched) {
            var prefix = state.name ? '<strong>' + state.name + '</strong>, ' : '';
            pushBot(prefix + matched.answer, true);
            return;
        }

        var fallbackPrefix = state.name ? '<strong>' + state.name + '</strong>, ' : '';
        pushBot(
            fallbackPrefix +
            "I didn't find that in our quick guide. Please connect with our team directly:\n\n" +
            CONTACT_BLOCK,
            true
        );
    }

    /* ---------- open / close ---------- */
    function isOpen() {
        return root.classList.contains('is-open');
    }

    function openChat() {
        root.classList.add('is-open');
        win.hidden = false;
        teaser.classList.remove('is-visible');
        teaser.hidden = true;
        launcher.setAttribute('aria-expanded', 'true');
        launcher.setAttribute('aria-label', 'Close chat');
        scrollDown();
        input.focus();
    }

    function closeChat() {
        root.classList.remove('is-open');
        win.hidden = true;
        launcher.setAttribute('aria-expanded', 'false');
        launcher.setAttribute('aria-label', 'Chat with Ritsy');
        launcher.focus();
    }

    /* ---------- events ---------- */
    launcher.addEventListener('click', function () {
        if (isOpen()) { closeChat(); } else { openChat(); }
    });
    launcher.addEventListener('mouseenter', showTeaser);
    launcher.addEventListener('focus', showTeaser);
    launcher.addEventListener('mouseleave', function () { hideTeaser(250); });
    teaser.addEventListener('mouseenter', function () { clearTimeout(hoverTimer); });
    teaser.addEventListener('mouseleave', function () { hideTeaser(250); });

    closeBtn.addEventListener('click', closeChat);
    teaserText.addEventListener('click', openChat);
    teaserClose.addEventListener('click', function (e) {
        e.stopPropagation();
        teaserDismissed = true;
        hideTeaser(0);
    });
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        handleFreeText(input.value);
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && isOpen()) closeChat();
    });

    /* ---------- start ---------- */
    load();
    if (state.messages.length) {
        state.messages.forEach(function (m) {
            appendMessage(m.role, m.text, !!m.showOptions);
        });
    } else {
        pushBot(GREETING, true);
    }

    // Show popup on website load (and again on hover)
    setTimeout(showTeaser, 1200);
})();
