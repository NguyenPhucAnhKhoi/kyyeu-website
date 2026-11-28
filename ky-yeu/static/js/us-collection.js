(() => {
  'use strict';
  const catalogElement = document.getElementById('us-service-catalog');
  if (!catalogElement) return;
  let catalog;
  try { catalog = JSON.parse(catalogElement.textContent); } catch { return; }
  if (!Array.isArray(catalog)) return;
  const byId = new Map(catalog.map(service => [service.id, service]));
  const key = 'us-studio-collection-v1';
  const money = amount => new Intl.NumberFormat('vi-VN', {style:'currency',currency:'VND',maximumFractionDigits:0}).format(amount);
  const normalize = value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([id,qty]) => byId.has(id) && Number.isSafeInteger(qty) && qty >= byId.get(id).min && qty <= 99));
  };
  let cart = {};
  try { cart = normalize(JSON.parse(localStorage.getItem(key) || '{}')); } catch { /* Memory-only cart remains usable. */ }
  const announce = message => {
    let notice = document.getElementById('us-collection-notice');
    if (!notice) { notice = document.createElement('p'); notice.id='us-collection-notice'; notice.className='us-toast'; notice.setAttribute('role','status'); document.body.append(notice); }
    notice.hidden=false; notice.textContent=message;
    clearTimeout(announce.timer); announce.timer=setTimeout(()=>notice.hidden=true,5000);
  };
  const persist = () => {
    try { localStorage.setItem(key,JSON.stringify(cart)); return true; }
    catch { announce('Trình duyệt không cho lưu lựa chọn. Bộ sưu tập chỉ dùng được trên trang đang mở.'); return false; }
  };
  const floatingCart = document.getElementById('us-floating-cart');
  const floatingBadge = document.getElementById('us-floating-cart-badge');
  const syncCartBadge = (animate = false) => {
    if (!floatingCart || !floatingBadge) return;
    const count = Object.keys(cart).length;
    floatingBadge.hidden = count === 0;
    floatingBadge.textContent = count > 99 ? '99+' : String(count);
    floatingCart.setAttribute('aria-label', count ? `Giỏ hàng (${count} mặt hàng)` : 'Giỏ hàng');
    if (animate && count > 0) {
      floatingBadge.classList.remove('is-pop');
      void floatingBadge.offsetWidth;
      floatingBadge.classList.add('is-pop');
    }
  };
  syncCartBadge(false);

  const cartArea = floatingCart?.parentElement;
  if (cartArea) {
    const positionKey = 'us-studio-cart-position-v1';
    const edgePadding = 8;
    const clamp = value => Math.min(1, Math.max(0, value));
    const readPosition = () => {
      try {
        const saved = JSON.parse(localStorage.getItem(positionKey));
        if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
          return {x: clamp(saved.x), y: clamp(saved.y)};
        }
      } catch { /* Keep the default position when storage is unavailable. */ }
      return null;
    };
    const availableTravel = () => ({
      x: Math.max(0, document.documentElement.clientWidth - cartArea.offsetWidth - 2 * edgePadding),
      y: Math.max(0, document.documentElement.clientHeight - cartArea.offsetHeight - 2 * edgePadding),
    });
    const renderPosition = (position, travel = availableTravel()) => {
      if (!position) {
        cartArea.style.removeProperty('inset');
        return;
      }
      const left = edgePadding + position.x * travel.x;
      const top = edgePadding + position.y * travel.y;
      cartArea.style.inset = `${top}px auto auto ${left}px`;
    };

    let position = readPosition();
    let drag = null;
    let suppressClick = false;
    renderPosition(position);

    floatingCart.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || drag) return;
      const {left, top} = cartArea.getBoundingClientRect();
      drag = {id: event.pointerId, startX: event.clientX, startY: event.clientY, left, top};
      suppressClick = false;
      floatingCart.setPointerCapture(event.pointerId);
    });
    const moveCart = event => {
      if (drag?.id !== event.pointerId) return;
      const deltaX = event.clientX - drag.startX;
      const deltaY = event.clientY - drag.startY;
      if (!drag.position && Math.hypot(deltaX, deltaY) < 6) return;

      suppressClick = true;
      floatingCart.classList.add('is-dragging');
      const travel = availableTravel();
      drag.position = {
        x: travel.x ? clamp((drag.left + deltaX - edgePadding) / travel.x) : 0,
        y: travel.y ? clamp((drag.top + deltaY - edgePadding) / travel.y) : 0,
      };
      renderPosition(drag.position, travel);
    };
    floatingCart.addEventListener('pointermove', moveCart);
    floatingCart.addEventListener('pointerup', event => {
      if (drag?.id !== event.pointerId) return;
      moveCart(event);
      if (drag.position) {
        position = drag.position;
        try { localStorage.setItem(positionKey, JSON.stringify(position)); } catch { /* Keep the position for this page. */ }
      }
      drag = null;
      floatingCart.classList.remove('is-dragging');
    });
    const cancelDrag = event => {
      if (drag?.id !== event.pointerId) return;
      drag = null;
      floatingCart.classList.remove('is-dragging');
      renderPosition(position);
    };
    floatingCart.addEventListener('pointercancel', cancelDrag);
    floatingCart.addEventListener('lostpointercapture', cancelDrag);
    floatingCart.addEventListener('click', event => {
      if (suppressClick && event.detail > 0) event.preventDefault();
    });
    window.addEventListener('resize', () => renderPosition(drag?.position ?? position));
    window.addEventListener('pageshow', event => {
      if (!event.persisted) return;
      position = readPosition() ?? position;
      renderPosition(position);
    });
  }

  const detailAdd = document.getElementById('us-detail-add');
  const detailDockForm = document.getElementById('us-detail-dock-form');
  const detailLoading = document.getElementById('us-detail-cart-loading');
  const detailConfirmation = document.getElementById('us-detail-cart-confirmation');
  const detailQtyInput = document.getElementById('us-detail-qty');
  const detailSubtotal = document.getElementById('us-detail-subtotal');
  if (detailAdd && detailQtyInput) {
    const service = byId.get(detailAdd.dataset.addService);
    if (service) {
      const updateSubtotal = () => {
        const raw = Number(detailQtyInput.value);
        const valid = Number.isInteger(raw) && raw >= service.min && raw <= 99 ? raw : service.min;
        if (detailSubtotal) detailSubtotal.textContent = money(service.price * valid);
      };
      document.querySelectorAll('[data-qty-step]').forEach(stepBtn => stepBtn.addEventListener('click', () => {
        const delta = Number(stepBtn.dataset.qtyStep);
        const current = Number(detailQtyInput.value);
        const base = Number.isInteger(current) ? current : service.min;
        const next = Math.min(99, Math.max(service.min, base + delta));
        detailQtyInput.value = String(next);
        updateSubtotal();
      }));
      detailQtyInput.addEventListener('input', updateSubtotal);
      detailQtyInput.addEventListener('change', () => {
        const raw = Number(detailQtyInput.value);
        if (!Number.isInteger(raw) || raw < service.min || raw > 99) {
          detailQtyInput.value = String(service.min);
          announce(`Chọn từ ${service.min} đến 99 ${service.unit}.`);
        }
        updateSubtotal();
      });
      updateSubtotal();
    }
  }
  document.querySelectorAll('[data-service-filter]').forEach(button=>button.addEventListener('click',()=>{
    document.querySelectorAll('[data-service-filter]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    let count=0;
    document.querySelectorAll('[data-service-category]').forEach(card=>{card.hidden=button.dataset.serviceFilter!=='all' && card.dataset.serviceCategory!==button.dataset.serviceFilter; if(!card.hidden)count++;});
    document.getElementById('us-service-count').textContent=`${count} dịch vụ`;
  }));
  document.querySelectorAll('[data-add-service]').forEach(button=>button.addEventListener('click',()=>{
    if (button === detailAdd && detailDockForm?.hidden) return;
    const service = byId.get(button.dataset.addService); if (!service) return;
    const qtyInput = button.dataset.qtyInput ? document.getElementById(button.dataset.qtyInput) : null;
    if (qtyInput) {
      const qty = Number(qtyInput.value);
      if (!Number.isInteger(qty) || qty < service.min || qty > 99) {
        qtyInput.value = String(service.min);
        announce(`Chọn từ ${service.min} đến 99 ${service.unit}.`);
        return;
      }
      cart[service.id] = Math.min(99, cart[service.id] ? cart[service.id] + qty : qty);
    } else {
      cart[service.id] = Math.min(99, cart[service.id] ? cart[service.id] + 1 : service.min);
    }
    const saved = persist();
    syncCartBadge(true);
    if (saved && button === detailAdd && detailDockForm && detailLoading && detailConfirmation) {
      detailDockForm.hidden = true;
      detailLoading.textContent = 'Đang thêm vào giỏ hàng…';
      setTimeout(() => {
        detailLoading.textContent = '';
        detailConfirmation.hidden = false;
        if (document.activeElement === document.body || document.activeElement === button) {
          detailConfirmation.focus({preventScroll: true});
        }
      }, 600);
    }
  }));
  window.addEventListener('storage',event=>{
    if(event.key!==key && event.key!==null)return;
    try{cart=normalize(JSON.parse(event.newValue||'{}'));syncCartBadge(false);}catch{}
  });
  const container=document.getElementById('us-cart-items');
  if(!container)return;
  const form=document.getElementById('us-demo-checkout');
  const result=document.getElementById('us-demo-result');
  const create=(tag,className,text)=>{const element=document.createElement(tag);element.className=className;if(text!==undefined)element.textContent=text;return element;};
  const render=()=>{
    container.replaceChildren(); let total=0;
    for(const [id,qty] of Object.entries(cart)){
      const service=byId.get(id); total+=service.price*qty;
      const row=create('article','us-cart-row');
      const info=create('div','us-cart-info');
      info.append(create('h3','',service.name),create('p','',`${money(service.price)} / ${service.unit}${service.limit ? ` · ${service.limit}` : ''}`));
      const label=create('label','us-cart-quantity',`Số ${service.unit}`);
      const input=create('input',''); input.type='number';input.min=String(service.min);input.max='99';input.step='1';input.value=String(qty);input.required=true;input.setAttribute('aria-label',`Số ${service.unit} — ${service.name}`);
      input.addEventListener('change',()=>{
        const next=Number(input.value);
        if(!Number.isInteger(next)||next<service.min||next>99){input.value=String(cart[id]);announce(`Chọn từ ${service.min} đến 99 ${service.unit}.`);return;}
        cart[id]=next;persist();render();
      });
      label.append(input);
      const remove=create('button','us-small-button','Bỏ chọn');remove.type='button';remove.setAttribute('aria-label',`Bỏ ${service.name}`);
      remove.addEventListener('click',()=>{delete cart[id];persist();syncCartBadge(false);render();announce(`Đã bỏ ${service.name}.`);});
      row.append(info,label,create('strong','us-cart-line-total',money(service.price*qty)),remove);container.append(row);
    }
    document.getElementById('us-cart-empty').hidden=Object.keys(cart).length>0;
    document.getElementById('us-cart-total').textContent=money(total);
    document.getElementById('us-demo-submit').disabled=Object.keys(cart).length===0;
    result.hidden=true;
  };
  const dateInput=document.getElementById('us-demo-date');
  const now=new Date(); const today=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  dateInput.min=today;
  form.addEventListener('input',()=>{result.hidden=true;dateInput.setCustomValidity('');});
  form.addEventListener('submit',event=>{
    event.preventDefault();if(!Object.keys(cart).length)return;
    dateInput.setCustomValidity(dateInput.value<today?'Vui lòng chọn ngày hôm nay hoặc sau đó.':'');
    if(!form.reportValidity())return;
    result.hidden=false; result.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});
  });
  window.addEventListener('storage',event=>{
    if(event.key!==key && event.key!==null)return;
    try{cart=normalize(JSON.parse(event.newValue||'{}'));syncCartBadge(false);render();}catch{}
  });
  render();
})();
