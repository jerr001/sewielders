const { blogCollection, sendJson } = require('../lib/admin-gallery');

function publicPost(post) {
  return { slug: post.slug, title: post.title, category: post.category, excerpt: post.excerpt, content: post.content, imageUrl: post.imageUrl || '', publishedAt: post.publishedAt, likes: post.likes || 0 };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' });
  try {
    const collection = await blogCollection();
    const slug = typeof req.query?.slug === 'string' ? req.query.slug : '';
    if (slug) {
      const post = await collection.findOne({ slug, status: 'published' });
      if (!post) return sendJson(res, 404, { error: 'Post not found' });
      res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
      return sendJson(res, 200, { post: publicPost(post) });
    }
    const posts = await collection.find({ status: 'published' }).sort({ publishedAt: -1 }).limit(100).toArray();
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
    return sendJson(res, 200, { posts: posts.map(publicPost) });
  } catch (error) {
    console.error('[blog] list failed:', error);
    return sendJson(res, 500, { error: 'Blog is temporarily unavailable.' });
  }
};
