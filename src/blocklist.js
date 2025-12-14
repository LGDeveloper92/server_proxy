const allowlist = [
    // Apple
    'captive.apple.com',

    // Google
    'google.com',
    '.google.com',
    'gstatic.com',
    '.gstatic.com',
    'googleapis.com',
    '.googleapis.com',
    'googleusercontent.com',
    '.googleusercontent.com',
    'ggpht.com',
    '.ggpht.com',
    'youtube.com',
    '.youtube.com',
    'ytimg.com',
    '.ytimg.com',
    'withgoogle.com',
    '.withgoogle.com',

    // Telegram
    'telegram.org',
    '.telegram.org',
    't.me',
    '.t.me',
    'telegram.me',
    '.telegram.me',
    'telegra.ph',
    '.telegra.ph',
    'cdn-telegram.org',
    '.cdn-telegram.org',

    // TikTok
    'tiktok.com',
    '.tiktok.com',
    'tiktokcdn.com',
    '.tiktokcdn.com',
    'muscdn.com',
    '.muscdn.com',
    'musical.ly',
    '.musical.ly',
    'byteoversea.com',
    '.byteoversea.com',
    'byteimg.com',
    '.byteimg.com',

    // Facebook
    'facebook.com',
    '.facebook.com',
    'fbcdn.net',
    '.fbcdn.net',
    'messenger.com',
    '.messenger.com',
    'instagram.com',
    '.instagram.com',
    'cdninstagram.com',
    '.cdninstagram.com',
    'whatsapp.com',
    '.whatsapp.com',
    'whatsapp.net',
    '.whatsapp.net',
    'fbsbx.com',
    '.fbsbx.com'
];

const blocklist = [
    '.apple.com',   // Bloquea todo Apple (excepto allowlist)
    '.icloud.com'   // Bloquea todo iCloud (excepto allowlist)
];

const isBlocked = (hostname = '') => {
    // Permitir explícitamente los dominios en allowlist
    if (allowlist.some(allowed => hostname === allowed || hostname.endsWith('.' + allowed.replace(/^\./, '')))) {
        console.log(`[ALLOW] ${hostname}`);
        return false;
    }
    // Bloquear dominios en blocklist
    if (blocklist.some(blocked =>
        hostname === blocked.replace(/^\./, '') || hostname.endsWith(blocked)
    )) {
        console.log(`[BLOCK] ${hostname}`);
        return true;
    }
    console.log(`[PASS] ${hostname}`);
    return false;
};

module.exports = {
    blocklist,
    isBlocked
};