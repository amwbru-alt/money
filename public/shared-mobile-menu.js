(function(){
  const ITEMS = [
    { page: 'slots', label: 'Слоты', path: '/', icon: '▦' },
    { page: 'engineers', label: 'Мувыры/Инженеры', path: '/engineers', icon: '⚙️' },
    { page: 'salary', label: 'Зарплата', path: '/salary', icon: '₽' },
    { page: 'tasks', label: 'Задачи', path: '/tasks', icon: '☑' },
    { page: 'nrp', label: 'NRP', path: '/nrp', icon: '▤' },
    { page: 'compensations', label: 'Компенсации', path: '/compensations', icon: '＋' },
    { page: 'red-list', label: 'Красный список', path: '/red-list', icon: '!' },
    { page: 'consumables', label: 'Расходники', path: '/consumables', icon: '◫' },
    { page: 'settings', label: 'Настройки', path: '/settings', icon: '⚙' },
  ];

  function go(path){ if(path) window.location.href=path; }

  function currentPage(){
    const dataPage = document.body?.dataset?.page;
    if (dataPage) return dataPage;
    const path = window.location.pathname.replace(/\.html$/,'') || '/';
    const item = ITEMS.find((entry) => entry.path === path);
    return item ? item.page : '';
  }

  function closeAll(){
    document.querySelectorAll('.mobile-sidebar.open').forEach((el)=>el.classList.remove('open'));
    document.querySelectorAll('.mobile-sidebar-overlay.open').forEach((el)=>el.classList.remove('open'));
  }

  function openSidebar(sidebar, overlay){
    if (sidebar) sidebar.classList.add('open');
    if (overlay) overlay.classList.add('open');
  }

  function ensureSharedStyles(){
    if (document.getElementById('sharedMobileMenuStyle')) return;
    const style = document.createElement('style');
    style.id = 'sharedMobileMenuStyle';
    style.textContent = `
      .mobile-nav-item.mobile-nav-active{background:#fff3a3;font-weight:800;}
      .shared-mobile-generated{display:none;}
      .shared-mobile-icon{width:22px;display:inline-flex;justify-content:center;align-items:center;font-weight:800;}
      @media (max-width: 768px){.shared-mobile-generated{display:block;}}
    `;
    document.head.appendChild(style);
  }

  function buildMenuHtml(){
    const active = currentPage();
    return ITEMS.map((item) => `
      <div class="mobile-nav-item ${item.page === active ? 'mobile-nav-active' : ''}" data-go="${item.path}" data-page-target="${item.page}">
        <span class="shared-mobile-icon">${item.icon}</span>
        <span class="nav-label">${item.label}</span>
      </div>
    `).join('');
  }

  function fillAllMenus(){
    const html = buildMenuHtml();
    document.querySelectorAll('.mobile-nav-section').forEach((section) => {
      if (section.dataset.sharedMenuFilled === '1') return;
      section.innerHTML = html;
      section.dataset.sharedMenuFilled = '1';
    });
  }

  function ensureGeneratedMenu(){
    if (document.querySelector('.mobile-sidebar')) return;
    const active = ITEMS.find((item) => item.page === currentPage());
    const shell = document.createElement('div');
    shell.className = 'shared-mobile-generated';
    shell.innerHTML = `
      <div class="mobile-header">
        <div class="mobile-header-left">
          <button class="menu-btn" id="sharedMobileMenuBtn" type="button">☰</button>
          <img src="https://yastatic.net/s3/fleet/brand/FaviconYandexTaxi.png" alt="logo" class="logo-img">
          <div class="page-title">${active ? active.label : 'Меню'}</div>
        </div>
      </div>
      <div class="mobile-sidebar" id="sharedMobileSidebar">
        <div class="mobile-sidebar-header">
          <img src="https://yastatic.net/s3/fleet/brand/FaviconYandexTaxi.png" alt="logo" class="logo-img">
          <div class="app-name">YANDEX GO</div>
          <button class="close-sidebar" id="sharedCloseSidebar" type="button">✕</button>
        </div>
        <div class="mobile-nav-section"></div>
      </div>
      <div class="mobile-sidebar-overlay" id="sharedMobileSidebarOverlay"></div>
    `;
    document.body.insertBefore(shell, document.body.firstChild);
  }

  function bindSharedMobileMenu(){
    ensureSharedStyles();
    ensureGeneratedMenu();
    fillAllMenus();

    document.querySelectorAll('.mobile-nav-item[data-go], .mobile-submenu-item[data-go]').forEach((item)=>{
      if(item.dataset.sharedMobileBound) return;
      item.dataset.sharedMobileBound='1';
      item.addEventListener('click',()=>go(item.dataset.go));
    });

    document.querySelectorAll('.mobile-sidebar-overlay').forEach((overlay)=>{
      if(overlay.dataset.sharedMobileBound) return;
      overlay.dataset.sharedMobileBound='1';
      overlay.addEventListener('click', closeAll);
    });

    document.querySelectorAll('.close-sidebar').forEach((btn)=>{
      if(btn.dataset.sharedMobileBound) return;
      btn.dataset.sharedMobileBound='1';
      btn.addEventListener('click', closeAll);
    });

    const generatedBtn = document.getElementById('sharedMobileMenuBtn');
    if (generatedBtn && !generatedBtn.dataset.sharedMobileBound) {
      generatedBtn.dataset.sharedMobileBound = '1';
      generatedBtn.addEventListener('click', () => openSidebar(document.getElementById('sharedMobileSidebar'), document.getElementById('sharedMobileSidebarOverlay')));
    }
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', bindSharedMobileMenu); else bindSharedMobileMenu();
  window.SharedMobileMenu={bind:bindSharedMobileMenu,closeAll};
})();
