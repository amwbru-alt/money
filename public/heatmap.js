function markerColor(count){ return count>10?'#ef4444':count>5?'#f59e0b':'#22c55e'; }
async function initHeatmap(){
  const fileSel=document.getElementById('fileSelect');
  const modeSel=document.getElementById('modeSelect');
  const meta=document.getElementById('meta');
  const filesResp=await apiClient.get('/api/heatmap/files');
  const filesMeta=filesResp.meta||[];
  fileSel.innerHTML=filesMeta.map(f=>`<option value="${f.name}">${f.displayDate || f.name}</option>`).join('');
  const savedFile = localStorage.getItem('heatmap:file'); if (savedFile) fileSel.value = savedFile;
  const savedMode = localStorage.getItem('heatmap:mode'); if (savedMode) modeSel.value = savedMode;
  let map;
  async function render(){
    fileSel.disabled = true; modeSel.disabled = true;
    meta.textContent = 'Загрузка данных...';
    const q=fileSel.value?`?file=${encodeURIComponent(fileSel.value)}`:'';
    const data=await apiClient.get(`/api/heatmap/operations${q}`);
    localStorage.setItem('heatmap:file', fileSel.value || '');
    localStorage.setItem('heatmap:mode', modeSel.value || 'points');
    meta.textContent=`Файл: ${data.operationsFile}. Точек: ${data.matchedPoints}. Операций: ${data.totalOperations}. Пик по точке: ${data.maxCount || 0}`;
    ymaps.ready(()=>{
      if(!map) map=new ymaps.Map('heatmapMap',{center:data.points.length?[data.points[0].lat,data.points[0].lon]:[55.75,37.61],zoom:10});
      map.geoObjects.removeAll();
      if(modeSel.value==='heat'){
        data.points.forEach(p=>map.geoObjects.add(new ymaps.Circle([[p.lat,p.lon],150+Math.min(500,p.count*35)],{}, {fillColor:'rgba(239,68,68,0.2)',strokeWidth:0})));
      }else{
        const clusterer = new ymaps.Clusterer({ preset: 'islands#invertedBlueClusterIcons', groupByCoordinates: false, clusterDisableClickZoom: false });
        const marks = data.points.map((p)=>new ymaps.Placemark([p.lat,p.lon],{hintContent:`${p.displayNumber}: ${p.count}`},{iconLayout:'default#imageWithContent',iconImageHref:'data:image/svg+xml;utf8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><circle cx="10" cy="10" r="7" fill="${markerColor(p.count)}" stroke="white" stroke-width="2"/></svg>`),iconImageSize:[20,20],iconImageOffset:[-10,-10]}));
        clusterer.add(marks);
        map.geoObjects.add(clusterer);
      }
    });
    fileSel.disabled = false; modeSel.disabled = false;
  }
  fileSel.onchange=render; modeSel.onchange=render;
  document.getElementById('saveMapBtn').onclick=()=>window.print();
  const resetBtn=document.getElementById('resetMapBtn');
  if (resetBtn) resetBtn.onclick=()=>location.reload();
  render();
}
initHeatmap().catch(e=>{document.getElementById('meta').textContent=e.message});
