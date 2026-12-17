# Produkcyjny React

`index.html` uruchamia `src/main.tsx`. Landing, konto, kurs lekcyjny i stan aplikacji są renderowane przez React. `npm run build` buduje frontend do `dist/client`, a następnie osadza go w Workerze `dist/server/index.js` z proxy API.

Panel studenta renderuje `StudentPortal` i komponenty w `src/features/student/components/`. Stan i CRUD są zarządzane hookiem `useStudentData`; formularze, kursy prywatne, materiały/OCR/PDF, zadania, kalendarz, archiwum, powtórki i testy są widokami React. Logika domenowa znajduje się w czystych modułach TypeScript w `src/features/*/lib/` (`student-model.ts`, `subject-course.ts`, `student-files.ts`, `ocr-model.ts`, `student-stats.ts`), a nie w UI.

Warstwa React używa `createStudentStore` do zapytań owner-scoped i zapisów z kontrolą wersji (`revision`), aby konflikt między urządzeniami nie nadpisywał danych. Snapshot nauki zachowuje format: postęp, odpowiedzi quizów, indeks fiszek, aktywny egzamin i historię. Import starej kopii obsługuje format `{app: "Cyber od zera", state: ...}` oraz kopie Studeo; referencje do plików binarnych nie są przenoszone.

Weryfikacja: `npm run lint`, `npm run typecheck`, `npm test` i `npm run build`. Testy sprawdzają logikę domenową (daty i strefa czasowa, normalizacja postępu, sesja kursu, fiszki SRS, zadania cykliczne, kopie zapasowe) oraz podstawowe renderowanie komponentów React (landing, karta lekcji, banner synchronizacji).

Instalacja produkcyjna używa `npm ci` oraz `package-lock.json`. Build pozostawia statyczny frontend w `dist/client` i tworzy Workera w `dist/server/index.js`, zgodnie z `wrangler.jsonc`.
