(() => {
  'use strict';
  const catalogElement = document.getElementById('us-service-catalog');
  if (!catalogElement) return;
  let catalog;
  try { catalog = JSON.parse(catalogElement.textContent); } catch { return; }
  if (!Array.isArray(catalog)) return;
  const byId = new Map(catalog.map(service => [service.id, service]));
  const key = 'us-studio-collection-v1';
  const legacyConceptsKey = 'us-studio-cart-concepts-v1';
  const CONCEPT_LIMITS = { storytelling: 1, portrait: 2 };
  const money = amount => new Intl.NumberFormat('vi-VN', {style:'currency',currency:'VND',maximumFractionDigits:0}).format(amount);
  const cleanConceptList = (sid, list) => {
    const limit = CONCEPT_LIMITS[sid] || 0;
    if (!limit || !Array.isArray(list)) return [];
    const seen = new Set();
    const cleaned = [];
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const cid = String(item.id || '').trim();
      const title = String(item.title || '').trim();
      if (!cid || !title || seen.has(cid)) continue;
      seen.add(cid);
      cleaned.push({ id: cid, title });
      if (cleaned.length >= limit) break;
    }
    return cleaned;
  };
  const makeLineKey = (sid, concepts) => {
    const cleaned = cleanConceptList(sid, concepts);
    return cleaned.length ? `${sid}::${cleaned.map(c => c.id).slice().sort().join('+')}` : sid;
  };
  const normalizeCart = (raw, legacyConcepts = {}) => {
    const items = [];
    const byLine = new Map();
    const pushItem = (id, qty, concepts) => {
      if (!byId.has(id)) return;
      const svc = byId.get(id);
      const q = Number(qty);
      if (!Number.isSafeInteger(q) || q < svc.min || q > 99) return;
      const cleaned = cleanConceptList(id, concepts);
      const lineKey = makeLineKey(id, cleaned);
      if (byLine.has(lineKey)) {
        const ex = byLine.get(lineKey);
        ex.qty = Math.min(99, ex.qty + q);
      } else {
        const entry = { lineKey, id, qty: q, concepts: cleaned };
        byLine.set(lineKey, entry);
        items.push(entry);
      }
    };
    if (Array.isArray(raw)) {
      raw.forEach(entry => {
        if (entry && typeof entry === 'object') pushItem(entry.id, entry.qty, entry.concepts);
      });
    } else if (raw && typeof raw === 'object') {
      Object.entries(raw).forEach(([id, qty]) => {
        pushItem(id, qty, legacyConcepts?.[id] || []);
      });
    }
    return items;
  };
  let legacyConcepts = {};
  try { legacyConcepts = JSON.parse(localStorage.getItem(legacyConceptsKey) || '{}') || {}; } catch {}
  let cart = [];
  try { cart = normalizeCart(JSON.parse(localStorage.getItem(key) || '[]'), legacyConcepts); } catch { /* Memory-only cart remains usable. */ }
  const addOrMergeItem = (id, qty, concepts = []) => {
    const svc = byId.get(id);
    if (!svc) return 'invalid';
    const cleaned = cleanConceptList(id, concepts);
    const lineKey = makeLineKey(id, cleaned);
    const existing = cart.find(item => item.lineKey === lineKey);
    if (existing) {
      existing.qty = Math.min(99, existing.qty + Math.max(1, Number(qty) || 1));
      return 'merged';
    }
    cart.push({ lineKey, id, qty: Math.min(99, Math.max(svc.min, Number(qty) || svc.min)), concepts: cleaned });
    return 'added';
  };
  const updateLineConcepts = (lineKey, nextChosen) => {
    const idx = cart.findIndex(item => item.lineKey === lineKey);
    if (idx === -1) return 'missing';
    const row = cart[idx];
    const cleaned = cleanConceptList(row.id, nextChosen);
    const nextKey = makeLineKey(row.id, cleaned);
    if (nextKey === lineKey) {
      row.concepts = cleaned;
      return 'same';
    }
    const existing = cart.find((item, i) => i !== idx && item.lineKey === nextKey);
    if (existing) {
      existing.qty = Math.min(99, existing.qty + row.qty);
      cart.splice(idx, 1);
      return 'merged';
    }
    row.concepts = cleaned;
    row.lineKey = nextKey;
    return 'updated';
  };
  const announce = message => {
    let notice = document.getElementById('us-collection-notice');
    if (!notice) { notice = document.createElement('p'); notice.id='us-collection-notice'; notice.className='us-toast'; notice.setAttribute('role','status'); document.body.append(notice); }
    notice.hidden=false; notice.textContent=message;
    clearTimeout(announce.timer); announce.timer=setTimeout(()=>notice.hidden=true,5000);
  };
  const persist = () => {
    try {
      localStorage.setItem(key, JSON.stringify(cart.map(({ id, qty, concepts }) => ({ id, qty, concepts }))));
      try { localStorage.removeItem(legacyConceptsKey); } catch {}
      return true;
    }
    catch { announce('Trình duyệt không cho lưu lựa chọn. Bộ sưu tập chỉ dùng được trên trang đang mở.'); return false; }
  };
  const floatingCart = document.getElementById('us-floating-cart');
  const floatingBadge = document.getElementById('us-floating-cart-badge');
  const syncCartBadge = (animate = false) => {
    if (!floatingCart || !floatingBadge) return;
    const count = cart.length;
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
  const cpDialog = document.getElementById('us-concept-picker-dialog');
  const cpClose = document.getElementById('us-cp-close');
  const cpCancel = document.getElementById('us-cp-cancel');
  const cpConfirm = document.getElementById('us-cp-confirm');
  const cpConfirmLabel = document.getElementById('us-cp-confirm-label');
  const cpKicker = document.getElementById('us-cp-kicker');
  const cpTitle = document.getElementById('us-cp-title');
  const cpSub = document.getElementById('us-cp-sub');
  const cpBody = document.getElementById('us-cp-body');
  const cpCount = document.getElementById('us-cp-count');
  const cpChips = document.getElementById('us-cp-chips');
  let cpState = null;
  const CHECK_SVG = '<svg class="us-arrow us-arrow--check" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true" focusable="false"><path d="m5 13 4 4L19 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const RIGHT_SVG = '<svg class="us-arrow us-arrow--right" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true" focusable="false"><path d="M4 12h16M14 6l6 6-6 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const renderConceptPickerState = () => {
    if (!cpDialog || !cpState) return;
    const { requiredCount, picked, service, mode } = cpState;
    const pickedIds = new Set(picked.map(item => item.id));
    cpDialog.querySelectorAll('[data-picker-concept]').forEach(card => {
      const cid = card.dataset.pickerConcept;
      const isPicked = pickedIds.has(cid);
      card.classList.toggle('is-picked', isPicked);
      const btn = card.querySelector('[data-pick-concept]');
      if (btn) {
        btn.classList.toggle('is-picked', isPicked);
        btn.setAttribute('aria-pressed', String(isPicked));
        btn.innerHTML = isPicked
          ? `${CHECK_SVG}<span class="us-pick-btn-label">${requiredCount === 1 ? 'Đang chọn' : 'Đã chọn'}</span>`
          : `<span class="us-pick-btn-label">Chọn concept</span>${RIGHT_SVG}`;
      }
    });
    if (cpChips) {
      cpChips.replaceChildren();
      picked.forEach(item => {
        const chip = document.createElement('span');
        chip.className = 'us-cp-chip';
        chip.append(document.createTextNode(item.title));
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.setAttribute('aria-label', `Bỏ chọn ${item.title}`);
        rm.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
        rm.addEventListener('click', () => {
          if (!cpState) return;
          cpState.picked = cpState.picked.filter(x => x.id !== item.id);
          renderConceptPickerState();
        });
        chip.append(rm);
        cpChips.append(chip);
      });
    }
    if (cpCount) {
      cpCount.classList.remove('is-warn');
      clearTimeout(cpCount._warnTimer);
    }
    if (requiredCount === 1) {
      if (cpCount) cpCount.textContent = `Bấm “Chọn concept” trên 1 chủ đề cho ${service.name}`;
      if (cpConfirm) cpConfirm.hidden = true;
    } else {
      if (cpCount) cpCount.textContent = `Đã chọn ${picked.length}/${requiredCount} concept`;
      if (cpConfirm) {
        cpConfirm.hidden = false;
        cpConfirm.disabled = picked.length < requiredCount;
      }
      if (cpConfirmLabel) {
        cpConfirmLabel.textContent = mode === 'edit'
          ? `Lưu ${requiredCount} concept`
          : `Xác nhận ${requiredCount} concept & Thêm vào giỏ`;
      }
    }
  };
  const closeConceptPicker = () => {
    cpState = null;
    if (cpDialog?.open) cpDialog.close();
  };
  const openConceptPicker = ({ service, requiredCount, mode = 'add', initial = [], onConfirm }) => {
    if (!cpDialog || typeof cpDialog.showModal !== 'function') {
      onConfirm(initial);
      return;
    }
    cpState = {
      service,
      requiredCount,
      mode,
      picked: Array.isArray(initial) ? initial.slice(0, requiredCount).map(x => ({ ...x })) : [],
      onConfirm,
    };
    if (cpKicker) cpKicker.textContent = `${String(service.name || 'US STUDIO').toUpperCase()} · CHỌN CONCEPT`;
    if (cpTitle) {
      cpTitle.replaceChildren();
      cpTitle.append(document.createTextNode(`Chọn ${requiredCount} concept cho `));
      const sp = document.createElement('span');
      sp.textContent = service.name;
      cpTitle.append(sp);
    }
    if (cpSub) {
      cpSub.textContent = requiredCount === 1
        ? `Gói ${service.name} bao gồm 1 concept tự chọn — bấm “Chọn concept” ở chủ đề bạn yêu thích.`
        : `Gói ${service.name} bao gồm ${requiredCount} concept trang phục tự chọn — hãy chọn đủ ${requiredCount} chủ đề bạn yêu thích.`;
    }
    renderConceptPickerState();
    if (cpBody) cpBody.scrollTop = 0;
    cpDialog.showModal();
  };
  if (cpDialog) {
    cpDialog.querySelectorAll('[data-pick-concept]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!cpState) return;
        const cid = btn.dataset.pickConcept;
        const title = btn.dataset.pickTitle || cid;
        const { requiredCount } = cpState;
        if (cpCount) {
      cpCount.classList.remove('is-warn');
      clearTimeout(cpCount._warnTimer);
    }
    if (requiredCount === 1) {
          const cb = cpState.onConfirm;
          closeConceptPicker();
          cb([{ id: cid, title }]);
          return;
        }
        const exists = cpState.picked.some(x => x.id === cid);
        if (exists) {
          cpState.picked = cpState.picked.filter(x => x.id !== cid);
        } else if (cpState.picked.length >= requiredCount) {
          if (cpCount) {
            cpCount.textContent = `Đã đủ ${requiredCount}/${requiredCount} concept — bỏ chọn 1 chủ đề nếu muốn đổi`;
            cpCount.classList.add('is-warn');
            clearTimeout(cpCount._warnTimer);
            cpCount._warnTimer = setTimeout(() => {
              cpCount.classList.remove('is-warn');
              if (cpState) cpCount.textContent = `Đã chọn ${cpState.picked.length}/${cpState.requiredCount} concept`;
            }, 3200);
          }
          return;
        } else {
          cpState.picked.push({ id: cid, title });
        }
        renderConceptPickerState();
      });
    });
    cpClose?.addEventListener('click', closeConceptPicker);
    cpCancel?.addEventListener('click', closeConceptPicker);
    cpDialog.addEventListener('click', e => { if (e.target === cpDialog) closeConceptPicker(); });
    cpDialog.addEventListener('close', () => { cpState = null; });
    cpConfirm?.addEventListener('click', () => {
      if (!cpState || cpState.picked.length < cpState.requiredCount) return;
      const chosen = cpState.picked.slice();
      const cb = cpState.onConfirm;
      closeConceptPicker();
      cb(chosen);
    });
  }

  document.querySelectorAll('[data-add-service]').forEach(button=>button.addEventListener('click',()=>{
    if (button === detailAdd && detailDockForm?.hidden) return;
    const service = byId.get(button.dataset.addService); if (!service) return;
    const qtyInput = button.dataset.qtyInput ? document.getElementById(button.dataset.qtyInput) : null;
    let addQty = 1;
    if (qtyInput) {
      const qty = Number(qtyInput.value);
      if (!Number.isInteger(qty) || qty < service.min || qty > 99) {
        qtyInput.value = String(service.min);
        announce(`Chọn từ ${service.min} đến 99 ${service.unit}.`);
        return;
      }
      addQty = qty;
    } else {
      addQty = service.min;
    }
    const commitAdd = chosenConcepts => {
      const outcome = addOrMergeItem(service.id, addQty, chosenConcepts || []);
      const saved = persist();
      syncCartBadge(true);
      if (chosenConcepts && chosenConcepts.length && outcome === 'added') {
        const names = chosenConcepts.map(c => c.title).join(' · ');
        announce(`Đã thêm ${service.name} (${names}) vào giỏ hàng!`);
      }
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
    };
    const needed = CONCEPT_LIMITS[service.id] || 0;
    if (needed > 0 && cpDialog) {
      openConceptPicker({
        service,
        requiredCount: needed,
        mode: 'add',
        initial: [],
        onConfirm: commitAdd,
      });
      return;
    }
    commitAdd(null);
  }));
  window.addEventListener('storage',event=>{
    if(event.key!==key && event.key!==null)return;
    try{cart=normalizeCart(JSON.parse(event.newValue||'[]'));syncCartBadge(false);}catch{}
  });
  const ORDERS_KEY='us-studio-orders-v1';
  const serviceIcons={
    storytelling:'/images/services/icons/storytelling.jpg',
    classbook:'/images/services/icons/classbook.jpg',
    portrait:'/images/services/icons/portrait.jpg',
    family:'/images/services/icons/family.jpg',
    'camera-hiring':'/images/services/icons/camera-hiring.jpg',
    'next-chapter':'/images/services/icons/next-chapter.jpg',
  };
  const loadOrders=()=>{
    try{const raw=JSON.parse(localStorage.getItem(ORDERS_KEY)||'[]');return Array.isArray(raw)?raw:[];}
    catch{return [];}
  };
  const saveOrders=list=>{
    try{localStorage.setItem(ORDERS_KEY,JSON.stringify(list.slice(0,50)));}catch{}
  };
  const recordOrder=order=>{
    const list=loadOrders();
    if(list.some(item=>item.orderId===order.orderId))return;
    list.unshift(order);
    saveOrders(list);
  };
  const formatOrderTime=iso=>{
    const d=new Date(iso);
    if(Number.isNaN(d.getTime()))return '';
    const p=n=>String(n).padStart(2,'0');
    return `${p(d.getHours())}:${p(d.getMinutes())} · ${p(d.getDate())}/${p(d.getMonth()+1)}/${d.getFullYear()}`;
  };
  const ordersListEl=document.getElementById('us-orders-list');
  if(ordersListEl){
    const ordersEmptyEl=document.getElementById('us-orders-empty');
    const ordersCountEl=document.getElementById('us-orders-count');
    const ordersClearBtn=document.getElementById('us-orders-clear');
    const ordersClearDialog=document.getElementById('us-orders-clear-dialog');
    const ordersClearCancel=document.getElementById('us-orders-clear-cancel');
    const ordersClearConfirm=document.getElementById('us-orders-clear-confirm');
    const odDialog=document.getElementById('us-order-detail-dialog');
    const odTitle=document.getElementById('us-od-title');
    const odTime=document.getElementById('us-od-time');
    const odInfo=document.getElementById('us-od-info');
    const odItems=document.getElementById('us-od-items');
    const odTotal=document.getElementById('us-od-total');
    const odReorder=document.getElementById('us-od-reorder');
    const odClose=document.getElementById('us-od-close');
    const odCloseBtn=document.getElementById('us-od-close-btn');
    let activeDetailOrder=null;
    const mk=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el;};
    const reorderOrder=ord=>{
      (ord.items||[]).forEach(it=>{
        const svc=byId.get(it.id);if(!svc)return;
        addOrMergeItem(it.id, Number(it.qty||svc.min), Array.isArray(it.concepts)?it.concepts:[]);
      });
      persist();syncCartBadge(false);
      location.href='/payment/';
    };
    const buildOrderItemRow=it=>{
      const row=mk('div','us-order-item');
      const thumb=mk('a','us-order-thumb');
      thumb.href=`/services/${it.id}/`;
      const iconSrc=serviceIcons[it.id]||it.thumb||'';
      if(iconSrc){
        const img=document.createElement('img');
        img.src=iconSrc;img.alt=it.name;img.loading='lazy';
        thumb.append(img);
      } else {thumb.textContent='US';}
      const info=mk('div','us-order-item-info');
      const link=mk('a','',it.name);link.href=`/services/${it.id}/`;
      const title=mk('strong');title.append(link);
      info.append(title,mk('small','',`${it.qty} ${it.unit} × ${money(it.price)}`));
      if(Array.isArray(it.concepts) && it.concepts.length){
        info.append(mk('small','us-order-item-concepts',`Concept: ${it.concepts.map(c=>c.title).join(' · ')}`));
      }
      row.append(thumb,info,mk('strong','us-order-item-total',money(it.subtotal)));
      return row;
    };
    const openOrderDetail=ord=>{
      if(!odDialog||typeof odDialog.showModal!=='function')return;
      activeDetailOrder=ord;
      if(odTitle)odTitle.textContent=`Mã đơn #${ord.orderId||'US-ORDER'}`;
      if(odTime)odTime.textContent=formatOrderTime(ord.createdAt);
      if(odInfo){
        odInfo.replaceChildren();
        const rows=[
          ['Khách hàng đại diện',ord.name||'—',false],
          ['Số điện thoại',ord.phone||'—',false],
          ['Ngày chụp dự kiến',ord.date||'Chưa chọn',false],
          ['Số dịch vụ',`${(ord.items||[]).length} dịch vụ`,false],
          ['Phương thức thanh toán',`${ord.method||'—'}${ord.extra||''}`,true],
        ];
        rows.forEach(([k,v,wide])=>{
          const kv=mk('div',`us-od-kv${wide?' is-wide':''}`);
          kv.append(mk('span','',k),mk('strong','',v));
          odInfo.append(kv);
        });
      }
      if(odItems){
        odItems.replaceChildren();
        (ord.items||[]).forEach(it=>odItems.append(buildOrderItemRow(it)));
      }
      if(odTotal)odTotal.textContent=ord.amount||'0 ₫';
      odDialog.showModal();
    };
    odClose?.addEventListener('click',()=>odDialog?.close());
    odCloseBtn?.addEventListener('click',()=>odDialog?.close());
    odReorder?.addEventListener('click',()=>{if(activeDetailOrder)reorderOrder(activeDetailOrder);});
    odDialog?.addEventListener('click',e=>{if(e.target===odDialog)odDialog.close();});
    const renderOrders=()=>{
      const orders=loadOrders();
      ordersListEl.replaceChildren();
      if(ordersEmptyEl)ordersEmptyEl.hidden=orders.length>0;
      if(ordersClearBtn)ordersClearBtn.hidden=orders.length===0;
      if(ordersCountEl)ordersCountEl.textContent=orders.length?`Bạn có ${orders.length} đơn hàng đã thanh toán`:'Chưa có đơn hàng nào được ghi nhận';
      orders.forEach(ord=>{
        const card=mk('article','us-order-card');
        const head=mk('div','us-order-head');
        const idWrap=mk('div','us-order-id-wrap');
        idWrap.append(mk('span','us-order-code',`#${ord.orderId||'US-ORDER'}`),mk('span','us-order-time',formatOrderTime(ord.createdAt)));
        const statusBadge=mk('span','us-order-status');
        statusBadge.innerHTML='<svg class="us-arrow us-arrow--check" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true" focusable="false"><path d="m5 13 4 4L19 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Đã thanh toán</span>';
        head.append(idWrap,statusBadge);

        const compact=mk('div','us-order-compact');
        const thumbsStack=mk('div','us-order-thumbs-stack');
        (ord.items||[]).slice(0,5).forEach(it=>{
          const mini=mk('span','us-order-mini-thumb');
          const iconSrc=serviceIcons[it.id]||it.thumb||'';
          if(iconSrc){
            const img=document.createElement('img');
            img.src=iconSrc;img.alt=it.name;img.loading='lazy';
            mini.append(img);
          } else {mini.textContent='US';}
          thumbsStack.append(mini);
        });
        if((ord.items||[]).length>5){
          thumbsStack.append(mk('span','us-order-mini-more',`+${ord.items.length-5}`));
        }
        const names=(ord.items||[]).map(it=>it.name);
        const summaryCopy=mk('div','us-order-compact-copy');
        summaryCopy.append(
          mk('strong','',`${names.length} dịch vụ: ${names.slice(0,3).join(', ')}${names.length>3?` và ${names.length-3} dịch vụ khác`:''}`),
          mk('small','',[ord.name,ord.date?`Ngày chụp ${ord.date}`:'',ord.method?`${ord.method}${ord.extra||''}`:''].filter(Boolean).join(' · '))
        );
        compact.append(thumbsStack,summaryCopy);

        const foot=mk('div','us-order-foot');
        const totalWrap=mk('div','us-order-total');
        totalWrap.append(mk('small','','Tổng thanh toán'),mk('strong','',ord.amount||'0 ₫'));
        const actions=mk('div','us-order-foot-actions');
        const viewBtn=mk('button','us-order-view-btn','Xem chi tiết đơn');
        viewBtn.type='button';
        viewBtn.addEventListener('click',()=>openOrderDetail(ord));
        const reorderBtn=mk('button','us-order-reorder-btn','Đặt lại đơn này');
        reorderBtn.type='button';
        reorderBtn.addEventListener('click',()=>reorderOrder(ord));
        actions.append(viewBtn,reorderBtn);
        foot.append(totalWrap,actions);
        card.append(head,compact,foot);
        ordersListEl.append(card);
      });
    };
    ordersClearBtn?.addEventListener('click',()=>{
      if(!loadOrders().length)return;
      if(ordersClearDialog && typeof ordersClearDialog.showModal==='function')ordersClearDialog.showModal();
      else if(window.confirm('Xóa toàn bộ lịch sử mua trên trình duyệt này?')){saveOrders([]);renderOrders();}
    });
    ordersClearCancel?.addEventListener('click',()=>ordersClearDialog?.close());
    ordersClearConfirm?.addEventListener('click',()=>{ordersClearDialog?.close();saveOrders([]);renderOrders();});
    ordersClearDialog?.addEventListener('click',e=>{if(e.target===ordersClearDialog)ordersClearDialog.close();});
    window.addEventListener('storage',e=>{if(e.key===ORDERS_KEY||e.key===null)renderOrders();});
    renderOrders();
  }
  const container=document.getElementById('us-cart-items');
  if(!container)return;
  const form=document.getElementById('us-demo-checkout');
  const result=document.getElementById('us-demo-result');
  const resultDetail=document.getElementById('us-demo-result-detail');
  const countText=document.getElementById('us-cart-count-text');
  const clearBtn=document.getElementById('us-cart-clear');
  const subtotalEl=document.getElementById('us-cart-subtotal');
  const totalEl=document.getElementById('us-cart-total');
  const btnTotalEl=document.getElementById('us-cart-btn-total');
  const methodInput=document.getElementById('us-demo-method');
  const payStep1=document.getElementById('us-pay-step-1');
  const payStep2=document.getElementById('us-pay-step-2');
  const payBackBtn=document.getElementById('us-pay-back');
  const paySelectedBadge=document.getElementById('us-pay-selected-badge');
  const submitBtn=document.getElementById('us-demo-submit');
  const momoPhoneInput=document.getElementById('us-pay-momo-phone');
  const visaHolderInput=document.getElementById('us-pay-visa-holder');
  const visaNumberInput=document.getElementById('us-pay-visa-number');
  const visaExpInput=document.getElementById('us-pay-visa-exp');
  const visaCvvInput=document.getElementById('us-pay-visa-cvv');
  const mcHolderInput=document.getElementById('us-pay-mc-holder');
  const mcNumberInput=document.getElementById('us-pay-mc-number');
  const mcExpInput=document.getElementById('us-pay-mc-exp');
  const mcCvvInput=document.getElementById('us-pay-mc-cvv');
  const paypalEmailInput=document.getElementById('us-pay-paypal-email');
  const bindCardFormat=(numEl,expEl,cvvEl)=>{
    numEl?.addEventListener('input',()=>{
      const digits=numEl.value.replace(/\D/g,'').slice(0,16);
      numEl.value=digits.replace(/(\d{4})(?=\d)/g,'$1 ');
      numEl.setCustomValidity('');
    });
    expEl?.addEventListener('input',()=>{
      const digits=expEl.value.replace(/\D/g,'').slice(0,4);
      expEl.value=digits.length>2?`${digits.slice(0,2)}/${digits.slice(2)}`:digits;
      expEl.setCustomValidity('');
    });
    cvvEl?.addEventListener('input',()=>{
      cvvEl.value=cvvEl.value.replace(/\D/g,'').slice(0,4);
      cvvEl.setCustomValidity('');
    });
  };
  bindCardFormat(visaNumberInput,visaExpInput,visaCvvInput);
  bindCardFormat(mcNumberInput,mcExpInput,mcCvvInput);
  const bankPicker=document.getElementById('us-bank-picker');
  const bankSearchInput=document.getElementById('us-pay-bank-search');
  const bankValueInput=document.getElementById('us-pay-bank');
  const bankDropdown=document.getElementById('us-bank-dropdown');
  const bankClearBtn=document.getElementById('us-bank-clear');
  const bankSearchIcon=document.getElementById('us-bank-search-icon');
  const bankSelectedLogo=document.getElementById('us-bank-selected-logo');
  const bankLogoUrl=id=>`https://cdn.vietqr.io/img/${id}.png`;
  const vnBanks=[
    {code:'VCB',logo:'VCB',name:'Vietcombank',full:'Ngân hàng TMCP Ngoại thương Việt Nam'},
    {code:'MB',logo:'MB',name:'MB Bank',full:'Ngân hàng TMCP Quân đội'},
    {code:'TCB',logo:'TCB',name:'Techcombank',full:'Ngân hàng TMCP Kỹ thương Việt Nam'},
    {code:'BIDV',logo:'BIDV',name:'BIDV',full:'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam'},
    {code:'CTG',logo:'ICB',name:'VietinBank',full:'Ngân hàng TMCP Công thương Việt Nam'},
    {code:'AGR',logo:'VBA',name:'Agribank',full:'Ngân hàng Nông nghiệp và Phát triển Nông thôn'},
    {code:'ACB',logo:'ACB',name:'ACB',full:'Ngân hàng TMCP Á Châu'},
    {code:'VPB',logo:'VPB',name:'VPBank',full:'Ngân hàng TMCP Việt Nam Thịnh Vượng'},
    {code:'TPB',logo:'TPB',name:'TPBank',full:'Ngân hàng TMCP Tiên Phong'},
    {code:'STB',logo:'SACOMBANK',name:'Sacombank',full:'Ngân hàng TMCP Sài Gòn Thương Tín'},
    {code:'HDB',logo:'HDB',name:'HDBank',full:'Ngân hàng TMCP Phát triển TP.HCM'},
    {code:'VIB',logo:'VIB',name:'VIB',full:'Ngân hàng TMCP Quốc tế Việt Nam'},
    {code:'SHB',logo:'SHB',name:'SHB',full:'Ngân hàng TMCP Sài Gòn - Hà Nội'},
    {code:'MSB',logo:'MSB',name:'MSB',full:'Ngân hàng TMCP Hàng Hải Việt Nam'},
    {code:'OCB',logo:'OCB',name:'OCB',full:'Ngân hàng TMCP Phương Đông'},
    {code:'LPB',logo:'LPBANK',name:'LPBank',full:'Ngân hàng TMCP Lộc Phát Việt Nam (LienVietPostBank)'},
    {code:'SEA',logo:'SEAB',name:'SeABank',full:'Ngân hàng TMCP Đông Nam Á'},
    {code:'EIB',logo:'EIB',name:'Eximbank',full:'Ngân hàng TMCP Xuất Nhập Khẩu Việt Nam'},
    {code:'NAB',logo:'NAB',name:'Nam A Bank',full:'Ngân hàng TMCP Nam Á'},
    {code:'BAB',logo:'BAB',name:'Bac A Bank',full:'Ngân hàng TMCP Bắc Á'},
    {code:'ABB',logo:'ABB',name:'ABBank',full:'Ngân hàng TMCP An Bình'},
    {code:'PVC',logo:'PVCB',name:'PVcomBank',full:'Ngân hàng TMCP Đại Chúng Việt Nam'},
    {code:'BVB',logo:'VCCB',name:'BVBank',full:'Ngân hàng TMCP Bản Việt (VietCapital Bank)'},
    {code:'VAB',logo:'VAB',name:'VietABank',full:'Ngân hàng TMCP Việt Á'},
    {code:'VBB',logo:'VIETBANK',name:'VietBank',full:'Ngân hàng TMCP Việt Nam Thương Tín'},
    {code:'BAO',logo:'BVB',name:'BaoViet Bank',full:'Ngân hàng TMCP Bảo Việt'},
    {code:'KLB',logo:'KLB',name:'KienlongBank',full:'Ngân hàng TMCP Kiên Long'},
    {code:'NCB',logo:'NCB',name:'NCB',full:'Ngân hàng TMCP Quốc Dân'},
    {code:'PGB',logo:'PGB',name:'PGBank',full:'Ngân hàng TMCP Thịnh vượng và Phát triển'},
    {code:'SGB',logo:'SGICB',name:'Saigonbank',full:'Ngân hàng TMCP Sài Gòn Công Thương'},
    {code:'SCB',logo:'SCB',name:'SCB',full:'Ngân hàng TMCP Sài Gòn'},
    {code:'VKK',logo:'DOB',name:'Vikki Bank',full:'Ngân hàng Số Vikki (DongA Bank)'},
    {code:'GPB',logo:'GPB',name:'GPBank',full:'Ngân hàng TNHH MTV Dầu khí Toàn cầu'},
    {code:'VCN',logo:'VCBNeo',name:'VCBNeo',full:'Ngân hàng Số VCBNeo (CBBank)'},
    {code:'MBV',logo:'MBV',name:'MBV',full:'Ngân hàng TNHH MTV Việt Nam Hiện Đại (OceanBank)'},
    {code:'CAKE',logo:'CAKE',name:'Cake by VPBank',full:'Ngân hàng số Cake by VPBank'},
    {code:'TIMO',logo:'TIMO',name:'Timo',full:'Ngân hàng số Timo by BVBank'},
    {code:'TNEX',logo:'TNEX',name:'TNEX',full:'Ngân hàng số TNEX by MSB'},
    {code:'UBANK',logo:'Ubank',name:'Ubank by VPBank',full:'Ngân hàng số Ubank by VPBank'},
    {code:'SHBVN',logo:'SHBVN',name:'Shinhan Bank',full:'Ngân hàng TNHH MTV Shinhan Việt Nam'},
    {code:'WRB',logo:'WVN',name:'Woori Bank',full:'Ngân hàng TNHH MTV Woori Việt Nam'},
    {code:'HSBC',logo:'HSBC',name:'HSBC',full:'Ngân hàng TNHH MTV HSBC Việt Nam'},
    {code:'SCVN',logo:'SCVN',name:'Standard Chartered',full:'Ngân hàng TNHH MTV Standard Chartered Việt Nam'},
    {code:'UOB',logo:'UOB',name:'UOB Vietnam',full:'Ngân hàng TNHH MTV United Overseas Bank Việt Nam'},
    {code:'PBVN',logo:'PBVN',name:'Public Bank',full:'Ngân hàng TNHH MTV Public Việt Nam'},
    {code:'CIMB',logo:'CIMB',name:'CIMB Vietnam',full:'Ngân hàng TNHH MTV CIMB Việt Nam'},
    {code:'HLB',logo:'HLBVN',name:'Hong Leong Bank',full:'Ngân hàng TNHH MTV Hong Leong Việt Nam'},
    {code:'KBK',logo:'KBank',name:'KBank',full:'Ngân hàng Đại chúng TNHH Kasikornbank'},
    {code:'IVB',logo:'IVB',name:'Indovina Bank',full:'Ngân hàng TNHH Indovina'},
    {code:'VRB',logo:'VRB',name:'VRB',full:'Ngân hàng Liên doanh Việt - Nga'},
  ].sort((a,b)=>a.name.localeCompare(b.name,'vi',{sensitivity:'base'}));
  const foldText=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
  const scoreBank=(bank,q)=>{
    if(!q)return 1;
    const code=foldText(bank.code), name=foldText(bank.name), full=foldText(bank.full);
    const hay=`${code} ${name} ${full}`;
    if(code===q||name===q)return 1000;
    if(code.startsWith(q))return 850-code.length;
    if(name.startsWith(q))return 800-name.length;
    if(name.includes(q))return 650-name.indexOf(q);
    if(full.includes(q))return 500-full.indexOf(q);
    const tokens=q.split(' ').filter(Boolean);
    if(tokens.length>1 && tokens.every(t=>hay.includes(t)))return 420;
    // Fuzzy subsequence score for abbreviations / typos
    let qi=0,streak=0,bonus=0;
    for(let i=0;i<hay.length && qi<q.length;i++){
      if(hay[i]===q[qi]){qi++;streak++;bonus+=streak*4;}else{streak=0;}
    }
    return qi===q.length ? 200+bonus : 0;
  };
  const BANK_PAGE_SIZE=5;
  const bankElCache=new Map();
  let bankMatches=[],bankActiveIdx=-1,bankOffset=0,bankWheelAcc=0,bankTouchY=null,bankTouchSwiped=false;
  const closeBankList=()=>{
    if(!bankDropdown||!bankSearchInput)return;
    bankDropdown.hidden=true;
    bankSearchInput.setAttribute('aria-expanded','false');
    bankActiveIdx=-1;
    bankOffset=0;
    bankWheelAcc=0;
  };
  const setSelectedBankLogo=bank=>{
    if(!bankSelectedLogo||!bankSearchIcon)return;
    const img=bankSelectedLogo.querySelector('img');
    if(bank && bank.logo && img){
      img.onerror=()=>{
        bankSelectedLogo.hidden=true;
        bankSearchIcon.hidden=false;
        bankPicker?.classList.remove('has-logo');
      };
      img.src=bankLogoUrl(bank.logo);
      img.alt=bank.name;
      bankSelectedLogo.hidden=false;
      bankSearchIcon.hidden=true;
      bankPicker?.classList.add('has-logo');
    } else {
      bankSelectedLogo.hidden=true;
      bankSearchIcon.hidden=false;
      bankPicker?.classList.remove('has-logo');
    }
  };
  const selectBank=bank=>{
    if(!bankSearchInput||!bankValueInput)return;
    bankValueInput.value=bank.name;
    bankSearchInput.value=`${bank.name} (${bank.code})`;
    bankSearchInput.setCustomValidity('');
    setSelectedBankLogo(bank);
    if(bankClearBtn)bankClearBtn.hidden=false;
    closeBankList();
    bankSearchInput.blur();
    if(result)result.hidden=true;
  };
  const getBankOptionEl=bank=>{
    if(bankElCache.has(bank.code))return bankElCache.get(bank.code);
    const opt=document.createElement('button');
    opt.type='button';
    opt.className='us-bank-option';
    opt.setAttribute('role','option');
    const logoWrap=document.createElement('span');
    logoWrap.className='us-bank-logo';
    const img=document.createElement('img');
    img.src=bankLogoUrl(bank.logo);
    img.alt=bank.name;
    img.addEventListener('error',()=>{logoWrap.classList.add('is-fallback');logoWrap.textContent=bank.code;});
    logoWrap.append(img);
    const text=document.createElement('span');
    text.className='us-bank-text';
    text.innerHTML=`<strong>${bank.name} <span class="us-bank-code-inline">${bank.code}</span></strong><small>${bank.full}</small>`;
    opt.append(logoWrap,text);
    opt.addEventListener('mouseenter',()=>{
      const idx=Number(opt.dataset.bankIdx);
      if(!Number.isNaN(idx) && idx!==bankActiveIdx){
        bankActiveIdx=idx;
        bankDropdown?.querySelectorAll('.us-bank-option').forEach(el=>{
          el.classList.toggle('is-highlighted',Number(el.dataset.bankIdx)===bankActiveIdx);
        });
      }
    });
    opt.addEventListener('mousedown',e=>{e.preventDefault();selectBank(bank);});
    opt.addEventListener('click',e=>{
      if(bankTouchSwiped){e.preventDefault();return;}
      if(!bankDropdown?.hidden)selectBank(bank);
    });
    bankElCache.set(bank.code,opt);
    return opt;
  };
  const renderBankWindow=()=>{
    if(!bankDropdown)return;
    const maxOffset=Math.max(0,bankMatches.length-BANK_PAGE_SIZE);
    bankOffset=Math.max(0,Math.min(bankOffset,maxOffset));
    bankDropdown.replaceChildren();
    if(!bankMatches.length){
      const empty=document.createElement('div');
      empty.className='us-bank-empty';
      empty.textContent='Không tìm thấy ngân hàng phù hợp — thử nhập tên khác.';
      bankDropdown.append(empty);
      return;
    }
    const list=document.createElement('div');
    list.className='us-bank-list';
    const visible=bankMatches.slice(bankOffset,bankOffset+BANK_PAGE_SIZE);
    visible.forEach((bank,i)=>{
      const idx=bankOffset+i;
      const opt=getBankOptionEl(bank);
      const isSelected=bankValueInput?.value===bank.name;
      opt.dataset.bankIdx=String(idx);
      opt.classList.toggle('is-highlighted',idx===bankActiveIdx);
      opt.classList.toggle('is-selected',isSelected);
      opt.setAttribute('aria-selected',String(isSelected));
      list.append(opt);
    });
    bankDropdown.append(list);
    if(maxOffset>0){
      const track=document.createElement('div');
      track.className='us-bank-track';
      track.setAttribute('aria-hidden','true');
      const thumb=document.createElement('div');
      thumb.className='us-bank-thumb';
      const thumbPct=Math.max(14,(BANK_PAGE_SIZE/bankMatches.length)*100);
      const topPct=(bankOffset/maxOffset)*(100-thumbPct);
      thumb.style.height=`${thumbPct}%`;
      thumb.style.top=`${topPct}%`;
      track.append(thumb);
      const jumpToTrackY=(clientY,rect)=>{
        const ratio=Math.max(0,Math.min(1,(clientY-rect.top)/Math.max(1,rect.height)));
        const next=Math.round(ratio*maxOffset);
        if(next!==bankOffset){bankOffset=next;renderBankWindow();}
      };
      track.addEventListener('mousedown',e=>{
        e.preventDefault();
        const rect=track.getBoundingClientRect();
        jumpToTrackY(e.clientY,rect);
        const onMove=ev=>jumpToTrackY(ev.clientY,rect);
        const onUp=()=>{window.removeEventListener('mousemove',onMove);window.removeEventListener('mouseup',onUp);};
        window.addEventListener('mousemove',onMove);
        window.addEventListener('mouseup',onUp);
      });
      track.addEventListener('touchstart',e=>{
        if(e.touches.length!==1)return;
        e.preventDefault();
        const rect=track.getBoundingClientRect();
        jumpToTrackY(e.touches[0].clientY,rect);
        const onMove=ev=>{if(ev.touches.length===1){ev.preventDefault();jumpToTrackY(ev.touches[0].clientY,rect);}};
        const onEnd=()=>{window.removeEventListener('touchmove',onMove);window.removeEventListener('touchend',onEnd);};
        window.addEventListener('touchmove',onMove,{passive:false});
        window.addEventListener('touchend',onEnd);
      },{passive:false});
      bankDropdown.append(track);
    }
  };
  const stepBankWindow=delta=>{
    const maxOffset=Math.max(0,bankMatches.length-BANK_PAGE_SIZE);
    if(maxOffset<=0)return;
    const next=Math.max(0,Math.min(bankOffset+delta,maxOffset));
    if(next!==bankOffset){
      bankOffset=next;
      if(bankActiveIdx<bankOffset)bankActiveIdx=bankOffset;
      else if(bankActiveIdx>=bankOffset+BANK_PAGE_SIZE)bankActiveIdx=bankOffset+BANK_PAGE_SIZE-1;
      renderBankWindow();
    }
  };
  const renderBankList=query=>{
    if(!bankDropdown||!bankSearchInput)return;
    const q=foldText(query);
    bankMatches=vnBanks
      .map(bank=>({bank,score:scoreBank(bank,q)}))
      .filter(item=>item.score>0)
      .sort((a,b)=>b.score-a.score || a.bank.name.localeCompare(b.bank.name,'vi',{sensitivity:'base'}))
      .map(item=>item.bank);
    bankActiveIdx=bankMatches.length?0:-1;
    bankOffset=0;
    bankWheelAcc=0;
    renderBankWindow();
    bankDropdown.hidden=false;
    bankSearchInput.setAttribute('aria-expanded','true');
  };
  const highlightBankOption=nextIdx=>{
    if(!bankMatches.length||!bankDropdown)return;
    bankActiveIdx=(nextIdx+bankMatches.length)%bankMatches.length;
    if(bankActiveIdx<bankOffset)bankOffset=bankActiveIdx;
    else if(bankActiveIdx>=bankOffset+BANK_PAGE_SIZE)bankOffset=bankActiveIdx-BANK_PAGE_SIZE+1;
    renderBankWindow();
  };
  if(bankSearchInput && bankDropdown){
    bankDropdown.addEventListener('wheel',e=>{
      e.preventDefault();
      e.stopPropagation();
      if(Math.abs(e.deltaY)>=40){
        bankWheelAcc=0;
        stepBankWindow(e.deltaY>0?1:-1);
      } else {
        bankWheelAcc+=e.deltaY;
        if(Math.abs(bankWheelAcc)>=36){
          stepBankWindow(bankWheelAcc>0?1:-1);
          bankWheelAcc=0;
        }
      }
    },{passive:false});
    bankDropdown.addEventListener('touchstart',e=>{
      bankTouchSwiped=false;
      if(e.touches.length===1)bankTouchY=e.touches[0].clientY;
    },{passive:true});
    bankDropdown.addEventListener('touchmove',e=>{
      if(bankTouchY===null||e.touches.length!==1)return;
      const dy=bankTouchY-e.touches[0].clientY;
      if(Math.abs(dy)>=34){
        e.preventDefault();
        bankTouchSwiped=true;
        stepBankWindow(dy>0?1:-1);
        bankTouchY=e.touches[0].clientY;
      }
    },{passive:false});
    bankDropdown.addEventListener('touchend',()=>{bankTouchY=null;},{passive:true});
    const openBankPickerForEdit=()=>{
      const hasSelected=Boolean(bankValueInput?.value && bankSearchInput.value.startsWith(bankValueInput.value));
      if(hasSelected){
        bankSearchInput.select();
        renderBankList('');
      } else {
        renderBankList(bankSearchInput.value);
      }
    };
    bankSearchInput.addEventListener('focus',openBankPickerForEdit);
    bankSearchInput.addEventListener('click',()=>{
      if(bankValueInput?.value && bankSearchInput.value.startsWith(bankValueInput.value)){
        bankSearchInput.select();
        if(bankDropdown.hidden)renderBankList('');
      } else if(bankDropdown.hidden){
        renderBankList(bankSearchInput.value);
      }
    });
    bankSearchInput.addEventListener('input',()=>{
      if(bankValueInput)bankValueInput.value='';
      setSelectedBankLogo(null);
      bankSearchInput.setCustomValidity('');
      if(bankClearBtn)bankClearBtn.hidden=!bankSearchInput.value;
      renderBankList(bankSearchInput.value);
    });
    bankSearchInput.addEventListener('keydown',e=>{
      if(bankDropdown.hidden && (e.key==='ArrowDown'||e.key==='ArrowUp')){renderBankList(bankSearchInput.value);return;}
      if(e.key==='ArrowDown'){e.preventDefault();highlightBankOption(bankActiveIdx+1);}
      else if(e.key==='ArrowUp'){e.preventDefault();highlightBankOption(bankActiveIdx-1);}
      else if(e.key==='PageDown'){e.preventDefault();stepBankWindow(BANK_PAGE_SIZE);}
      else if(e.key==='PageUp'){e.preventDefault();stepBankWindow(-BANK_PAGE_SIZE);}
      else if(e.key==='Enter' && !bankDropdown.hidden && bankMatches[bankActiveIdx]){e.preventDefault();selectBank(bankMatches[bankActiveIdx]);}
      else if(e.key==='Escape'){closeBankList();}
    });
    bankClearBtn?.addEventListener('click',()=>{
      bankSearchInput.value='';
      if(bankValueInput)bankValueInput.value='';
      setSelectedBankLogo(null);
      bankClearBtn.hidden=true;
      bankSearchInput.focus();
      renderBankList('');
    });
    document.addEventListener('click',e=>{
      if(bankPicker && !bankPicker.contains(e.target))closeBankList();
    });
  }
  let selectedPayKey='';
  const thumbs={
    storytelling:'/images/services/icons/storytelling.jpg',
    classbook:'/images/services/icons/classbook.jpg',
    portrait:'/images/services/icons/portrait.jpg',
    family:'/images/services/icons/family.jpg',
    'camera-hiring':'/images/services/icons/camera-hiring.jpg',
    'next-chapter':'/images/services/icons/next-chapter.jpg',
  };
  const syncSubmitState=()=>{
    const hasItems=cart.length>0;
    const hasMethod=Boolean(selectedPayKey);
    if(submitBtn){
      submitBtn.hidden=!hasMethod;
      submitBtn.disabled=!(hasItems && hasMethod);
    }
  };
  const demoPhoneInput=document.getElementById('us-demo-phone');
  const openMethodStep=(key,label,badge)=>{
    selectedPayKey=key||'';
    if(methodInput)methodInput.value=label||'';
    if(paySelectedBadge)paySelectedBadge.textContent=badge||label||'';
    if(payStep1)payStep1.hidden=Boolean(selectedPayKey);
    if(payStep2)payStep2.hidden=!selectedPayKey;
    document.querySelectorAll('[data-pay-panel]').forEach(panel=>{
      const isHidden=panel.dataset.payPanel!==selectedPayKey;
      panel.hidden=isHidden;
      panel.querySelectorAll('input, select, textarea').forEach(el=>{
        el.disabled=isHidden;
        if(typeof el.setCustomValidity==='function')el.setCustomValidity('');
      });
    });
    if(bankSearchInput)bankSearchInput.required=(selectedPayKey==='bank');
    if(momoPhoneInput)momoPhoneInput.required=(selectedPayKey==='momo');
    if(visaHolderInput)visaHolderInput.required=(selectedPayKey==='visa');
    if(visaNumberInput)visaNumberInput.required=(selectedPayKey==='visa');
    if(visaExpInput)visaExpInput.required=(selectedPayKey==='visa');
    if(visaCvvInput)visaCvvInput.required=(selectedPayKey==='visa');
    if(mcHolderInput)mcHolderInput.required=(selectedPayKey==='mastercard');
    if(mcNumberInput)mcNumberInput.required=(selectedPayKey==='mastercard');
    if(mcExpInput)mcExpInput.required=(selectedPayKey==='mastercard');
    if(mcCvvInput)mcCvvInput.required=(selectedPayKey==='mastercard');
    if(paypalEmailInput)paypalEmailInput.required=(selectedPayKey==='paypal');
    demoPhoneInput?.setCustomValidity('');
    document.getElementById('us-demo-date-display')?.setCustomValidity('');
    closeBankList();
    if(typeof closeDatePicker==='function')closeDatePicker();
    if(result)result.hidden=true;
    syncSubmitState();
  };
  document.querySelectorAll('[data-pay-method]').forEach(tile=>tile.addEventListener('click',()=>{
    openMethodStep(tile.dataset.payKey, tile.dataset.payMethod, tile.dataset.payBadge);
  }));
  const vnpayTypeInput=document.getElementById('us-pay-vnpay-type');
  document.querySelectorAll('[data-vnpay-value]').forEach(btn=>btn.addEventListener('click',()=>{
    if(vnpayTypeInput)vnpayTypeInput.value=btn.dataset.vnpayValue||'VNPay-QR';
    document.querySelectorAll('[data-vnpay-value]').forEach(other=>{
      const active=other===btn;
      other.classList.toggle('is-active',active);
      other.setAttribute('aria-pressed',String(active));
    });
    if(result)result.hidden=true;
  }));
  payBackBtn?.addEventListener('click',()=>openMethodStep('',''));
  const clearDialog=document.getElementById('us-cart-clear-dialog');
  const clearCancelBtn=document.getElementById('us-cart-clear-cancel');
  const clearConfirmBtn=document.getElementById('us-cart-clear-confirm');
  const doClearCart=()=>{
    cart=[];persist();syncCartBadge(false);render();announce('Đã xóa tất cả dịch vụ khỏi giỏ hàng.');
  };
  clearBtn?.addEventListener('click',()=>{
    if(!cart.length)return;
    if(clearDialog && typeof clearDialog.showModal==='function'){
      clearDialog.showModal();
    } else if(window.confirm('Bạn có chắc chắn muốn xóa tất cả dịch vụ trong giỏ hàng?')){
      doClearCart();
    }
  });
  clearCancelBtn?.addEventListener('click',()=>clearDialog?.close());
  clearConfirmBtn?.addEventListener('click',()=>{clearDialog?.close();doClearCart();});
  clearDialog?.addEventListener('click',e=>{
    if(e.target===clearDialog)clearDialog.close();
  });
  const create=(tag,className,text)=>{const element=document.createElement(tag);if(className)element.className=className;if(text!==undefined)element.textContent=text;return element;};
  const render=()=>{
    container.replaceChildren(); let total=0;
    for(const item of cart){
      const {lineKey,id,qty}=item;
      const service=byId.get(id); if(!service)continue;
      total+=service.price*qty;
      const row=create('article','us-cart-item');

      const thumb=create('a','us-cart-thumb');
      thumb.href=`/services/${service.id}/`;
      thumb.setAttribute('aria-label',`Xem chi tiết ${service.name}`);
      if(thumbs[service.id]){
        const img=document.createElement('img');
        img.src=thumbs[service.id];
        img.alt=service.name;
        img.loading='lazy';
        thumb.append(img);
      } else {
        thumb.textContent='US';
      }

      const info=create('div','us-cart-info');
      const title=create('h3','');
      const titleLink=create('a','',service.name);
      titleLink.href=`/services/${service.id}/`;
      title.append(titleLink);
      info.append(title,create('p','',`${money(service.price)} / ${service.unit}${service.limit ? ` · ${service.limit}` : ''}`));
      const neededConcepts=CONCEPT_LIMITS[service.id]||0;
      if(neededConcepts>0){
        const chosen=item.concepts||[];
        const conceptRow=create('div','us-cart-concepts');
        if(chosen.length>=neededConcepts){
          chosen.forEach((c,idx)=>{
            const prefix=neededConcepts>1?`Concept ${idx+1}: `:'Concept: ';
            conceptRow.append(create('span','us-cart-concept-tag',`${prefix}${c.title}`));
          });
        } else {
          conceptRow.append(create('span','us-cart-concept-tag is-missing',`Chưa chọn đủ ${neededConcepts} concept`));
        }
        const editBtn=create('button','us-cart-concept-edit',chosen.length>=neededConcepts?'Đổi concept':'Chọn concept');
        editBtn.type='button';
        editBtn.addEventListener('click',()=>{
          openConceptPicker({
            service,
            requiredCount:neededConcepts,
            mode:'edit',
            initial:chosen,
            onConfirm:nextChosen=>{
              const res=updateLineConcepts(lineKey,nextChosen);
              persist();syncCartBadge(false);render();
              const names=nextChosen.map(c=>c.title).join(' · ');
              announce(res==='merged'
                ?`Đã gộp vào mục ${service.name} (${names}) trong giỏ hàng.`
                :`Đã cập nhật concept cho ${service.name}: ${names}.`);
            },
          });
        });
        conceptRow.append(editBtn);
        info.append(conceptRow);
      }

      const stepper=create('div','us-cart-stepper');
      stepper.setAttribute('role','group');
      stepper.setAttribute('aria-label',`Số lượng ${service.name}`);
      const dec=create('button','us-cart-step-btn','−'); dec.type='button'; dec.setAttribute('aria-label',`Giảm số ${service.unit}`);
      const input=create('input',''); input.type='number';input.min=String(service.min);input.max='99';input.step='1';input.value=String(qty);input.required=true;input.setAttribute('aria-label',`Số ${service.unit} — ${service.name}`);
      const inc=create('button','us-cart-step-btn','+'); inc.type='button'; inc.setAttribute('aria-label',`Tăng số ${service.unit}`);
      const updateQty=next=>{
        const target=cart.find(x=>x.lineKey===lineKey);
        if(!target)return;
        if(!Number.isInteger(next)||next<service.min||next>99){input.value=String(target.qty);announce(`Chọn từ ${service.min} đến 99 ${service.unit}.`);return;}
        target.qty=next;persist();render();
      };
      dec.addEventListener('click',()=>updateQty(Math.max(service.min,item.qty-1)));
      inc.addEventListener('click',()=>updateQty(Math.min(99,item.qty+1)));
      input.addEventListener('change',()=>updateQty(Number(input.value)));
      stepper.append(dec,input,inc);

      const lineTotal=create('strong','us-cart-line-total',money(service.price*qty));

      const remove=create('button','us-cart-remove');
      remove.type='button';
      remove.setAttribute('aria-label',`Xóa ${service.name}`);
      remove.title=`Xóa ${service.name}`;
      remove.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>';
      remove.addEventListener('click',()=>{
        cart=cart.filter(x=>x.lineKey!==lineKey);
        persist();syncCartBadge(false);render();
        announce(`Đã xóa ${service.name} khỏi giỏ hàng.`);
      });

      row.append(thumb,info,stepper,lineTotal,remove);
      container.append(row);
    }
    const count=cart.length;
    document.getElementById('us-cart-empty').hidden=count>0;
    if(clearBtn)clearBtn.hidden=count===0;
    if(countText)countText.textContent=count?`Bạn đang có ${count} dịch vụ trong giỏ hàng`:'Chưa có dịch vụ nào được chọn';
    const formatted=money(total);
    if(subtotalEl)subtotalEl.textContent=formatted;
    if(totalEl)totalEl.textContent=formatted;
    if(btnTotalEl)btnTotalEl.textContent=formatted;
    syncSubmitState();
    result.hidden=true;
  };
  const dateInput=document.getElementById('us-demo-date');
  const dateDisplay=document.getElementById('us-demo-date-display');
  const datePicker=document.getElementById('us-date-picker');
  const datePopover=document.getElementById('us-date-popover');
  const dateToggle=document.getElementById('us-date-toggle');
  const now=new Date();
  const todayDate=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const pad2=n=>String(n).padStart(2,'0');
  const toIsoDate=d=>`${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;
  const toViDate=d=>`${pad2(d.getDate())}/${pad2(d.getMonth()+1)}/${d.getFullYear()}`;
  const today=toIsoDate(todayDate);
  let dateViewYear=todayDate.getFullYear(),dateViewMonth=todayDate.getMonth();
  var closeDatePicker=()=>{
    if(!datePopover||!dateDisplay)return;
    datePopover.hidden=true;
    dateDisplay.setAttribute('aria-expanded','false');
    datePicker?.classList.remove('is-open');
  };
  const setSelectedDate=d=>{
    if(!dateInput||!dateDisplay)return;
    if(d){
      dateInput.value=toIsoDate(d);
      dateDisplay.value=toViDate(d);
      dateDisplay.setCustomValidity('');
      dateViewYear=d.getFullYear();
      dateViewMonth=d.getMonth();
    } else {
      dateInput.value='';
      dateDisplay.value='';
    }
    if(result)result.hidden=true;
    closeDatePicker();
  };
  const renderDateCalendar=()=>{
    if(!datePopover)return;
    const isCurrentMonth=dateViewYear===todayDate.getFullYear() && dateViewMonth===todayDate.getMonth();
    const head=create('div','us-date-head');
    head.append(create('span','us-date-title',`Tháng ${dateViewMonth+1}, ${dateViewYear}`));
    const nav=create('div','us-date-nav');
    const prevBtn=create('button','us-date-nav-btn');
    prevBtn.type='button';
    prevBtn.setAttribute('aria-label','Tháng trước');
    prevBtn.disabled=isCurrentMonth;
    prevBtn.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m10 3-5 5 5 5"/></svg>';
    prevBtn.addEventListener('click',()=>{
      if(dateViewMonth===0){dateViewMonth=11;dateViewYear--;}else{dateViewMonth--;}
      renderDateCalendar();
    });
    const nextBtn=create('button','us-date-nav-btn');
    nextBtn.type='button';
    nextBtn.setAttribute('aria-label','Tháng sau');
    nextBtn.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 3 5 5-5 5"/></svg>';
    nextBtn.addEventListener('click',()=>{
      if(dateViewMonth===11){dateViewMonth=0;dateViewYear++;}else{dateViewMonth++;}
      renderDateCalendar();
    });
    nav.append(prevBtn,nextBtn);
    head.append(nav);

    const weekdays=create('div','us-date-weekdays');
    ['T2','T3','T4','T5','T6','T7','CN'].forEach(w=>weekdays.append(create('span','',w)));

    const grid=create('div','us-date-grid');
    const firstOfMonth=new Date(dateViewYear,dateViewMonth,1);
    const startOffset=(firstOfMonth.getDay()+6)%7;
    const daysInMonth=new Date(dateViewYear,dateViewMonth+1,0).getDate();
    const totalCells=Math.ceil((startOffset+daysInMonth)/7)*7;
    const selectedIso=dateInput?.value||'';
    for(let i=0;i<totalCells;i++){
      const cellDate=new Date(dateViewYear,dateViewMonth,1-startOffset+i);
      const iso=toIsoDate(cellDate);
      const isOutside=cellDate.getMonth()!==dateViewMonth;
      const isPast=cellDate<todayDate;
      const btn=create('button','us-date-day',String(cellDate.getDate()));
      btn.type='button';
      if(isOutside)btn.classList.add('is-outside');
      if(iso===today)btn.classList.add('is-today');
      if(iso===selectedIso)btn.classList.add('is-selected');
      if(isPast){btn.disabled=true;}
      else{btn.addEventListener('click',()=>setSelectedDate(cellDate));}
      grid.append(btn);
    }

    const foot=create('div','us-date-foot');
    const clearDateBtn=create('button','us-date-foot-btn us-date-foot-clear','Xóa');
    clearDateBtn.type='button';
    clearDateBtn.addEventListener('click',()=>setSelectedDate(null));
    const todayBtn=create('button','us-date-foot-btn us-date-foot-today','Hôm nay');
    todayBtn.type='button';
    todayBtn.addEventListener('click',()=>setSelectedDate(todayDate));
    foot.append(clearDateBtn,todayBtn);

    datePopover.replaceChildren(head,weekdays,grid,foot);
  };
  const openDatePicker=()=>{
    if(!datePopover||!dateDisplay)return;
    if(dateInput?.value){
      const [y,m]=dateInput.value.split('-').map(Number);
      if(y&&m){dateViewYear=y;dateViewMonth=m-1;}
    } else {
      dateViewYear=todayDate.getFullYear();
      dateViewMonth=todayDate.getMonth();
    }
    renderDateCalendar();
    datePopover.hidden=false;
    dateDisplay.setAttribute('aria-expanded','true');
    datePicker?.classList.add('is-open');
    if(matchMedia('(pointer: coarse)').matches)dateDisplay.blur();
  };
  if(dateDisplay && datePopover){
    dateDisplay.addEventListener('click',()=>{
      if(datePopover.hidden)openDatePicker();
      else closeDatePicker();
    });
    dateToggle?.addEventListener('click',()=>{
      if(datePopover.hidden)openDatePicker();
      else closeDatePicker();
      if(!matchMedia('(pointer: coarse)').matches)dateDisplay.focus();
    });
    dateDisplay.addEventListener('keydown',e=>{
      if(e.key==='Tab')return;
      if(e.key==='Escape'){closeDatePicker();return;}
      if(e.key==='Enter'||e.key===' '||e.key==='ArrowDown'){e.preventDefault();openDatePicker();return;}
      e.preventDefault();
    });
    document.addEventListener('click',e=>{
      if(datePicker && !datePicker.contains(e.target))closeDatePicker();
    });
  }
  const qrDialog=document.getElementById('us-qr-dialog');
  const qrCloseBtn=document.getElementById('us-qr-close');
  const qrImg=document.getElementById('us-qr-img');
  const qrLink=document.getElementById('us-qr-link');
  const qrOpenBtn=document.getElementById('us-qr-open-btn');
  const qrMethodEl=document.getElementById('us-qr-method');
  const qrOrderEl=document.getElementById('us-qr-order');
  const qrAmountEl=document.getElementById('us-qr-amount');
  const qrPendingEl=document.getElementById('us-qr-pending');
  const qrDoneEl=document.getElementById('us-qr-done');
  const qrDoneDetailEl=document.getElementById('us-qr-done-detail');
  const qrDoneSubEl=document.getElementById('us-qr-done-sub');
  const qrDoneCloseBtn=document.getElementById('us-qr-done-close');
  const qrTitleEl=document.getElementById('us-qr-dialog-title');
  const qrKickerEl=qrDialog?.querySelector('.us-qr-kicker');
  let pendingQrOrder=null,qrEventSource=null,qrPollTimer=null,qrAutoCloseTimer=null,qrCompleted=false;
  const stopQrWatchers=()=>{
    if(qrEventSource){try{qrEventSource.close();}catch{} qrEventSource=null;}
    if(qrPollTimer){clearInterval(qrPollTimer);qrPollTimer=null;}
  };
  const stopQrAutoClose=()=>{
    if(qrAutoCloseTimer){clearInterval(qrAutoCloseTimer);qrAutoCloseTimer=null;}
  };
  const finishAndGoHome=()=>{
    stopQrAutoClose();
    stopQrWatchers();
    qrCompleted=false;
    location.href='/';
  };
  const completeCheckout=order=>{
    if(!order)return;
    pendingQrOrder=null;
    stopQrWatchers();
    recordOrder({
      orderId:order.orderId,
      createdAt:new Date().toISOString(),
      name:order.name||'',
      phone:order.phone||'',
      date:order.date||'',
      method:order.method||'',
      extra:order.extra||'',
      amount:order.amount||'0 ₫',
      items:order.items||[],
    });
    cart=[];
    persist();
    syncCartBadge(false);
    render();
    const summaryText=`Cảm ơn ${order.name||'bạn'}! Thanh toán thành công cho ${order.count} dịch vụ (${order.amount} · ${order.method}${order.extra}).`;
    if(resultDetail)resultDetail.textContent=summaryText;
    result.hidden=false;
    if(qrDialog && typeof qrDialog.showModal==='function' && qrPendingEl && qrDoneEl){
      qrCompleted=true;
      qrPendingEl.hidden=true;
      qrDoneEl.hidden=false;
      if(qrKickerEl)qrKickerEl.textContent=`US STUDIO · ${String(order.method||'PAYMENT').toUpperCase()}`;
      if(qrTitleEl)qrTitleEl.textContent='Xác nhận hoàn tất';
      if(qrDoneDetailEl)qrDoneDetailEl.textContent=summaryText;
      let left=10;
      const paintCountdown=()=>{
        if(qrDoneSubEl)qrDoneSubEl.textContent=`Tự động về trang chủ sau ${left} giây`;
        if(qrDoneCloseBtn)qrDoneCloseBtn.textContent=`Đóng (${left}s)`;
      };
      paintCountdown();
      stopQrAutoClose();
      if(!qrDialog.open)qrDialog.showModal();
      qrAutoCloseTimer=setInterval(()=>{
        left-=1;
        if(left<=0){
          finishAndGoHome();
        } else {
          paintCountdown();
        }
      },1000);
      return;
    }
    if(qrDialog?.open)qrDialog.close();
    result.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});
  };
  const handleQrPaid=payload=>{
    if(!pendingQrOrder || !payload || payload.status!=='paid')return;
    if(payload.order===pendingQrOrder.orderId)completeCheckout(pendingQrOrder);
  };
  const pollQrOnce=async order=>{
    if(!order || !pendingQrOrder || pendingQrOrder.orderId!==order.orderId)return;
    try{
      const saved=JSON.parse(localStorage.getItem('us-studio-qr-paid')||'null');
      if(saved)handleQrPaid(saved);
    }catch{}
    if(!pendingQrOrder)return;
    const expected=`paid:${order.orderId}`;
    try{
      const res=await fetch(`https://ntfy.sh/${encodeURIComponent(order.topic)}/json?poll=1&since=all`);
      if(!res.ok)return;
      const text=await res.text();
      text.trim().split('\n').forEach(line=>{
        if(!line || !pendingQrOrder)return;
        try{
          const data=JSON.parse(line);
          if(data.event==='message' && String(data.message||'').trim()===expected)completeCheckout(pendingQrOrder);
        }catch{}
      });
    }catch{}
  };
  const startQrWatchers=order=>{
    stopQrWatchers();
    const expected=`paid:${order.orderId}`;
    const checkMessage=raw=>{
      if(!pendingQrOrder)return;
      if(raw===expected)completeCheckout(pendingQrOrder);
    };
    try{
      qrEventSource=new EventSource(`https://ntfy.sh/${encodeURIComponent(order.topic)}/sse?since=all`);
      qrEventSource.onmessage=e=>{
        try{
          const data=JSON.parse(e.data||'{}');
          if(data.event==='message')checkMessage(String(data.message||'').trim());
        }catch{}
      };
    }catch{}
    qrPollTimer=setInterval(()=>{
      if(!pendingQrOrder)return stopQrWatchers();
      pollQrOnce(order);
    },2500);
  };
  const syncPendingQrOnResume=()=>{
    if(pendingQrOrder && document.visibilityState!=='hidden')pollQrOnce(pendingQrOrder);
  };
  document.addEventListener('visibilitychange',syncPendingQrOnResume);
  window.addEventListener('focus',syncPendingQrOnResume);
  try{
    const payChannel=new BroadcastChannel('us-studio-pay');
    payChannel.addEventListener('message',e=>handleQrPaid(e.data));
  }catch{}
  qrCloseBtn?.addEventListener('click',()=>{
    if(qrCompleted){finishAndGoHome();return;}
    pendingQrOrder=null;stopQrWatchers();stopQrAutoClose();qrDialog?.close();
  });
  qrDoneCloseBtn?.addEventListener('click',finishAndGoHome);
  qrDoneEl?.querySelector('a')?.addEventListener('click',()=>{stopQrAutoClose();stopQrWatchers();qrCompleted=false;});
  qrDialog?.addEventListener('close',()=>{
    const wasDone=qrCompleted;
    pendingQrOrder=null;stopQrWatchers();stopQrAutoClose();qrCompleted=false;
    if(wasDone)location.href='/';
  });
  qrDialog?.addEventListener('click',e=>{
    if(e.target===qrDialog){
      if(qrCompleted){finishAndGoHome();return;}
      pendingQrOrder=null;stopQrWatchers();stopQrAutoClose();qrDialog.close();
    }
  });
  form.addEventListener('input',()=>{
    result.hidden=true;
    dateDisplay?.setCustomValidity('');
    demoPhoneInput?.setCustomValidity('');
    momoPhoneInput?.setCustomValidity('');
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();if(!cart.length || !selectedPayKey)return;
    for(const item of cart){
      const needed=CONCEPT_LIMITS[item.id]||0;
      if(needed>0 && (item.concepts?.length||0)<needed){
        const svc=byId.get(item.id);
        if(svc){
          announce(`Vui lòng chọn đủ ${needed} concept cho ${svc.name} trước khi thanh toán.`);
          openConceptPicker({
            service:svc,
            requiredCount:needed,
            mode:'edit',
            initial:item.concepts||[],
            onConfirm:nextChosen=>{
              updateLineConcepts(item.lineKey,nextChosen);
              persist();syncCartBadge(false);render();
              announce(`Đã chọn concept cho ${svc.name}: ${nextChosen.map(c=>c.title).join(' · ')}.`);
            },
          });
          return;
        }
      }
    }
    const vnPhoneRe=/^(?:0\d{9}|\+84\d{9})$/;
    if(selectedPayKey==='bank' && bankSearchInput){
      if(!bankValueInput?.value){
        const best=bankMatches[0];
        if(best && bankSearchInput.value.trim()){selectBank(best);}
        else{bankSearchInput.setCustomValidity('Vui lòng chọn một ngân hàng từ danh sách.');}
      }
    }
    if(selectedPayKey==='momo' && momoPhoneInput){
      const mp=momoPhoneInput.value.replace(/[\s().-]/g,'');
      momoPhoneInput.setCustomValidity(vnPhoneRe.test(mp)?'':'Nhập số điện thoại Ví Momo gồm 10 chữ số hoặc bắt đầu bằng +84.');
    }
    if(demoPhoneInput){
      const dp=demoPhoneInput.value.replace(/[\s().-]/g,'');
      demoPhoneInput.setCustomValidity(vnPhoneRe.test(dp)?'':'Nhập số điện thoại Việt Nam gồm 10 chữ số hoặc bắt đầu bằng +84.');
    }
    if(dateDisplay){
      if(!dateInput?.value)dateDisplay.setCustomValidity('Vui lòng chọn ngày dự kiến.');
      else if(dateInput.value<today)dateDisplay.setCustomValidity('Vui lòng chọn ngày hôm nay hoặc sau đó.');
      else dateDisplay.setCustomValidity('');
    }
    if(selectedPayKey==='visa' || selectedPayKey==='mastercard'){
      const numEl=selectedPayKey==='visa'?visaNumberInput:mcNumberInput;
      const expEl=selectedPayKey==='visa'?visaExpInput:mcExpInput;
      const cvvEl=selectedPayKey==='visa'?visaCvvInput:mcCvvInput;
      const numDigits=(numEl?.value||'').replace(/\D/g,'');
      if(numEl)numEl.setCustomValidity(numDigits.length===16?'':'Vui lòng nhập đủ 16 chữ số thẻ.');
      const expMatch=/^(0[1-9]|1[0-2])\/(\d{2})$/.test(expEl?.value||'');
      if(expEl)expEl.setCustomValidity(expMatch?'':'Nhập ngày hết hạn theo định dạng MM/YY.');
      const cvvDigits=(cvvEl?.value||'').replace(/\D/g,'');
      if(cvvEl)cvvEl.setCustomValidity(cvvDigits.length>=3 && cvvDigits.length<=4?'':'Vui lòng nhập mã CVV gồm 3–4 chữ số.');
    }
    if(!form.reportValidity())return;
    const name=document.getElementById('us-demo-name')?.value.trim();
    const method=methodInput?.value||'Chuyển khoản QR';
    let extra='';
    if(selectedPayKey==='bank') extra=` · ${document.getElementById('us-pay-bank')?.value||''}`;
    else if(selectedPayKey==='vnpay') extra=` · ${document.getElementById('us-pay-vnpay-type')?.value||''}`;
    else if(selectedPayKey==='momo') extra=` · Ví ${momoPhoneInput?.value.trim()||''}`;
    else if(selectedPayKey==='visa'){const last4=(visaNumberInput?.value||'').replace(/\D/g,'').slice(-4); extra=` · •••• ${last4}`;}
    else if(selectedPayKey==='mastercard'){const last4=(mcNumberInput?.value||'').replace(/\D/g,'').slice(-4); extra=` · •••• ${last4}`;}
    else if(selectedPayKey==='paypal') extra=` · ${paypalEmailInput?.value.trim()||''}`;
    const orderId=`US-${Math.floor(100000+Math.random()*900000)}`;
    const topic=`usstudio-pay-${orderId.replace(/[^a-zA-Z0-9]/g,'')}-${Math.random().toString(36).slice(2,8)}`;
    const orderItems=cart.map(({id,qty,concepts})=>{
      const svc=byId.get(id);
      return {id,name:svc.name,qty,unit:svc.unit,price:svc.price,subtotal:svc.price*qty,thumb:serviceIcons[id]||'',concepts:(concepts||[]).slice()};
    });
    const orderData={
      orderId,
      topic,
      name,
      phone:document.getElementById('us-demo-phone')?.value.trim()||'',
      date:dateDisplay?.value||'',
      method,
      extra,
      amount:totalEl?.textContent||'0 ₫',
      count:orderItems.length,
      items:orderItems,
    };
    if((selectedPayKey==='bank' || selectedPayKey==='vnpay') && qrDialog && typeof qrDialog.showModal==='function'){
      pendingQrOrder=orderData;
      qrCompleted=false;
      stopQrAutoClose();
      if(qrPendingEl)qrPendingEl.hidden=false;
      if(qrDoneEl)qrDoneEl.hidden=true;
      if(qrKickerEl)qrKickerEl.textContent=selectedPayKey==='vnpay'?'US STUDIO · VNPAY':'US STUDIO · VIETQR';
      if(qrTitleEl)qrTitleEl.textContent='Quét mã để thanh toán';
      const confirmUrl=`${location.origin}/pay-confirm/?order=${encodeURIComponent(orderData.orderId)}&topic=${encodeURIComponent(orderData.topic)}&amount=${encodeURIComponent(orderData.amount)}&method=${encodeURIComponent(orderData.method+orderData.extra)}&name=${encodeURIComponent(orderData.name||'Khách hàng')}`;
      const qrSrc=`https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&color=2e1065&bgcolor=ffffff&data=${encodeURIComponent(confirmUrl)}`;
      const qrHint=qrLink?.querySelector('.us-qr-frame-hint');
      if(qrHint)qrHint.textContent='Quét bằng điện thoại hoặc bấm vào mã QR';
      if(qrImg){
        qrImg.hidden=false;
        qrImg.onerror=()=>{
          qrImg.hidden=true;
          if(qrHint)qrHint.textContent='Không tải được ảnh QR — hãy bấm nút bên dưới để mở trang thanh toán';
        };
        qrImg.src=qrSrc;
      }
      if(qrLink)qrLink.href=confirmUrl;
      if(qrOpenBtn)qrOpenBtn.href=confirmUrl;
      if(qrMethodEl)qrMethodEl.textContent=`${orderData.method}${orderData.extra}`;
      if(qrOrderEl)qrOrderEl.textContent=orderData.orderId;
      if(qrAmountEl)qrAmountEl.textContent=orderData.amount;
      startQrWatchers(orderData);
      qrDialog.showModal();
      return;
    }
    completeCheckout(orderData);
  });
  window.addEventListener('storage',event=>{
    if(event.key==='us-studio-qr-paid' && event.newValue){
      try{handleQrPaid(JSON.parse(event.newValue));}catch{}
      return;
    }
    if(event.key!==key && event.key!==null)return;
    try{cart=normalizeCart(JSON.parse(event.newValue||'[]'));syncCartBadge(false);render();}catch{}
  });
  render();
})();
