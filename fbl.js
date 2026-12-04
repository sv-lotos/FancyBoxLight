/*! https://github.com/sv-lotos/FancyBoxLight/ */
var FancyBoxLite = (function()
{
	var activeInstance = null;
	var captureListenerAdded = false;
	var bubbleListenerAdded = false;

	class FancyBoxLite
	{
		constructor(selector, options)
		{
			this.selector = selector;
			this.options = Object.assign({
				attr: "href",
				overlayColor: "rgba(0,0,0,0.8)",
				width: "80vw",
				height: "80vh",
				loop: true,
				closeBtn: true,
				navBtn: true,
				capture: false,
				maxZoom: 4,
				wheelZoom: true,
				touchZoom: true,
				doubleClickZoom: true,
				ariaLabel: "Image viewer"
			}, options || {});

			this.capture = !!this.options.capture;
			this.items = [];
			this.current = 0;
			this.isOpen = false;
			this.overlay = null;
			this.content = null;
			this.img = null;
			this.vid = null;
			this.ifr = null;
			this.closeButton_ = null;
			this.prevButton_ = null;
			this.nextButton_ = null;

			this.destroyed_ = false;
			this.currentType_ = null;
			this.currentResourceSrc_ = null;
			this.pageState_ = null;
			this.scrollY = 0;
			this.wheelTimeout = null;
			this.lastFocusedElement_ = null;
			this.touchState_ = null;
			this.mouseState_ = null;
			this.lastWheelNavigation_ = 0;
			this.lastTouchMove_ = 0;
			this.lastTouchMoved_ = false;
			this.imageZoom_ = 1;
			this.imagePanX_ = 0;
			this.imagePanY_ = 0;
			this.imageBaseWidth_ = 0;
			this.imageBaseHeight_ = 0;
			this.preloadCache_ = Object.create(null);
			this.preloadOrder_ = [];

			this.onKeyDown_ = this.onKeyDown_.bind(this);
			this.onResize_ = this.onResize_.bind(this);
			this.onOverlayClick_ = this.onOverlayClick_.bind(this);
			this.onWheel_ = this.onWheel_.bind(this);
			this.onTouchStart_ = this.onTouchStart_.bind(this);
			this.onTouchMove_ = this.onTouchMove_.bind(this);
			this.onTouchEnd_ = this.onTouchEnd_.bind(this);
			this.onTouchCancel_ = this.onTouchCancel_.bind(this);
			this.onMouseDown_ = this.onMouseDown_.bind(this);
			this.onMouseMove_ = this.onMouseMove_.bind(this);
			this.onMouseUp_ = this.onMouseUp_.bind(this);
			this.onImageLoad_ = this.onImageLoad_.bind(this);
			this.onImageError_ = this.onImageError_.bind(this);
			this.onDoubleClick_ = this.onDoubleClick_.bind(this);
			this.onDocumentReady_ = this.onDocumentReady_.bind(this);
			this.waitingForBody_ = false;

			FancyBoxLite.instances.push(this);
			FancyBoxLite.initGlobal_();
			this.init();
		}

		static globalCapture_(event)
		{
			FancyBoxLite.dispatchGlobalClick_(event, true);
		}

		static globalBubble_(event)
		{
			FancyBoxLite.dispatchGlobalClick_(event, false);
		}

		static dispatchGlobalClick_(event, captureMode)
		{
			if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
			{
				return;
			}

			var target = event.target;

			if (target && target.nodeType !== 1)
			{
				target = target.parentElement;
			}

			if (!target)
			{
				return;
			}

			var instances = FancyBoxLite.instances;

			for (var i = 0; i < instances.length; i++)
			{
				var instance = instances[i];

				if (instance.destroyed_ || instance.capture !== captureMode)
				{
					continue;
				}

				var item = instance.closest_(target, instance.selector);

				if (!item)
				{
					continue;
				}

				var resource = instance.getResourceInfo_(item);

				if (!resource)
				{
					continue;
				}

				event.preventDefault();
				event.stopImmediatePropagation();

				instance.openFromElement_(item, resource);
				return;
			}
		}

		static initGlobal_()
		{
			if (!captureListenerAdded)
			{
				document.addEventListener("click", FancyBoxLite.globalCapture_, true);
				captureListenerAdded = true;
			}

			if (!bubbleListenerAdded)
			{
				document.addEventListener("click", FancyBoxLite.globalBubble_, false);
				bubbleListenerAdded = true;
			}
		}

		static removeGlobal_()
		{
			if (captureListenerAdded)
			{
				document.removeEventListener("click", FancyBoxLite.globalCapture_, true);
				captureListenerAdded = false;
			}

			if (bubbleListenerAdded)
			{
				document.removeEventListener("click", FancyBoxLite.globalBubble_, false);
				bubbleListenerAdded = false;
			}
		}

		init()
		{
			if (this.overlay || this.destroyed_)
			{
				return this;
			}

			this.upd();

			if (!document.body)
			{
				if (!this.waitingForBody_)
				{
					document.addEventListener("DOMContentLoaded", this.onDocumentReady_, false);
					this.waitingForBody_ = true;
				}

				return this;
			}

			this.bld();
			return this;
		}

		onDocumentReady_()
		{
			this.waitingForBody_ = false;
			document.removeEventListener("DOMContentLoaded", this.onDocumentReady_, false);

			if (!this.destroyed_)
			{
				this.init();
			}
		}

		upd()
		{
			this.items = Array.prototype.slice.call(document.querySelectorAll(this.selector));
			return this.items;
		}

		bld()
		{
			var doc = document;
			var body = doc.body;

			if (this.overlay || !body)
			{
				return this;
			}

			var options = this.options;
			var css = window.CSS;

			var overlay = this.overlay = doc.createElement("div");
			var overlayStyle = overlay.style;
			overlay.className = "fbl-overlay";
			overlayStyle.background = options.overlayColor;
			overlay.setAttribute("role", "dialog");
			overlay.setAttribute("aria-modal", "true");
			overlay.setAttribute("aria-label", options.ariaLabel);
			overlay.setAttribute("aria-hidden", "true");
			overlay.setAttribute("tabindex", "-1");

			var content = this.content = doc.createElement("div");
			var contentStyle = content.style;
			content.className = "fbl-content";
			contentStyle.width = options.width;
			contentStyle.height = options.height;
			contentStyle.maxWidth = "100vw";
			contentStyle.maxHeight = "100vh";
			contentStyle.boxSizing = "border-box";
			contentStyle.overflow = "hidden";
			contentStyle.display = "flex";
			contentStyle.alignItems = "center";
			contentStyle.justifyContent = "center";
			contentStyle.touchAction = "none";

			if (css && typeof css.supports === "function" && css.supports("height", "100dvh"))
			{
				contentStyle.maxHeight = "100dvh";
			}

			var image = this.img = doc.createElement("img");
			var imageStyle = image.style;
			imageStyle.display = "none";
			imageStyle.maxWidth = "none";
			imageStyle.maxHeight = "none";
			imageStyle.objectFit = "contain";
			imageStyle.transformOrigin = "center center";
			imageStyle.userSelect = "none";
			imageStyle.webkitUserSelect = "none";
			imageStyle.webkitUserDrag = "none";
			imageStyle.touchAction = "none";
			image.draggable = false;
			image.addEventListener("load", this.onImageLoad_, false);
			image.addEventListener("error", this.onImageError_, false);
			image.addEventListener("dblclick", this.onDoubleClick_, false);
			content.appendChild(image);

			var video = this.vid = doc.createElement("video");
			var videoStyle = video.style;
			video.controls = true;
			video.autoplay = true;
			video.preload = "metadata";
			video.playsInline = true;
			video.setAttribute("playsinline", "");
			video.setAttribute("webkit-playsinline", "");
			videoStyle.display = "none";
			content.appendChild(video);

			var iframe = this.ifr = doc.createElement("iframe");
			var iframeStyle = iframe.style;
			iframe.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture");
			iframe.setAttribute("allowfullscreen", "true");
			iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
			iframe.setAttribute("title", "Embedded content");
			iframeStyle.display = "none";
			content.appendChild(iframe);

			overlay.appendChild(content);

			if (options.closeBtn)
			{
				var closeButton = this.closeButton_ = doc.createElement("button");
				closeButton.type = "button";
				closeButton.className = "fbl-close";
				closeButton.setAttribute("aria-label", "Close");
				closeButton.textContent = "×";
				closeButton.addEventListener("click", () => this.close_(true), false);
				overlay.appendChild(closeButton);
			}

			if (options.navBtn)
			{
				var prevButton = this.prevButton_ = doc.createElement("button");
				prevButton.type = "button";
				prevButton.className = "fbl-prev";
				prevButton.setAttribute("aria-label", "Previous");
				prevButton.textContent = "❮";
				prevButton.addEventListener("click", () => this.prev(), false);

				var nextButton = this.nextButton_ = doc.createElement("button");
				nextButton.type = "button";
				nextButton.className = "fbl-next";
				nextButton.setAttribute("aria-label", "Next");
				nextButton.textContent = "❯";
				nextButton.addEventListener("click", () => this.next(), false);

				overlay.appendChild(prevButton);
				overlay.appendChild(nextButton);
			}

			overlay.addEventListener("click", this.onOverlayClick_, false);
			overlay.addEventListener("wheel", this.onWheel_, false);
			overlay.addEventListener("touchstart", this.onTouchStart_, false);
			overlay.addEventListener("touchmove", this.onTouchMove_, false);
			overlay.addEventListener("touchend", this.onTouchEnd_, false);
			overlay.addEventListener("touchcancel", this.onTouchCancel_, false);
			content.addEventListener("mousedown", this.onMouseDown_, false);

			body.appendChild(overlay);
			this.updateNavigationButtons_();
			return this;
		}

		closest_(element, selector)
		{
			if (!element || !selector)
			{
				return null;
			}

			if (typeof element.closest === "function")
			{
				try
				{
					return element.closest(selector);
				}
				catch (error)
				{
					return null;
				}
			}

			var node = element;

			while (node && node !== document)
			{
				if (node.nodeType === 1 && this.matches_(node, selector))
				{
					return node;
				}

				node = node.parentElement;
			}

			return null;
		}

		matches_(element, selector)
		{
			var method = element.matches || element.msMatchesSelector || element.webkitMatchesSelector;
			return method ? method.call(element, selector) : false;
		}

		getResourceInfo_(element)
		{
			if (!element)
			{
				return null;
			}

			var locationObject = window.location;
			var baseURI = document.baseURI || locationObject.href;
			var rawUrl = element.getAttribute(this.options.attr);

			if (!rawUrl)
			{
				return null;
			}

			rawUrl = rawUrl.replace(/^\s+|\s+$/g, "");

			if (!rawUrl)
			{
				return null;
			}

			// Resource descriptor keys are private and intentionally use the mangling suffix.
			if (/^data:/i.test(rawUrl))
			{
				if (/^data:image\/[a-z0-9.+-]+(?:;[^,]*)?,/i.test(rawUrl))
				{
					return {
						type_: "image",
						src_: rawUrl,
						preload_: false
					};
				}

				if (/^data:application\/pdf(?:;[^,]*)?,/i.test(rawUrl))
				{
					return { type_: "iframe", src_: rawUrl, preload_: false };
				}

				return null;
			}

			var url;

			try
			{
				url = new URL(rawUrl, baseURI);
			}
			catch (error)
			{
				return null;
			}

			var protocol = url.protocol.toLowerCase();

			if (protocol !== "http:" && protocol !== "https:" && protocol !== "blob:")
			{
				return null;
			}

			if (protocol === "blob:")
			{
				var currentOrigin = locationObject.origin || (locationObject.protocol + "//" + locationObject.host);

				if (url.origin !== currentOrigin)
				{
					return null;
				}

				var declaredType = (element.getAttribute("data-type") || element.getAttribute("type") || "").toLowerCase();

				if (declaredType.indexOf("video/") === 0)
				{
					return { type_: "video", src_: url.href, preload_: false };
				}

				if (declaredType.indexOf("image/") === 0)
				{
					return { type_: "image", src_: url.href, preload_: false };
				}

				return { type_: "iframe", src_: url.href, preload_: false };
			}

			var youtubeId = this.getYouTubeId_(url);

			if (youtubeId)
			{
				return {
					type_: "iframe",
					src_: "https://www.youtube-nocookie.com/embed/" + youtubeId + "?autoplay=1",
					preload_: false
				};
			}

			var path = url.pathname || "";

			try
			{
				path = decodeURIComponent(path);
			}
			catch (error)
			{
				// Keep the original pathname when it contains malformed escapes.
			}

			if (/\.(?:jpg|jpeg|png|gif|webp|svg|avif|bmp)$/i.test(path))
			{
				return { type_: "image", src_: url.href, preload_: true };
			}

			if (/\.(?:mp4|webm|ogg)$/i.test(path))
			{
				return { type_: "video", src_: url.href, preload_: false };
			}

			return { type_: "iframe", src_: url.href, preload_: false };
		}

		ytid(value)
		{
			try
			{
				return this.getYouTubeId_(new URL(value, document.baseURI || window.location.href));
			}
			catch (error)
			{
				return null;
			}
		}

		getYouTubeId_(url)
		{
			var host = url.hostname.toLowerCase();
			var isShortDomain = host === "youtu.be" || host === "www.youtu.be";
			var isYouTubeDomain = host === "youtube.com" || host.slice(-12) === ".youtube.com";
			var noCookieSuffix = ".youtube-nocookie.com";
			var isNoCookieDomain = host === "youtube-nocookie.com" || host.slice(-noCookieSuffix.length) === noCookieSuffix;

			if (!isShortDomain && !isYouTubeDomain && !isNoCookieDomain)
			{
				return null;
			}

			var id = "";

			if (isShortDomain)
			{
				id = url.pathname.replace(/^\//, "").split("/")[0];
			}
			else if (url.pathname === "/watch")
			{
				if (url.searchParams && typeof url.searchParams.get === "function")
				{
					id = url.searchParams.get("v") || "";
				}
				else
				{
					var match = url.search.match(/[?&]v=([^&]+)/);
					if (match)
					{
						try
						{
							id = decodeURIComponent(match[1]);
						}
						catch (error)
						{
							id = match[1];
						}
					}
				}
			}
			else
			{
				var pathMatch = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/);
				id = pathMatch ? pathMatch[1] : "";
			}

			return /^[a-z0-9_-]{6,20}$/i.test(id) ? id : null;
		}

		openFromElement_(element, resource)
		{
			if (this.destroyed_)
			{
				return false;
			}

			this.upd();

			var index = this.items.indexOf(element);

			if (index === -1)
			{
				return false;
			}

			if (!resource)
			{
				return false;
			}

			this.current = index;
			this.activate_(element);
			this.displayResource_(resource, element);
			return true;
		}

		activate_(returnFocusElement)
		{
			var overlay = this.overlay;

			if (this.isOpen)
			{
				return;
			}

			var previousFocus = null;

			if (activeInstance && activeInstance !== this)
			{
				previousFocus = activeInstance.lastFocusedElement_;
				activeInstance.close_(false);
			}

			this.lastFocusedElement_ = returnFocusElement || previousFocus || document.activeElement;
			this.lockPageScroll_();
			this.isOpen = true;
			activeInstance = this;

			overlay.classList.add("active");
			overlay.setAttribute("aria-hidden", "false");
			document.addEventListener("keydown", this.onKeyDown_, true);
			window.addEventListener("resize", this.onResize_, false);

			var visualViewport = window.visualViewport;

			if (visualViewport)
			{
				visualViewport.addEventListener("resize", this.onResize_, false);
			}

			if (this.closeButton_)
			{
				this.closeButton_.focus();
			}
			else
			{
				overlay.focus();
			}
		}

		lockPageScroll_()
		{
			var body = document.body;

			if (this.pageState_ || !body)
			{
				return;
			}

			var html = document.documentElement;
			var htmlStyle = html.style;
			var bodyStyle = body.style;
			var scrollX = window.pageXOffset || window.scrollX || 0;
			var scrollY = window.pageYOffset || window.scrollY || 0;
			var scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);
			var isIOS = this.isIOSDevice_();
			var computedPaddingRight = 0;

			if (window.getComputedStyle)
			{
				computedPaddingRight = parseFloat(window.getComputedStyle(body).paddingRight) || 0;
			}

			this.scrollY = scrollY;
			// This snapshot is internal; its keys are mangled together with their reads below.
			this.pageState_ = {
				scrollX_: scrollX,
				scrollY_: scrollY,
				htmlOverflow_: htmlStyle.overflow,
				htmlOverflowX_: htmlStyle.overflowX,
				htmlOverflowY_: htmlStyle.overflowY,
				bodyOverflow_: bodyStyle.overflow,
				bodyOverflowX_: bodyStyle.overflowX,
				bodyOverflowY_: bodyStyle.overflowY,
				bodyPosition_: bodyStyle.position,
				bodyTop_: bodyStyle.top,
				bodyLeft_: bodyStyle.left,
				bodyWidth_: bodyStyle.width,
				bodyBoxSizing_: bodyStyle.boxSizing,
				bodyPaddingRight_: bodyStyle.paddingRight
			};

			htmlStyle.overflow = "hidden";
			bodyStyle.overflow = "hidden";

			if (isIOS)
			{
				bodyStyle.position = "fixed";
				bodyStyle.top = (-scrollY) + "px";
				bodyStyle.left = (-scrollX) + "px";
				bodyStyle.width = "100%";
				bodyStyle.boxSizing = "border-box";
			}
			else if (scrollbarWidth > 0)
			{
				bodyStyle.boxSizing = "border-box";
				bodyStyle.paddingRight = (computedPaddingRight + scrollbarWidth) + "px";
			}
		}

		isIOSDevice_()
		{
			var navigatorObject = window.navigator || {};
			var userAgent = navigatorObject.userAgent || "";
			var platform = navigatorObject.platform || "";

			return /iPhone|iPad|iPod/i.test(userAgent) || (platform === "MacIntel" && navigatorObject.maxTouchPoints > 1);
		}

		unlockPageScroll_()
		{
			var state = this.pageState_;

			if (!state)
			{
				return;
			}

			var htmlStyle = document.documentElement.style;
			var bodyStyle = document.body.style;

			this.pageState_ = null;
			htmlStyle.overflow = state.htmlOverflow_;
			htmlStyle.overflowX = state.htmlOverflowX_;
			htmlStyle.overflowY = state.htmlOverflowY_;
			bodyStyle.overflow = state.bodyOverflow_;
			bodyStyle.overflowX = state.bodyOverflowX_;
			bodyStyle.overflowY = state.bodyOverflowY_;
			bodyStyle.position = state.bodyPosition_;
			bodyStyle.top = state.bodyTop_;
			bodyStyle.left = state.bodyLeft_;
			bodyStyle.width = state.bodyWidth_;
			bodyStyle.boxSizing = state.bodyBoxSizing_;
			bodyStyle.paddingRight = state.bodyPaddingRight_;

			window.scrollTo(state.scrollX_, state.scrollY_);
		}

		show()
		{
			if (!this.overlay)
			{
				this.init();
				if (!this.overlay)
				{
					return false;
				}
			}

			this.upd();

			var items = this.items;
			var current = this.current;

			if (!items.length)
			{
				return false;
			}

			if (current < 0 || current >= items.length)
			{
				current = 0;
				this.current = current;
			}

			var element = items[current];
			var resource = this.getResourceInfo_(element);

			if (!resource)
			{
				return false;
			}

			this.activate_(element);
			this.displayResource_(resource, element);
			return true;
		}

		displayResource_(resource, element)
		{
			this.clearContent_();
			this.currentType_ = resource.type_;
			this.currentResourceSrc_ = resource.src_;

			var image = this.img;
			var imageStyle = image.style;

			if (resource.type_ === "image")
			{
				var thumb = element && (element.tagName === "IMG" ? element : element.querySelector("img"));
				image.alt = thumb && thumb.alt ? thumb.alt : "";
				// Keep the image hidden until its final fitted dimensions are ready.
				imageStyle.display = "none";
				imageStyle.cursor = "zoom-in";
				image.src = resource.src_;

				if (image.complete && image.naturalWidth)
				{
					this.fitImage_(false);
				}
			}
			else if (resource.type_ === "video")
			{
				var video = this.vid;
				video.style.display = "block";
				video.src = resource.src_;
			}
			else
			{
				var iframe = this.ifr;
				iframe.style.display = "block";
				iframe.src = resource.src_;
			}

			this.updateNavigationButtons_();
			this.preload();
		}

		clearContent_()
		{
			this.touchState_ = null;
			this.removeMouseListeners_();

			var image = this.img;
			var imageStyle = image.style;
			var video = this.vid;
			var videoStyle = video.style;
			var iframe = this.ifr;
			var iframeStyle = iframe.style;

			imageStyle.display = "none";
			image.removeAttribute("src");
			imageStyle.width = "";
			imageStyle.height = "";
			imageStyle.transform = "none";

			video.pause();
			videoStyle.display = "none";
			video.removeAttribute("src");

			try
			{
				video.load();
			}
			catch (error)
			{
				// Some older browser media implementations can reject load() during teardown.
			}

			iframeStyle.display = "none";
			iframe.removeAttribute("src");

			this.currentType_ = null;
			this.currentResourceSrc_ = null;
			this.imageZoom_ = 1;
			this.imagePanX_ = 0;
			this.imagePanY_ = 0;
			this.imageBaseWidth_ = 0;
			this.imageBaseHeight_ = 0;
		}

		onImageLoad_()
		{
			if (!this.isOpen || this.currentType_ !== "image")
			{
				return;
			}

			this.fitImage_(false);
		}

		onImageError_()
		{
			this.imageZoom_ = 1;
			this.imagePanX_ = 0;
			this.imagePanY_ = 0;
			this.img.style.transform = "none";
			this.img.style.display = "none";
		}

		fitImage_(preserveZoom)
		{
			var image = this.img;
			var imageStyle = image.style;
			var content = this.content;
			var naturalWidth = image.naturalWidth;
			var naturalHeight = image.naturalHeight;

			if (!naturalWidth || !naturalHeight)
			{
				return;
			}

			var boxWidth = content.clientWidth || window.innerWidth * 0.8;
			var boxHeight = content.clientHeight || window.innerHeight * 0.8;
			var fitScale = Math.min(boxWidth / naturalWidth, boxHeight / naturalHeight, 1);

			if (!isFinite(fitScale) || fitScale <= 0)
			{
				return;
			}

			var oldWidth = this.imageBaseWidth_;
			var oldHeight = this.imageBaseHeight_;
			var oldPanX = this.imagePanX_;
			var oldPanY = this.imagePanY_;
			var oldZoom = preserveZoom ? this.imageZoom_ : 1;

			var baseWidth = naturalWidth * fitScale;
			var baseHeight = naturalHeight * fitScale;

			this.imageBaseWidth_ = baseWidth;
			this.imageBaseHeight_ = baseHeight;
			imageStyle.width = baseWidth + "px";
			imageStyle.height = baseHeight + "px";

			this.imageZoom_ = oldZoom;

			if (preserveZoom && oldWidth && oldHeight)
			{
				this.imagePanX_ = oldPanX * (baseWidth / oldWidth);
				this.imagePanY_ = oldPanY * (baseHeight / oldHeight);
			}
			else
			{
				this.imagePanX_ = 0;
				this.imagePanY_ = 0;
			}

			this.clampImagePan_();
			this.applyImageTransform_();

			// Reveal only after width, height, and transform have been applied.
			imageStyle.display = "block";
		}

		getMaxZoom_()
		{
			var maxZoom = parseFloat(this.options.maxZoom);
			return isFinite(maxZoom) && maxZoom >= 1 ? maxZoom : 4;
		}

		zoomAt_(newZoom, focusX, focusY)
		{
			if (this.currentType_ !== "image" || !this.imageBaseWidth_ || !this.imageBaseHeight_)
			{
				return;
			}

			var oldZoom = this.imageZoom_;
			var panX = this.imagePanX_;
			var panY = this.imagePanY_;
			var maxZoom = this.getMaxZoom_();
			newZoom = Math.max(1, Math.min(maxZoom, newZoom));

			if (newZoom === oldZoom)
			{
				return;
			}

			if (newZoom === 1)
			{
				panX = 0;
				panY = 0;
			}
			else
			{
				var ratio = newZoom / oldZoom;
				panX = focusX - (focusX - panX) * ratio;
				panY = focusY - (focusY - panY) * ratio;
			}

			this.imageZoom_ = newZoom;
			this.imagePanX_ = panX;
			this.imagePanY_ = panY;
			this.clampImagePan_();
			this.applyImageTransform_();
		}

		clampImagePan_()
		{
			var content = this.content;
			var width = content.clientWidth;
			var height = content.clientHeight;
			var zoom = this.imageZoom_;
			var baseWidth = this.imageBaseWidth_;
			var baseHeight = this.imageBaseHeight_;
			var panX = this.imagePanX_;
			var panY = this.imagePanY_;
			var maxX = Math.max(0, (baseWidth * zoom - width) / 2);
			var maxY = Math.max(0, (baseHeight * zoom - height) / 2);

			this.imagePanX_ = Math.max(-maxX, Math.min(maxX, panX));
			this.imagePanY_ = Math.max(-maxY, Math.min(maxY, panY));
		}

		applyImageTransform_()
		{
			var imageStyle = this.img.style;
			var panX = this.imagePanX_;
			var panY = this.imagePanY_;
			var zoom = this.imageZoom_;

			imageStyle.transform = "translate3d(" + panX + "px," + panY + "px,0) scale(" + zoom + ")";
			imageStyle.cursor = zoom > 1 ? "grab" : "zoom-in";
		}

		getLocalPoint_(clientX, clientY)
		{
			var rect = this.content.getBoundingClientRect();

			return {
				x_: clientX - rect.left - rect.width / 2,
				y_: clientY - rect.top - rect.height / 2
			};
		}

		onWheel_(event)
		{
			if (!this.isOpen)
			{
				return;
			}

			var content = this.content;
			var options = this.options;
			var deltaY = typeof event.deltaY === "number" ? event.deltaY : (event.wheelDelta ? -event.wheelDelta : 0);

			if (event.deltaMode === 1)
			{
				deltaY *= 16;
			}
			else if (event.deltaMode === 2)
			{
				deltaY *= content.clientHeight || window.innerHeight;
			}

			// Shift + wheel is reserved for slide navigation; ordinary wheel input zooms the image.
			if (this.currentType_ === "image" && options.wheelZoom && event.target === this.img && !event.shiftKey)
			{
				event.preventDefault();

				var rect = content.getBoundingClientRect();
				var clientX = typeof event.clientX === "number" ? event.clientX : rect.left + rect.width / 2;
				var clientY = typeof event.clientY === "number" ? event.clientY : rect.top + rect.height / 2;
				var point = this.getLocalPoint_(clientX, clientY);
				var factor = Math.exp(-deltaY * 0.002);
				this.zoomAt_(this.imageZoom_ * factor, point.x_, point.y_);
				return;
			}

			if (Date.now() - this.lastWheelNavigation_ < 250)
			{
				event.preventDefault();
				return;
			}

			event.preventDefault();
			this.lastWheelNavigation_ = Date.now();

			if (deltaY > 0)
			{
				this.next();
			}
			else if (deltaY < 0)
			{
				this.prev();
			}
		}

		touchDistance_(touchA, touchB)
		{
			var dx = touchA.clientX - touchB.clientX;
			var dy = touchA.clientY - touchB.clientY;
			return Math.sqrt(dx * dx + dy * dy);
		}

		touchCenter_(touchA, touchB)
		{
			return {
				x_: (touchA.clientX + touchB.clientX) / 2,
				y_: (touchA.clientY + touchB.clientY) / 2
			};
		}

		onTouchStart_(event)
		{
			if (!this.isOpen || this.closest_(event.target, ".fbl-close, .fbl-prev, .fbl-next, video, audio, input, textarea, select, button"))
			{
				return;
			}

			var touches = event.touches;
			var content = this.content;

			if (touches.length >= 2 && this.options.touchZoom && this.currentType_ === "image" && content.contains(event.target))
			{
				var center = this.touchCenter_(touches[0], touches[1]);
				var local = this.getLocalPoint_(center.x_, center.y_);

				this.touchState_ = {
					mode_: "pinch",
					startDistance_: this.touchDistance_(touches[0], touches[1]),
					startZoom_: this.imageZoom_,
					startPanX_: this.imagePanX_,
					startPanY_: this.imagePanY_,
					startFocusX_: local.x_,
					startFocusY_: local.y_
				};

				event.preventDefault();
				return;
			}

			if (touches.length === 1)
			{
				var touch = touches[0];
				var mode = this.currentType_ === "image" && this.imageZoom_ > 1 ? "pan" : "swipe";

				this.touchState_ = {
					mode_: mode,
					startX_: touch.clientX,
					startY_: touch.clientY,
					lastX_: touch.clientX,
					lastY_: touch.clientY,
					startPanX_: this.imagePanX_,
					startPanY_: this.imagePanY_
				};
			}
		}

		onTouchMove_(event)
		{
			if (!this.isOpen || !this.touchState_)
			{
				return;
			}

			var state = this.touchState_;
			var touches = event.touches;

			if (touches.length >= 2 && this.options.touchZoom && this.currentType_ === "image")
			{
				if (state.mode_ !== "pinch")
				{
					var initialCenter = this.touchCenter_(touches[0], touches[1]);
					var initialLocal = this.getLocalPoint_(initialCenter.x_, initialCenter.y_);

					state.mode_ = "pinch";
					state.startDistance_ = this.touchDistance_(touches[0], touches[1]);
					state.startZoom_ = this.imageZoom_;
					state.startPanX_ = this.imagePanX_;
					state.startPanY_ = this.imagePanY_;
					state.startFocusX_ = initialLocal.x_;
					state.startFocusY_ = initialLocal.y_;
				}

				var center = this.touchCenter_(touches[0], touches[1]);
				var local = this.getLocalPoint_(center.x_, center.y_);
				var distance = this.touchDistance_(touches[0], touches[1]);
				var scale = state.startDistance_ ? distance / state.startDistance_: 1;
				var newZoom = Math.max(1, Math.min(this.getMaxZoom_(), state.startZoom_ * scale));

				if (newZoom === 1)
				{
					this.imagePanX_ = 0;
					this.imagePanY_ = 0;
				}
				else
				{
					var imagePointX = (state.startFocusX_ - state.startPanX_) / state.startZoom_;
					var imagePointY = (state.startFocusY_ - state.startPanY_) / state.startZoom_;
					this.imagePanX_ = local.x_ - imagePointX * newZoom;
					this.imagePanY_ = local.y_ - imagePointY * newZoom;
				}

				this.imageZoom_ = newZoom;
				this.clampImagePan_();
				this.applyImageTransform_();
				event.preventDefault();
				return;
			}

			if (touches.length === 1)
			{
				var touch = touches[0];

				if (state.mode_ === "pinch")
				{
					state.mode_ = this.currentType_ === "image" && this.imageZoom_ > 1 ? "pan" : "swipe";
					state.startX_ = touch.clientX;
					state.startY_ = touch.clientY;
					state.lastX_ = touch.clientX;
					state.lastY_ = touch.clientY;
					state.startPanX_ = this.imagePanX_;
					state.startPanY_ = this.imagePanY_;
					return;
				}

				state.lastX_ = touch.clientX;
				state.lastY_ = touch.clientY;

				if (state.mode_ === "pan")
				{
					this.imagePanX_ = state.startPanX_ + touch.clientX - state.startX_;
					this.imagePanY_ = state.startPanY_ + touch.clientY - state.startY_;
					this.clampImagePan_();
					this.applyImageTransform_();
					event.preventDefault();
				}
				else if (Math.abs(touch.clientX - state.startX_) > 8 && Math.abs(touch.clientX - state.startX_) > Math.abs(touch.clientY - state.startY_))
				{
					event.preventDefault();
				}
			}
		}

		onTouchEnd_(event)
		{
			var state = this.touchState_;

			if (!state)
			{
				return;
			}

			var touches = event.touches;

			if (touches.length === 1 && state.mode_ === "pinch")
			{
				var remainingTouch = touches[0];
				state.mode_ = this.currentType_ === "image" && this.imageZoom_ > 1 ? "pan" : "swipe";
				state.startX_ = remainingTouch.clientX;
				state.startY_ = remainingTouch.clientY;
				state.lastX_ = remainingTouch.clientX;
				state.lastY_ = remainingTouch.clientY;
				state.startPanX_ = this.imagePanX_;
				state.startPanY_ = this.imagePanY_;
				return;
			}

			if (touches.length > 0)
			{
				return;
			}

			this.touchState_ = null;

			if (state.mode_ === "swipe")
			{
				var deltaX = state.lastX_ - state.startX_;
				var deltaY = state.lastY_ - state.startY_;

				if (Math.abs(deltaX) > 50 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2)
				{
					this.lastTouchMoved_ = true;
					this.lastTouchMove_ = Date.now();
					event.preventDefault();

					if (deltaX < 0)
					{
						this.next();
					}
					else
					{
						this.prev();
					}
				}
			}
		}

		onTouchCancel_()
		{
			this.touchState_ = null;
		}

		onMouseDown_(event)
		{
			if (event.button !== 0 || this.currentType_ !== "image" || this.imageZoom_ <= 1)
			{
				return;
			}

			event.preventDefault();
			this.mouseState_ = {
				startX_: event.clientX,
				startY_: event.clientY,
				startPanX_: this.imagePanX_,
				startPanY_: this.imagePanY_
			};

			this.img.style.cursor = "grabbing";
			document.addEventListener("mousemove", this.onMouseMove_, false);
			document.addEventListener("mouseup", this.onMouseUp_, false);
		}

		onMouseMove_(event)
		{
			var state = this.mouseState_;

			if (!state)
			{
				return;
			}

			this.imagePanX_ = state.startPanX_ + event.clientX - state.startX_;
			this.imagePanY_ = state.startPanY_ + event.clientY - state.startY_;
			this.clampImagePan_();
			this.applyImageTransform_();
			this.img.style.cursor = "grabbing";
		}

		onMouseUp_()
		{
			this.removeMouseListeners_();
			this.applyImageTransform_();
		}

		removeMouseListeners_()
		{
			this.mouseState_ = null;
			document.removeEventListener("mousemove", this.onMouseMove_, false);
			document.removeEventListener("mouseup", this.onMouseUp_, false);
		}

		onDoubleClick_(event)
		{
			if (!this.options.doubleClickZoom || this.currentType_ !== "image")
			{
				return;
			}

			event.preventDefault();
			var point = this.getLocalPoint_(event.clientX, event.clientY);
			this.zoomAt_(this.imageZoom_ > 1 ? 1 : Math.min(2, this.getMaxZoom_()), point.x_, point.y_);
		}

		onOverlayClick_(event)
		{
			if (this.closest_(event.target, ".fbl-close, .fbl-prev, .fbl-next"))
			{
				return;
			}

			if (this.lastTouchMoved_)
			{
				var touchDelay = Date.now() - this.lastTouchMove_;
				this.lastTouchMoved_ = false;

				if (touchDelay < 500)
				{
					return;
				}
			}

			if (event.target === this.img || event.target === this.vid || event.target === this.ifr)
			{
				return;
			}

			this.close_(true);
		}

		onResize_()
		{
			if (!this.isOpen || this.currentType_ !== "image")
			{
				return;
			}

			this.fitImage_(true);
		}

		isEditableTarget_(target)
		{
			if (!target || target.nodeType !== 1)
			{
				return false;
			}

			var tagName = target.tagName;

			return tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT" || tagName === "VIDEO" || tagName === "AUDIO" || target.isContentEditable;
		}

		getFocusableElements_()
		{
			var selector = "a[href], area[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), iframe, video[controls], audio[controls], [tabindex]:not([tabindex='-1'])";
			var elements = this.overlay.querySelectorAll(selector);
			var focusable = [];

			for (var i = 0; i < elements.length; i++)
			{
				var element = elements[i];

				if (element.getAttribute("aria-hidden") === "true" || element.offsetWidth === 0 && element.offsetHeight === 0 && !element.getClientRects().length)
				{
					continue;
				}

				focusable.push(element);
			}

			return focusable;
		}

		onKeyDown_(event)
		{
			if (!this.isOpen)
			{
				return;
			}

			var overlay = this.overlay;
			var key = event.key || event.keyCode;

			if (key === "Escape" || key === "Esc" || key === 27)
			{
				event.preventDefault();
				this.close_(true);
				return;
			}

			if ((key === "ArrowRight" || key === 39) && !this.isEditableTarget_(event.target))
			{
				event.preventDefault();
				this.next();
				return;
			}

			if ((key === "ArrowLeft" || key === 37) && !this.isEditableTarget_(event.target))
			{
				event.preventDefault();
				this.prev();
				return;
			}

			if (key === "Tab" || key === 9)
			{
				var focusable = this.getFocusableElements_();

				if (!focusable.length)
				{
					event.preventDefault();
					overlay.focus();
					return;
				}

				var first = focusable[0];
				var last = focusable[focusable.length - 1];
				var activeElement = document.activeElement;

				if (event.shiftKey && (activeElement === first || !overlay.contains(activeElement)))
				{
					event.preventDefault();
					last.focus();
				}
				else if (!event.shiftKey && (activeElement === last || !overlay.contains(activeElement)))
				{
					event.preventDefault();
					first.focus();
				}
			}
		}

		updateNavigationButtons_()
		{
			var prevButton = this.prevButton_;
			var nextButton = this.nextButton_;
			var items = this.items;
			var options = this.options;
			var current = this.current;

			if (!prevButton || !nextButton)
			{
				return;
			}

			var hasMultiple = items.length > 1;
			prevButton.style.display = hasMultiple ? "" : "none";
			nextButton.style.display = hasMultiple ? "" : "none";

			prevButton.disabled = !options.loop && current <= 0;
			nextButton.disabled = !options.loop && current >= items.length - 1;
		}

		refreshItemsPreservingCurrent_()
		{
			var items = this.items;
			var current = this.current;
			var currentItem = items[current] || null;
			var previousIndex = current;

			this.upd();
			items = this.items;

			if (currentItem)
			{
				var currentIndex = items.indexOf(currentItem);

				if (currentIndex !== -1)
				{
					this.current = currentIndex;
				}
				else
				{
					this.current = Math.min(previousIndex, Math.max(0, items.length - 1));
				}
			}
			else if (current >= items.length)
			{
				this.current = Math.max(0, items.length - 1);
			}
		}

		move_(direction)
		{
			if (!this.isOpen)
			{
				return false;
			}

			this.refreshItemsPreservingCurrent_();

			var items = this.items;
			var loop = this.options.loop;
			var count = items.length;

			if (count < 2)
			{
				this.updateNavigationButtons_();
				return false;
			}

			var startIndex = this.current;

			for (var step = 1; step < count; step++)
			{
				var candidate = startIndex + direction * step;

				if (loop)
				{
					candidate = (candidate % count + count) % count;
				}
				else if (candidate < 0 || candidate >= count)
				{
					break;
				}

				var element = items[candidate];
				var resource = this.getResourceInfo_(element);

				if (resource)
				{
					this.current = candidate;
					this.displayResource_(resource, element);
					return true;
				}
			}

			this.updateNavigationButtons_();
			return false;
		}

		next()
		{
			return this.move_(1);
		}

		prev()
		{
			return this.move_(-1);
		}

		preload()
		{
			var items = this.items;

			if (items.length < 2)
			{
				return;
			}

			var options = this.options;
			var current = this.current;
			var cache = this.preloadCache_;
			var order = this.preloadOrder_;
			var count = items.length;
			var indexes = [];

			if (options.loop || current > 0)
			{
				indexes.push((current - 1 + count) % count);
			}

			if (options.loop || current < count - 1)
			{
				indexes.push((current + 1) % count);
			}

			for (var i = 0; i < indexes.length; i++)
			{
				var resource = this.getResourceInfo_(items[indexes[i]]);

				if (!resource || resource.type_ !== "image" || !resource.preload_ || resource.src_ === this.currentResourceSrc_ || cache[resource.src_])
				{
					continue;
				}

				var image = new Image();
				var source = resource.src_;

				image.onerror = this.onPreloadError_.bind(this, source, image);
				cache[source] = image;
				order.push(source);
				image.src = source;

				if (order.length > 4)
				{
					var oldUrl = order.shift();
					delete cache[oldUrl];
				}
			}
		}


		onPreloadError_(source, image)
		{
			var cache = this.preloadCache_;
			var order = this.preloadOrder_;

			if (cache[source] !== image)
			{
				return;
			}

			delete cache[source];
			var cacheIndex = order.indexOf(source);

			if (cacheIndex !== -1)
			{
				order.splice(cacheIndex, 1);
			}
		}

		close()
		{
			return this.close_(true);
		}

		close_(restoreFocus)
		{
			if (!this.isOpen)
			{
				return false;
			}

			var overlay = this.overlay;
			overlay.classList.remove("active");
			overlay.setAttribute("aria-hidden", "true");
			document.removeEventListener("keydown", this.onKeyDown_, true);
			window.removeEventListener("resize", this.onResize_, false);

			var visualViewport = window.visualViewport;

			if (visualViewport)
			{
				visualViewport.removeEventListener("resize", this.onResize_, false);
			}

			this.removeMouseListeners_();
			this.touchState_ = null;
			this.clearContent_();
			this.isOpen = false;

			if (activeInstance === this)
			{
				activeInstance = null;
			}

			this.unlockPageScroll_();

			var lastFocusedElement = this.lastFocusedElement_;

			if (restoreFocus && lastFocusedElement && document.documentElement.contains(lastFocusedElement))
			{
				try
				{
					lastFocusedElement.focus();
				}
				catch (error)
				{
					// The original trigger may have become non-focusable while the dialog was open.
				}
			}

			this.lastFocusedElement_ = null;
			return true;
		}

		destroy()
		{
			if (this.destroyed_)
			{
				return;
			}

			this.close_(true);
			this.removeMouseListeners_();

			if (this.waitingForBody_)
			{
				document.removeEventListener("DOMContentLoaded", this.onDocumentReady_, false);
				this.waitingForBody_ = false;
			}

			var overlay = this.overlay;

			if (overlay && overlay.parentNode)
			{
				overlay.parentNode.removeChild(overlay);
			}

			this.overlay = null;
			this.content = null;
			this.img = null;
			this.vid = null;
			this.ifr = null;
			this.destroyed_ = true;

			var instances = FancyBoxLite.instances;
			var index = instances.indexOf(this);

			if (index !== -1)
			{
				instances.splice(index, 1);
			}

			if (!instances.length)
			{
				FancyBoxLite.removeGlobal_();
			}

			this.preloadCache_ = Object.create(null);
			this.preloadOrder_ = [];
		}
	}

	FancyBoxLite.instances = [];
	return FancyBoxLite;
})();
