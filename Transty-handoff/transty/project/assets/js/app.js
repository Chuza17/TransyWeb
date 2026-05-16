(function(){
  const SESSION_KEY = 'transy_session';
  const protectedPages = new Set(['mi-transy.html', 'mis-tickets.html', 'vender.html', 'checkout.html', 'confirmacion.html']);
  const rawPage = location.pathname.split('/').pop() || 'index.html';
  const currentPage = rawPage.includes('.') ? rawPage : `${rawPage}.html`;
  const inPagesFolder = location.pathname.replace(/\\/g, '/').includes('/pages/');
  const rootPrefix = inPagesFolder ? '../' : '';
  const params = new URLSearchParams(location.search);

  function splitTarget(target){
    const value = String(target || 'index.html');
    const hashIndex = value.indexOf('#');
    const beforeHash = hashIndex >= 0 ? value.slice(0, hashIndex) : value;
    const hash = hashIndex >= 0 ? value.slice(hashIndex) : '';
    const queryIndex = beforeHash.indexOf('?');
    const pathPart = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash;
    const query = queryIndex >= 0 ? beforeHash.slice(queryIndex) : '';
    const page = pathPart.split('/').pop() || 'index.html';
    return {page, suffix: `${query}${hash}`};
  }

  function logicalTarget(target){
    const {page, suffix} = splitTarget(target);
    return `${page}${suffix}`;
  }

  function pageUrl(target){
    const value = String(target || 'index.html');
    if(value.startsWith('http') || value.startsWith('#') || value.startsWith('mailto:') || value.startsWith('tel:')) return value;
    const {page, suffix} = splitTarget(value);
    return page === 'index.html'
      ? `${rootPrefix}index.html${suffix}`
      : `${rootPrefix}pages/${page}${suffix}`;
  }

  function readSession(){
    try{
      return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    }catch(e){
      return null;
    }
  }

  function writeSession(role){
    const user = role === 'admin'
      ? {name:'Maria Ops', email:'ops@transy.cr', role:'admin'}
      : {name:'Ana G.', email:'ana@transy.cr', role:'user'};
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    return user;
  }

  function nextFromHere(){
    return `${currentPage}${location.search || ''}${location.hash || ''}`;
  }

  function loginUrl(next){
    const target = logicalTarget(next || nextFromHere());
    return `${pageUrl('login.html')}?next=${encodeURIComponent(target)}`;
  }

  function toast(message){
    if(!message) return;
    let el = document.querySelector('[data-toast-box]');
    if(!el){
      el = document.createElement('div');
      el.className = 'toast';
      el.setAttribute('data-toast-box', '');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  let user = readSession();

  if(currentPage === 'login.html' && user && !params.has('switch')){
    location.replace(pageUrl(params.get('next') || 'mi-transy.html'));
    return;
  }

  if(currentPage === 'admin.html' && (!user || user.role !== 'admin')){
    location.replace(`${pageUrl('login.html')}?next=${encodeURIComponent('admin.html')}&switch=1`);
    return;
  }

  if((document.body.dataset.requiresAuth === 'true' || protectedPages.has(currentPage)) && !user){
    location.replace(loginUrl(nextFromHere()));
    return;
  }

  document.body.classList.toggle('is-auth', !!user);
  document.body.classList.toggle('is-guest', !user);
  document.body.classList.toggle('is-admin', !!user && user.role === 'admin');

  document.querySelectorAll('[data-auth-show]').forEach(el => { el.hidden = !user; });
  document.querySelectorAll('[data-guest-show]').forEach(el => { el.hidden = !!user; });
  document.querySelectorAll('[data-admin-show]').forEach(el => { el.hidden = !(user && user.role === 'admin'); });
  document.querySelectorAll('[data-user-name]').forEach(el => { el.textContent = user ? user.name : ''; });
  document.querySelectorAll('[data-user-email]').forEach(el => { el.textContent = user ? user.email : ''; });

  document.querySelectorAll('a[href]').forEach(link => {
    const href = link.getAttribute('href');
    if(!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
    const page = splitTarget(href).page;
    if(protectedPages.has(page) && !user){
      link.addEventListener('click', event => {
        event.preventDefault();
        location.href = loginUrl(logicalTarget(href));
      });
    }
  });

  document.querySelectorAll('.nav .search').forEach(search => {
    search.setAttribute('role', 'button');
    search.setAttribute('tabindex', '0');
    search.addEventListener('click', () => { location.href = pageUrl('index.html#descubrir'); });
    search.addEventListener('keydown', event => {
      if(event.key === 'Enter' || event.key === ' '){
        event.preventDefault();
        location.href = pageUrl('index.html#descubrir');
      }
    });
  });

  function norm(value){
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function parseMoney(text){
    if(norm(text).includes('free') || norm(text).includes('gratis')) return 0;
    const currency = Array.from(String(text || '').matchAll(/[₡$]\s*([\d,.]+)/g));
    if(currency.length) return Number(currency[0][1].replace(/[,.]/g, '')) || Number.POSITIVE_INFINITY;
    const matches = String(text || '').match(/[\d,.]+/g);
    if(!matches) return Number.POSITIVE_INFINITY;
    return Number(matches[matches.length - 1].replace(/[,.]/g, '')) || Number.POSITIVE_INFINITY;
  }

  function ensureEmpty(container, label){
    let empty = container.querySelector('[data-filter-empty]');
    if(!empty){
      empty = document.createElement('div');
      empty.className = 'filter-empty';
      empty.setAttribute('data-filter-empty', '');
      empty.textContent = label || 'No hay eventos con esos filtros.';
      container.appendChild(empty);
    }
    return empty;
  }

  function textMatchesFilter(card, rawFilter){
    const filter = norm(rawFilter);
    const text = norm(card.textContent);
    if(!filter || filter === 'todos') return true;
    const aliases = {
      futbol: ['sele','panama','saprissa','liga','herediano','alajuelense','morera','estadio'],
      basket: ['basket','bn arena','final liga superior'],
      running: ['running','maraton','paseo colon'],
      familia: ['familiar','familia','cuentos','maraton'],
      familiar: ['familiar','familia','cuentos'],
      dj: ['dj','antik','vertigo','electronica'],
      jazz: ['jazz'],
      rooftop: ['rooftop','selvatica','santa ana'],
      gratis: ['free','gratis'],
      'stand-up': ['stand-up','standup','media docena','roast','cosas de ticos'],
      improv: ['improv'],
      'open mic': ['open mic'],
      drama: ['drama','bernarda'],
      musical: ['musical','avenida'],
      danza: ['danza'],
      reggaeton: ['bad bunny','karol'],
      rock: ['malpais','tame impala','fermin','festival'],
      pop: ['debi nova','karol','suite doble'],
      electronica: ['tame impala','festival'],
      corridos: ['bad bunny'],
      mesa: ['mesa','jazz','mercadito'],
      platea: ['platea','teatro nacional']
    };
    const terms = aliases[filter] || [filter];
    return terms.some(term => text.includes(term));
  }

  function initCategoryGridFilters(){
    const grid = document.querySelector('.category-grid');
    const toolbar = document.querySelector('.agenda-toolbar');
    if(!grid || !toolbar) return;
    const cards = Array.from(grid.querySelectorAll('.card'));
    if(!cards.length) return;
    const chips = Array.from(toolbar.querySelectorAll('.chip')).filter(chip => !chip.classList.contains('agenda-filter'));
    const empty = ensureEmpty(grid, 'No hay eventos para este filtro.');
    empty.hidden = true;

    function applyFilter(label){
      let visible = 0;
      cards.forEach(card => {
        const show = textMatchesFilter(card, label);
        card.hidden = !show;
        if(show) visible += 1;
      });
      empty.hidden = visible !== 0;
    }

    chips.forEach(chip => {
      chip.setAttribute('role', 'button');
      chip.setAttribute('tabindex', '0');
      const activate = () => {
        chips.forEach(item => item.classList.remove('dark'));
        chip.classList.add('dark');
        applyFilter(chip.textContent);
      };
      chip.addEventListener('click', activate);
      chip.addEventListener('keydown', event => {
        if(event.key === 'Enter' || event.key === ' '){
          event.preventDefault();
          activate();
        }
      });
    });

    toolbar.querySelectorAll('button').forEach(button => {
      const label = norm(button.textContent);
      if(label.includes('proximos')){
        button.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
          cards.sort((a,b) => norm(a.querySelector('.date')?.textContent).localeCompare(norm(b.querySelector('.date')?.textContent)));
          cards.forEach(card => grid.insertBefore(card, empty));
          toast('Eventos ordenados por fecha.');
        });
      }else if(label.includes('zona gam')){
        button.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
          ['San Jose','Escazu','Santa Ana','Pavas','Escalante','La California'].forEach(() => {});
          cards.forEach(card => { card.hidden = false; });
          empty.hidden = true;
          toast('Mostrando eventos dentro del GAM.');
        });
      }else if(label.includes('mesa') || label.includes('mapa')){
        button.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
          location.href = pageUrl('asientos.html');
        });
      }
    });
  }

  function initConcertFilters(){
    if(currentPage !== 'conciertos.html') return;
    const grid = document.querySelector('.listing-grid');
    if(!grid) return;
    const cards = Array.from(grid.querySelectorAll('.card'));
    const empty = ensureEmpty(grid, 'No encontramos conciertos con esos filtros.');
    empty.hidden = true;
    const range = document.querySelector('input[type="range"]');
    const priceLabel = range?.parentElement?.querySelector('.sm.mt-s b');
    const dateRadios = Array.from(document.querySelectorAll('input[name="f"]'));
    const genreChips = Array.from(document.querySelectorAll('aside .chip'));
    const venueChecks = Array.from(document.querySelectorAll('aside input[type="checkbox"]'));
    let activeGenre = 'todos';
    genreChips.forEach(chip => chip.classList.remove('dark'));

    function venueName(label){
      return norm(label.textContent.replace(/\(\d+\)/g, ''));
    }

    function dateOk(card){
      const selected = dateRadios.find(radio => radio.checked)?.parentElement?.textContent || 'Cualquier fecha';
      const value = norm(selected);
      const text = norm(card.textContent);
      if(value.includes('cualquier')) return true;
      if(value.includes('hoy')) return text.includes('hoy');
      if(value.includes('fin')) return /sat|sun|sab|dom|vie|fri/.test(text);
      if(value.includes('mes')) return /jun|jul/.test(text);
      return true;
    }

    function apply(){
      const max = Number(range?.value || 70000);
      if(priceLabel) priceLabel.textContent = `₡0 - ₡${max.toLocaleString('es-CR')}`;
      const activeVenues = venueChecks
        .filter(check => check.checked)
        .map(check => venueName(check.parentElement));
      let visible = 0;
      cards.forEach(card => {
        const text = norm(card.textContent);
        const price = parseMoney(card.textContent);
        const okPrice = price <= max;
        const okGenre = activeGenre === 'todos' || textMatchesFilter(card, activeGenre);
        const okVenue = !activeVenues.length || activeVenues.some(venue => text.includes(venue) || (venue.includes('pepper') && text.includes('peppers')));
        const show = dateOk(card) && okPrice && okGenre && okVenue;
        card.hidden = !show;
        if(show) visible += 1;
      });
      empty.hidden = visible !== 0;
    }

    genreChips.forEach(chip => {
      chip.setAttribute('role', 'button');
      chip.setAttribute('tabindex', '0');
      const activate = () => {
        const already = chip.classList.contains('dark');
        genreChips.forEach(item => item.classList.remove('dark'));
        if(already){
          activeGenre = 'todos';
        }else{
          chip.classList.add('dark');
          activeGenre = chip.textContent;
        }
        apply();
      };
      chip.addEventListener('click', activate);
      chip.addEventListener('keydown', event => {
        if(event.key === 'Enter' || event.key === ' '){
          event.preventDefault();
          activate();
        }
      });
    });

    dateRadios.forEach(radio => radio.addEventListener('change', apply));
    venueChecks.forEach(check => check.addEventListener('change', apply));
    range?.addEventListener('input', apply);

    const viewButtons = Array.from(document.querySelectorAll('.wrap .row.gap-s button'));
    let map;
    function showGrid(mode){
      if(map) map.hidden = true;
      grid.hidden = false;
      grid.classList.toggle('is-list', mode === 'list');
    }
    function showMap(){
      if(!map){
        map = document.createElement('div');
        map.className = 'listing-map';
        map.innerHTML = `
          <div class="home-card-title" style="position:absolute;left:24px;top:24px">Mapa de eventos</div>
          <div class="sm muted" style="position:absolute;left:24px;top:58px">San Jose, Alajuela y Zapote</div>
          <span class="listing-map-pin" style="left:62%;top:28%">12</span>
          <span class="listing-map-pin" style="left:26%;top:48%">8</span>
          <span class="listing-map-pin" style="left:54%;top:62%">6</span>`;
        grid.parentElement.appendChild(map);
      }
      grid.hidden = true;
      map.hidden = false;
    }
    viewButtons.forEach(button => {
      const label = norm(button.textContent);
      if(label.includes('grid')) button.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); showGrid('grid'); toast('Vista grid activa.'); });
      if(label.includes('lista')) button.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); showGrid('list'); toast('Vista lista activa.'); });
      if(label.includes('mapa')) button.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); showMap(); toast('Mapa de eventos activo.'); });
    });

    const clear = Array.from(document.querySelectorAll('button')).find(button => norm(button.textContent).includes('limpiar filtros'));
    clear?.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      dateRadios[0].checked = true;
      if(range) range.value = range.max || 70000;
      venueChecks.forEach(check => { check.checked = true; });
      genreChips.forEach(chip => chip.classList.remove('dark'));
      activeGenre = 'todos';
      apply();
      toast('Filtros restablecidos.');
    });

    const loadMore = Array.from(document.querySelectorAll('button')).find(button => norm(button.textContent).includes('cargar'));
    loadMore?.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      const extras = cards.slice(0, 3).map((card, index) => {
        const clone = card.cloneNode(true);
        clone.querySelector('.title').textContent += ` - extra ${index + 1}`;
        clone.hidden = false;
        grid.insertBefore(clone, empty);
        return clone;
      });
      cards.push(...extras);
      apply();
      toast('Se agregaron mas conciertos al listado.');
    });

    apply();
  }

  function initAccountActions(){
    if(currentPage !== 'mi-transy.html') return;
    const profileKey = 'transy_profile';
    let profile = {};
    try{ profile = JSON.parse(localStorage.getItem(profileKey) || '{}'); }catch(e){}
    const avatar = document.querySelector('.account-avatar');
    const inputs = Array.from(document.querySelectorAll('#perfil .input'));
    const [nameInput, usernameInput, emailInput, phoneInput, zoneSelect] = inputs;
    if(profile.name && nameInput) nameInput.value = profile.name;
    if(profile.username && usernameInput) usernameInput.value = profile.username;
    if(profile.email && emailInput) emailInput.value = profile.email;
    if(profile.phone && phoneInput) phoneInput.value = profile.phone;
    if(profile.zone && zoneSelect) zoneSelect.value = profile.zone;
    if(profile.avatar && avatar) avatar.innerHTML = `<img src="${profile.avatar}" alt="">`;

    const uploadButton = Array.from(document.querySelectorAll('button')).find(button => norm(button.textContent).includes('subir foto'));
    uploadButton?.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.addEventListener('change', () => {
        const file = input.files?.[0];
        if(!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          profile.avatar = reader.result;
          localStorage.setItem(profileKey, JSON.stringify(profile));
          if(avatar) avatar.innerHTML = `<img src="${reader.result}" alt="">`;
          toast('Foto de perfil actualizada.');
        };
        reader.readAsDataURL(file);
      });
      input.click();
    });

    const saveButton = Array.from(document.querySelectorAll('button')).find(button => norm(button.textContent).includes('guardar cambios'));
    saveButton?.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      const lastUsernameChange = profile.usernameChangedAt ? new Date(profile.usernameChangedAt) : null;
      const nextUsername = usernameInput?.value || '';
      if(profile.username && profile.username !== nextUsername && lastUsernameChange){
        const days = (Date.now() - lastUsernameChange.getTime()) / 86400000;
        if(days < 365){
          toast('El nombre de usuario solo se puede cambiar una vez al ano.');
          usernameInput.value = profile.username;
          return;
        }
      }
      if(profile.username !== nextUsername) profile.usernameChangedAt = new Date().toISOString();
      profile = {
        ...profile,
        name: nameInput?.value || 'Ana G.',
        username: nextUsername,
        email: emailInput?.value || 'ana@transy.cr',
        phone: phoneInput?.value || '',
        zone: zoneSelect?.value || 'San Jose'
      };
      localStorage.setItem(profileKey, JSON.stringify(profile));
      const current = readSession() || {};
      localStorage.setItem(SESSION_KEY, JSON.stringify({...current, name:profile.name, email:profile.email}));
      document.querySelectorAll('[data-user-name]').forEach(el => { el.textContent = profile.name; });
      document.querySelectorAll('[data-user-email]').forEach(el => { el.textContent = profile.email; });
      toast('Perfil guardado.');
    });

    document.querySelectorAll('.settings-group input[type="checkbox"]').forEach(input => {
      const key = `transy_setting_${norm(input.closest('.settings-line')?.querySelector('strong')?.textContent)}`;
      input.checked = localStorage.getItem(key) === '1' || (localStorage.getItem(key) === null && input.checked);
      input.addEventListener('change', () => {
        localStorage.setItem(key, input.checked ? '1' : '0');
        const label = input.closest('.settings-line')?.querySelector('strong')?.textContent || 'Ajuste';
        toast(`${label}: ${input.checked ? 'activado' : 'desactivado'}.`);
      });
    });

    document.querySelectorAll('.settings-line button, .account-row button').forEach(button => {
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        const label = norm(button.textContent);
        if(label.includes('cambiar')){
          toast('Te enviamos un enlace seguro para cambiar contrasena.');
        }else if(label.includes('revisar')){
          toast('Mostrando dispositivos conectados.');
        }else if(label.includes('administrar')){
          toast('Historial de pagos abierto.');
        }else if(label.includes('editar')){
          toast('Selector de idioma listo.');
        }else if(label.includes('configurar')){
          toast('Preferencias de privacidad actualizadas.');
        }else{
          toast('Datos de cuenta disponibles para descarga.');
        }
      });
    });
  }

  function initEventDetailActions(){
    if(currentPage !== 'evento.html') return;
    const table = document.querySelector('table.tbl');
    if(!table) return;
    const rows = Array.from(table.querySelectorAll('tbody tr'));
    const toolbar = table.previousElementSibling;
    const chips = Array.from(toolbar?.querySelectorAll('.chip') || []);

    function rowMatches(row, filter){
      const value = norm(filter).split(' ')[0];
      const text = norm(row.textContent);
      if(value === 'todos') return true;
      if(value === 'vip') return text.includes('vip') || text.includes('palco');
      if(value === 'norte') return text.includes('norte') || text.includes('oeste');
      if(value === 'sur') return text.includes('sur') || text.includes('este');
      if(value === 'cancha') return text.includes('cancha');
      if(value === 'palcos') return text.includes('palco');
      return text.includes(value);
    }

    chips.forEach(chip => {
      chip.setAttribute('role', 'button');
      chip.setAttribute('tabindex', '0');
      const activate = () => {
        chips.forEach(item => item.classList.remove('dark'));
        chip.classList.add('dark');
        let visible = 0;
        rows.forEach(row => {
          const show = rowMatches(row, chip.textContent);
          row.hidden = !show;
          if(show) visible += 1;
        });
        toast(`${visible} listings visibles.`);
      };
      chip.addEventListener('click', activate);
      chip.addEventListener('keydown', event => {
        if(event.key === 'Enter' || event.key === ' '){
          event.preventDefault();
          activate();
        }
      });
    });

    const sortLabel = toolbar?.querySelector('span[style*="margin-left:auto"]');
    sortLabel?.setAttribute('role', 'button');
    sortLabel?.setAttribute('tabindex', '0');
    sortLabel?.addEventListener('click', () => {
      const body = table.querySelector('tbody');
      const sorted = Array.from(body.querySelectorAll('tr')).sort((a,b) => parseMoney(a.textContent) - parseMoney(b.textContent));
      sorted.forEach(row => body.appendChild(row));
      toast('Listings ordenados por precio.');
    });

    const more = Array.from(document.querySelectorAll('button')).find(button => norm(button.textContent).includes('listings'));
    more?.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      const body = table.querySelector('tbody');
      const templates = rows.slice(0, 3);
      templates.forEach((row, index) => {
        const clone = row.cloneNode(true);
        clone.querySelector('td:first-child b').textContent = ['NORTE','SUR','OESTE'][index] || 'OESTE';
        clone.hidden = false;
        body.appendChild(clone);
      });
      toast('Se cargaron mas listings.');
    });

    const alertButton = Array.from(document.querySelectorAll('button')).find(button => norm(button.textContent).includes('alerta de precio'));
    alertButton?.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      localStorage.setItem('transy_price_alert', JSON.stringify({event:'Bad Bunny', max:'₡68,000'}));
      toast('Alerta de precio guardada en Mi agenda.');
    });
  }

  function initCheckoutActions(){
    if(currentPage !== 'checkout.html') return;
    const methodLabels = Array.from(document.querySelectorAll('input[name="m"]')).map(input => input.closest('label')).filter(Boolean);
    function updateMethods(){
      methodLabels.forEach(label => {
        const checked = label.querySelector('input')?.checked;
        label.style.border = checked ? '2px solid var(--ink)' : '1px solid var(--line)';
        label.style.background = checked ? '#fff' : 'var(--paper-2)';
      });
    }
    methodLabels.forEach(label => {
      label.addEventListener('click', updateMethods);
      label.querySelector('input')?.addEventListener('change', updateMethods);
    });
    updateMethods();
  }

  initCategoryGridFilters();
  initConcertFilters();
  initAccountActions();
  initEventDetailActions();
  initCheckoutActions();

  document.querySelectorAll('[data-login-form]').forEach(form => {
    form.addEventListener('submit', event => {
      event.preventDefault();
      const role = form.querySelector('[name="role"]:checked')?.value || 'user';
      user = writeSession(role);
      const next = params.get('next') || (role === 'admin' ? 'admin.html' : 'mi-transy.html');
      location.href = pageUrl(next);
    });
  });

  document.querySelectorAll('[data-demo-login]').forEach(button => {
    button.addEventListener('click', () => {
      const role = button.dataset.demoLogin || 'user';
      user = writeSession(role);
      location.href = pageUrl(params.get('next') || (role === 'admin' ? 'admin.html' : 'mi-transy.html'));
    });
  });

  document.querySelectorAll('[data-logout]').forEach(button => {
    button.addEventListener('click', () => {
      localStorage.removeItem(SESSION_KEY);
      location.href = pageUrl('index.html');
    });
  });

  document.addEventListener('click', event => {
    const toastTrigger = event.target.closest('[data-toast]');
    if(toastTrigger){
      event.preventDefault();
      toast(toastTrigger.dataset.toast);
      return;
    }

    const sellSubmit = event.target.closest('[data-sell-submit]');
    if(sellSubmit){
      event.preventDefault();
      try{
        localStorage.setItem('transy_listing_posted', JSON.stringify({event:'Bad Bunny', seats:'Norte fila 15', price:1480}));
      }catch(e){}
      toast('Ticket publicado. Ya aparece en Vendiendo.');
      setTimeout(() => { location.href = pageUrl('mi-transy.html#ventas'); }, 650);
      return;
    }

    const looseButton = event.target.closest('button');
    if(looseButton
      && looseButton.getAttribute('type') !== 'submit'
      && !looseButton.matches('.calendar-day')
      && !looseButton.hasAttribute('onclick')
      && !looseButton.hasAttribute('data-logout')
      && !looseButton.hasAttribute('data-demo-login')
      && !looseButton.hasAttribute('data-sell-submit')
      && !looseButton.closest('.agenda-date-menu')
      && !looseButton.closest('.agenda-workbench')
      && !looseButton.closest('.agenda-results')
      && !looseButton.closest('.modal-backdrop')
      && !looseButton.closest('.admin-review-list')
      && !looseButton.closest('.home-discovery')){
      event.preventDefault();
      const label = looseButton.textContent.trim().replace(/\s+/g, ' ') || 'Accion';
      toast(`${label} conectado en modo prototipo.`);
      return;
    }

    const emptyLink = event.target.closest('a:not([href])');
    if(emptyLink){
      event.preventDefault();
      const label = emptyLink.textContent.trim().replace(/\s+/g, ' ') || 'Esta accion';
      toast(`${label} esta en preparacion.`);
    }
  });

  if(location.hash === '#ventas' || location.hash === '#vendiendo'){
    setTimeout(() => toast('Listado activo en tu cuenta.'), 350);
  }

  window.TransY = {
    login: writeSession,
    logout: () => localStorage.removeItem(SESSION_KEY),
    session: readSession,
    toast
  };
})();
