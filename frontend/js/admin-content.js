import { uploadPresigned } from 'https://esm.sh/@vercel/blob@2.8.2/client';

const blogForm = document.getElementById('blog-post-form');
const blogList = document.getElementById('blog-post-list');
const blogStatus = document.getElementById('blog-status');
const videoForm = document.getElementById('video-upload-form');
const videoList = document.getElementById('video-list');
const videoStatus = document.getElementById('video-status');

function showStatus(element, message, kind = '') {
  element.textContent = message;
  element.className = `content-status ${kind}`;
}
async function jsonRequest(url, options = {}) {
  const response = await fetch(url, { credentials: 'same-origin', ...options });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Something went wrong.');
  return result;
}

if (blogForm && blogList) {
  const formButtons = blogForm.querySelectorAll('button');
  const cancelEdit = document.getElementById('cancel-blog-edit');
  const imageField = blogForm.elements.coverImage;
  const imagePreview = document.getElementById('blog-image-preview');
  const removeImageButton = document.getElementById('remove-blog-image');
  const imageProgress = document.getElementById('blog-image-progress');
  let posts = [];
  let saving = false;
  let imagePreviewUrl = '';
  let removeExistingImage = false;
  function showBlogImage(source) {
    imagePreview.hidden = !source;
    removeImageButton.hidden = !source;
    if (source) imagePreview.src = source;
    else imagePreview.removeAttribute('src');
  }
  function clearBlogImage() {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    imagePreviewUrl = '';
    imageField.value = '';
    blogForm.elements.imageUrl.value = '';
    showBlogImage('');
  }
  imageField.addEventListener('change', () => {
    if (imageField.files[0]) removeExistingImage = false;
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    imagePreviewUrl = imageField.files[0] ? URL.createObjectURL(imageField.files[0]) : '';
    showBlogImage(imagePreviewUrl || blogForm.elements.imageUrl.value);
  });
  removeImageButton.addEventListener('click', () => { clearBlogImage(); removeExistingImage = true; });
  function resetBlogForm() {
    blogForm.reset();
    blogForm.elements.id.value = '';
    blogForm.elements.imageUrl.value = '';
    clearBlogImage();
    removeExistingImage = false;
    imageProgress.hidden = true;
    imageProgress.value = 0;
    cancelEdit.hidden = true;
    showStatus(blogStatus, '');
  }
  function renderPosts() {
    blogList.replaceChildren();
    if (!posts.length) { blogList.textContent = 'No posts yet. Write your first post above.'; return; }
    posts.forEach(post => {
      const row = document.createElement('div'); row.className = 'content-item';
      const copy = document.createElement('div'); copy.className = 'content-item-copy';
      const title = document.createElement('strong'); title.textContent = post.title;
      const meta = document.createElement('p'); meta.textContent = `${post.status === 'published' ? 'Published' : 'Draft'} · ${post.category || 'News'} · ${post.imageUrl ? 'Picture attached' : 'No picture'}`;
      if (post.imageUrl) {
        const image = document.createElement('img'); image.className = 'blog-post-thumb'; image.src = post.imageUrl; image.alt = `Picture for ${post.title}`; image.loading = 'lazy';
        image.addEventListener('error', () => image.remove(), { once: true });
        copy.append(image);
      }
      copy.append(title, meta);
      const actions = document.createElement('div'); actions.className = 'content-item-actions';
      const edit = document.createElement('button'); edit.className = 'primary-btn'; edit.type = 'button'; edit.textContent = 'Edit';
      edit.addEventListener('click', () => {
        for (const key of ['id', 'title', 'category', 'excerpt', 'content']) blogForm.elements[key].value = key === 'id' ? post._id : (post[key] || '');
        clearBlogImage();
        removeExistingImage = false;
        blogForm.elements.imageUrl.value = post.imageUrl || '';
        showBlogImage(post.imageUrl || '');
        cancelEdit.hidden = false; showStatus(blogStatus, `Editing: ${post.title}`); document.getElementById('blog-management').scrollIntoView({ behavior: 'smooth' });
      });
      actions.append(edit);
      if (post.status === 'published') {
        const view = document.createElement('a'); view.className = 'primary-btn'; view.href = `/post?slug=${encodeURIComponent(post.slug)}`; view.textContent = 'View'; actions.append(view);
      }
      const remove = document.createElement('button'); remove.className = 'delete-photo'; remove.type = 'button'; remove.textContent = 'Delete';
      remove.addEventListener('click', async () => {
        if (!window.confirm(`Delete “${post.title}”?`)) return;
        try { await jsonRequest(`/api/content?resource=admin-blog&id=${encodeURIComponent(post._id)}`, { method: 'DELETE' }); await loadPosts(); }
        catch (error) { showStatus(blogStatus, error.message, 'error'); }
      });
      actions.append(remove); row.append(copy, actions); blogList.append(row);
    });
  }
  async function loadPosts() {
    try {
      posts = (await jsonRequest('/api/content?resource=admin-blog')).posts || [];
      renderPosts();
      document.getElementById('blog-total-count').textContent = posts.length;
      document.getElementById('blog-published-count').textContent = posts.filter(post => post.status === 'published').length;
      document.getElementById('blog-draft-count').textContent = posts.filter(post => post.status !== 'published').length;
    }
    catch (error) { showStatus(blogStatus, error.message, 'error'); }
  }
  async function savePost(status) {
    if (saving) return;
    saving = true; formButtons.forEach(button => button.disabled = true);
    const body = Object.fromEntries(new FormData(blogForm).entries()); body.status = status;
    delete body.coverImage;
    showStatus(blogStatus, status === 'published' ? 'Publishing...' : 'Saving draft...');
    try {
      const imageFile = imageField.files[0];
      if (imageFile) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(imageFile.type) || imageFile.size > 8 * 1024 * 1024) throw new Error('Choose a JPG, PNG, or WebP image up to 8 MB.');
        imageProgress.hidden = false; imageProgress.value = 0;
        showStatus(blogStatus, 'Uploading blog picture...');
        const safeName = imageFile.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-100);
        const uploadedImage = await uploadPresigned(`blog-images/${Date.now()}-${safeName}`, imageFile, {
          access: 'public', contentType: imageFile.type,
          handleUploadUrl: '/api/content?resource=admin-blog-image-upload',
          clientPayload: JSON.stringify({ kind: 'blog-image' }),
          onUploadProgress: event => { imageProgress.value = event.percentage; showStatus(blogStatus, `Uploading blog picture... ${event.percentage}%`); }
        });
        if (!uploadedImage?.url) throw new Error('The image uploaded, but its link could not be saved. Please try again.');
        body.imageUrl = uploadedImage.url;
        blogForm.elements.imageUrl.value = uploadedImage.url;
        removeExistingImage = false;
        imageField.value = '';
        if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
        imagePreviewUrl = '';
        showBlogImage(uploadedImage.url);
      }
      body.imageUrl = blogForm.elements.imageUrl.value;
      body.clearImage = removeExistingImage;
      const result = await jsonRequest('/api/content?resource=admin-blog', { method: body.id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (result.post?.imageUrl !== body.imageUrl) throw new Error('The post was saved, but its picture was not. Please add the picture again and retry.');
      if (body.id) {
        imageField.value = '';
        if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
        imagePreviewUrl = '';
        blogForm.elements.imageUrl.value = result.post.imageUrl || '';
        showBlogImage(result.post.imageUrl || '');
        removeExistingImage = false;
      } else resetBlogForm();
      showStatus(blogStatus, `${status === 'published' ? 'Your post is published.' : 'Draft saved.'}${result.post.imageUrl ? ' Picture saved.' : ''}`, 'success'); await loadPosts();
    } catch (error) { showStatus(blogStatus, error.message, 'error'); }
    finally { saving = false; formButtons.forEach(button => button.disabled = false); }
  }
  blogForm.addEventListener('submit', event => { event.preventDefault(); savePost('published'); });
  document.getElementById('save-blog-draft').addEventListener('click', () => savePost('draft'));
  cancelEdit.addEventListener('click', resetBlogForm);
  loadPosts();
}

