const { del } = require('@vercel/blob');
const { videoCollection, isAuthorized, sameOrigin, sendJson } = require('../lib/admin-gallery');

module.exports = async function handler(req, res) {
  if (!isAuthorized(req)) return sendJson(res, 401, { error: 'Please sign in again.' });
  if (!sameOrigin(req)) return sendJson(res, 403, { error: 'Request origin not allowed.' });
  try {
    const collection = await videoCollection();
    if (req.method === 'GET') {
      const videos = await collection.find({}).sort({ createdAt: -1 }).limit(100).toArray();
      return sendJson(res, 200, { videos: videos.map(v => ({ id: String(v._id), url: v.url, title: v.title, caption: v.caption, createdAt: v.createdAt })) });
    }
    if (req.method === 'DELETE') {
      const id = typeof req.query?.id === 'string' ? req.query.id : '';
      const { ObjectId } = require('mongodb');
      if (!ObjectId.isValid(id)) return sendJson(res, 400, { error: 'Invalid video.' });
      const item = await collection.findOne({ _id: new ObjectId(id) });
      if (!item) return sendJson(res, 404, { error: 'Video not found.' });
      await del(item.url);
      await collection.deleteOne({ _id: item._id });
      return sendJson(res, 200, { ok: true });
    }
    res.setHeader('Allow', 'GET, DELETE');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (error) {
    console.error('[admin-videos] request failed:', error);
    return sendJson(res, 500, { error: 'Could not manage videos.' });
  }
};
