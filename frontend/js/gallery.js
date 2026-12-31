const galleryGrid = document.querySelector('.gallery-grid');
const galleryCardTemplate = document.getElementById('uploaded-gallery-card');

if (galleryGrid && galleryCardTemplate) {
  fetch('/api/gallery')
    .then((response) => {
      if (!response.ok) throw new Error('Gallery images unavailable');
      return response.json();
    })
    .then(({ images }) => {
      galleryGrid.querySelectorAll('[data-gallery-starter]').forEach((card) => card.remove());
      (images || []).forEach((item) => {
        const card = galleryCardTemplate.content.cloneNode(true);
        const image = card.querySelector('img');
        image.src = item.url;
        image.alt = item.filename || 'Photo from a SEWI community activity';
        card.querySelector('h3').textContent = item.caption || item.filename || 'Community moment';
        galleryGrid.append(card);
      });
    })
    .catch(() => {});
}

const photoGrid = document.querySelector('.gallery-grid:not(#published-videos)');
const lightbox = document.getElementById('gallery-lightbox');
const lightboxImage = document.getElementById('gallery-lightbox-image');
const lightboxTitle = document.getElementById('gallery-lightbox-title');
const lightboxStage = document.getElementById('gallery-lightbox-stage');

if (photoGrid && lightbox && lightboxImage && lightboxStage) {
  let zoom = 1;
  let offsetX = 0;
  let offsetY = 0;
  let drag = null;
  let lastFocusedImage = null;
  let currentImageIndex = -1;

  function paintZoom() {
    lightboxImage.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${zoom})`;
    lightboxImage.classList.toggle('is-dragging', Boolean(drag));
  }

  function changeZoom(nextZoom) {
    zoom = Math.min(4, Math.max(1, nextZoom));
    if (zoom === 1) { offsetX = 0; offsetY = 0; }
    paintZoom();
  }

  function fitImageToStage() {
    if (!lightboxImage.naturalWidth || !lightboxImage.naturalHeight) return;
    const stageRect = lightboxStage.getBoundingClientRect();
    const availableWidth = Math.max(1, stageRect.width - 24);
    const availableHeight = Math.max(1, stageRect.height - 24);
    const fit = Math.min(availableWidth / lightboxImage.naturalWidth, availableHeight / lightboxImage.naturalHeight);
    lightboxImage.style.width = `${lightboxImage.naturalWidth * fit}px`;
    lightboxImage.style.height = `${lightboxImage.naturalHeight * fit}px`;
    paintZoom();
  }

  function showImageAt(index) {
    const images = Array.from(photoGrid.querySelectorAll('.gallery-card img'));
    if (!images.length) return;
    currentImageIndex = (index + images.length) % images.length;
    const image = images[currentImageIndex];
    lastFocusedImage = image;
    const card = image.closest('.gallery-card');
    drag = null;
    zoom = 1;
    offsetX = 0;
    offsetY = 0;
    lightboxImage.onload = fitImageToStage;
    lightboxImage.src = image.currentSrc || image.src;
    lightboxImage.alt = image.alt || card?.querySelector('h3')?.textContent || 'Expanded gallery photo';
    lightboxTitle.textContent = card?.querySelector('h3')?.textContent || image.alt || 'Gallery photo';
    paintZoom();
    requestAnimationFrame(fitImageToStage);
  }

  function openImage(image) {
    const images = Array.from(photoGrid.querySelectorAll('.gallery-card img'));
    showImageAt(images.indexOf(image));
    lightbox.showModal();
    document.getElementById('gallery-lightbox-close').focus();
  }

  function moveImage(direction) {
    if (!lightbox.open) return;
    showImageAt(currentImageIndex + direction);
  }

  function makeImageOpenable(image) {
    image.tabIndex = 0;
    image.setAttribute('role', 'button');
    const caption = image.closest('.gallery-card')?.querySelector('h3')?.textContent || image.alt || 'Gallery photo';
    image.setAttribute('aria-label', `Open image: ${caption}`);
  }

  photoGrid.querySelectorAll('.gallery-card img').forEach(makeImageOpenable);
  photoGrid.addEventListener('click', event => {
    const image = event.target.closest('.gallery-card img');
    if (image && photoGrid.contains(image)) openImage(image);
  });
  photoGrid.addEventListener('keydown', event => {
    if (event.target.matches('.gallery-card img') && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      openImage(event.target);
    }
  });

  document.getElementById('gallery-previous').addEventListener('click', () => moveImage(-1));
  document.getElementById('gallery-next').addEventListener('click', () => moveImage(1));
  document.getElementById('gallery-zoom-in').addEventListener('click', () => changeZoom(zoom + .5));
  document.getElementById('gallery-zoom-out').addEventListener('click', () => changeZoom(zoom - .5));
  document.getElementById('gallery-zoom-reset').addEventListener('click', () => changeZoom(1));
  document.getElementById('gallery-lightbox-close').addEventListener('click', () => lightbox.close());
  lightbox.addEventListener('close', () => {
    drag = null;
    lightboxImage.onload = null;
    lightboxImage.removeAttribute('src');
    lastFocusedImage?.focus();
  });
  lightbox.addEventListener('click', event => {
    if (event.target === lightbox) lightbox.close();
  });
  lightbox.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); moveImage(-1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); moveImage(1); }
  });
  lightboxStage.addEventListener('wheel', event => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    changeZoom(zoom + (event.deltaY < 0 ? .25 : -.25));
  }, { passive: false });
  lightboxImage.addEventListener('pointerdown', event => {
    if (zoom <= 1) return;
    drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, startX: offsetX, startY: offsetY };
    lightboxImage.setPointerCapture(event.pointerId);
    paintZoom();
  });
  lightboxImage.addEventListener('pointermove', event => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    offsetX = drag.startX + event.clientX - drag.x;
    offsetY = drag.startY + event.clientY - drag.y;
    paintZoom();
  });
  const endDrag = () => { drag = null; paintZoom(); };
  lightboxImage.addEventListener('pointerup', endDrag);
  lightboxImage.addEventListener('pointercancel', endDrag);
  lightbox.addEventListener('close', endDrag);
  window.addEventListener('resize', () => {
    if (lightbox.open && zoom === 1) fitImageToStage();
  });

  const galleryObserver = new MutationObserver(records => {
    records.forEach(record => record.addedNodes.forEach(node => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.matches?.('.gallery-card img')) makeImageOpenable(node);
      node.querySelectorAll?.('.gallery-card img').forEach(makeImageOpenable);
    }));
  });
  galleryObserver.observe(photoGrid, { childList: true, subtree: true });
}
