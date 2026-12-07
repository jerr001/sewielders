const blogGrid = document.querySelector('#blog-grid, #latest-blog-posts');
if (blogGrid) {
  const emptyState = document.getElementById(blogGrid.id === 'latest-blog-posts' ? 'latest-blog-empty' : 'blog-empty-state');
  fetch('/api/content?resource=blog').then(response => response.ok ? response.json() : Promise.reject())
    .then(({ posts = [] }) => {
      if (!posts.length) { if (emptyState) emptyState.textContent = blogGrid.id === 'latest-blog-posts' ? 'No recent stories yet.' : 'No posts have been published yet. Please check back soon.'; return; }
      if (emptyState) emptyState.hidden = true;
      const visiblePosts = blogGrid.id === 'latest-blog-posts' ? posts.slice(0, 3) : posts;
      visiblePosts.forEach(post => {
      const card = document.createElement('article'); card.className = 'blog-card';
      if (post.imageUrl) { const image = document.createElement('img'); image.src = post.imageUrl; image.alt = post.title; image.loading = 'lazy'; card.append(image); }
      const body = document.createElement('div'); body.className = 'blog-card-body';
      const category = document.createElement('div'); category.className = 'blog-meta'; category.textContent = post.category || 'News';
      const title = document.createElement('h3'); title.textContent = post.title;
      const summary = document.createElement('p'); summary.textContent = post.excerpt || post.content.slice(0, 160);
      const link = document.createElement('a'); link.className = 'read-link'; link.href = `/post?slug=${encodeURIComponent(post.slug)}`; link.textContent = 'Read more';
      body.append(category, title, summary, link); card.append(body); blogGrid.append(card);
      });
    }).catch(() => { if (emptyState) emptyState.textContent = 'Blog posts are temporarily unavailable. Please try again later.'; });
}

const videoGrid = document.getElementById('published-videos');
if (videoGrid) {
  fetch('/api/content?resource=videos').then(response => response.ok ? response.json() : Promise.reject())
    .then(({ videos = [] }) => {
      if (!videos.length) { videoGrid.textContent = 'New videos will appear here.'; return; }
      videos.forEach(video => {
        const card = document.createElement('article'); card.className = 'gallery-card';
        const player = document.createElement('video'); player.src = video.url; player.controls = true; player.preload = 'metadata'; player.playsInline = true; player.setAttribute('aria-label', video.title);
        const meta = document.createElement('div'); meta.className = 'meta';
        const title = document.createElement('h3'); title.textContent = video.title;
        meta.append(title);
        if (video.caption) { const caption = document.createElement('p'); caption.textContent = video.caption; meta.append(caption); }
        card.append(player, meta); videoGrid.append(card);
      });
    }).catch(() => { videoGrid.textContent = 'Videos are temporarily unavailable.'; });
}

