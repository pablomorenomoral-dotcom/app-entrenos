// Dirección del servidor (Google Apps Script de Pablo).
window.EHNM_API = 'https://script.google.com/macros/s/AKfycbwZ--urEPNTRnE6KdoyHkSYKLWr_uJwoWD5cOWJOLxKCc0TGTjUIwRrF3jLulODOOyF/exec';
window.EHNM_VERSION = '3.1.0-p16';
window.EHNM_PRUEBAS = false;
window.EHNM_NS = '';
// Siempre por conexión segura (sin HTTPS el navegador bloquea la comprobación de la clave y el modo sin conexión).
if (location.protocol === 'http:' && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) location.replace('https:' + location.href.slice(5));
