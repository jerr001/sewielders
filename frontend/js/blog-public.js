const blogGrid = document.querySelector('.blog-grid');
if (blogGrid) {
  fetch('/api/content?resource=blog').then(response => response.ok ? response.json() : Promise.reject())
    .then(({ posts = [] }) => posts.forEach(post => {
      const card = document.createElement('article'); card.className = 'blog-card';
      if (post.imageUrl) { const image = document.createElement('img'); image.src = post.imageUrl; image.alt = ''; image.loading = 'lazy'; card.append(image); }
      const body = document.createElement('div'); body.className = 'blog-card-body';
      const category = document.createElement('div'); category.className = 'blog-meta'; category.textContent = post.category || 'News';
      const title = document.createElement('h3'); title.textContent = post.title;
      const summary = document.createElement('p'); summary.textContent = post.excerpt || post.content.slice(0, 160);
      const link = document.createElement('a'); link.className = 'read-link'; link.href = `/post?slug=${encodeURIComponent(post.slug)}`; link.textContent = 'Read more';
      body.append(category, title, summary, link); card.append(body); blogGrid.prepend(card);
    })).catch(() => {});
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
  const contentSection = document.createElement('section'); contentSection.className = 'section';
  const container = document.createElement('div'); container.className = 'container blog-layout';
  const article = document.createElement('article'); article.className = 'article-content';
  const aside = document.createElement('aside');
  const engagement = document.createElement('div'); engagement.className = 'sidebar-box';
  const likeButton = document.createElement('button'); likeButton.type = 'button'; likeButton.className = 'primary-btn'; likeButton.textContent = 'Like';
  const likeCount = document.createElement('p');
  const commentsTitle = document.createElement('h2'); commentsTitle.textContent = 'Comments';
  const comments = document.createElement('div'); comments.setAttribute('aria-live', 'polite');
  const form = document.createElement('form'); form.className = 'settings-form';
  const nameLabel = document.createElement('label'); nameLabel.textContent = 'Your name'; const nameInput = document.createElement('input'); nameInput.name = 'name'; nameInput.maxLength = 80; nameInput.required = true; nameLabel.append(nameInput);
  const commentLabel = document.createElement('label'); commentLabel.textContent = 'Your comment'; const commentInput = document.createElement('textarea'); commentInput.name = 'comment'; commentInput.maxLength = 1500; commentInput.required = true; commentLabel.append(commentInput);
  const hiddenLabel = document.createElement('label'); hiddenLabel.hidden = true; hiddenLabel.textContent = 'Website'; const hiddenInput = document.createElement('input'); hiddenInput.name = 'website'; hiddenInput.tabIndex = -1; hiddenInput.autocomplete = 'off'; hiddenLabel.append(hiddenInput);
  const submit = document.createElement('button'); submit.type = 'submit'; submit.className = 'primary-btn'; submit.textContent = 'Post comment';
  const status = document.createElement('p'); status.setAttribute('role', 'status');
  form.append(nameLabel, commentLabel, hiddenLabel, submit, status);
  engagement.append(likeButton, likeCount, commentsTitle, comments, form); aside.append(engagement); container.append(article, aside); contentSection.append(container);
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
    if (!items.length) { comments.textContent = 'No comments yet. Share your thoughts.'; return; }
    items.forEach(item => {
      const entry = document.createElement('div'); entry.className = 'comment-entry';
      const name = document.createElement('strong'); name.textContent = item.name;
      const text = document.createElement('p'); text.textContent = item.comment;
      entry.append(name, text); comments.append(entry);
    });
  }
  async function loadEngagement() {
    const response = await fetch(`/api/content?resource=blog-engagement&slug=${safeSlug}`);
    if (!response.ok) throw new Error('Could not load comments.');
    const data = await response.json(); likeCount.textContent = `${data.likes} ${data.likes === 1 ? 'like' : 'likes'}`; renderComments(data.comments || []);
    const liked = JSON.parse(localStorage.getItem('sewi-liked-posts') || '[]').includes(slug);
    likeButton.disabled = liked; likeButton.textContent = liked ? 'Liked' : 'Like this post';
  }
  likeButton.addEventListener('click', async () => {
    likeButton.disabled = true;
    try {
      const response = await fetch(`/api/content?resource=blog-engagement&slug=${safeSlug}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'like', visitorId: visitorId() }) });
      if (!response.ok) throw new Error('Could not like this post.');
      const data = await response.json(); likeCount.textContent = `${data.likes} ${data.likes === 1 ? 'like' : 'likes'}`; likeButton.textContent = 'Liked';
      const liked = new Set(JSON.parse(localStorage.getItem('sewi-liked-posts') || '[]')); liked.add(slug); localStorage.setItem('sewi-liked-posts', JSON.stringify([...liked]));
    } catch (error) { likeButton.disabled = false; likeCount.textContent = error.message; }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault(); submit.disabled = true; status.textContent = 'Posting…';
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
