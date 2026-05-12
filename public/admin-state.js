(function(){
  function read(ids, pageKey='page'){
    const state = window.UrlState?.read([...ids,pageKey]) || {};
    return state;
  }

  function write(ids, values, pageKey='page'){
    const payload = {};
    ids.forEach((id)=>{ payload[id] = values[id] || ''; });
    payload[pageKey] = values[pageKey] || '';
    if (window.UrlState?.write) return window.UrlState.write(payload);
  }

  window.AdminState = { read, write };
})();
