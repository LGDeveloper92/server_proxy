const http = require('http');
const net = require('net');
const { isBlocked } = require('./blocklist');
const PORT = process.env.PORT || 5999;

// Extrae el hostname sin puerto
function extractHostname(host) {
    return host ? host.split(':')[0] : '';
}

const requestHandler = (clientReq, clientRes) => {
    const host = extractHostname(clientReq.headers.host);

    if (isBlocked(host)) {
        clientRes.writeHead(403, { 'Content-Type': 'text/plain' });
        clientRes.end('Forbidden: Your request is blocked.');
        return;
    }

    const options = {
        hostname: host,
        port: 80,
        path: clientReq.url,
        method: clientReq.method,
        headers: clientReq.headers
    };

    const proxy = http.request(options, function (res) {
        clientRes.writeHead(res.statusCode, res.headers);
        res.pipe(clientRes, { end: true });
    });

    proxy.on('error', function (err) {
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

    if (isBlocked(cleanHost)) {
        clientSocket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        clientSocket.destroy();
        return;
    }

    const serverSocket = net.connect(port || 443, hostname, () => {
        clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        serverSocket.write(head);
        serverSocket.pipe(clientSocket);
        clientSocket.pipe(serverSocket);
    });

    serverSocket.on('error', () => {
        clientSocket.write('HTTP/1.1 500 Connection Error\r\n\r\n');
        clientSocket.destroy();
    });

    clientSocket.on('error', () => {
        serverSocket.destroy();
    });
});

server.listen(PORT, () => {
    console.log(`Proxy server is running on port ${PORT}`);
});