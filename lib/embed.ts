export function buildEmbedScript(input: {
  slug: string;
  baseUrl: string;
  appUrl: string;
}): string {
  const config = JSON.stringify({
    brand: input.slug,
    api: `${input.baseUrl}/api/public/${input.slug}`,
    app: input.appUrl.replace(/\/+$/, ""),
    asset: input.baseUrl.replace(/\/+$/, ""),
  });

  return `(function () {
  if (window.__usizeEmbed) return;
  window.__usizeEmbed = true;

  var C = ${config};
  var script = document.currentScript || document.querySelector('script[data-usize-embed]');
  if (!script) return;

  var D = {
    category: script.getAttribute('data-category') || '',
    image: script.getAttribute('data-image') || script.getAttribute('data-img') || '',
    productId: script.getAttribute('data-product-id') || '',
    imageSelector: script.getAttribute('data-image-selector') || script.getAttribute('data-img-selector') || '',
    categorySelector: script.getAttribute('data-category-selector') || '',
    target: script.getAttribute('data-target') || '',
    position: script.getAttribute('data-position') || 'after',
    buttonText: script.getAttribute('data-button-text') || 'Provador Virtual',
    buttonStyle: script.getAttribute('data-button-style') || ''
  };

  var BUTTON_ID = 'usize-button';
  var MODAL_ID = 'usize-modal';
  var timer = null;
  var modal = null;
  var iframe = null;

  function meta(name) {
    var el = document.querySelector('meta[property="' + name + '"]') || document.querySelector('meta[name="' + name + '"]');
    return el ? el.getAttribute('content') || '' : '';
  }

  function jsonProduct() {
    var nodes = document.querySelectorAll('script[type="application/ld+json"]');
    for (var i = 0; i < nodes.length; i++) {
      try {
        var data = JSON.parse(nodes[i].textContent || '{}');
        var list = Array.isArray(data) ? data : (data['@graph'] || [data]);
        for (var j = 0; j < list.length; j++) {
          var item = list[j];
          if (!item || typeof item !== 'object') continue;
          var type = item['@type'];
          var types = Array.isArray(type) ? type : [type];
          if (types.indexOf('Product') !== -1) return item;
        }
      } catch (e) {}
    }
    return null;
  }

  function productData() {
    var product = jsonProduct() || {};
    var image = product.image;
    if (Array.isArray(image)) image = image[0];
    if (image && typeof image === 'object') image = image.url || image.contentUrl || '';
    return {
      image: typeof image === 'string' ? image : '',
      category: typeof product.category === 'string' ? product.category : '',
      id: product.sku || product.productID || product.mpn || ''
    };
  }

  function findImage() {
    if (D.image) return D.image;
    if (D.imageSelector) {
      var selected = document.querySelector(D.imageSelector);
      if (selected) return selected.currentSrc || selected.src || selected.getAttribute('data-src') || '';
    }
    var product = productData();
    if (product.image) return product.image;
    var og = meta('og:image');
    if (og) return og;
    var selectors = [
      '.zoomImg',
      '.product__media img',
      '[data-product-media] img',
      '.woocommerce-product-gallery__image img',
      '.wp-post-image',
      '.product-image img',
      '.product__image img',
      '.main-image img',
      '[class*="product"] img'
    ];
    for (var i = 0; i < selectors.length; i++) {
      var el = document.querySelector(selectors[i]);
      if (el) return el.currentSrc || el.src || el.getAttribute('data-src') || '';
    }
    return '';
  }

  function findCategory() {
    if (D.category) return D.category;
    if (D.categorySelector) {
      var selected = document.querySelector(D.categorySelector);
      if (selected) return selected.textContent.trim();
    }
    var product = productData();
    if (product.category) return product.category;
    var og = meta('product:category');
    if (og) return og;
    var selectors = [
      '.breadcrumb a:last-of-type',
      'nav[class*="breadcrumb"] a:last-of-type',
      '[class*="breadcrumb"] a:last-of-type',
      '.product-category',
      '.posted_in a:last-of-type',
      '[class*="category"]',
      '[class*="categoria"]'
    ];
    for (var i = 0; i < selectors.length; i++) {
      var el = document.querySelector(selectors[i]);
      if (el && el.textContent.trim()) return el.textContent.trim();
    }
    return '';
  }

  function findProductId() {
    if (D.productId) return D.productId;
    var product = productData();
    if (product.id) return String(product.id);
    var el = document.querySelector('[data-product-id]');
    return el ? el.getAttribute('data-product-id') || '' : '';
  }

  function isProductPage() {
    if (D.productId || D.category || D.image) return true;
    if (meta('og:type').toLowerCase() === 'product') return true;
    if (jsonProduct()) return true;
    if (document.body && /(^|\\s)(product|single-product|product-page)(\\s|$)/i.test(document.body.className)) return true;
    return Boolean(document.querySelector('[itemtype*="Product"], [data-product-id], .product, .product-page'));
  }

  function appUrl() {
    var image = findImage() || 'teste';
    var category = findCategory() || 'Blusa';
    var params = [
      'categoria=' + encodeURIComponent(category),
      'tenant=' + encodeURIComponent(C.brand),
      'api=' + encodeURIComponent(C.api)
    ];
    var productId = findProductId();
    if (productId) params.push('productId=' + encodeURIComponent(productId));
    return C.app + '/' + encodeURIComponent(image) + '?' + params.join('&');
  }

  function ensureModal() {
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = MODAL_ID;
    modal.style.cssText = 'display:none;position:fixed;z-index:2147483647;inset:0;background:rgba(17,17,16,.65);backdrop-filter:blur(3px);padding:12px;';
    modal.onclick = function (event) { if (event.target === modal) closeModal(); };

    var box = document.createElement('div');
    box.style.cssText = 'position:relative;max-width:1100px;height:100%;margin:0 auto;background:#F6F3EA;border-radius:18px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.35);';
    box.onclick = function (event) { event.stopPropagation(); };

    var close = document.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', 'Fechar provador');
    close.style.cssText = 'position:absolute;right:10px;top:8px;z-index:2;border:0;background:#111110;color:#fff;width:36px;height:36px;border-radius:50%;font-size:24px;line-height:1;cursor:pointer;';
    close.onclick = closeModal;

    iframe = document.createElement('iframe');
    iframe.title = 'Provador virtual uSize';
    iframe.style.cssText = 'width:100%;height:100%;border:0;background:#fff;';
    iframe.allow = 'clipboard-read; clipboard-write';

    box.appendChild(close);
    box.appendChild(iframe);
    modal.appendChild(box);
    document.body.appendChild(modal);
    return modal;
  }

  function openModal() {
    ensureModal();
    iframe.src = appUrl();
    modal.style.display = 'block';
    document.documentElement.style.overflow = 'hidden';
  }

  function closeModal() {
    if (modal) modal.style.display = 'none';
    document.documentElement.style.overflow = '';
  }

  function createButton() {
    var wrap = document.createElement('div');
    wrap.id = BUTTON_ID;
    wrap.style.cssText = 'margin:12px 0;display:flex;justify-content:' + (D.position === 'center' ? 'center' : 'flex-start') + ';' + D.buttonStyle;

    var inner = document.createElement('button');
    inner.type = 'button';
    inner.style.cssText = 'display:inline-flex;align-items:center;gap:8px;background:#fff;border:1px solid #111110;border-radius:999px;padding:9px 16px;cursor:pointer;font:600 14px/1.2 Arial,sans-serif;color:#111110;transition:background .2s;';
    inner.onmouseenter = function () { inner.style.background = '#F6F3EA'; };
    inner.onmouseleave = function () { inner.style.background = '#fff'; };
    inner.onclick = openModal;

    var icon = document.createElement('img');
    icon.src = C.asset + '/uSizeSymbol.png';
    icon.alt = 'uSize';
    icon.style.cssText = 'height:26px;width:auto;display:block;';
    inner.appendChild(icon);

    var text = document.createElement('span');
    text.textContent = D.buttonText;
    inner.appendChild(text);
    wrap.appendChild(inner);
    return wrap;
  }

  function insertButton(button) {
    var existing = document.getElementById(BUTTON_ID);
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

    var target = D.target ? document.querySelector(D.target) : null;
    if (!target) {
      var selectors = ['.product-form', '.product__info-wrapper', '.summary', '.entry-summary', '.product-info', '[class*="product-form"]', '[class*="product-info"]', '.tabs-content', '.product'];
      for (var i = 0; i < selectors.length; i++) {
        target = document.querySelector(selectors[i]);
        if (target) break;
      }
    }

    if (!target) return document.body.appendChild(button);
    if (D.position === 'before') return target.parentNode.insertBefore(button, target);
    if (D.position === 'append') return target.appendChild(button);
    if (D.position === 'center') return target.appendChild(button);
    return target.parentNode.insertBefore(button, target.nextSibling);
  }

  function inject() {
    if (!isProductPage()) return;
    if (document.getElementById(BUTTON_ID)) return;
    insertButton(createButton());
  }

  function schedule() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () { timer = null; inject(); }, 250);
  }

  function patchHistory() {
    if (!window.history || !window.history.pushState) return;
    var push = window.history.pushState;
    var replace = window.history.replaceState;
    window.history.pushState = function () { var r = push.apply(this, arguments); schedule(); return r; };
    window.history.replaceState = function () { var r = replace.apply(this, arguments); schedule(); return r; };
    window.addEventListener('popstate', schedule);
    window.addEventListener('hashchange', schedule);
  }

  function observe() {
    if (!window.MutationObserver || !document.body) return;
    new MutationObserver(function () {
      if (!document.getElementById(BUTTON_ID)) schedule();
    }).observe(document.body, { childList: true, subtree: true });
  }

  function init() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', inject);
    } else {
      inject();
    }
    patchHistory();
    observe();
  }

  fetch(C.api, { credentials: 'omit' })
    .then(function (response) { return response.ok ? response.json() : null; })
    .then(function (data) { if (data && data.active) init(); })
    .catch(function () {});
})();`;
}
