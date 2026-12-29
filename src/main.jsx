import React,{useCallback,useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ShieldCheck,X} from 'lucide-react';
import './style.css';
import BookingMap from './BookingMap.jsx';
import {supabase} from './lib/supabase.js';

const money=value=>'₦'+Math.round(Number(value)||0).toLocaleString('en-NG');

function App(){
 const [from,setFrom]=useState('');
 const [to,setTo]=useState('');
 const [rate,setRate]=useState(100);
 const [minimumFare,setMinimumFare]=useState(900);
 const [pricingReady,setPricingReady]=useState(false);
 const [route,setRoute]=useState(null);
 const [showQuote,setShowQuote]=useState(false);

 useEffect(()=>{
  let active=true;
  const loadPricing=async()=>{
   try{
    if(supabase){
     const {data,error}=await supabase.from('pricing_settings').select('price_per_km,minimum_fare').eq('id',true).maybeSingle();
     if(error)throw error;
     if(data&&active){
      const nextRate=Number(data.price_per_km);
      const nextMinimum=Number(data.minimum_fare);
      if(Number.isFinite(nextRate)&&nextRate>0)setRate(nextRate);
      if(Number.isFinite(nextMinimum)&&nextMinimum>=0)setMinimumFare(nextMinimum);
     }
    }
   }catch(error){console.warn('Twale pricing settings unavailable; using the published default fare.',error)}
   finally{if(active)setPricingReady(true)}
  };
  loadPricing();
  return()=>{active=false};
 },[]);

 useEffect(()=>{
  if(!showQuote)return;
  const onKeyDown=event=>{if(event.key==='Escape')setShowQuote(false)};
  const previous=document.body.style.overflow;
  document.body.style.overflow='hidden';
  window.addEventListener('keydown',onKeyDown);
  return()=>{
   document.body.style.overflow=previous;
   window.removeEventListener('keydown',onKeyDown);
  };
 },[showQuote]);

 const handleRouteChange=useCallback(nextRoute=>{
  setRoute(nextRoute);
  if(!nextRoute)setShowQuote(false);
 },[]);

 const fare=route?Math.round(Math.max(minimumFare,route.distance*rate)):0;

 return <div className="app fare-app">
  <header className="public-header fare-header fare-header-minimal">
   <div className="brand" aria-label="Twale"><span className="brandmark">t</span>twale<span className="period">.</span></div>
  </header>
  <main className="fare-calculator-page">
   <div className="fare-calculator-heading">
    <div>
     <span>DELIVERY FARE CALCULATOR</span>
     <h1>Calculate your delivery fare.</h1>
     <p>Enter your pickup and destination to view the driving route, distance, travel time and estimated price.</p>
    </div>
    <div className="fare-calculator-trust"><ShieldCheck size={17}/> Live route estimate</div>
   </div>
   <BookingMap
    from={from}
    to={to}
    setFrom={setFrom}
    setTo={setTo}
    onRouteChange={handleRouteChange}
    onSubmit={()=>setShowQuote(true)}
    submitLabel="Calculate fare"
    submitDisabled={!route||!pricingReady}
    footnote="Your estimate uses Twale's current rate and mapped driving distance."
    busy={false}
   />
   <div className="fare-calculator-foot">
    <span><ShieldCheck size={14}/> No account required · Free fare estimate</span>
   </div>
  </main>
  {showQuote&&route&&<div className="fare-result-modal-backdrop" role="presentation" onClick={()=>setShowQuote(false)}>
   <section className="fare-result-modal" role="dialog" aria-modal="true" aria-labelledby="fare-modal-title" onClick={event=>event.stopPropagation()}>
    <button className="fare-result-modal-close" type="button" aria-label="Close fare estimate" onClick={()=>setShowQuote(false)}><X size={20}/></button>
    <div className="fare-result-modal-kicker"><ShieldCheck size={15}/> TWALE FARE ESTIMATE</div>
    <div className="fare-result-copy">
     <span id="fare-modal-title">ESTIMATED DELIVERY FARE</span>
     <h2>{money(fare)}</h2>
     <p>Estimated price for this driving route.</p>
    </div>
    <div className="fare-result-breakdown">
     <div><span>Route distance</span><b>{route.distance.toFixed(2)} km</b></div>
     <div><span>Rate per kilometre</span><b>{money(rate)}</b></div>
     <div><span>Minimum fare</span><b>{money(minimumFare)}</b></div>
     <div><span>Estimated travel time</span><b>{Math.max(1,Math.round(route.duration))} min</b></div>
    </div>
    <small className="fare-estimate-disclaimer">This is an estimate based on the selected route and current pricing.</small>
    <button className="fare-result-modal-done" type="button" onClick={()=>setShowQuote(false)}>Done</button>
   </section>
  </div>}
 </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
