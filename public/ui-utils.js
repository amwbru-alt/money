(function(){
  function ensureToastHost(){
    let host=document.getElementById('appToastHost');
    if(host) return host;
    host=document.createElement('div');
    host.id='appToastHost';
    host.style.cssText='position:fixed;right:18px;top:18px;z-index:20000;display:flex;flex-direction:column;gap:8px;max-width:min(380px,calc(100vw - 36px));';
    document.body.appendChild(host);
    return host;
  }
  function notify(message,type='success',timeout=3500){
    const host=ensureToastHost();
    const item=document.createElement('div');
    const colors={success:'#2e7d32',error:'#c62828',warning:'#ed6c02',info:'#1565c0'};
    item.textContent=message || '';
    item.style.cssText=`background:${colors[type]||colors.info};color:#fff;border-radius:12px;padding:12px 14px;box-shadow:0 8px 24px rgba(0,0,0,.18);font:14px/1.35 inherit;`;
    host.appendChild(item);
    setTimeout(()=>item.remove(),timeout);
  }
  function setLoading(button,loadingText='Сохраняем...'){
    if(!button) return function(){};
    const prevText=button.textContent;
    const prevDisabled=button.disabled;
    button.disabled=true;
    button.textContent=loadingText;
    return ()=>{button.disabled=prevDisabled;button.textContent=prevText;};
  }
  async function confirmDanger(message){
    return window.confirm(message);
  }
  window.AppUI={notify,setLoading,confirmDanger};
})();
