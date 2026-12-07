const { blogCollection, sameOrigin, sendJson } = require('../admin-gallery');

module.exports.config = { api: { bodyParser: false } };

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', chunk => { raw += chunk; if (Buffer.byteLength(raw) > 4000) reject(Object.assign(new Error('Request too large'), { status: 413 })); });
    req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch (_) { reject(Object.assign(new Error('Invalid JSON'), { status: 400 })); } });
    req.on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  if (!sameOrigin(req)) return sendJson(res, 403, { error: 'Request origin not allowed.' });
  const slug = typeof req.query?.slug === 'string' ? req.query.slug.slice(0, 80) : '';
  if (!slug) return sendJson(res, 400, { error: 'Post not found.' });
  try {
    const posts = await blogCollection();
    const post = await posts.findOne({ slug, status: 'published' }, { projection: { _id: 1 } });
    if (!post) return sendJson(res, 404, { error: 'Post not found.' });
    const db = posts.db;
    const likes = db.collection('blog_likes');
    const comments = db.collection('blog_comments');
    if (req.method === 'GET') {
      const list = await comments.find({ slug, status: 'published' }).sort({ createdAt: -1 }).limit(100).toArray();
      const likesCount = await likes.countDocuments({ slug });
      const visitorId = typeof req.query?.visitorId === 'string' && /^[a-f0-9-]{32,36}$/i.test(req.query.visitorId) ? req.query.visitorId : '';
      const viewerLiked = visitorId ? Boolean(await likes.findOne({ slug, visitorId }, { projection: { _id: 1 } })) : false;
      return sendJson(res, 200, { likes: likesCount, liked: viewerLiked, comments: list.map(c => ({ name: c.name, comment: c.comment, createdAt: c.createdAt })) });
    }
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return sendJson(res, 405, { error: 'Method not allowed.' }); }
    const body = await readBody(req);
    if (body.action === 'like' || body.action === 'unlike') {
      const visitorId = typeof body.visitorId === 'string' && /^[a-f0-9-]{32,36}$/i.test(body.visitorId) ? body.visitorId : '';
      if (!visitorId) return sendJson(res, 400, { error: 'Refresh the page and try again.' });
      await likes.createIndex({ slug: 1, visitorId: 1 }, { unique: true });
      if (body.action === 'like') {
        try {
          await likes.updateOne({ slug, visitorId }, { $setOnInsert: { slug, visitorId, createdAt: new Date() } }, { upsert: true });
        } catch (error) {
          if (error.code !== 11000) throw error;
        }
      } else {
        await likes.deleteOne({ slug, visitorId });
      }
      const likesCount = await likes.countDocuments({ slug });
      await posts.updateOne({ _id: post._id }, { $set: { likes: likesCount } });
      return sendJson(res, 200, { likes: likesCount, liked: body.action === 'like' });
    }
    if (body.action === 'comment') {
      const name = typeof body.name === 'string' ? body.name.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 80) : '';
      const comment = typeof body.comment === 'string' ? body.comment.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, 1500) : '';
      if (!name || !comment) return sendJson(res, 400, { error: 'Enter your name and comment.' });
      if (body.website) return sendJson(res, 200, { ok: true });
      await comments.insertOne({ slug, name, comment, status: 'published', createdAt: new Date() });
      return sendJson(res, 201, { ok: true });
    }
    return sendJson(res, 400, { error: 'Choose like, unlike, or comment.' });
  } catch (error) {
    console.error('[blog-engagement] request failed:', error);
    return sendJson(res, error.status || 500, { error: error.status ? error.message : 'Could not load comments and likes.' });
  }
};
