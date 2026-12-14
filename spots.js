let active=null, spots=[], map, marker, request=0, nextQuery=0;
const info=t=>$('info').textContent=t;
const valid=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180;
const same=(s,t)=>t&&s.name===t.name&&s.lat===t.lat&&s.lon===t.lon;
try{
 const state=JSON.parse(localStorage.getItem('flyway.spots.v3')||'{}');
 spots=state.spots||[];
 active=state.active||null;
}catch{}
function sync(){
 if(typeof paintWind==="function")paintWind();
 const list=$('saved');
 list.replaceChildren(new Option('Choose a saved spot',''));
 spots.forEach((s,i)=>list.add(new Option(s.name,i)));
 const index=spots.findIndex(s=>same(s,active));
 list.value=index<0?'':String(index);
 $('forget').disabled=index<0;
 $('keep').disabled=!active;
 try{localStorage.setItem('flyway.spots.v3',JSON.stringify({active,spots}))}
 catch{info('Browser storage unavailable. Changes are temporary.')}
}
function locate(zoom){
 if(!map)return;
 if(!active){marker?.remove();marker=null;return}
 const point=[active.lat,active.lon];
 if(!marker){
 marker=L.marker(point,{draggable:true,icon:L.divIcon({className:'pin',iconSize:[16,16]})}).addTo(map);
 marker.on('dragend',()=>pin(marker.getLatLng(),active.name));
 }
 marker.setLatLng(point);
 if(zoom)map.setView(point,zoom);
}
function choose(name,lat,lon,zoom=16){
 if(!valid(lat,lon))return info('Check latitude and longitude.');
 request++; info('');$('results').replaceChildren();
 active={name:name.trim().slice(0,100)||'Dropped pin',lat,lon};
 $('place').value=active.name;
 $('lat').value=lat;$('lon').value=lon;
 $('coords').textContent=lat.toFixed(5)+', '+lon.toFixed(5)+' · Edit';
 $('manual').open=false;
 sync();locate(zoom);analytics();refresh();
}
function pin(point,name='Dropped pin'){
 const p=point.wrap();
 choose(name,+p.lat.toFixed(6),+p.lng.toFixed(6),0);
}
$('mapbtn').onclick=()=>{
 const panel=$('panel'); panel.hidden=!panel.hidden;
 $('mapbtn').textContent=panel.hidden?'Drop a pin':'Close map';
 if(panel.hidden)return;
 if(!map){
 map=L.map('sat',{maxZoom:19,minZoom:3}).setView([34.7,-86.6],9);
 L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'<a href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9">Esri, Maxar, Earthstar Geographics & partners</a>'})
 .on('tileerror',()=>$('tiles').textContent='Imagery unavailable. Check internet or zoom out.').on('tileload',()=>$('tiles').textContent='').addTo(map);
 map.on('click',e=>pin(e.latlng));
 }
 map.invalidateSize();locate(16);
};
$('saved').onchange=e=>{if(e.target.value!==''){const s=spots[e.target.value];choose(s.name,s.lat,s.lon)}};
$('apply').onclick=()=>choose($('place').value||'Manual spot',$('lat').valueAsNumber,$('lon').valueAsNumber);
for(const id of ['lat','lon'])$(id).oninput=()=>{
 if(!active)return;
 active=null;request++;sync();locate();$('coords').textContent='Apply edited coordinates';refresh();
};
$('place').onchange=()=>{
 if(active){active={...active,name:$('place').value.trim()||'Dropped pin'};$('place').value=active.name;sync();analytics();refresh();}
};
$('keep').onclick=()=>{
 if(!active)return;
 const i=spots.findIndex(s=>s.name.toLowerCase()===active.name.toLowerCase());
 if(i>=0&&!same(spots[i],active)&&!confirm('Replace the saved coordinates for '+active.name+'?'))return;
 spots[i<0?spots.length:i]=active;info('Spot saved on this device.');sync();
};
$('forget').onclick=()=>{
 if(!confirm('Remove this spot and clear the selection? Journal entries will stay.'))return;
 spots=spots.filter(s=>!same(s,active));active=null;request++;
 for(const id of ['place','lat','lon'])$(id).value='';
 $('coords').textContent='Enter coordinates';info('');sync();locate();analytics();refresh();
};
$('gps').onclick=()=>{
 const token=++request;
 if(!navigator.geolocation)return info('GPS needs a secure browser. Try the map.');
 info('Getting GPS position…');
 navigator.geolocation.getCurrentPosition(({coords:c})=>{
 if(token!==request)return;
 choose('GPS location',c.latitude,c.longitude,17);
 info('Estimated accuracy ±'+Math.round(c.accuracy*3.281)+' ft. Give this spot a name before saving.');
 },()=>{if(token===request)info('GPS unavailable. Allow location access or use the map.')},{enableHighAccuracy:true,timeout:15000});
};
$('lookup').onsubmit=async e=>{
 e.preventDefault();
 const q=$('query').value.trim();
 if(!q||Date.now()<nextQuery)return;
 nextQuery=Date.now()+1100;
 const token=++request;
 $('results').replaceChildren();info('Searching…');
 try{
 const res=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q='+encodeURIComponent(q));
 if(!res.ok)throw Error();
 const places=await res.json();
 if(token!==request)return;
 info(places.length?'Select a result':'Try a nearby town or the full wildlife management area name.');
 for(const p of places){
 const b=document.createElement('button');b.textContent=p.display_name;
 b.onclick=()=>{choose(p.display_name.split(',')[0],+p.lat,+p.lon,14);$('query').value=''};
 $('results').append(b);
 }
 }catch{if(token===request)info('Search unavailable. Try GPS or coordinates.')}
};
if(active)choose(active.name,active.lat,active.lon);
else{sync();refresh()}
