import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {MapContainer,TileLayer,Marker,Polyline,Tooltip,useMap,ZoomControl} from 'react-leaflet';
import L from 'leaflet';
import {LocateFixed,Search,Route,LoaderCircle,Navigation,MapPinned,MapPin,AlertCircle,CheckCircle2} from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import './booking-map.css';

const LAGOS=[6.5244,3.3792];
const marker=(kind,label)=>L.divIcon({className:'twale-pin-shell',html:'<span class="twale-pin '+kind+'">'+label+'</span>',iconSize:[38,46],iconAnchor:[19,42]});
const pickupIcon=marker('pickup','A'),dropIcon=marker('drop','B');

function MapSync({pickup,dropoff,route}) {
 const map=useMap();
 useEffect(()=>{const el=map.getContainer();let frame;const resize=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>map.invalidateSize({pan:false}))};const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;observer?.observe(el);window.addEventListener('resize',resize);window.addEventListener('orientationchange',resize);resize();return()=>{cancelAnimationFrame(frame);observer?.disconnect();window.removeEventListener('resize',resize);window.removeEventListener('orientationchange',resize)}},[map]);
 useEffect(()=>{if(pickup&&dropoff){const bounds=L.latLngBounds([[pickup.lat,pickup.lon],[dropoff.lat,dropoff.lon]]);route?.coords?.forEach(p=>bounds.extend(p));map.fitBounds(bounds,{padding:[48,48],maxZoom:15})}else if(pickup||dropoff){const p=pickup||dropoff;map.flyTo([p.lat,p.lon],14,{duration:.55})}},[pickup,dropoff,route,map]);
 return null;
}