const dynamicPostPage = document.querySelector('[data-blog-post-page]');
const slug = new URLSearchParams(location.search).get('slug');
if (dynamicPostPage && slug) {
  const hero = document.querySelector('.page-hero');
  const existingLayout = document.querySelector('.blog-layout');
  if (existingLayout) { existingLayout.hidden = true; existingLayout.style.display = 'none'; }
  const contentSection = document.createElement('section'); contentSection.className = 'section blog-post-section';
  const container = document.createElement('div'); container.className = 'container blog-post-layout';
  const article = document.createElement('article'); article.className = 'article-content';
  const socialPanel = document.createElement('section'); socialPanel.className = 'social-panel'; socialPanel.setAttribute('aria-label', 'Post likes and comments');
  const actionBar = document.createElement('div'); actionBar.className = 'social-action-bar';
  const likeButton = document.createElement('button'); likeButton.type = 'button'; likeButton.className = 'social-like-button';
  const heart = document.createElement('span'); heart.className = 'social-heart'; heart.setAttribute('aria-hidden', 'true');
  const likeLabel = document.createElement('span'); likeLabel.textContent = 'Like'; likeButton.append(heart, likeLabel);
  const likeCount = document.createElement('span'); likeCount.className = 'social-like-count';
  actionBar.append(likeButton, likeCount);
  const commentsTitle = document.createElement('h2'); commentsTitle.className = 'social-comments-title'; commentsTitle.textContent = 'Comments';
  const commentsCount = document.createElement('span'); commentsCount.className = 'social-comments-count'; commentsTitle.append(commentsCount);
  const comments = document.createElement('div'); comments.className = 'social-comments'; comments.setAttribute('aria-live', 'polite');
  const form = document.createElement('form'); form.className = 'social-comment-form';
  const nameInput = document.createElement('input'); nameInput.name = 'name'; nameInput.maxLength = 80; nameInput.required = true; nameInput.placeholder = 'Your name'; nameInput.setAttribute('aria-label', 'Your name');
  const commentInput = document.createElement('textarea'); commentInput.name = 'comment'; commentInput.maxLength = 1500; commentInput.required = true; commentInput.placeholder = 'Write a comment...'; commentInput.setAttribute('aria-label', 'Write a comment');
  const hiddenLabel = document.createElement('label'); hiddenLabel.hidden = true; hiddenLabel.textContent = 'Website'; const hiddenInput = document.createElement('input'); hiddenInput.name = 'website'; hiddenInput.tabIndex = -1; hiddenInput.autocomplete = 'off'; hiddenLabel.append(hiddenInput);
  const submit = document.createElement('button'); submit.type = 'submit'; submit.className = 'social-submit'; submit.textContent = 'Comment';
  const status = document.createElement('p'); status.className = 'social-status'; status.setAttribute('role', 'status');
  form.append(nameInput, commentInput, hiddenLabel, submit, status);
  socialPanel.append(actionBar, commentsTitle, comments, form); container.append(article, socialPanel); contentSection.append(container);
  dynamicPostPage.after(contentSection);
  const safeSlug = encodeURIComponent(slug);
  function visitorId() {
    let id = localStorage.getItem('sewi-blog-visitor');
    if (!id) {
      id = crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('');
      localStorage.setItem('sewi-blog-visitor', id);
    }
    return id;
  }
  function renderComments(items) {
    comments.replaceChildren();
    commentsCount.textContent = ` (${items.length})`;
    if (!items.length) { comments.textContent = 'No comments yet. Share your thoughts.'; return; }
    items.forEach(item => {
      const entry = document.createElement('article'); entry.className = 'social-comment';
      const avatar = document.createElement('span'); avatar.className = 'social-avatar'; avatar.setAttribute('aria-hidden', 'true'); avatar.textContent = (item.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('') || '?').toUpperCase();
      const bubble = document.createElement('div'); bubble.className = 'social-comment-bubble';
      const name = document.createElement('strong'); name.className = 'social-comment-name'; name.textContent = item.name;
      const text = document.createElement('p'); text.textContent = item.comment;
      bubble.append(name, text); entry.append(avatar, bubble); comments.append(entry);
    });
  }
  async function loadEngagement() {
    const response = await fetch(`/api/content?resource=blog-engagement&slug=${safeSlug}`);
    if (!response.ok) throw new Error('Could not load comments.');
    const data = await response.json(); likeCount.textContent = `${data.likes} ${data.likes === 1 ? 'like' : 'likes'}`; renderComments(data.comments || []);
    const liked = JSON.parse(localStorage.getItem('sewi-liked-posts') || '[]').includes(slug);
    likeButton.disabled = liked; likeButton.classList.toggle('is-liked', liked); likeLabel.textContent = liked ? 'Liked' : 'Like';
  }
  likeButton.addEventListener('click', async () => {
    likeButton.disabled = true;
    try {
      const response = await fetch(`/api/content?resource=blog-engagement&slug=${safeSlug}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'like', visitorId: visitorId() }) });
      if (!response.ok) throw new Error('Could not like this post.');
      const data = await response.json(); likeCount.textContent = `${data.likes} ${data.likes === 1 ? 'like' : 'likes'}`; likeLabel.textContent = 'Liked'; likeButton.classList.add('is-liked');
      const liked = new Set(JSON.parse(localStorage.getItem('sewi-liked-posts') || '[]')); liked.add(slug); localStorage.setItem('sewi-liked-posts', JSON.stringify([...liked]));
    } catch (error) { likeButton.disabled = false; likeCount.textContent = error.message; }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault(); submit.disabled = true; status.textContent = 'Posting...';
    try {
      const response = await fetch(`/api/content?resource=blog-engagement&slug=${safeSlug}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'comment', ...Object.fromEntries(new FormData(form).entries()) }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Could not post your comment.');
      form.reset(); status.textContent = 'Your comment has been posted.'; await loadEngagement();
    } catch (error) { status.textContent = error.message; }
    finally { submit.disabled = false; }
  });
  fetch(`/api/content?resource=blog&slug=${safeSlug}`).then(response => response.ok ? response.json() : Promise.reject(new Error('This post could not be found.')))
    .then(({ post }) => {
      document.title = `${post.title} | SEWI CARE HOME`;
      hero.querySelector('h1').textContent = post.title;
      hero.querySelector('.breadcrumbs').textContent = `Home / Blog / ${post.title}`;
      const title = document.createElement('h1'); title.textContent = post.title; article.append(title);
      if (post.imageUrl) { const image = document.createElement('img'); image.src = post.imageUrl; image.alt = ''; article.append(image); }
      post.content.split(/\n\s*\n/).forEach(paragraph => { if (paragraph.trim()) { const p = document.createElement('p'); p.textContent = paragraph.trim(); article.append(p); } });
      loadEngagement().catch(() => { comments.textContent = 'Comments are temporarily unavailable.'; });
    }).catch(error => {
      hero.querySelector('h1').textContent = 'Post unavailable';
      article.textContent = error.message;
    });
}
