# Twale

A responsive delivery booking prototype built with React, Vite, Leaflet and OpenStreetMap.

## Run locally
`npm install`
`npm run dev`

## Build
`npm run build`

## Open mapping stack
- OpenStreetMap tiles via Leaflet
- Nominatim geocoding
- OSRM public demo routing endpoint

Public community endpoints are rate-limited and are suitable for prototype evaluation, not production traffic. For production, operate or select a compliant hosted open-source service.

## Demo scope
Customer booking, route estimate, demo wallet, package tracking state, driver workspace, and admin pricing/driver overview are front-end demonstrations. No real authentication, dispatch, persistent database, GPS telemetry, or payment processing is connected yet. Admin pricing is session-local.

## Pricing
Estimated fare = max(minimum fare, route distance × admin rate). Initial demo rate is ₦1,000/km and minimum fare is ₦900.
