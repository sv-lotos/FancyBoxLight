/**
 * ---------------------------------------------------------
 * FancyBoxLight
 * ---------------------------------------------------------
 */

class FancyBoxLite {
  constructor(selector, options = {}) {
    this.selector = selector;

    this.options = Object.assign({
      attr: 'href',
      overlayColor: 'rgba(0,0,0,0.8)',
      width: '80vw',
      height: '80vh',
      loop: true,
      closeBtn: true,
      navBtn: true
    }, options);

    this.items = [];
    this.current = 0;
    this.overlay = null;
    this.content = null;

    this.init();
  }

  init() {
    this.updateItems();
    this.buildOverlay();
    this.bindDelegated();
  }

  updateItems() {
    this.items = Array.from(document.querySelectorAll(this.selector));
  }

  buildOverlay() {
    this.overlay = document.createElement('div');
    this.overlay.className = 'fbl-overlay';
    this.overlay.style.background = this.options.overlayColor;

    this.content = document.createElement('div');
    this.content.className = 'fbl-content';
    this.content.style.width = this.options.width;
    this.content.style.height = this.options.height;

    this.overlay.appendChild(this.content);

    if (this.options.closeBtn) {
      let close = document.createElement('button');
      close.className = 'fbl-close';
      close.innerHTML = '&times;';
      close.addEventListener('click', () => this.close());
      this.overlay.appendChild(close);
    }

    if (this.options.navBtn) {
      let prev = document.createElement('button');
      prev.className = 'fbl-prev';
      prev.innerHTML = '&#10094;';
      prev.addEventListener('click', () => this.prev());

      let next = document.createElement('button');
      next.className = 'fbl-next';
      next.innerHTML = '&#10095;';
      next.addEventListener('click', () => this.next());

      this.overlay.appendChild(prev);
      this.overlay.appendChild(next);
    }

    document.body.appendChild(this.overlay);

    // закрытие по фону
    this.overlay.addEventListener('click', e => {
      if (e.target === this.overlay) this.close();
    });

    // клавиатура
    document.addEventListener('keydown', e => {
      if (!this.overlay.classList.contains('active')) return;

      if (e.key === 'ArrowRight') this.next();
      if (e.key === 'ArrowLeft') this.prev();
      if (e.key === 'Escape') this.close();
    });

    // свайпы
    let startX = 0, endX = 0;

    this.overlay.addEventListener('touchstart', e => {
      startX = e.touches[0].clientX;
    });

    this.overlay.addEventListener('touchmove', e => {
      endX = e.touches[0].clientX;
    });

    this.overlay.addEventListener('touchend', () => {
      if (startX - endX > 50) this.next();
      if (endX - startX > 50) this.prev();
    });

    // колесо мыши
    this.overlay.addEventListener('wheel', e => {
      if (!this.overlay.classList.contains('active')) return;

      e.preventDefault();

      if (e.deltaY > 0) this.next();
      else if (e.deltaY < 0) this.prev();
    }, { passive: false });
  }

  bindDelegated() {
    // делегирование — работает и для динамических элементов
    document.addEventListener('click', e => {
      const el = e.target.closest(this.selector);
      if (!el) return;

      e.preventDefault();

      this.updateItems();

      this.current = this.items.indexOf(el);
      if (this.current === -1) return;

      this.show();
    });
  }

  show() {
    this.updateItems();

    let el = this.items[this.current];
    if (!el) return;

    let url = el.getAttribute(this.options.attr);
    if (!url) return;

    document.body.style.overflow = 'hidden';

    this.content.innerHTML = '';

    let node;

    if (url.match(/\.(jpg|jpeg|png|gif|webp|svg)$/i)) {
      node = document.createElement('img');
      node.src = url;
    }

    else if (url.includes('youtube.com') || url.includes('youtu.be')) {
      let videoId =
        url.split('v=')[1]?.split('&')[0] ||
        url.split('/').pop();

      node = document.createElement('iframe');
      node.src = `https://www.youtube.com/embed/${videoId}?autoplay=1`;
      node.setAttribute('allow', 'autoplay; encrypted-media');
      node.setAttribute('allowfullscreen', 'true');
    }

    else if (url.match(/\.(mp4|webm|ogg)$/i)) {
      node = document.createElement('video');
      node.src = url;
      node.controls = true;
      node.autoplay = true;
    }

    else {
      node = document.createElement('iframe');
      node.src = url;
      node.setAttribute('allowfullscreen', 'true');
    }

    if (node.tagName === 'IMG' || node.tagName === 'VIDEO' || node.tagName === 'SVG') {
      node.style.maxWidth = '100%';
      node.style.maxHeight = '100%';
      node.style.objectFit = 'contain';
    }

    this.content.appendChild(node);
    this.overlay.classList.add('active');
  }

  next() {
    this.updateItems();
    if (this.items.length < 2) return;

    this.current = (this.current + 1) % this.items.length;

    if (!this.options.loop && this.current === 0) {
      this.current = this.items.length - 1;
    }

    this.show();
  }

  prev() {
    this.updateItems();
    if (this.items.length < 2) return;

    this.current = (this.current - 1 + this.items.length) % this.items.length;

    if (!this.options.loop && this.current === this.items.length - 1) {
      this.current = 0;
    }

    this.show();
  }

  close() {
    this.overlay.classList.remove('active');
    this.content.innerHTML = '';
    document.body.style.overflow = '';
  }
}
