const { videoCollection, sendJson } = require('../lib/admin-gallery');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed.' });
  try {
    const videos = await videoCollection();
    const items = await videos.find({}).sort({ createdAt: -1 }).limit(50).toArray();
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
    return sendJson(res, 200, { videos: items.map(({ url, title, caption, createdAt }) => ({ url, title, caption, createdAt })) });
  } catch (error) {
    console.error('[videos] list failed:', error);
    return sendJson(res, 500, { error: 'Videos are temporarily unavailable.' });
  }
};