function AddressInput({label,value,onChange,onSelect,kind,placeholder}) {
 const [suggestions,setSuggestions]=useState([]),[loading,setLoading]=useState(false),[open,setOpen]=useState(false),[error,setError]=useState('');
 useEffect(()=>{const q=value.trim();if(q.length<3){setSuggestions([]);setError('');setLoading(false);return}const controller=new AbortController();const timer=setTimeout(async()=>{setLoading(true);setError('');try{const response=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=ng&q='+encodeURIComponent(q),{signal:controller.signal,headers:{'Accept-Language':'en'}});if(!response.ok)throw new Error('Search service unavailable');const data=await response.json();setSuggestions(data.map(item=>({label:item.display_name,lat:Number(item.lat),lon:Number(item.lon)})));setOpen(true)}catch(e){if(e.name!=='AbortError'){setSuggestions([]);setError('Address search is temporarily unavailable. Please try again.')}}finally{if(!controller.signal.aborted)setLoading(false)}},400);return()=>{clearTimeout(timer);controller.abort()}},[value]);
 return <div className="twale-field">
  <label>{label}</label>
  <div className="twale-input-wrap"><span className={'twale-letter '+kind}>{kind==='pickup'?'A':'B'}</span><input value={value} aria-label={label} autoComplete="off" placeholder={placeholder} onFocus={()=>setOpen(true)} onChange={e=>{onChange(e.target.value);onSelect(null);setOpen(true)}}/>{loading?<LoaderCircle className="twale-spinner" size={18}/>:<Search size={18} className="twale-search-icon"/>}</div>
  {open&&suggestions.length>0&&<div className="twale-address-results"><div className="twale-results-label">SELECT A MATCH</div>{suggestions.map(item=><button type="button" key={item.lat+'-'+item.lon} onClick={()=>{onChange(item.label);onSelect(item);setOpen(false)}}><MapPin size={15}/><span>{item.label}</span></button>)}</div>}
  {open&&error&&<div className="twale-address-error">{error}</div>}
  {open&&!loading&&!error&&value.trim().length>=3&&suggestions.length===0&&<div className="twale-address-error">No matching address found. Try a street, landmark or neighbourhood.</div>}
 </div>;
}

function RouteLines({coords}){return coords?.length>1?<><Polyline positions={coords} pathOptions={{color:'#173d2a',weight:10,opacity:.24,lineCap:'round'}}/><Polyline positions={coords} className="twale-route-line" pathOptions={{color:'#c5a43d',weight:5,opacity:1,lineCap:'round'}}/></>:null}

export default function BookingMap({from,to,setFrom,setTo,onPointsChange,onRouteChange,onSubmit,busy,submitLabel='Calculate fare',submitDisabled=false,footnote='Your estimate uses the current Twale rate and mapped driving distance.'}) {
 const [pickup,setPickup]=useState(null),[dropoff,setDropoff]=useState(null),[route,setRoute]=useState(null),[routeBusy,setRouteBusy]=useState(false),[locating,setLocating]=useState(false),[locationMessage,setLocationMessage]=useState(''),[locationState,setLocationState]=useState('idle');
 const setCurrentLocation=useCallback((position)=>{const lat=position.coords.latitude,lon=position.coords.longitude;if(!Number.isFinite(lat)||!Number.isFinite(lon)){setLocationState('error');setLocationMessage('Your device returned an invalid location. Please try again.');setLocating(false);return}setPickup({label:'Current location',lat,lon});setFrom('Current location');setLocationState('success');setLocationMessage('Your current location has been added as pickup.');setLocating(false)},[setFrom]);
 const requestLocation=useCallback(()=>{
  if(!window.isSecureContext){setLocationState('error');setLocationMessage('Location requires a secure HTTPS connection. Open the public Twale link directly.');return}
  if(!navigator.geolocation){setLocationState('error');setLocationMessage('Location is unavailable in this browser. Check your phone location settings or try another browser.');return}
  setLocating(true);setLocationState('requesting');setLocationMessage('Requesting your phone location. Allow location access if your browser asks.');
  const fail=(error)=>{if(error.code===1){setLocationState('error');setLocationMessage('Location permission was denied. In your phone settings, allow location for your browser, then allow this website to use your location and tap again.');setLocating(false);return}
   if(!fallbackUsed){fallbackUsed=true;setLocationMessage('Getting a location fix… this can take a little longer.');navigator.geolocation.getCurrentPosition(setCurrentLocation,finalFail,{enableHighAccuracy:false,timeout:35000,maximumAge:120000});return}
   finalFail(error)
  };
  const finalFail=(error)=>{const messages={2:'Your phone could not determine its location. Turn on Location Services/GPS, move somewhere with a clearer signal, and try again.',3:'Location timed out. Keep the page open and try again, preferably outdoors.'};setLocationState('error');setLocationMessage(messages[error.code]||'Unable to get your location. Check your phone and browser location permissions, then try again.');setLocating(false)};
  let fallbackUsed=false;
  navigator.geolocation.getCurrentPosition(setCurrentLocation,fail,{enableHighAccuracy:true,timeout:18000,maximumAge:0});
 },[setCurrentLocation]);
 useEffect(()=>{onPointsChange?.({pickup:pickup?{latitude:pickup.lat,longitude:pickup.lon}:null,dropoff:dropoff?{latitude:dropoff.lat,longitude:dropoff.lon}:null})},[pickup,dropoff,onPointsChange]);
 useEffect(()=>{if(!pickup||!dropoff){setRoute(null);onRouteChange?.(null);setRouteBusy(false);return}let active=true;const controller=new AbortController();setRoute(null);onRouteChange?.(null);setRouteBusy(true);fetch('https://router.project-osrm.org/route/v1/driving/'+pickup.lon+','+pickup.lat+';'+dropoff.lon+','+dropoff.lat+'?overview=full&geometries=geojson',{signal:controller.signal}).then(r=>{if(!r.ok)throw new Error('Route service unavailable');return r.json()}).then(data=>{const r=data.routes?.[0];if(!r)throw new Error('No route');const result={distance:r.distance/1000,duration:r.duration/60,coords:r.geometry.coordinates.map(([lon,lat])=>[lat,lon])};if(active){setRoute(result);onRouteChange?.(result)}}).catch(e=>{if(active&&e.name!=='AbortError')onRouteChange?.(null)}).finally(()=>{if(active)setRouteBusy(false)});return()=>{active=false;controller.abort()}},[pickup,dropoff]);
 const center=pickup?[pickup.lat,pickup.lon]:dropoff?[dropoff.lat,dropoff.lon]:LAGOS;
 const ready=Boolean(pickup&&dropoff&&route&&!routeBusy&&!submitDisabled);
 return <div className="twale-calculator-grid">
  <section className="twale-route-card">
   <div className="twale-card-heading"><div><span className="twale-overline">PLAN YOUR JOURNEY</span><h2>Where are you going?</h2><p>Add your pickup and destination to calculate the driving fare.</p></div><span className="twale-route-tag"><Route size={14}/> ROUTE</span></div>
   <AddressInput label="Pickup location" value={from} onChange={value=>{setFrom(value);setLocationState('idle');setLocationMessage('')}} onSelect={setPickup} kind="pickup" placeholder="Search pickup address or area"/>
   <button type="button" className="twale-location-button" onClick={requestLocation} disabled={locating}><LocateFixed size={17}/>{locating?'Finding your location…':'Use my current location'}</button>
   {locationMessage&&<div className={'twale-location-feedback '+(locationState==='error'?'is-error':locationState==='success'?'is-success':'')} role="status">{locationState==='error'?<AlertCircle size={15}/>:locationState==='success'?<CheckCircle2 size={15}/>:<LoaderCircle size={15}/>}<span>{locationMessage}</span></div>}
   <div className="twale-route-divider"><span/><i/><span/></div>
   <AddressInput label="Drop-off location" value={to} onChange={value=>setTo(value)} onSelect={setDropoff} kind="drop" placeholder="Search destination address or area"/>
   <div className="twale-distance-card"><div className="twale-distance-icon"><Navigation size={19}/></div><div><b>{routeBusy?'Calculating driving route…':route?route.distance.toFixed(2)+' km · '+Math.max(1,Math.round(route.duration))+' min':'Your route details will appear here'}</b><small>{route?'Mapped driving distance and estimated travel time.':'Select a matching address for both locations.'}</small></div>{routeBusy&&<LoaderCircle className="twale-spinner" size={17}/>}</div>
   <button type="button" className="twale-calculate-button" disabled={busy||submitDisabled||!ready} onClick={onSubmit}>{busy?'Please wait…':submitLabel}<span>→</span></button>
   <p className="twale-calculator-footnote">{footnote}</p>
  </section>
  <section className="twale-map-card">
   <div className="twale-map-heading"><div><span>LIVE ROUTE MAP</span><b>{route?'Driving route ready':pickup||dropoff?'Location selected':'Lagos and surrounding areas'}</b></div><span className={'twale-map-indicator '+(route?'is-ready':'')}><i/>{route?'ROUTE READY':routeBusy?'MAPPING':'MAP READY'}</span></div>
   <div className="twale-map-view">
    <MapContainer center={center} zoom={11} scrollWheelZoom zoomControl={false}>
     <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
     <ZoomControl position="topright"/><MapSync pickup={pickup} dropoff={dropoff} route={route}/>
     {pickup&&<Marker position={[pickup.lat,pickup.lon]} icon={pickupIcon}><Tooltip direction="top" permanent offset={[0,-32]}>PICKUP · A</Tooltip></Marker>}
     {dropoff&&<Marker position={[dropoff.lat,dropoff.lon]} icon={dropIcon}><Tooltip direction="top" permanent offset={[0,-32]}>DROP-OFF · B</Tooltip></Marker>}
     <RouteLines coords={route?.coords}/>
    </MapContainer>
    {!pickup&&!dropoff&&<div className="twale-map-empty"><MapPinned size={25}/><b>Your journey starts here</b><span>Choose a pickup address to see it on the map.</span></div>}
   </div>
   <div className="twale-map-legend"><span><i className="pickup"/>A&nbsp; Pickup</span><span><i className="drop"/>B&nbsp; Drop-off</span><small>Pinch to zoom · Drag to explore</small></div>
  </section>
 </div>;
}
