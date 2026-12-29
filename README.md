# KUBIXSIO TOOLS 1.2.0

Safe Zones (lokalnie, bez publikacji) jest narzędziem wyłącznie do miniaturek YouTube. Trzy tryby: YOUTUBE, MARGINESY i domyślne OBA. Marginesy wynoszą 5% szerokości/wysokości (zaokrąglenie do piksela, minimum 1 px). Rezerwa oznaczenia czasu filmu to prawy dolny prostokąt 30% × 20%: konserwatywne założenie robocze z zapasem, nie oficjalny standard ani gwarancja dla każdego widoku/długiego czasu filmu. [YouTube Help](https://support.google.com/youtube/answer/72431?hl=en) opisuje parametry miniatur, nie podaje takiej normy strefy. Sprawdzono rzeczywiste oznaczenia czasu na [liście filmów Google Developers](https://www.youtube.com/@GoogleDevelopers/videos), bez odtwarzania multimediów. Rozmiar etykiety względem obrazka zależy od widoku i długości zapisu czasu.

Publiczny [interfejs skryptowy Photopea](https://www.photopea.com/learn/scripts) nie zapewnia udokumentowanej dowolnej nakładki interfejsu zsynchronizowanej z pozycją/zoomem dokumentu. Zastosowano sprawdzony wariant warstwy: jedna zwykła, zablokowana warstwa o zastrzeżonej nazwie Safe Zones, na górze dokumentu. Czerwone obszary mają alfa 30%, zielone obramowanie 85%, niezależnie od krycia całej warstwy (100%). OBA ma wcięcie zielonej granicy wokół ryzyka czasu filmu. Nakładka nie ma napisów na grafice. Zmiana trybu zastępuje ją po ID; Ukryj usuwa ją, nie dotyka Linii pomocniczych. Nowe rysowanie kończy istniejące zaznaczenie i przywraca wcześniejszą aktywną warstwę. Pamięć ostatniego wybranego trybu jest lokalna; aktywność jest odczytywana osobno w aktualnym dokumencie, dopiero po rozwinięciu sekcji.

Zwykły eksport Photopea zawiera widoczną warstwę Safe Zones — trzeba ją ukryć/usunąć przed takim eksportem, o czym informuje panel. Podglądy CHECK & PREVIEW i PNG Oceny AI pomijają ją na tymczasowej kopii PSD, przywracając oryginalny dokument bez zmian widoczności i historii. Kopia do czystego podglądu ma limit 256 MB; większy dokument wymaga ręcznego ukrycia nakładki. Bez widocznego Safe Zones dotychczasowy szybki eksport pozostaje bez zmian. Color Match pomija tę warstwę we własnej kopii, nie pozwala wybrać jej jako celu/referencji. Metadane Oceny AI też jej nie zawierają. Layer Cleaner i Folderuj chronią zastrzeżoną warstwę, Rasteryzuj pomija ją jako zwykłą zablokowaną warstwę pikselową. Obie nakładki mogą istnieć równocześnie; każda trafia na górę po swoim utworzeniu. Płatne requesty OpenAI: 0.


Color Match jest przygotowany lokalnie, bez publikacji. Automatyczny tryb analizuje otoczenie po ukryciu celu, watermarków i linii pomocniczych; próbki blisko obiektu mają większą wagę. Tryb ręczny pobiera wskazaną warstwę, również ukrytą, bez jej modyfikacji. Przezroczyste piksele są pomijane, półprzezroczyste ważone alfa. Osobne statystyki RGB/chromy i histogramy cieni, półtonów i świateł wyznaczają ograniczone, monotoniczne krzywe RGB z ochroną czerni/bieli oraz konserwatywnym traktowaniem ciepłych tonów.

Analiza i podgląd używają wyłącznie tymczasowej kopii PSD (próbka do 640 px). Korekta jest importowana jako edytowalne Krzywe i przypinana do celu; omija to tworzenie korekt otwierające panel Właściwości Photopea. Suwak 0–100 co 5%, domyślnie 70%, miesza dwa wcześniej wyrenderowane przez Photopea podglądy, bez kolejnej analizy. Anulowanie nie zmienia oryginału ani jego historii. Warstwa celu pozostaje w oryginalnym typie, z maskami, stylami i pikselami.

Ograniczenia Color Match: dokument RGB 8-bit, eksport PSD do 128 MB; pojedyncza widoczna warstwa pikselowa, tekst lub Smart Object, poza stosami clipping masks zawierającymi inne obiekty. Własne przypięte korekty Color Match pozwalają na ponowne użycie. Nie jest to semantyczne odtwarzanie oświetlenia ani lokalnych odbić: dopasowanie jest celowo subtelne. Podgląd jest pomniejszony. Test na publicznym materiale dołączonym do pluginu: `node tests/color-match-photopea-live.cjs`. Brak usług AI, płatnych requestów i Safe Zones.

Lokalna propozycja redesignu 1.0.0: nowe oficjalne logo zachowane bajt w bajt, ciemny granat i cyjan, cztery uporządkowane grupy narzędzi, lokalne ikony SVG oraz spójne modale i kontrolki. Warstwy obejmują Rasteryzuj / Layer Cleaner, Folderuj i ASSETS; Kompozycja i eksport obejmuje dotychczasowe linie, watermark, obróbkę postaci, efekty i referencję światła. CHECK & PREVIEW domyślnie rozwinięte, Ocena AI zwinięta. Rasteryzuj zmienia pozycję wewnątrz Warstw, zachowując istniejącą pamięć instancji dokumentu. Rasteryzacja i czyszczenie otwierają osobne okna z checkboxami. Ustawienia, dane, backend, algorytmy i formaty pozostają zgodne z 0.5.4. Brak publikacji i płatnych analiz podczas przygotowania.

Contrast Check jest diagnostycznym podglądem stref jasności. Z jednego świeżego snapshotu przygotowuje lokalnie LEKKI (12 odcieni), ŚREDNI (6) i MOCNY (4, z zachowaniem półtonów). Najpierw usuwa kolor na podstawie ważonej jasności, ogranicza drobne detale, a następnie przypisuje piksele do stałych stref tonalnych. Nie rozciąga histogramu i nie jest zwykłym zwiększaniem kontrastu ani binarnym progiem. ORYGINAŁ / CONTRAST zachowuje ostatni poziom, a przełączanie nie wysyła poleceń do Photopea. PSD i historia pozostają nietknięte. Nie ma snapshotów ani przetwarzania przy starcie. Test w prawdziwym Photopea: `node tests/contrast-check-photopea-live.cjs`; opcjonalne `KTX_CONTRAST_IMAGE` wskazuje rzeczywistą kolorową grafikę do próby.

Blur Check pobiera jeden świeży snapshot przez `document-snapshot.js`. Domyślnie pokazuje LEKKI, a strzałki przełączają LEKKI / ŚREDNI / MOCNY bez zapętlenia. ORYGINAŁ / BLUR zachowuje ostatni poziom. Trzy podglądy są przygotowywane lokalnie po kliknięciu, z siłą zależną od krótszego boku obrazu. Przetwarzanie korzysta z ograniczonych rozmiarem rastrów oraz powielonych pikseli brzegu, żeby nie przyciemniać narożników. [Rozmycie Gaussa](https://www.w3.org/TR/filter-effects-1/#feGaussianBlurElement) dotyczy wyłącznie podglądu pluginu. Nie ma operacji Blur przy starcie, zmian w PSD ani dodatkowych poleceń do Photopea podczas przełączania. Każde ponowne otwarcie pobiera nowy obraz. Test w prawdziwym Photopea: `node tests/blur-check-photopea-live.cjs`.

Grayscale Check pobiera jeden aktualny snapshot przez `document-snapshot.js` i pokazuje duży podgląd, domyślnie w grayscale. Przełącznik ORYGINAŁ / GRAYSCALE korzysta z tego samego PNG, bez dalszej komunikacji z Photopea. Neutralny filtr `grayscale(1)` działa wyłącznie na obrazie w panelu, bez korekcji kontrastu lub jasności i bez zmian PSD. Zamknięcie zwalnia snapshot; kolejne otwarcie pobiera świeży obraz. Thumbnail Preview zachowuje dotychczasowy kod i cztery poziomy wielkości. Test w prawdziwym Photopea: `node tests/grayscale-check-photopea-live.cjs`.

CHECK & PREVIEW jest zwijaną sekcją z Thumbnail Preview. Po kliknięciu pobiera jeden aktualny PNG całego dokumentu przez wspólny mechanizm snapshotu. Modal pokazuje jeden wyśrodkowany obraz w czterech rozmiarach: DUŻY, ŚREDNI, MAŁY i BARDZO MAŁY. Strzałki zmieniają wyłącznie rozmiar obrazu w panelu. Każde nowe otwarcie pobiera nowy PNG; zamknięcie zwalnia snapshot. Podgląd zachowuje proporcje i nie modyfikuje PSD ani sesji Oceny AI. Nowa funkcja nie wykonuje operacji dokumentowych przy starcie i podczas eksportu pokazuje lokalny stan ładowania. Pliki: `document-snapshot.js`, `check-preview.js`, `check-preview.css`. Test w prawdziwym Photopea: `node tests/check-preview-photopea-live.cjs`.

LINIE POMOCNICZE dodają KRZYŻ (2 linie w centrum) lub SIATKĘ (4 linie trójpodziału) jako jedną zwykłą, zablokowaną warstwę na samej górze dokumentu. Stały styl: 2 px, jasny cyan `#7DDFFF`, krycie 35%. Kolejne dodanie zastępuje warstwę o dokładnej nazwie `LINIE POMOCNICZE — KRZYŻ` lub `LINIE POMOCNICZE — SIATKA`; grupy i warstwy innych typów pozostają. Pozycje są zaokrąglane do najbliższego piksela, z błędem środka linii maksymalnie 0,5 px. Operacja kończy bieżące zaznaczenie i przywraca wcześniejszą aktywną warstwę, jeśli nadal istnieje. Nowa sekcja nie odczytuje dokumentu przy starcie. Test w prawdziwym Photopea: `node tests/composition-lines-photopea-live.cjs`.

Patch 0.3.2 zachowuje tę pozycję dla instancji lokalnego PSD po zamknięciu panelu. Używa ID z dokumentowanego source (local,X,...) oraz małej listy ID w oknie Photopea. Lekki odczyt źródeł otwartych dokumentów odświeża pozycję przy przełączaniu PSD; pomija czas zajętego eksportu. Nie odczytuje warstw i nie eksportuje obrazów. Nowa instancja dokumentu otrzymuje osobny stan. Dla źródła będącego samym URL, bez ID instancji, pamięć między otwarciami panelu jest wyłączona. Test w prawdziwej Photopea: node tests/rasterize-position-photopea-live.cjs.

Patch 0.3.1 uruchamia panel bez odczytu dokumentu i automatycznego eksportu PNG. Podgląd oraz odtworzenie sesji Oceny AI są pobierane przyciskiem ODŚWIEŻ PODGLĄD lub podczas analizy. Rasteryzuj i Layer Cleaner skanują dopiero po kliknięciu i pokazują lokalny stan pracy. Polecenia dokumentowe innych narzędzi czekają na zakończenie skanu we wspólnej kolejce eksportu. Rasteryzuj zaczyna nad pozostałymi sekcjami i po potwierdzonym sukcesie wraca na poprzednie miejsce w Dodatkach. Test startu w rzeczywistej Photopea: `node tests/plugin-startup-photopea-live.cjs`.

RASTERYZUJ skanuje dokument i pozwala zamienić wybrane Smart Objecty na warstwy pikselowe. Pomija obiekty ze Smart Filters i obiekty bez jednoznacznie odczytanych metadanych. Do weryfikacji używa tymczasowego eksportu PSD (do 128 MiB) w pamięci panelu. Po zatwierdzeniu sprawdza ponownie dokument i zachowanie masek, stylów oraz relacji clipping. Rasteryzacja korzysta ze standardowej historii Photopea. Test integracyjny można uruchomić poleceniem `node tests/rasterize-photopea-live.cjs`.

Layer Cleaner najpierw skanuje dokument, a usuwa wyłącznie zaznaczone przez użytkownika pojedyncze warstwy po ich ID. Grupy zawsze pozostają. Wykrywa własną widoczność OFF, rzeczywiste opacity 0% i konserwatywnie potwierdzoną pustkę zwykłych pixel layers. ANULUJ niczego nie usuwa. Przed usuwaniem powtarza skan i odrzuca zmieniony dokument; po operacji sprawdza pozostałe ID.

Do potwierdzenia pustki wykorzystuje rekordy tymczasowego PSD pobranego przez `saveToOE("psd")`, gdy istnieją warstwy pikselowe o zerowych granicach. Plik jest przetwarzany wyłącznie w pamięci przeglądarki, nie jest wysyłany do serwera ani AI. Maski, efekty, nieznane dane, nieobsługiwany format lub PSD powyżej 128 MiB wykluczają potwierdzanie pustki; ukryte warstwy i opacity 0% nadal są wykrywane. Nie eksportuje osobnych obrazów warstw. Przy błędzie usuwania należy sprawdzić warstwy i Historię przed kolejnym skanem.

Pliki funkcji: `layer-cleaner.js`, `layer-cleaner-ui.js`, `layer-cleaner.css`. Opcjonalny test integracyjny: `node tests/layer-cleaner-photopea-live.cjs`, uruchamiany na izolowanym dokumencie testowym z blokadą endpointów AI. Wersja 0.2.0 jest przygotowywana lokalnie; publikacja wymaga osobnego potwierdzenia.

Ocena AI analizuje całą miniaturkę i zwraca ocenę, krótkie podsumowanie, mocne strony oraz 0–7 potrzebnych poprawek z instrukcjami Photopea. Przycisk ZROBIONE oznacza próbę wykonania porady; PORZUĆ zapisuje odrzuconą poradę także dla kolejnych reanaliz. Karty pozostają widoczne do otrzymania nowego poprawnego wyniku.

Każda analiza pobiera świeży PNG. Reanaliza przesyła również poprzedni oceniony PNG, poprzedni wynik, statusy poprawek i uwagi. Zmiana dokumentu rozpoczyna czystą sesję. Błędny klucz, błąd sieci lub niepoprawna odpowiedź nie usuwają podglądu ani wyniku bieżącej sesji. IndexedDB przechowuje sesję oraz prywatny klucz w kontekście osadzonego panelu Photopea. Sesja nie odtwarza danych poprzedniej funkcji.

## Pliki

- `ai-review.js`: panel, karty, statusy, żądania i reanaliza.
- `ai-review-session.js`: eksport PNG, identyfikacja dokumentu, sesja, IndexedDB i wspólna blokada eksportu chroniąca ASSETS.
- `ai-review-contract.js`: walidacja wyniku i schemat structured output wspólny dla panelu i Workera.
- `ai-review.css`: wygląd panelu.
- `ai-review-config.js`: adres istniejącego właściwego Workera.
- `worker/ai-review-worker.mjs`: prywatny dostęp, CORS, limity, walidacja PNG i OpenAI Responses API.
- `worker/migrations/001-ai-review.sql`: trwałe liczniki w istniejącej bazie; przeniesienie wcześniejszego zużycia.

ASSETS, obróbka postaci, efekty i folderowanie zachowują dotychczasowe pliki. `index.html`, `latest.html` i `photopea.html` prowadzą do jednej wersji pluginu.

## Testy offline

Node.js 22.13+ i zależności developerskie:

```sh
npm install
npx playwright install chromium
npm test
npm run build
```

Można użyć istniejącej przeglądarki Chromium przez zmienną `KTX_TEST_BROWSER` wskazującą jej plik wykonywalny. Testy używają lokalnych danych testowych i SQLite; nie wysyłają żądań do OpenAI ani Cloudflare. Test panelu zapisuje obraz do `test-results/ai-review.png`.

## Uruchomienie właściwego Workera

Nie powstaje drugi Worker ani druga baza. Zachowany adres istniejącego Workera i nazwa istniejącej bazy są identyfikatorami zasobów Cloudflare, a nie trybem działania pluginu.

1. Wyłączyć płatne AI w starym, nieużywanym backendzie przed przeniesieniem liczników. Nie usuwać bazy.
2. W istniejącej bazie wykonać `worker/migrations/001-ai-review.sql`. Migracja nie usuwa ani nie zmienia dotychczasowych tabel; kopiuje wyłącznie identyfikatory i daty prób, bez obrazów, uwag, wyników i sekretów.
3. Do właściwego Workera podpiąć tę samą bazę jako `REVIEW_DB`.
4. Właściwy Worker wymaga sekretów `AI_ACCESS_KEY` (32–512 znaków ASCII bez spacji) oraz `OPENAI_API_KEY`. Sekrety należy wpisać bezpośrednio w Cloudflare, nigdy w kodzie pluginu ani repozytorium.
5. `ALLOWED_ORIGINS`: `https://kubixsio.github.io`. Jeśli ustawiono `OPENAI_MODEL`, musi pozostać `gpt-4.1-mini-2025-04-14`.
6. `npm run build` tworzy pojedynczy plik ES Module `build/worker.mjs` do istniejącego Workera. Opublikować go wraz z nowym frontendem.

Limity: 5 prób dziennie i 50 miesięcznie według UTC; 6 żądań dostępu na minutę i 60 globalnie; żądanie 16 MiB łącznie z oboma PNG. PNG: maksymalnie 4096 px na bok i 8 388 608 pikseli. Rezerwacja próby jest atomowa i następuje przed połączeniem z OpenAI. Nieudana lub niepełna odpowiedź też zużywa próbę; nie ma automatycznego ponawiania. OpenAI ma limit 4000 tokenów odpowiedzi i 35 sekund. Liczniki serwera nie przechowują obrazów, treści uwag ani prywatnych kluczy.

Schemat JSON używa [oficjalnego structured output](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses), a obrazy są przekazywane jako [pełne dane PNG](https://developers.openai.com/api/docs/guides/images-vision).

Schemat ogranicza format identyfikatorów, długości i niepuste teksty (także odrzuca same białe znaki), liczbę elementów, kategorie i priorytety. Walidator wymaga dokładnie tych samych pól obowiązkowych. Nie należy jednak deklarować pełnej równoważności: unikalność `id` i `issueKey` między różnymi obiektami pozostaje kontrolą semantyczną walidatora. JSON Schema liczy długość w punktach Unicode, a istniejący walidator stosuje ostrzejszy limit jednostek UTF-16 (np. emoji); tej kontroli nie osłabiono. Testy Ajv jawnie obejmują oba ograniczenia i sześć wymaganych fixture'ów.

Przy `OPENAI_INVALID_RESULT` Worker zwraca wyłącznie stałe pola diagnostyczne `stage` i `validationCode`: rozróżniają dekodowanie odpowiedzi (`envelope_decode`), parsowanie oceny (`review_decode`) i walidację kontraktu (`review_validation`). Kody wskazują pole albo duplikat, bez jego wartości. Nie są zwracane ani logowane odpowiedź modelu, obraz, uwagi czy sekrety. Rozbieżność schematu potwierdzono offline; brak zachowanej odpowiedzi z poprzedniej próby uniemożliwia wskazanie konkretnego odrzuconego pola tamtej analizy.

## Krótki test w Photopea po publikacji

Otworzyć miniaturkę, połączyć dostęp prywatnym kluczem, kliknąć ANALIZUJ, rozwinąć INSTRUKCJA, oznaczyć jedną poradę jako ZROBIONE, inną jako PORZUĆ, wykonać zmianę w grafice i kliknąć ANALIZUJ PONOWNIE. Sprawdzić nową ocenę oraz nowe karty. Jeśli wynik nie wymaga zmian, powinien pojawić się komunikat „Brak koniecznych poprawek”. Test wykonuje płatne analizy i zużywa dwa miejsca w limicie.

Na przyszłość pozostają: Dopytaj AI, automatyczne Poprawki AI, panel zasad stylu oraz biblioteka najlepszych miniaturek.
