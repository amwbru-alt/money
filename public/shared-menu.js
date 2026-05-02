(function(){
  function go(path){ window.location.href = path; }
  function renderDesktopMenu(){
    const host = document.getElementById('sharedDesktopSidebar');
    if(!host) return;
    const current = document.body.getAttribute('data-page') || '';
    const isActive = (k) => current===k ? ' nav-active' : '';
    host.innerHTML = `
      <div class="sidebar-header"><img src="https://yastatic.net/s3/fleet/brand/FaviconYandexTaxi.png" class="logo-img"></div>
      <div class="nav-section">
        <div class="eltgej vGEKNl THUkpl BcWlAh xoOMJe REsbCk"><button type="button" id="navSlotsNrp" class="IOtiej xBcMNl BcWlAh xoOMJe REsbCk AOYnjj VMcoRf ibeiqd lYRHWg ruXjNl Guzchn DQAXLd IfNAIm PptQdl knoQFk shlKBl uikJoc${isActive('slots')}">⚡</button></div>
        <div class="eltgej vGEKNl THUkpl BcWlAh xoOMJe REsbCk"><button type="button" id="navEngineersNrp" class="IOtiej xBcMNl BcWlAh xoOMJe REsbCk AOYnjj VMcoRf ibeiqd lYRHWg ruXjNl Guzchn DQAXLd IfNAIm PptQdl AtXTul MyVNLk uikJoc${isActive('engineers')}">👤</button></div>
        <div class="eltgej vGEKNl THUkpl BcWlAh xoOMJe REsbCk"><button type="button" id="navSalaryNrp" class="IOtiej xBcMNl BcWlAh xoOMJe REsbCk AOYnjj VMcoRf ibeiqd lYRHWg ruXjNl Guzchn DQAXLd IfNAIm PptQdl AtXTul MyVNLk uikJoc${isActive('salary')}">₽</button></div>
        <div class="eltgej vGEKNl THUkpl BcWlAh xoOMJe REsbCk"><button type="button" id="navNrpDesktop" class="IOtiej xBcMNl BcWlAh xoOMJe REsbCk AOYnjj VMcoRf ibeiqd lYRHWg ruXjNl Guzchn DQAXLd IfNAIm PptQdl knoQFk shlKBl uikJoc${isActive('nrp')}">⭕</button></div>
      </div>`;
    document.getElementById('navSlotsNrp')?.addEventListener('click',()=>go('/'));
    document.getElementById('navEngineersNrp')?.addEventListener('click',()=>go('/engineers'));
    document.getElementById('navSalaryNrp')?.addEventListener('click',()=>go('/salary'));
    document.getElementById('navNrpDesktop')?.addEventListener('click',()=>go('/nrp'));
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', renderDesktopMenu); else renderDesktopMenu();
})();
