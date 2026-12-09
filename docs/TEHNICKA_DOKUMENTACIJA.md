# Tehnička dokumentacija – reviv-plus.com

Web trgovina za dodatak prehrani **ReViv PLUS** (vlasnik CAPOBIANCO d.o.o.). Ovaj repozitorij sadrži samo statične stranice (frontend). Cijene, plaćanje, dostava i cjenici rade preko API-ja u zasebnom repozitoriju `apex-performance`.

## Sadržaj

1. [Pregled](#1-pregled)
2. [Arhitektura](#2-arhitektura)
3. [Podaci u pregledniku](#3-podaci-u-pregledniku)
4. [Stranice i funkcije](#4-stranice-i-funkcije)
5. [Integracije](#5-integracije)
6. [Konfiguracija](#6-konfiguracija)
7. [Objava (deploy)](#7-objava-deploy)
8. [Testovi](#8-testovi)
9. [Poznata ograničenja i nalazi](#9-poznata-ograničenja-i-nalazi)

---

## 1. Pregled

| | |
|---|---|
| Namjena | Prodaja ReViv PLUS tableta (60 i 30 kom) krajnjim kupcima, s dostavom u BoxNow paketomate |
| Korisnici | Kupci (fizičke osobe) u Hrvatskoj; vlasnik trgovine upravlja cijenama u Stripeu |
| Domena | https://reviv-plus.com |
| Tehnologija | Statični HTML, CSS i JavaScript bez build koraka |
| Biblioteke | Bootstrap 5.0.0 (CDN i `css/bootstrap.min.css`), jQuery 3.6.1 (CDN), WOW.js, Animate.css, Owl Carousel, jQuery Easing, Waypoints (`lib/`), Font Awesome 5.10.0 i Bootstrap Icons 1.4.1 (CDN) |
| Plaćanje | Stripe Checkout (`https://js.stripe.com/v3/`) |
| Dostava | BoxNow karta paketomata (`widget-cdn.boxnow.hr/map-widget/client/v5.js`) |
| API | `https://apex-performance.fit` (ASP.NET, repozitorij `apex-performance`) |

### Struktura repozitorija

| Putanja | Sadržaj |
|---|---|
| `index.html` | Glavna stranica: opis proizvoda, kupnja, košarica, odabir paketomata, plaćanje, kontakt |
| `successful-payment.html` | Potvrda narudžbe nakon uspješnog plaćanja |
| `unsuccessful-payment.html` | Stranica nakon neuspješnog ili prekinutog plaćanja |
| `cjenici.html` | Dnevni cjenici za zadnjih 30 dana (zakonska obveza) |
| `terms-and-conditions.html`, `gdpr.html`, `cookies-policy.html` | Opći uvjeti, politika privatnosti, politika kolačića |
| `obrazac_za_jednostrani_raskid_ugovora.pdf` | Obrazac za raskid ugovora u roku od 14 dana |
| `css/style.css` | Vlastiti stilovi (na kraju datoteke su prilagodbe za mobitele) |
| `js/main.js` | Zajednički skript predloška: spinner, ljepljivi izbornik, gumb za povratak na vrh, WOW animacije |
| `lib/`, `scss/`, `img/`, `icons/` | Biblioteke predloška, izvorni SCSS Bootstrapa, slike i ikone |
| `tests/`, `package.json` | Testovi (Node `node:test`), ne objavljuju se na hosting |
| `docs/` | Dokumentacija i ponude |
| `web-shop-publish.zip`, `old_reviv_plus.zip` | Stare arhive za ručni upload (vidi [nalaze](#9-poznata-ograničenja-i-nalazi)) |

## 2. Arhitektura

Stranice nemaju vlastiti poslužitelj. Sve dinamičke podatke dohvaćaju iz preglednika pozivima na API.

```
Preglednik (reviv-plus.com)
  ├─ POST /api/products/stripe ............ trenutne cijene, bazna cijena, najniža cijena u 30 dana
  ├─ BoxNow widget ........................ odabir paketomata
  ├─ POST /api/payments/reviv-plus ........ stvara Stripe Checkout sesiju
  │     └─ Stripe Checkout ................ plaćanje karticom, promo kodovi
  │           ├─ uspjeh → successful-payment.html?session_id=…
  │           │     └─ GET /api/shipping-providers/box-now/reviv-plus/create-order/{sessionId}
  │           └─ odustajanje/greška → unsuccessful-payment.html
  └─ GET /api/price-lists/reviv-plus ...... popis cjenika (cjenici.html)
        └─ GET /api/price-lists/reviv-plus/files/{fileName} ... preuzimanje CSV-a
```

### Tijek kupnje

1. **Učitavanje cijena.** `getProductPrices()` u `index.html` šalje `POST /api/products/stripe` s ID-jevima oba Stripe proizvoda (`prod_TJtDu45campD2B` za 60 tableta, `prod_TJtERAoefR0NUO` za 30 tableta). Odgovor sadrži `price`, `anchorPrice`, `anchorDate` i `lowestPriceLast30Days` kao gotov tekst (npr. `"48,80 €"`). Na kartici proizvoda popunjavaju se `.product-price`, `.product-anchor-price` i `.product-lowest-price`.
2. **Košarica.** Gumb **Dodaj u košaricu** (`.add-to-cart-btn`) sprema stavku u `localStorage`. Košarica pri prikazu uvijek koristi zadnju cijenu iz API-ja (`productInfo`), a ne cijenu spremljenu u pregledniku, pa promjena cijene u Stripeu odmah vrijedi i za stare košarice.
3. **Paketomat.** BoxNow widget (`#boxnowmap`, `partnerId` u kodu) u `afterSelect` sprema ID, adresu i poštanski broj paketomata u `localStorage`.
4. **Plaćanje.** Gumb **Idi na plaćanje** (`#buy`) provjerava jesu li odabrani paketomat i barem jedan proizvod, pa šalje `POST /api/payments/reviv-plus` sa stavkama i podacima paketomata. S dobivenim `sessionId` preusmjerava na Stripe Checkout (`stripe.redirectToCheckout`).
5. **Potvrda.** `successful-payment.html` briše košaricu, poziva `GET …/box-now/reviv-plus/create-order/{sessionId}` i prikazuje broj narudžbe, kupca, stavke (s baznom cijenom) i ukupan iznos. Kupnju šalje i Meta Pixelu i Google Analyticsu, i to samo jednom po sesiji (`sessionStorage`).

### Zakonske obveze (bazna cijena i cjenik)

Od 17.11.2026. uz svaku cijenu mora biti istaknuta **bazna cijena**. Za ReViv PLUS, kao hranu (dodatak prehrani), to je cijena na dan 2.5.2025. Uz cijenu se ističe i **najniža cijena u zadnjih 30 dana**, jer se promo kodovi oglašavaju javno.

- **Na stranici:** oznake se slažu u `anchorPriceText()` i `lowestPriceText()`, npr. „Bazna cijena (2.5.2025.): 48,80 €”. Prikazuju se na karticama proizvoda, u košarici i na potvrdi narudžbe.
- **Na Stripe stranici za plaćanje:** baznu cijenu ispisuje API.
- **Cjenici:** API ih generira svaki dan u 7:30 i pri svakoj promjeni cijene u Stripeu (Stripe webhook). Cjenik je CSV, a naziv datoteke je oblika `INTERNET_TRGOVINA_KORZO38_RIJEKA_W1_01_DDMMYYYY_HHMM.CSV`. `cjenici.html` samo prikazuje popis i poveznice.
- **Arhiva i upozorenja:** API čuva cjenike 30 dana. Ako do 7:45 nije objavljen nijedan cjenik, šalje e-mail upozorenje.

Logika cjenika i baznih cijena opisana je u kodu repozitorija `apex-performance` (`Features/PriceLists`, `Services/Implementation/PriceListService.cs`, `BackgroundJobs/PriceListJob.cs`).

## 3. Podaci u pregledniku

Stranica nema bazu podataka. Stanje kupca je u pregledniku:

| Ključ | Gdje | Sadržaj |
|---|---|---|
| `cart` (`localStorage`) | `index.html` | `{ items: [{ productId, productName, productPrice, quantity }] }`. Briše se na potvrdi narudžbe i gumbom **Isprazni košaricu** |
| `boxnowLockerId`, `boxnowLockerAddressLine1`, `boxnowLockerPostalCode` (`localStorage`) | `index.html` | Odabrani paketomat |
| `purchase_tracked_{sessionId}` (`sessionStorage`) | `successful-payment.html` | Sprječava da se ista kupnja dvaput pošalje analitici |

Starije košarice mogle su spremiti naziv s cijenom (npr. „ReViv PLUS 60 kapsula (33,15 €)”). Funkcija `cleanProductName()` takvu cijenu uklanja, a `productNameOnPage()` uzima trenutni naziv sa stranice.

## 4. Stranice i funkcije

| Stranica | Glavne funkcije (inline JavaScript) | API |
|---|---|---|
| `index.html` | `getProductPrices`, `addToCart`, `removeFromCart`, `renderCartItems`, `loadCartItems`, `parseEuroPrice`, `formatEUR`, `cleanProductName`, `anchorPriceText`, `lowestPriceText`, `showToast`; obrada klika na `#buy`; BoxNow `_bn_map_widget_config` | `POST /api/products/stripe`, `POST /api/payments/reviv-plus` |
| `successful-payment.html` | `hydrate`, `renderItems`, `parseEuroStringToNumber`, `displayAmount`, `slugify`, `firePurchaseTracking` | `GET /api/shipping-providers/box-now/reviv-plus/create-order/{sessionId}` |
| `unsuccessful-payment.html` | Samo statični sadržaj i gašenje spinnera | – |
| `cjenici.html` | `loadPriceLists`, `formatPublishedAt` (vrijeme po zagrebačkoj zoni), `showMessage` | `GET /api/price-lists/reviv-plus` |
| Pravne stranice | Statični sadržaj | – |

Gumb **Preuzmi račun** na potvrdi narudžbe prikazuje se samo ako API vrati `invoice_pdf`. Trenutni API to ne vraća, pa je gumb uvijek skriven.

Zaglavlje i podnožje ponavljaju se u svakoj HTML datoteci. Izmjenu izbornika ili poveznica u podnožju treba napraviti u svim stranicama; testovi provjeravaju da poveznice na pravne stranice i cjenike postoje svugdje.

## 5. Integracije

| Servis | Gdje u kodu | Namjena |
|---|---|---|
| Stripe | `index.html` (Stripe.js, javni ključ) | Preusmjeravanje na Stripe Checkout |
| BoxNow | `index.html` (`_bn_map_widget_config`) | Odabir paketomata |
| Google Tag Manager i Google Analytics 4 | Sve glavne stranice | Analitika, događaj `purchase` na potvrdi narudžbe |
| Meta Pixel | Sve glavne stranice | `PageView` i `Purchase` |
| apex-performance API | `API_BASE` u `index.html`, `successful-payment.html`, `cjenici.html` | Cijene, plaćanje, BoxNow narudžba, cjenici |

## 6. Konfiguracija

Konfiguracija je upisana izravno u HTML. Ovdje su samo nazivi; vrijednosti su u kodu.

| Postavka | Datoteka | Opis |
|---|---|---|
| `API_BASE` | `index.html`, `successful-payment.html`, `cjenici.html` | Adresa API-ja. Mora biti ista na svim stranicama (provjerava test) |
| Stripe javni ključ (`Stripe('pk_live_…')`) | `index.html` | Javni (publishable) ključ Stripe računa trgovine. Tajni ključ je samo na API-ju |
| ID-jevi proizvoda (`prod_…`) | `index.html` (gumbi i `getProductPrices`) | Moraju se poklapati (provjerava test) |
| BoxNow `partnerId` | `index.html` | Partnerski broj trgovine kod BoxNowa |
| GTM ID, GA4 ID, Meta Pixel ID | Sve glavne stranice | Analitika |
| `css/style.css?ver=…` | Sve stranice | Oznaka verzije stilova. Nakon izmjene `style.css` treba je promijeniti na svim stranicama, inače preglednici koriste staru kopiju |

Postavke API-ja (Stripe ključevi, datum bazne cijene, naziv datoteke cjenika, adresa za upozorenja, ključ webhooka) nalaze se na poslužitelju API-ja, ne u ovom repozitoriju.

## 7. Objava (deploy)

- **Grane:** `production` je glavna grana. Izmjene idu kroz pull request.
- **reviv-plus.com se objavljuje ručno:** datoteke se uploadaju na hosting domene. Merge u `production` sam po sebi ne mijenja reviv-plus.com.
- **GitHub Pages:** pri pushu na `production` pokreće se „pages build and deployment”, ali objavljuje na `riverdeer12.github.io/reviv-plus`, ne na reviv-plus.com (u repozitoriju nema `CNAME` datoteke).
- **Što uploadati:** HTML stranice, `css/`, `js/`, `lib/`, `img/`, `icons/` i PDF obrazac. Ne uploadaju se `docs/`, `tests/`, `package.json`, `scss/`, `.idea/` i ZIP arhive.
- **Nakon izmjene stilova:** promijeni oznaku `?ver=` u svim stranicama, uploadaj i stranice i `css/style.css`.
- **Redoslijed:** promjene koje ovise o novim poljima API-ja uploadaj tek nakon što je API deployan. Stranica i bez tih polja radi, ali ih ne prikazuje.

## 8. Testovi

| | |
|---|---|
| Okvir | Node.js ugrađeni `node:test` i `node:assert` (Node 20 ili noviji), bez ovisnosti |
| Gdje | `tests/*.test.mjs`, pomoćne funkcije u `tests/helpers.mjs` |
| Pokretanje | `npm test` (ili `npm run test:ci` za detaljan ispis) |

Stranice se ne mijenjaju zbog testova. `helpers.mjs` čita HTML kao tekst, izdvaja pojedine funkcije iz inline skripti i pokreće ih u izoliranom `vm` kontekstu.

| Datoteka | Što pokriva |
|---|---|
| `price-display.test.mjs` | Čitanje i formatiranje cijena (`parseEuroPrice`, `formatEUR`), čišćenje starih naziva u košarici, oznake bazne i najniže cijene |
| `order-confirmation.test.mjs` | Iznosi i ID-jevi stavki koji se šalju analitici (`parseEuroStringToNumber`, `slugify`, `displayAmount`) |
| `price-lists-page.test.mjs` | Prikaz vremena objave cjenika po zagrebačkom vremenu (zimsko i ljetno) |
| `site-consistency.test.mjs` | Postoje li sve lokalne datoteke na koje stranice upućuju, ista verzija `style.css` i isti `API_BASE` na svim stranicama, poveznice na cjenike i pravne stranice u svakom podnožju, slaganje ID-jeva proizvoda, elementi koje koriste skripte košarice i plaćanja |

Trenutno stanje: 53 testa, 52 prolaze, 1 je označen kao poznata greška (`todo`, vidi nalaz 1).

## 9. Poznata ograničenja i nalazi

| # | Što | Gdje | Zašto je važno | Prijedlog |
|---|---|---|---|---|
| 1 | Poveznica „Politika privatnosti” u podnožju vodi na `terms-and-conditions.html` | `terms-and-conditions.html` | Kupac s te stranice ne može otvoriti politiku privatnosti | Promijeniti `href` u `gdpr.html`, zatim maknuti `todo` iz testa |
| 2 | Poveznica „Nazovite nas” ima `href="tel:info@capobianco.hr"` | `index.html` (`#call-us`) | Na mobitelu poziva e-mail adresu umjesto broja | `href="tel:+385993408440"` |
| 3 | LinkedIn poveznica ima prazan `href=""` | `index.html` (`#linkedin`) | Klik ponovno učita stranicu | Upisati adresu ili ukloniti ikonu |
| 4 | Ako Stripe preusmjeravanje vrati grešku, poziva se `spinner.remove()` izvan bloka u kojem je `spinner` definiran; u `catch` grani gumb ostaje u stanju učitavanja | `index.html`, obrada klika na `#buy` | Gumb **Idi na plaćanje** ostaje zaključan dok se stranica ne osvježi | Definirati `spinner` izvan `if` bloka i u `catch` vratiti gumb u početno stanje |
| 5 | Poruke o greškama su na engleskom (`alert('Something went wrong…')`) | `index.html` | Kupci vide engleski tekst | Prevesti ili zamijeniti s `showToast` |
| 6 | `<html lang="en">`, a sadržaj je na hrvatskom | `index.html` | Čitači zaslona i tražilice | `lang="hr"` |
| 7 | Pravopisna greška „Dosutpno u ljekarnama” | `index.html` | Vidljivo na stranici | „Dostupno” |
| 8 | `parseEuroPrice` točku uvijek čita kao separator tisućica | `index.html` | Ako API ikad vrati „33.15 €” (druga kultura na poslužitelju), cijena u košarici bit će 3315 € | API treba i dalje slati decimalni zarez; test to dokumentira |
| 9 | Potvrda narudžbe pri svakom učitavanju poziva `create-order` za BoxNow | `successful-payment.html` | Osvježavanje stranice može ponoviti poziv; ovisi o tome sprječava li API duplikate (nije provjereno u ovom repozitoriju) | Provjeriti zaštitu od duplikata na API-ju |
| 10 | Gumbi (**Dodaj u košaricu**, **Isprazni košaricu**, **Pregled košarice**, **Idi na plaćanje**) su `<span>` elementi | `index.html` | Nisu dostupni tipkovnicom ni čitačima zaslona | Pretvoriti u `<button type="button">` |
| 11 | Odbrojavanje do 31.12.2023. u `js/main.js` radi svake sekunde, a elemenata više nema | `js/main.js` | Nepotreban kod | Ukloniti `countDownTimer` |
| 12 | Gumb **Preuzmi račun** nikad se ne prikazuje, jer API ne vraća `invoice_pdf` | `successful-payment.html` | Neiskorišteni dio sučelja | Dodati polje u API ili ukloniti gumb |
| 13 | U repozitoriju su `web-shop-publish.zip` i `old_reviv_plus.zip` (oko 11 MB svaka) i `.idea/`; `READ-ME.txt` je prazan | korijen | Povećavaju repozitorij i zastarijevaju | Ukloniti ili zamijeniti ovom dokumentacijom |
