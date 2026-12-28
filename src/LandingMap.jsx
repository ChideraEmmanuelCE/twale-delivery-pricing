import React from 'react';
import { MapContainer, TileLayer, CircleMarker, Polyline, ZoomControl, Tooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './landing-map.css';

const route = [
 [6.6018,3.3515],[6.5908,3.3608],[6.5745,3.3692],[6.5582,3.3768],
 [6.5422,3.3827],[6.5244,3.3792],[6.5104,3.3718]
];

export default function LandingMap(){
 return <section className="landing-map-section">
  <div className="landing-map-heading">
   <div><span className="landing-kicker">THE TWALE NETWORK</span><h2>Local movement.<br/><em>Clear from the start.</em></h2></div>
   <p>See how a delivery route comes together. Set a pickup, choose a destination and get a route-based estimate before you confirm.</p>
  </div>
  <div className="landing-map-shell">
   <div className="landing-map-copy"><span className="landing-map-live"><i/> CITY ROUTE PREVIEW</span><h3>Across Lagos,<br/>one smooth journey.</h3><p>From neighbourhood pickups to business drop-offs, Twale brings the journey into one clear view.</p>
    <div className="landing-map-stop"><b className="stop-a">A</b><div><small>PICKUP AREA</small><strong>Ikeja, Lagos</strong></div></div>
    <div className="landing-map-stop"><b className="stop-b">B</b><div><small>DESTINATION AREA</small><strong>Victoria Island, Lagos</strong></div></div>
    <button type="button" onClick={()=>{window.location.href='/register'}}>Plan a delivery <span>↗</span></button>
   </div>
   <div className="landing-map-canvas"><MapContainer center={[6.555,3.37]} zoom={11} scrollWheelZoom={false} zoomControl={false}>
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
    <ZoomControl position="bottomright"/>
    <Polyline positions={route} pathOptions={{color:'#287b45',weight:5,opacity:.9}}/>
    <CircleMarker center={route[0]} radius={9} pathOptions={{color:'#fff',weight:3,fillColor:'#f0cf58',fillOpacity:1}}><Tooltip direction="top" offset={[0,-8]}>Ikeja pickup</Tooltip></CircleMarker>
    <CircleMarker center={route[route.length-1]} radius={9} pathOptions={{color:'#fff',weight:3,fillColor:'#287b45',fillOpacity:1}}><Tooltip direction="top" offset={[0,-8]}>Victoria Island drop-off</Tooltip></CircleMarker>
   </MapContainer><div className="landing-map-attribution">Illustrative Lagos route · Map data © OpenStreetMap contributors</div></div>
  </div>
 </section>
}
