# Studeo — niezbędnik studenta

Kod aplikacji Studeo: kurs Od zera do hakera, prywatne przedmioty i materiały, kursy generowane z materiałów, fiszki, testy, notatki, kalendarz, zadania i pomoc AI. Bezpłatna beta udostępnia Premium wszystkim kontom.

Strona: https://studeo.ayerka13.workers.dev (docelowy adres Cloudflare; wdrożenie opisuje [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md))

## Co jest w repozytorium

Repozytorium zawiera kopię kodu źródłowego i migracje bazy. Konta, postępy, prywatne materiały i sekrety pozostają w Supabase — nie są częścią tej kopii. Po włączeniu integracji Cloudflare GitHub Builds może publikować gałąź main po udanym budowaniu; status jest w `docs/CLOUDFLARE.md`. GitHub Actions osobno sprawdza lint, typy, testy i build.

## Frontend React

Produkcyjny interfejs uruchamia `src/main.tsx`. Landing, konto, kurs oraz cały panel studenta są komponentami React. Logika domenowa OCR/PDF, prywatnych kursów, modeli i statystyk znajduje się w modułach TypeScript w `src/features/*/lib/`. Stary imperative UI został usunięty. Szczegóły architektury są w [dokumentacji migracji](docs/REACT-MIGRATION.md).

## Uruchomienie

Node.js 22.12 lub nowszy oraz npm:

```sh
npm ci
cp .env.example .env.local
# Uzupełnij publiczną konfigurację Supabase w .env.local.
npm run dev
npm test
npm run typecheck
npm run lint
npm run build
```

`npm run build` najpierw buduje frontend do `dist/client`, a następnie osadza go w Workerze `dist/server/index.js`.

## Hosting i backend

Build tworzy Worker w `dist/server/index.js` z osadzonym frontendem oraz metadane Sites. To nie jest zwykły katalog statyczny do GitHub Pages. Ścieżki `/api/study`, `/api/task-help` i `/api/ocr` przekazują żądania do funkcji Supabase `student-ai`. Serwer deweloperski i podgląd Vite udostępniają te ścieżki tylko, gdy w `.env.local` są ustawione `VITE_SUPABASE_URL` i `VITE_SUPABASE_PUBLISHABLE_KEY`.

Hosting docelowy to Cloudflare Workers, a Supabase obsługuje logowanie, Postgres, RLS i prywatny magazyn plików. Status wdrożenia hostingu jest w [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md); nie traktuj samego commitu jako dowodu publikacji. Przy przenoszeniu na inny projekt sprawdź także konfigurację Supabase w `worker/proxy.js`, adresy przekierowań Auth oraz konfigurację funkcji.

Migracje znajdują się w `supabase/migrations/`; stosuj je w kolejności na nowej bazie lub uruchamiaj wyłącznie brakujące migracje na istniejącej. Nie uruchamiaj ponownie wszystkich migracji na produkcji. Funkcja AI jest w `supabase/functions/student-ai/index.ts`. Wymaga konfiguracji sekretu OpenAI po stronie Supabase i wdrożenia funkcji. Nie umieszczaj tego sekretu w kodzie frontendu ani w repozytorium.

Publiczny klucz Supabase może występować w kodzie klienta; bezpieczeństwo danych zapewniają uwierzytelnianie i polityki RLS. Pliki `.env*` poza przykładem są ignorowane przez Git.

Więcej informacji: `docs/STUDEO-BETA.md` i `docs/PRIVATE-SUBJECT-COURSES.md`.

## Automatyczna publikacja

Konfiguracja docelowego hostingu Cloudflare Workers jest przygotowana w `wrangler.jsonc`. Połączenie kont i pierwsze wdrożenie opisuje [instrukcja](docs/CLOUDFLARE.md). GitHub Actions uruchamia lint, sprawdzenie typów, testy i build; nie wdraża bazy ani funkcji Supabase.
