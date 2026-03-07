/**
 * ---------------------------------------------------------
 * FancyBoxLight
 * ---------------------------------------------------------
 */

class FancyBoxLite {
  constructor(selector, options={}) {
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
    this.items = Array.from(document.querySelectorAll(this.selector));
    if(!this.items.length) return;

    this.buildOverlay();
    this.bindItems();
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

    if(this.options.closeBtn){
      let close = document.createElement('button');
      close.className = 'fbl-close';
      close.innerHTML = '&times;';
      close.addEventListener('click', ()=>this.close());
      this.overlay.appendChild(close);
    }

    if(this.options.navBtn){
      let prev = document.createElement('button');
      prev.className = 'fbl-prev';
      prev.innerHTML = '&#10094;';
      prev.addEventListener('click', ()=>this.prev());
      let next = document.createElement('button');
      next.className = 'fbl-next';
      next.innerHTML = '&#10095;';
      next.addEventListener('click', ()=>this.next());
      this.overlay.appendChild(prev);
      this.overlay.appendChild(next);
    }

    document.body.appendChild(this.overlay);

    // Click on background close fbl
    this.overlay.addEventListener('click', e => {
      if(e.target === this.overlay) this.close();
    });

    // buttons
    document.addEventListener('keydown', e => {
      if(!this.overlay.classList.contains('active')) return;
      if(e.key==='ArrowRight') this.next();
      if(e.key==='ArrowLeft') this.prev();
      if(e.key==='Escape') this.close();
    });

    // Touch swipe
    let startX=0, endX=0;
    this.overlay.addEventListener('touchstart', e => { startX=e.touches[0].clientX; });
    this.overlay.addEventListener('touchmove', e => { endX=e.touches[0].clientX; });
    this.overlay.addEventListener('touchend', e => {
      if(startX-endX>50) this.next();
      if(endX-startX>50) this.prev();
    });

    this.overlay.addEventListener('wheel', e=>{
      if(!this.overlay.classList.contains('active')) return;
      e.preventDefault();
      if(e.deltaY>0) this.next();
      else if(e.deltaY<0) this.prev();
    }, {passive:false});
  }

  bindItems() {
    this.items.forEach((el, idx) => {
      el.addEventListener('click', e => {
        e.preventDefault();
        this.current = idx;
        this.show();
      });
    });
  }

  show() {
    document.body.style.overflow = 'hidden';

    let el = this.items[this.current];
    let url = el.getAttribute(this.options.attr);
    if(!url) return;

    this.content.innerHTML = '';
    let node;

    if(url.match(/\.(jpg|jpeg|png|gif|webp|svg)$/i)){
      node = document.createElement('img');
    } else if(url.includes('youtube.com') || url.includes('youtu.be')){
      let videoId = url.split('v=')[1] || url.split('/').pop();
      node = document.createElement('iframe');
      node.src = `https://www.youtube.com/embed/${videoId}?autoplay=1`;
      node.setAttribute('allow','autoplay; encrypted-media');
      node.setAttribute('allowfullscreen','true');
    } else if(url.match(/\.(mp4|webm|ogg)$/i)){
      node = document.createElement('video');
      node.src = url;
      node.controls = true;
      node.autoplay = true;
    } else {
      node = document.createElement('iframe');
      node.src = url;
      node.setAttribute('allowfullscreen','true');
    }

    // Aspect-ratio for img/video/svg
    if(node.tagName==='IMG' || node.tagName==='SVG' || node.tagName==='VIDEO'){
      node.style.width='auto';
      node.style.height='auto';
      node.style.maxWidth='100%';
      node.style.maxHeight='100%';
      node.style.objectFit='contain';
    }

    if(node.tagName==='IMG') node.src = url;

    this.content.appendChild(node);
    this.overlay.classList.add('active');
  }

  next() {
    if(this.items.length<2) return;
    this.current = (this.current+1)%this.items.length;
    if(!this.options.loop && this.current===0) this.current=this.items.length-1;
    this.show();
  }

  prev() {
    if(this.items.length<2) return;
    this.current = (this.current-1+this.items.length)%this.items.length;
    if(!this.options.loop && this.current===this.items.length-1) this.current=0;
    this.show();
  }

  close() {
    this.overlay.classList.remove('active');
    this.content.innerHTML='';
    document.body.style.overflow = '';
  }

  addElement(el){
    this.items.push(el);
    el.addEventListener('click', e=>{
      e.preventDefault();
      this.current = this.items.indexOf(el);
      this.show();
    });
  }

  refresh(){
    this.items.forEach(el=> el.removeEventListener('click', this._boundClick));
    this.init();
  }
}
