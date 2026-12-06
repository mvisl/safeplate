# SafePlate Web

Mobile-first allergy card. Search the English and Italian catalog, add your own ingredients, and flip between an on-device QR and readable kitchen text. One footer button opens the card; it is fixed to the viewport, so it sits in the same place over the full list and over search results. While the header search is open the number of selected items is announced to screen readers.

The profile is stored in this browser's localStorage. There is no login, analytics, API, or server-side profile. The plain-text QR includes the selected restrictions and can be read by whoever scans it. The app communicates a request to the kitchen.

Serve this directory as a static site. The QR library is qrcode-generator 1.4.4 by Kazuhiko Arase (MIT).
