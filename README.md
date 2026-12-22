# MyRepairUnder100 website

Booking website and admin panel for MyRepairUnder100: AC, fridge, washing machine and microwave repair in Burari and Delhi NCR.

Plain HTML, CSS and JavaScript. There is no build step, so any static hosting with https works.

| File | What it does |
|---|---|
| `index.html` and other pages | The website |
| `admin.html`, `admin.js` | Admin panel: bookings, customers, prices, coupons, technicians, reports, settings |
| `app.js` | Cart, search, location and booking |
| `data.js` | Google Sheet link and starting prices |
| `style.css` | Design |
| `google-sheet/Code.gs` | Script to paste into the Google Sheet |
| `google-sheet/SETUP.txt` | Setup steps in Hinglish |

## Before going live

1. Follow `google-sheet/SETUP.txt`.
2. Paste the web app link in `data.js` as `SHEET_URL`. Until then, Confirm opens WhatsApp.
3. Put the files on https hosting. Location needs https.
4. Make one test booking and check that it reaches the sheet.

Never put the admin password or customer data in this repository. The password is set from the Google Sheet menu.