if (videoForm && videoList) {
  const fileField = videoForm.elements.video;
  const preview = document.getElementById('video-preview');
  const progress = document.getElementById('video-upload-progress');
  const button = document.getElementById('upload-video-button');
  let previewUrl = '';
  fileField.addEventListener('change', () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const file = fileField.files[0];
    preview.hidden = !file;
    if (file) { previewUrl = URL.createObjectURL(file); preview.src = previewUrl; }
  });
  async function loadVideos() {
    try {
      const { videos } = await jsonRequest('/api/content?resource=admin-videos'); videoList.replaceChildren();
      if (!videos.length) { videoList.textContent = 'No videos uploaded yet.'; return; }
      videos.forEach(video => {
        const row = document.createElement('div'); row.className = 'content-item';
        const copy = document.createElement('div'); copy.className = 'content-item-copy';
        const title = document.createElement('strong'); title.textContent = video.title;
        const caption = document.createElement('p'); caption.textContent = video.caption || '';
        const link = document.createElement('a'); link.href = video.url; link.target = '_blank'; link.rel = 'noopener'; link.textContent = 'Open video';
        copy.append(title, caption, link);
        const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'delete-photo'; remove.textContent = 'Delete';
        remove.addEventListener('click', async () => {
          if (!window.confirm(`Delete “${video.title}”?`)) return;
          try { await jsonRequest(`/api/content?resource=admin-videos&id=${encodeURIComponent(video.id)}`, { method: 'DELETE' }); await loadVideos(); }
          catch (error) { showStatus(videoStatus, error.message, 'error'); }
        });
        row.append(copy, remove); videoList.append(row);
      });
    } catch (error) { showStatus(videoStatus, error.message, 'error'); }
  }
  videoForm.addEventListener('submit', async event => {
    event.preventDefault();
    const file = fileField.files[0];
    const allowed = ['video/mp4', 'video/webm', 'video/quicktime'];
    if (!file || !allowed.includes(file.type) || file.size > 100 * 1024 * 1024) return showStatus(videoStatus, 'Choose an MP4, WebM, or MOV video up to 100 MB.', 'error');
    button.disabled = true; progress.hidden = false; progress.value = 0;
    showStatus(videoStatus, 'Uploading video… Keep this page open until it finishes.');
    try {
      const data = new FormData(videoForm);
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-100);
      await uploadPresigned(`videos/${Date.now()}-${safeName}`, file, {
        access: 'public', handleUploadUrl: '/api/content?resource=admin-video-upload', multipart: true,
        clientPayload: JSON.stringify({ title: data.get('title'), caption: data.get('caption') }),
        onUploadProgress: event => { progress.value = event.percentage; showStatus(videoStatus, `Uploading video… ${event.percentage}%`); }
      });
      videoForm.reset(); preview.hidden = true; preview.removeAttribute('src');
      if (previewUrl) URL.revokeObjectURL(previewUrl); previewUrl = '';
      progress.value = 100; showStatus(videoStatus, 'Video uploaded and published on the Gallery page.', 'success'); await loadVideos();
    } catch (error) { showStatus(videoStatus, error.message || 'Video upload failed.', 'error'); }
    finally { button.disabled = false; }
  });
  loadVideos();
}
