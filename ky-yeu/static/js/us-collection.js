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
  document.querySelectorAll('[data-service-filter]').forEach(button=>button.addEventListener('click',()=>{
    document.querySelectorAll('[data-service-filter]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    let count=0;
    document.querySelectorAll('[data-service-category]').forEach(card=>{card.hidden=button.dataset.serviceFilter!=='all' && card.dataset.serviceCategory!==button.dataset.serviceFilter; if(!card.hidden)count++;});
    document.getElementById('us-service-count').textContent=`${count} dịch vụ`;
  }));
  document.querySelectorAll('[data-add-service]').forEach(button=>button.addEventListener('click',()=>{
    const service=byId.get(button.dataset.addService); if(!service)return;
    cart[service.id]=Math.min(99,cart[service.id] ? cart[service.id]+1 : service.min);
    const saved=persist();
    if(saved)announce(`Đã chọn ${service.name}: ${cart[service.id]} ${service.unit}. Xem tại Bộ sưu tập.`);
  }));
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
      info.append(create('h3','',service.name),create('p','',`${money(service.price)} / ${service.unit} · ${service.limit}`));
      const label=create('label','us-cart-quantity',`Số ${service.unit}`);
      const input=create('input',''); input.type='number';input.min=String(service.min);input.max='99';input.step='1';input.value=String(qty);input.required=true;input.setAttribute('aria-label',`Số ${service.unit} — ${service.name}`);
      input.addEventListener('change',()=>{
        const next=Number(input.value);
        if(!Number.isInteger(next)||next<service.min||next>99){input.value=String(cart[id]);announce(`Chọn từ ${service.min} đến 99 ${service.unit}.`);return;}
        cart[id]=next;persist();render();
      });
      label.append(input);
      const remove=create('button','us-small-button','Bỏ chọn');remove.type='button';remove.setAttribute('aria-label',`Bỏ ${service.name}`);
      remove.addEventListener('click',()=>{delete cart[id];persist();render();announce(`Đã bỏ ${service.name}.`);});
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
    try{cart=normalize(JSON.parse(event.newValue||'{}'));render();}catch{}
  });
  render();
})();
