const { sendJson } = require('../lib/admin-gallery');

// Keep the site content endpoints in one Vercel function so the Hobby plan's
// serverless-function limit is not exceeded.
module.exports.config = { api: { bodyParser: false } };

const handlers = {
  blog: require('../lib/content-api/blog'),
  'admin-blog': require('../lib/content-api/admin-blog'),
  'blog-engagement': require('../lib/content-api/blog-engagement'),
  videos: require('../lib/content-api/videos'),
  'admin-videos': require('../lib/content-api/admin-videos'),
  'admin-video-upload': require('../lib/content-api/admin-video-upload'),
  'admin-blog-image-upload': require('../lib/content-api/admin-video-upload')
};

module.exports = async function handler(req, res) {
  const resource = typeof req.query?.resource === 'string' ? req.query.resource : '';
  const selected = handlers[resource];
  if (!selected) return sendJson(res, 404, { error: 'Content endpoint not found.' });
  return selected(req, res);
};
