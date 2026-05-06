(function(){
  function go(path){ if(path) window.location.href=path; }
  function closeAll(){
    document.querySelectorAll('.mobile-sidebar.open').forEach((el)=>el.classList.remove('open'));
    document.querySelectorAll('.mobile-sidebar-overlay.open').forEach((el)=>el.classList.remove('open'));
  }
  function bindSharedMobileMenu(){
    document.querySelectorAll('.mobile-nav-item[data-go], .mobile-submenu-item[data-go]').forEach((item)=>{
      if(item.dataset.sharedMobileBound) return;
      item.dataset.sharedMobileBound='1';
      item.addEventListener('click',()=>go(item.dataset.go));
    });
    document.querySelectorAll('.mobile-sidebar-overlay').forEach((overlay)=>{
      if(overlay.dataset.sharedMobileBound) return;
      overlay.dataset.sharedMobileBound='1';
      overlay.addEventListener('click',closeAll);
    });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', bindSharedMobileMenu); else bindSharedMobileMenu();
  window.SharedMobileMenu={bind:bindSharedMobileMenu,closeAll};
})();
