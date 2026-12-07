const { issueSignedToken } = require('@vercel/blob');
const { handleUploadPresigned } = require('@vercel/blob/client');
const { videoCollection, isAuthorized, sameOrigin, sendJson } = require('../admin-gallery');

module.exports.config = { api: { bodyParser: false } };

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', chunk => { raw += chunk; if (Buffer.byteLength(raw) > 12000) reject(Object.assign(new Error('Request too large'), { status: 413 })); });
    req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch (_) { reject(Object.assign(new Error('Invalid JSON'), { status: 400 })); } });
    req.on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return sendJson(res, 405, { error: 'Method not allowed.' }); }
  try {
    const body = await readBody(req);
    const completion = body.type === 'blob.upload-completed';
    if (!completion && (!isAuthorized(req) || !sameOrigin(req))) return sendJson(res, 401, { error: 'Your admin session has ended. Sign in again.' });
    const result = await handleUploadPresigned({
      request: req,
      body,
      webhookPublicKey: process.env.BLOB_WEBHOOK_PUBLIC_KEY,
      getSignedToken: async (pathname, clientPayload) => {
        const data = JSON.parse(clientPayload || '{}');
        const title = typeof data.title === 'string' ? data.title.trim().slice(0, 140) : '';
        const caption = typeof data.caption === 'string' ? data.caption.trim().slice(0, 300) : '';
        if (!title) throw new Error('A video title is required.');
        if (!/\.(mp4|webm|mov)$/i.test(pathname)) throw new Error('Choose an MP4, WebM or MOV video.');
        const token = await issueSignedToken({
          pathname,
          operations: ['put'],
          allowedContentTypes: ['video/mp4', 'video/webm', 'video/quicktime'],
          maximumSizeInBytes: 104857600
        });
        const host = request.headers['x-forwarded-host'] || request.headers.host;
        const protocol = request.headers['x-forwarded-proto'] || 'https';
        return { token, urlOptions: { access: 'public', tokenPayload: JSON.stringify({ title, caption }), callbackUrl: `${protocol}://${host}/api/content?resource=admin-video-upload` } };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const data = JSON.parse(tokenPayload || '{}');
        await (await videoCollection()).insertOne({ url: blob.url, pathname: blob.pathname, contentType: blob.contentType, title: data.title, caption: data.caption || '', createdAt: new Date() });
      }
    });
    return sendJson(res, 200, result);
  } catch (error) {
    console.error('[admin-video-upload] request failed:', error);
    return sendJson(res, error.status || 400, { error: error.status ? error.message : 'Video upload could not be started. Check that the Blob store is linked to this Vercel project.' });
  }
};
