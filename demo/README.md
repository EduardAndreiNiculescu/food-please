# Food, Please! demo public

Adresa: https://foodplease-demo.netlify.app (site ID 5cdf2d38-f571-4ecb-bfd1-7529c352a9f9)

Codul din `code/` este o copie din food-please-main (13.12.2026). Regulile serverului rulează în browser, cu SQLite în memorie. Fiecare tab are sesiunea lui, păstrată în sessionStorage.

Actualizare: `npx vite build`, apoi
`netlify deploy --prod --no-build --dir dist --site 5cdf2d38-f571-4ecb-bfd1-7529c352a9f9`

Test: `npx vite preview`, apoi `python test.py http://127.0.0.1:5199 390 844`
