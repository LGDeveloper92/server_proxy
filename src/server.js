const http = require('http');
const net = require('net');
const { isBlocked } = require('./blocklist');
const PORT = process.env.PORT || 5999;
const MAX_RESPONSE_SIZE = 10 * 1024 * 1024; // 10MB
const REQUEST_TIMEOUT = 15000; // 15s

function log(msg) {
    console.log(`[${new Date().toISOString()}] ${msg}`);
}

function extractHostname(host) {
    return host ? host.split(':')[0] : '';
}

function getClientIp(req) {
    return req.socket.remoteAddress || '';
}

const requestHandler = (clientReq, clientRes) => {
    const host = extractHostname(clientReq.headers.host);
    const clientIp = getClientIp(clientReq);
    const targetUrl = `http://${host}${clientReq.url}`;

    // Log especial para TikTok
    if (host.includes('tiktok')) log(`[TIKTOK CHECK] ${host}`);

    // Log más explícito con la URL objetivo
    log(`[HTTP REQUEST] Target: ${targetUrl} | Host: ${host} | IP: ${clientIp} | UA: ${clientReq.headers['user-agent']}`);

    // Filtrado adicional por User-Agent (ejemplo)
    if ((clientReq.headers['user-agent'] || '').includes('curl')) {
        log(`[BLOCKED UA] ${clientReq.headers['user-agent']}`);
        clientRes.writeHead(403, { 'Content-Type': 'text/plain' });
        clientRes.end('Forbidden: User-Agent blocked.');
        return;
    }

    if (isBlocked(host)) {
        log(`[BLOCKED HTTP] ${host}`);
        clientRes.writeHead(403, { 'Content-Type': 'text/plain' });
        clientRes.end('Forbidden: Your request is blocked.');
        return;
    }

    // Copia y limpia cabeceras conflictivas
    const headers = { ...clientReq.headers };
    delete headers['proxy-connection'];
    delete headers['connection'];
    headers['x-forwarded-for'] = clientIp;
    headers['x-real-ip'] = clientIp;

    const options = {
        hostname: host,
        port: 80,
        path: clientReq.url,
        method: clientReq.method,
        headers,
        agent: false,
        timeout: REQUEST_TIMEOUT
    };

    const proxy = http.request(options, function (res) {
        const responseHeaders = { ...res.headers };
        delete responseHeaders['proxy-connection'];
        delete responseHeaders['connection'];
        clientRes.writeHead(res.statusCode, responseHeaders);

        // Detectar respuestas de vídeo por Content-Type o extensiones en la URL
        const contentType = (res.headers['content-type'] || '').toLowerCase();
        if (contentType.includes('video') || clientReq.url.endsWith('.m3u8') || clientReq.url.endsWith('.mp4') || clientReq.url.endsWith('.ts')) {
            log(`[VIDEO RESPONSE] ${targetUrl} | Content-Type: ${contentType} | Status: ${res.statusCode}`);
        }

        let transferred = 0;
        res.on('data', chunk => {
            transferred += chunk.length;
            if (transferred > MAX_RESPONSE_SIZE) {
                log(`[RESPONSE TOO LARGE] ${host}`);
                clientRes.writeHead(413, { 'Content-Type': 'text/plain' });
                clientRes.end('Response too large.');
                proxy.abort();
            }
        });
        res.pipe(clientRes, { end: true });
    });

    proxy.on('timeout', () => {
        log(`[TIMEOUT] ${host}`);
        clientRes.writeHead(504, { 'Content-Type': 'text/plain' });
        clientRes.end('Gateway Timeout');
        proxy.abort();
    });

    proxy.on('error', function (err) {
        log(`[HTTP ERROR] ${host}: ${err.message}`);
        clientRes.writeHead(500, { 'Content-Type': 'text/plain' });
        clientRes.end('Proxy error: ' + err.message);
    });

    clientReq.pipe(proxy, { end: true });
};

const server = http.createServer(requestHandler);

// Soporte para HTTPS (método CONNECT)
server.on('connect', (req, clientSocket, head) => {
    const [hostname, port] = req.url.split(':');
    const cleanHost = extractHostname(hostname);
    const clientIp = clientSocket.remoteAddress;

    if (cleanHost.includes('tiktok')) log(`[TIKTOK CONNECT CHECK] ${cleanHost}`);
    // CONNECT indica un túnel HTTPS. Aquí sólo podemos ver el host:port objetivo, no el path ni headers TLS.
    log(`[CONNECT] TUNNEL -> ${hostname}:${port} | IP: ${clientIp}`);

    if (isBlocked(cleanHost)) {
        log(`[BLOCKED CONNECT] ${cleanHost}`);
        clientSocket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        clientSocket.destroy();
        return;
    }

    const serverSocket = net.connect({ host: hostname, port: port || 443, family: net.isIP(hostname) }, () => {
        clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        if (head && head.length) serverSocket.write(head);
        serverSocket.pipe(clientSocket);
        clientSocket.pipe(serverSocket);
    });

    serverSocket.setTimeout(REQUEST_TIMEOUT, () => {
        log(`[CONNECT TIMEOUT] ${hostname}:${port}`);
        serverSocket.destroy();
        clientSocket.destroy();
    });

    const closeSockets = () => {
        if (!clientSocket.destroyed) clientSocket.destroy();
        if (!serverSocket.destroyed) serverSocket.destroy();
    };

    serverSocket.on('error', (err) => {
        log(`[CONNECT ERROR] ${hostname}:${port} - ${err.message}`);
        try { clientSocket.write('HTTP/1.1 500 Connection Error\r\n\r\n'); } catch {}
        closeSockets();
    });

    clientSocket.on('error', (err) => {
        log(`[CLIENT SOCKET ERROR] ${hostname}:${port} - ${err.message}`);
        closeSockets();
    });

    serverSocket.on('close', closeSockets);
    clientSocket.on('close', closeSockets);
});

const BIND_ADDR = process.env.BIND_ADDR || '0.0.0.0';
server.listen(PORT, BIND_ADDR, () => {
    log(`Proxy server is running on port ${PORT} (bound to ${BIND_ADDR})`);
});