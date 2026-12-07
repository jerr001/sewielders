const { ObjectId } = require('mongodb');
const { blogCollection, isAuthorized, sameOrigin, sendJson } = require('../admin-gallery');

module.exports.config = { api: { bodyParser: false } };

function clean(value, max) { return typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max) : ''; }
function slugify(value) { return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80); }
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', chunk => { raw += chunk; if (Buffer.byteLength(raw) > 60000) reject(Object.assign(new Error('Request too large'), { status: 413 })); });
    req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch (_) { reject(Object.assign(new Error('Invalid JSON'), { status: 400 })); } });
    req.on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  if (!isAuthorized(req)) return sendJson(res, 401, { error: 'Please sign in again.' });
  if (!sameOrigin(req)) return sendJson(res, 403, { error: 'Request origin not allowed.' });
  try {
    const collection = await blogCollection();
    if (req.method === 'GET') {
      const posts = await collection.find({}).sort({ updatedAt: -1 }).limit(200).toArray();
      return sendJson(res, 200, { posts: posts.map(p => ({ ...p, _id: String(p._id) })) });
    }
    if (req.method === 'POST' || req.method === 'PUT') {
      const body = await readBody(req);
      const title = clean(body.title, 140);
      const excerpt = clean(body.excerpt, 400);
      const content = clean(body.content, 30000);
      const category = clean(body.category, 50) || 'News';
      const status = body.status === 'published' ? 'published' : 'draft';
      if (!title || !content) return sendJson(res, 400, { error: 'Enter a title and the blog post.' });
      const now = new Date();
      const id = body.id && ObjectId.isValid(body.id) ? new ObjectId(body.id) : null;
      const existing = id ? await collection.findOne({ _id: id }) : null;
      if (id && !existing) return sendJson(res, 404, { error: 'Post not found.' });
      const slug = existing?.slug || slugify(title);
      if (!slug) return sendJson(res, 400, { error: 'Choose a title with letters or numbers.' });
      const conflict = await collection.findOne({ slug, ...(id ? { _id: { $ne: id } } : {}) });
      if (conflict) return sendJson(res, 409, { error: 'A post with a similar title already exists. Change the title slightly.' });
      const submittedImageUrl = clean(body.imageUrl, 1000);
      const imageUrl = submittedImageUrl || (body.clearImage === true ? '' : (existing?.imageUrl || ''));
      const post = { title, slug, excerpt, content, category, imageUrl, status, updatedAt: now, publishedAt: status === 'published' ? (existing?.publishedAt || now) : null };
      if (id) {
        const result = await collection.updateOne({ _id: id }, { $set: post });
        if (!result.matchedCount) return sendJson(res, 404, { error: 'Post not found.' });
        return sendJson(res, 200, { post: { ...post, _id: String(id) } });
      }
      post.createdAt = now;
      post.likes = 0;
      const result = await collection.insertOne(post);
      return sendJson(res, 201, { post: { ...post, _id: String(result.insertedId) } });
    }
    if (req.method === 'DELETE') {
      const id = typeof req.query?.id === 'string' ? req.query.id : '';
      if (!ObjectId.isValid(id)) return sendJson(res, 400, { error: 'Invalid post.' });
      const result = await collection.deleteOne({ _id: new ObjectId(id) });
      if (!result.deletedCount) return sendJson(res, 404, { error: 'Post not found.' });
      return sendJson(res, 200, { ok: true });
    }
    res.setHeader('Allow', 'GET, POST, PUT, DELETE');
    return sendJson(res, 405, { error: 'Method not allowed' });
  } catch (error) {
    console.error('[admin-blog] request failed:', error);
    return sendJson(res, error.status || 500, { error: error.status ? error.message : 'Could not save the blog post.' });
  }
};
