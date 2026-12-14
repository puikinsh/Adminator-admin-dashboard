const { extname } = require('node:path');

function isDocumentRequest(req, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  if (/^\/(?:api|assets)(?:\/|$)/i.test(pathname)) return false;
  const extension = extname(pathname).toLowerCase();
  if (extension && extension !== '.html' && extension !== '.htm') return false;
  const destination = req.headers['sec-fetch-dest'];
  if (destination) return ['document', 'frame', 'iframe'].includes(destination);
  const accept = req.headers.accept || '*/*';
  return /(?:text\/html|application\/xhtml\+xml|\*\/\*)/i.test(accept);
}

function rootErrorLinks(html) {
  // A fallback is served at the failed URL. Keep empty retry links relative to
  // that URL while resolving the built template’s files from the preview root.
  return html.replace(/(\s(?:href|src)=["'])(?!["'/#?]|[a-z][a-z\d.+-]*:)/gi, '$1/');
}

module.exports = { isDocumentRequest, rootErrorLinks };
