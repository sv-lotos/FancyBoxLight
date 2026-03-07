How to use:

Add script and CSS to site:
```html
<link href="/path/to/fbl.css" rel="stylesheet" />
<script src="/path/to/fbl.js"></script>
```
All elements. that responce to query selector XXX will be grouped to gallery. By clicking on element, popup will open content from link, given by <b>attr</b> (<i>href</i> by default).

Example:
```html
<img src="someimage.jpg" data-href="otherimage.jpg" class="someclass" />
<img src="someimage2.jpg" data-href="otherimage2.jpg" class="someclass" />
<img src="someimage3.jpg" data-href="otherimage3.jpg" class="someclass" />
<img src="someimage4.jpg" data-href="otherimage4.jpg" class="someclass" />
<script>
let gallery = new FancyBoxLite('.someclass', {
  attr: 'data-href',
  overlayColor: 'rgba(0,0,0,0.8)',
  width: '80vw',
  height: '80vh',
  loop: true
});
</script>
```
In case of dynamically added elements, it can be added to gallery also by:
```html
//Dynamic add to gallery
let newEl = document.querySelector('#newLink');
gallery.addElement(newEl);
```

Enjoy!
