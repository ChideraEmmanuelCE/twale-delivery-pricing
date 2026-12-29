import React,{useEffect,useMemo,useState}from'react';
import{MapContainer,TileLayer,Marker,Polyline,Tooltip,useMap,ZoomControl}from'react-leaflet';
import L from'leaflet';
import{MapPin,LocateFixed,Search,Route,LoaderCircle,Navigation,MapPinned,X,Maximize2}from'lucide-react';
import'leaflet/dist/leaflet.css';
import'./booking-map.css';

const lagos=[6.5244,3.3792];
const pin=(color,letter)=>L.divIcon({className:'twale-map-pin-wrap',html:'<span class="twale-map-pin '+color+'"><b>'+letter+'</b></span>',iconSize:[38,46],iconAnchor:[19,42]});
const pickupIcon=pin('pickup','A'),dropIcon=pin('drop','B');
function MapViewport({pickup,dropoff,route}) {
 const map=useMap();
 useEffect(()=>{
  const container=map.getContainer();
  let frame=0;
  const refresh=()=>{
   cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>map.invalidateSize({pan:false}));
  };
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(refresh):null;
  if(observer)observer.observe(container);
  window.addEventListener('resize',refresh,{passive:true});
  window.addEventListener('orientationchange',refresh,{passive:true});
  refresh();
  return()=>{
   cancelAnimationFrame(frame);
   observer?.disconnect();
   window.removeEventListener('resize',refresh);
   window.removeEventListener('orientationchange',refresh);
  };
 },[map]);
 useEffect(()=>{
  if(pickup&&dropoff){
   const bounds=L.latLngBounds([ [pickup.lat,pickup.lon],[dropoff.lat,dropoff.lon] ]);
   if(route?.coords?.length)route.coords.forEach(point=>bounds.extend(point));
   map.fitBounds(bounds,{padding:[48,48],maxZoom:14,duration:.7});
  }else if(pickup||dropoff){
   const point=pickup||dropoff;
   map.flyTo([point.lat,point.lon],14,{duration:.7});
  }
 },[pickup,dropoff,route,map]);
 return null;
}
function LocationField({label,value,onChange,onPick,kind,placeholder}) {
 const [items,setItems]=useState([]),[busy,setBusy]=useState(false),[open,setOpen]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{
  if(!value.trim()||value.trim().length<3){setItems([]);setFailed(false);return}
  const controller=new AbortController();
  const timer=setTimeout(async()=>{
   setBusy(true);setFailed(false);
   try{
    const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=ng&q='+encodeURIComponent(value),{signal:controller.signal,headers:{'Accept-Language':'en'}});
    if(!r.ok)throw new Error('Address search unavailable');
    const data=await r.json();
    setItems(data.map(x=>({label:x.display_name,lat:Number(x.lat),lon:Number(x.lon)})));
    setOpen(true);
   }catch(error){if(error.name!=='AbortError'){setItems([]);setFailed(true)}}
   finally{if(!controller.signal.aborted)setBusy(false)}
  },450);
  return()=>{clearTimeout(timer);controller.abort()};
 },[value]);
 return <div className="twale-location-field">
  <label>{label}</label>
  <div className="twale-location-input">
   <span className={'twale-location-symbol '+kind}>{kind==='pickup'?'A':'B'}</span>
   <input aria-label={label} autoComplete="off" value={value} onFocus={()=>setOpen(true)} onChange={e=>{onChange(e.target.value);onPick(null);setOpen(true)}} placeholder={placeholder}/>
   {busy?<LoaderCircle className="twale-spin" size={17}/>:value?<button type="button" className="twale-clear-location" aria-label={'Clear '+label} onClick={()=>{onChange('');onPick(null);setItems([]);setOpen(false)}}><X size={16}/></button>:<Search size={17}/>}
  </div>
  {open&&items.length>0&&<div className="twale-suggestions"><div className="twale-suggestion-hint">SELECT AN ADDRESS</div>{items.map(x=><button type="button" key={x.lat+'-'+x.lon} onClick={()=>{onChange(x.label);onPick({label:x.label,lat:x.lat,lon:x.lon});setOpen(false)}}><MapPin size={15}/><span>{x.label}</span></button>)}</div>}
  {open&&!busy&&value.trim().length>=3&&items.length===0&&<div className="twale-suggestion-empty">{failed?'Address search is temporarily unavailable. Try again in a moment.':'No matches found. Try a street name, landmark or area.'}</div>}
 </div>;
}
function RouteLayer({coords}){return coords?.length>1?<><Polyline positions={coords} pathOptions={{color:'#173b27',weight:10,opacity:.78,lineCap:'round',lineJoin:'round'}}/><Polyline positions={coords} pathOptions={{color:'#e7bd39',weight:6,opacity:1,lineCap:'round',lineJoin:'round'}}/></>:null}
export default function BookingMap({from,to,setFrom,setTo,onPointsChange,onRouteChange,onSubmit,busy,submitLabel='Continue to delivery details',submitDisabled=false,footnote='Final fare is calculated securely by Twale when you submit your request.'}) {
 const [pickup,setPickup]=useState(null),[dropoff,setDropoff]=useState(null),[locating,setLocating]=useState(false),[route,setRoute]=useState(null),[routeBusy,setRouteBusy]=useState(false),[routeError,setRouteError]=useState('');
 const center=pickup?[pickup.lat,pickup.lon]:dropoff?[dropoff.lat,dropoff.lon]:lagos;
 useEffect(()=>{onPointsChange?.({pickup:pickup?{latitude:pickup.lat,longitude:pickup.lon}:null,dropoff:dropoff?{latitude:dropoff.lat,longitude:dropoff.lon}:null})},[pickup,dropoff,onPointsChange]);
 const points=useMemo(()=>[pickup&&[pickup.lat,pickup.lon],dropoff&&[dropoff.lat,dropoff.lon]].filter(Boolean),[pickup,dropoff]);
 useEffect(()=>{
  if(!pickup||!dropoff){setRoute(null);onRouteChange?.(null);setRouteError('');return}
  let live=true;const controller=new AbortController();
  onRouteChange?.(null);setRouteBusy(true);setRouteError('');
  fetch('https://router.project-osrm.org/route/v1/driving/'+pickup.lon+','+pickup.lat+';'+dropoff.lon+','+dropoff.lat+'?overview=full&geometries=geojson',{signal:controller.signal})
   .then(r=>{if(!r.ok)throw new Error('Route service unavailable');return r.json()})
   .then(data=>{if(!live)return;const r=data.routes?.[0];if(!r)throw new Error('No driving route found');const nextRoute={distance:r.distance/1000,duration:r.duration/60,coords:r.geometry.coordinates.map(([lon,lat])=>[lat,lon])};setRoute(nextRoute);onRouteChange?.(nextRoute)})
   .catch(error=>{if(live&&error.name!=='AbortError'){onRouteChange?.(null);setRouteError('We could not load a driving route. Please try selecting the addresses again.')}})
   .finally(()=>{if(live)setRouteBusy(false)});
  return()=>{live=false;controller.abort()};
 },[pickup,dropoff]);
 const useMyLocation=()=>{
  if(!window.isSecureContext){setRouteError('Location access requires a secure HTTPS connection. Open the official Twale link using https://.');return}
  if(!navigator.geolocation){setRouteError('This browser or in-app webview does not provide location access. Open Twale in Safari or Chrome and allow location when asked.');return}
  setLocating(true);setRouteError('');
  navigator.geolocation.getCurrentPosition(async p=>{
   const lat=p.coords.latitude,lon=p.coords.longitude;
   try{const r=await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat='+lat+'&lon='+lon);if(!r.ok)throw new Error();const d=await r.json();const label=d.display_name||'Current location';setFrom(label);setPickup({label,lat,lon})}
   catch{const label='Current location';setFrom(label);setPickup({label,lat,lon})}
   finally{setLocating(false)}
  },e=>{
   let message='Could not detect your location. Turn on device location services, check your GPS signal and try again.';
   if(e.code===1)message='Location permission is blocked. Allow location for Twale in your browser or phone settings, then tap “Use my current location” again. If you previously chose Block, the browser may not show the prompt until you change that setting.';
   if(e.code===2)message='Your device could not determine its location. Turn on Location Services/GPS and try again.';
   if(e.code===3)message='Location request timed out. Move to an area with a clearer GPS signal and try again.';
   setRouteError(message);setLocating(false);
  },{enableHighAccuracy:true,timeout:20000,maximumAge:0});
 };
 return <div className="twale-booking-layout">
  <section className="twale-booking-panel">
   <div className="twale-booking-panel-head"><div><span className="twale-booking-kicker">YOUR JOURNEY</span><h2>Where from and where to?</h2><p>Enter both addresses. We’ll draw the driving route on the map.</p></div><span className="twale-route-badge"><Route size={15}/> ROUTE</span></div>
   <LocationField label="Pickup location" value={from} onChange={setFrom} onPick={setPickup} kind="pickup" placeholder="Enter pickup street or area"/>
   <button type="button" className="twale-current-location" onPointerDown={event=>{if(event.isPrimary&&event.button===0){event.preventDefault();useMyLocation()}}} onClick={event=>{if(event.detail===0)useMyLocation()}} disabled={locating} aria-label="Use my current location"><LocateFixed size={17}/>{locating?'Finding your location…':'Use my current location'}</button>
   <div className="twale-route-connector"><span/><i/><span/></div>
   <LocationField label="Drop-off location" value={to} onChange={setTo} onPick={setDropoff} kind="drop" placeholder="Enter destination street or area"/>
   <div className="twale-route-details"><div className="twale-route-detail-icon"><Navigation size={19}/></div><div><b>{routeBusy?'Finding the best driving route…':route?route.distance.toFixed(1)+' km · about '+Math.max(1,Math.round(route.duration))+' min': 'Your route details will show here'}</b><small>{route?'Driving distance and travel time between your selected locations.':'Choose a pickup and destination from the address suggestions.'}</small></div>{routeBusy&&<LoaderCircle className="twale-spin" size={17}/>}</div>
   {routeError&&<p className="twale-route-error" role="status">{routeError}</p>}
   <button className="primary full twale-book-submit" disabled={busy||submitDisabled||!from.trim()||!to.trim()} onClick={onSubmit}>{busy?'Please wait…':submitLabel}<span>→</span></button>
   <small className="twale-booking-footnote">{footnote}</small>
  </section>
  <section className="twale-map-panel">
   <div className="twale-map-topline"><div><span>ROUTE MAP</span><b>{route?'Your driving route':pickup||dropoff?'Location selected':'Map of your area'}</b></div><span className={'twale-map-status '+(route?'is-route':'')}><i/>{route?'ROUTE READY':routeBusy?'LOADING ROUTE':'LIVE MAP'}</span></div>
   <div className="twale-map-canvas">
    <MapContainer center={center} zoom={11} scrollWheelZoom={true} zoomControl={false} preferCanvas>
     <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url={`https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${import.meta.env.VITE_CARTO_API_KEY}`} />
     <ZoomControl position="topright"/>
     <MapViewport pickup={pickup} dropoff={dropoff} route={route}/>
     {pickup&&<Marker position={[pickup.lat,pickup.lon]} icon={pickupIcon}><Tooltip direction="top" offset={[0,-34]} permanent className="twale-map-tooltip">PICKUP · A</Tooltip></Marker>}
     {dropoff&&<Marker position={[dropoff.lat,dropoff.lon]} icon={dropIcon}><Tooltip direction="top" offset={[0,-34]} permanent className="twale-map-tooltip">DROP-OFF · B</Tooltip></Marker>}
     <RouteLayer coords={route?.coords}/>
    </MapContainer>
    {!pickup&&!dropoff&&<div className="twale-map-empty"><MapPinned size={26}/><b>Your route will appear here</b><span>Start by searching for your pickup address.</span></div>}
    {(pickup||dropoff)&&!route&&<div className="twale-map-guidance"><span className="pickup-dot"/>{pickup&&dropoff?'Preparing your route…':pickup?'Pickup selected · Add a drop-off':'Drop-off selected · Add a pickup'}</div>}
   </div>
   <div className="twale-map-legend"><span><i className="pickup"/>A&nbsp; Pickup</span><span><i className="drop"/>B&nbsp; Drop-off</span><span className="twale-map-provider">Scroll or pinch to zoom · Drag to move</span></div>
  </section>
 </div>;
}