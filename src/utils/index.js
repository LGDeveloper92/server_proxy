// This file contains utility functions for the proxy server project.

const logRequest = (req) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
};

const handleError = (error, res) => {
    console.error(error);
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Internal Server Error');
};

module.exports = {
    logRequest,
    handleError,
};