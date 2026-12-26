# GORLICJADA: zasady projektu

Zestaw przeglądarkowych minigier do grania w jednej sieci lokalnej, przede wszystkim we dwoje z bratem, a gdy tytuł na to pozwala, w 3-4 osoby. Jedna sesja = jedna nowa, kompletna gra. Teksty w grach i dokumentach po polsku.

## Jak pracujemy

- **Samodzielnie.** Użytkownik podaje pomysł albo sam tytuł, resztę decyduje agent: mechanikę, wygląd, dźwięk, balans. Pytaj tylko wtedy, gdy bez odpowiedzi nie da się ruszyć.
- **Kompletne od pierwszej wersji.** Żadnych zaślepek, „TODO” ani „wkrótce”. Gra jest skończona, gdy przechodzi całą listę z sekcji „Gotowe znaczy”.
- **Inspiracja, nie kopia.** Można mocno czerpać z klasyków, ale nazwa, grafika, dźwięk i kod są własne.
- **Nie psuj poprzednich gier.** Zmiany w `shared/`, `server/` i `public/core/` wymagają przejścia testów wszystkich gier.

## Oceny po graniu

Zanim wymyślisz albo zaczniesz kolejną grę, przeczytaj tę tabelę. Po każdym graniu dopisz do niej, co powiedział użytkownik.

| Gra | Ocena użytkownika | Data |
| --- | --- | --- |
| Siatkogluty | Elegancka, ale efekty specjalne strasznie waliły po oczach (potem przyciszone). Po zagraniu w sześć pozostałych: „zdecydowanie najlepsza”. Po meczach po sieci 25.12.2026: nie podobał się słup za graczem, „koniec ekranu to koniec boiska” (poprawione). Po graniu z rywalami w trybie solo: „więcej trudniejszych przeciwników”, a obecnych nie ruszać, „żeby aktualne rekordy były nadal aktualne”. Na prośbę: „opcja wyboru strony dla singleplayera”. Drugą szóstkę przeszedł w jeden wieczór: „udało mi się przejść wszystkich, zrób jeszcze jedną turę z nowymi”, a „najtrudniejszym był Bandzior, ale niekoniecznie musisz go kopiować”. Trzecia szóstka, kolędnicy (Turoń, Gwiazdor, Śmierć, Diabeł, Anioł, Król Herod), czeka na ocenę | 24-26.12.2026 |
| Skoki | Pierwsza wersja (zające skaczące naraz): „kiepskie, bardziej coś typu Deluxe Ski Jump 2”, a skakanie naraz „nie wiem, czy jest najlepszym pomysłem”. Zrobione od nowa: po kolei, wiatr, telemark, noty sędziów, osiem skoczni, kariera. Po graniu: „znacznie lepsze niż były” | 25.12.2026 |
| Elfie figle i Trójbój | „Głosy z sali: nowożytny trójbój - siatkówka, skoki narciarskie i elfie figle”; ma nie zależeć od refleksu, żeby nie dokuczały skoki pingu. Czekają na ocenę | |
| Autokros | Zamówiony przez użytkownika 25.12.2026: „odwzorowujemy gierkę, której się nie da nigdzie kupić i pobrać - Autocross Racing”, core jak w oryginale (KJM, 2007), klimat może być świąteczny. Po graniu: szarpało, gdy na okrążeniu pojawiał się napis (poprawione), a wyścigi „za proste” (rywale przyspieszeni, do wyboru trzy tempa). Po poprawkach, na średnim tempie: „też spoko się wydaje”. Najwyższego tempa jeszcze nie próbował | 25.12.2026 |
| Łap karpia | Śmieszny, ale na raz | 24.12.2026 |
| Łyżwy | „Kojarzę ten typ gierki z pracy, ale jakoś nie mój klimat” | 25.12.2026 |
| Bombki, Kraksa, Śnieżna bitwa, Kulig | Nie przypadły do gustu: „za dużo zasad, wolę prostotę jak w siatkówce” | 24.12.2026 |

Co z tego wynika:

- **Prostota jak w siatkówce to warunek numer jeden.** Całą grę da się wyjaśnić jednym zdaniem. Sterowanie to ruch i najwyżej jeden przycisk. Na planszy jest jedna rzecz, o którą chodzi. Bez ulepszeń, zbierania, ładowania, amunicji i wyjątków od zasad. Głębia ma się brać z wyczucia i fizyki, a nie z kolejnych reguł. Gdy gra wydaje się za uboga, popraw czucie ruchu, zamiast dokładać zasadę.
- **Nie rób wariantów gier, które nie przypadły do gustu:** bombki na planszy z kratek, spychanie się z areny, pojedynek na rzuty zza osłony, wyścig zaprzęgów. Nie rozbudowuj ich bez prośby.
- **Siatkogluty rozwijamy w pierwszej kolejności,** zamiast robić kolejne gry, i bez nowych zasad. Kierunek odbicia zależy od miejsca trafienia, a w wyskoku ruch gluta dodaje siły (`launch` w `sim.js`). Odbicie z ziemi, piłka nad głową i zagrywka mają zostać takie, jakie są, bo to je użytkownik polubił. Pilnuje tego `tests/siatkogluty.test.js`.
- **Koniec ekranu to koniec planszy.** W szybkiej grze ściana ma być tam, gdzie kończy się obraz. Bez słupów i pasa scenerii za nimi, bo wtedy trudno wyczuć, gdzie piłka się odbije. Załatwia to pole `crop` w `WORLD`.
- **Menu:** cztery główne tytuły (Siatkogluty, Skoki, Elfie figle, Autokros) i Trójbój. Wszystko inne ma `"group": "arcade"` w `game.json` i stoi razem z Turniejem za jednym kaflem Arcade. O nowym głównym tytule decyduje użytkownik.
- **Gra, w której liczy się wprawa, ma być trudna.** „Za proste” padło po pierwszej karierze w Autokrosie, choć testy botów wyglądały dobrze. Domyślny przeciwnik ma wygrywać z kimś, kto dopiero zaczyna, a łatwiejszy i trudniejszy są do wyboru jednym przyciskiem (`paces`).
- **Gdy użytkownik podaje wzór, sprawdź, na czym polega jego czucie,** i odtwórz właśnie to (w Deluxe Ski Jump: czekanie na wiatr, utrzymanie sylwetki, telemark, noty). Własny pomysł na ten sam sport to za mało.
- **Żart to za mało.** Karp bawi raz, więc pomysł musi mieć powód, żeby zagrać dziesiąty mecz.
- **Efekty nie zastąpią gry.** Zasady oświetlenia i błysków są w sekcji „Styl”.
- Pięć gier powstało, zanim użytkownik zagrał w którąkolwiek z nich. Następną oddaj do zagrania i poczekaj na ocenę, zanim zaczniesz kolejną.

## Wymagania dla każdej gry

1. **Trzy tryby:** we dwoje po LAN, solo z botem (łatwy, średni, trudny albo rywale po kolei) i dwie osoby na jednej klawiaturze. HUB daje je za darmo, jeśli gra spełnia kontrakt.
2. **Najpierw klawiatura.** Wszystko, także menu, da się zrobić bez myszy. Mysz działa w menu, ale żadna gra nie może jej wymagać.
   W trakcie gry nie działa żaden klawisz, który psuje mecz po przypadkowym naciśnięciu: `F` (obok `D`) przełącza pełny ekran tylko w menu i w oknach. `Esc` w pełnym ekranie zabiera przeglądarka (grze oddają go Firefox oraz Chrome pod adresem `localhost`), więc wyjście z pełnego ekranu to pauza, a wznowienie na niego wraca (`full` w `app.js`, `core/fullscreen.js`). Pauza bez wychodzenia to `P` i to ją pokazuje pasek podpowiedzi.
3. **Komputer przede wszystkim** (Mac i Windows; Chrome, Safari, Edge, Firefox). Telefon w poziomie to miły dodatek: wystarczy pole `touch` w `game.json`.
4. **Dotyk bez gestów systemowych.** Podwójne stuknięcie nie powiększa, a przytrzymanie nic nie zaznacza ani nie otwiera menu. Załatwia to silnik (`core/gestures.js` i początek `app.css`), a pilnuje `npm run e2e`. Nowa gra ma używać przycisków z `game.json`; jeśli dokłada własne elementy DOM, umieszcza je w `#game` i sprawdza oba gesty.
5. **Ładne.** Własna scena, animowane postacie, cząsteczki, dźwięk przy każdej akcji. Bez emoji i bez gołych prostokątów. Zimowo i świątecznie, chyba że pomysł na grę mówi inaczej.
6. **Krótki mecz:** 2-6 minut, jasny zwycięzca, zasady do pojęcia w 10 sekund.
7. **Działa bez internetu.** Żadnych CDN-ów, fontów z sieci ani zewnętrznych API. Adres to `http://192.168…`, więc nie ma API wymagających HTTPS (clipboard, wake lock, `crypto.randomUUID`, AudioWorklet).

## Ile osób

Przy każdej nowej grze rozważ, czy tytuł zyska na więcej niż dwóch graczach, i napisz użytkownikowi w jednym zdaniu, co wybrałeś i dlaczego. Siatkogluty i Śnieżna bitwa są na dwie osoby, Skoki, Elfie figle, Autokros, Łyżwy, Bombki, Kraksa, Kulig i Łap karpia na 2-4. Gra dla większej grupy musi nadal być dobra we dwoje.

- Liczbę osób ustawia pole `players: { "min": 2, "max": 4 }` w `game.json` (domyślnie dwie, najwyżej cztery). HUB, zaproszenia, wynik i boty na wolnych miejscach działają wtedy same.
- `create(seed, liczbaGraczy)` musi działać dla każdej dozwolonej liczby. `score`, wejścia i początek `tracked` mają długość równą liczbie graczy.
- **Miejsce (seat)** ma osoba w pokoju, **pozycję (slot)** gracz w meczu: człowiek albo bot. Gra widzi tylko pozycje.
- Gdy ktoś wyjdzie z gry dla większej grupy, jego pozycję przejmuje bot. Bot musi więc umieć zacząć w dowolnym momencie meczu.
- Pozycje startowe zmieniaj co rundę, a w grze bez rund losuj je w `create` (wzór: `turn` w `games/karp/sim.js`). Boty nie mogą przy równych celach zawsze wybierać gracza o niższym numerze.
- Turniej (`shared/cup.js`) sam bierze każdą grę pasującą do liczby osób. Punkty zależą od kolejności w `score`, więc `score` ma uczciwie ustawiać także miejsca za zwycięzcą.
- `menuOf` w `shared/cup.js` układa menu: główne tytuły, Trójbój i kafel Arcade, a za nim reszta.
- Trójbój (`TRIO` w `shared/cup.js`) to turniej ze stałą listą gier, tylko we dwoje. Punkty to procent wyniku zwycięzcy (albo różnica liczona według `span`), więc `score` przegranego musi uczciwie mówić, jak blisko był.
- W grach dla dwóch osób wynik jest duży, po bokach. W grach dla 2-4 osób to rząd plakietek u góry, więc zostaw na nie ok. 70 jednostek świata.
- Jedna klawiatura zostaje na dwie osoby.

## Stack

Node 20+, `ws`, opcjonalnie `node-datachannel` (kanał UDP), czysty JavaScript (moduły ES), Canvas 2D z etapem filmowym w WebGL2, WebAudio. Bez frameworka i bez kroku budowania. Nowa zależność tylko wtedy, gdy naprawdę oszczędza dużo pracy.

```
server/   HTTP, WebSocket, szybki kanał UDP, pokój do czterech osób, boty, wygrane (data/tally.json)
shared/   stałe, Match i punktacja turnieju: wspólne dla serwera i przeglądarki
public/   HUB (app.js, app.css) i silnik (core/)
games/    po jednym katalogu na grę, wykrywane automatycznie
tests/    kontrakt gier, pokój, symulacja sieci
tools/    test w dwóch prawdziwych przeglądarkach, plakaty gier i składanie wersji solo
```

**Wersja solo** (`Graj solo.html`): na prośbę użytkownika gra w pojedynkę działa bez serwera, a granie z innymi jest w niej całkiem wyłączone, także na wspólnej klawiaturze. To jeden plik otwierany z dysku, składany przez `npm run solo` (`tools/solo.js`) z tego samego kodu.
- Po każdej zmianie w `public/`, `shared/` i `games/` uruchom `npm run solo` i dołącz plik do commita. Nieaktualny zatrzymuje `npm test`. Nie poprawiaj go ręcznie
- Nowa gra trafia do niego sama, o ile wczytuje tylko moduły przez zwykły `import`. Z dysku nie działa `fetch`, a obrazek albo dźwięk z pliku trzeba by dopisać do `images` w `tools/solo.js`
- W `app.js` o wersji solo mówi stała `solo`. Postępy przenosi `core/progress.js`; nowy rodzaj zapisu w przeglądarce dopisz tam do `partsOf`

## Nowa gra: `games/<id>/`

Wzorzec do naśladowania: `games/siatkogluty/`. Niczego nie trzeba nigdzie rejestrować.

**`game.json`**: `title`, `description` (zasady w 1-3 krótkich zdaniach), `order`, `players` (jeśli więcej niż dwie osoby), `accent` (kontrast z bielą min. 4,5:1), `keys` (podpowiedzi), `touch` (`pad`, `buttons`), `poster` (kadr plakatu do menu, opis w `tools/poster.js`).

**Rywale** (nieobowiązkowe, dla gry na dwie osoby): pole `rivals` w `game.json` zamienia w trybie solo trzy poziomy na przeciwników pokonywanych po kolei. HUB sam robi karty, sylwetki, zapis postępu i napisy po meczu. Wzór: `games/siatkogluty/`.
- `rivals`: lista `{ id, name, about, hello, wins, loses }` od najłatwiejszego (co robi, powitanie, co mówi po wygranej i po porażce), `prize: { title, text }` u rywali, za których coś się dostaje (ostatni musi go mieć)
- `createBotMemory(seed, id)` przyjmuje też `id` rywala. Rywale mają różnić się stylem, a nie tylko siłą, i każdy następny ma być trudniejszy (pilnuje test)
- **Raz oddanych rywali się nie zmienia.** Zapisane wyniki mają zachować wartość, więc nowych dopisuje się na końcu listy, a oddanych pilnuje test z dokładnymi wynikami meczów (`SCORES`, dopisz tam każdą nową szóstkę). Nowe umiejętności w `master.js` są domyślnie wyłączone i nie mogą zużywać losów (`rand`) starych rywali. Zmiana fizyki w `sim.js` też zmienia ich siłę
- Trudny rywal ma być trudny przez umiejętności, a nie przez sam krótszy refleks. W `master.js` rywal odgrywa pomysły na tej samej fizyce co gra i myli się przez `blur` i `slip`. Najwięcej siły daje `guard` (ustawia się pod atak), a stylu: `block`, `bank`, `tempo`, `high`, `late`, a u kolędników `dodge` (widzi blok), `camp`, `fake`, `sky`, `cord`, `learn`, `tire`
- **Trudność mierz modelem człowieka, a nie meczami botów** (`tests/siatkogluty-human.js`). Boty wskazały Panią Zimę jako najtrudniejszą, a użytkownik Bandziora. Powód: człowiek blokuje, a druga szóstka tego nie widzi, więc prosty blok wygrywał z Panią Zimą 9 meczów na 10. Zanim oddasz nowych rywali, puść przeciw nim model w kilku stylach (`mix`, `bank`, `tempo`, `dodge`, `block: false`) i sprawdź, czy żadne jedno zagranie nie działa na wszystkich. W teście kontraktu próg `LADDER` mówi, od którego rywala kolejność mierzy już model
- `createView` dostaje `rival` (cały wpis albo `null`) i `prizes` (ile nagród gracz już ma), a `client.js` eksportuje `drawPortrait(canvas, id, { hidden })`. Rywal może mieć własne kolory, bo gra tylko na jednym urządzeniu
- `"sides": true` w `game.json` (gra na dwie osoby z podziałem na strony) dodaje w oknie rywali przycisk „Strona: lewa/prawa”, zapamiętywany w przeglądarce. Gracz dostaje wtedy pozycję 0 albo 1, a `createView` dostaje ją jako `side`, więc rywal, jego powitanie i nagrody mają działać po obu stronach. Wynik z rywalem zapisuje się zawsze jako [mój, jego]. Turniej i Trójbój zostają przy lewej
- Poziomy 0-2 zostają: używa ich turniej, pokaz w menu i testy

**Trasy i kariera** (nieobowiązkowe): pola `stages`, `garage` i `field` w `game.json`. Wzór: `games/autokros/`.
- `stages`: lista `{ id, name, about }`. Po sieci i we dwoje HUB pyta o trasę (albo losuje inną niż ostatnio), a `create(seed, liczbaGraczy, { stage, car })` dostaje jej numer. `stage: null` znaczy: wylosuj z ziarna
- `garage`: lista `{ id, name, about, price }` od najsłabszego. Tryb solo staje się karierą (`public/core/career.js`): podium otwiera następną trasę, nagrody kupują auta, postęp zostaje w przeglądarce. `car` to numer auta w karierze, a `null` oznacza wyścig z ludźmi w równych autach. `champion` to zdanie po zdobyciu pucharu
- `field`: ile aut jedzie razem z komputerowymi. `score` to wtedy liczba pokonanych, a HUB pokazuje miejsce (`field - score`)
- **Bot to nie człowiek.** Boty skręcają płynnie i widzą bez opóźnienia, więc w grze zręcznościowej z komputerową stawką sprawdź tempo modelem człowieka: strzałki, refleks ok. 0,2 s, spóźnione kontry. Pierwsza wersja Autokrosu przechodziła wszystkie testy botów, a taki kierowca kończył na 20. miejscu. Wzór: `human` w `tests/autokros.test.js`
- `client.js` dostaje `game` (cały wpis) i eksportuje `drawStage(canvas, numer | null, { hidden })` oraz, przy garażu, `drawCar(canvas, numer, { hidden })`
- `garage` można pominąć (wzór: `games/skoki/`). Kariera to wtedy same trasy, a zdanie pod wynikiem daje `summary(state)` z `sim.js`
- `paces`: trzy nazwy tempa rywali od najłatwiejszego. W oknie kariery pojawia się przycisk, a `create` dostaje `pace` 0-2 (domyślnie 1)
- `place`: `{ nom, acc, gen, ask }`, gdy trasa nazywa się inaczej, np. skocznia
- `points: true`: `score` to noty, może mieć ułamek i HUB pokazuje go po przecinku, a okno z wynikiem czeka dłużej, żeby dało się je przeczytać
- `records`: jednostka, np. `"m"`. Karty w karierze pokazują wtedy własny rekord gracza na każdej trasie. Zapisuje go gra przez `beatRecord` z `core/records.js` (więcej znaczy lepiej), osobno w każdej przeglądarce, bo użytkownik chce, żeby każdy widział swój. Skoki przy wspólnej klawiaturze się nie liczą
- `span`: różnica punktów, przy której przegrany w Trójboju nie dostaje nic. Potrzebna, gdy wyniki z natury są blisko siebie

**`poster.jpg`**: karta gry w menu. Robi ją `npm run poster -- <id>` ze zbliżeniem na postacie; pasek nazwy zasłania dolną ćwiartkę, więc akcja ma być wyżej.

**`sim.js`**: czysta symulacja, 60 kroków na sekundę. Importuje tylko z `shared/`, zawsze ścieżką względną.
- `WORLD = { w, h, margin }`: stały rozmiar świata w proporcji ok. 16:9 (Siatkogluty: 1360×800). `margin` to miejsce po bokach, które zawsze ma być w kadrze. Wszystkie pozycje licz od `WORLD`, nie wpisuj liczb na sztywno
- `WORLD.crop = { top, bottom }`: dla gry, w której piłka lub gracz odbija się od boków. Szerokość świata wypełnia wtedy okno, a w szerokim oknie wolno przyciąć najwyżej tyle góry i dołu; nic ważnego nie może tam leżeć. Resztę bardzo szerokiego okna i boki telefonu zasłaniają kurtyny. W podglądzie w menu ściany widać w środku obrazu, więc gra rysuje je tylko bez `cam.walled`
- `create(seed, liczbaGraczy)`: stan początkowy z polami `score: [0, 0, …]` i `winner: null`
- `step(state, [bity0, bity1, …])`: zmienia stan w miejscu, zwraca listę zdarzeń
- `tracked(state)`: tablica obiektów `{x, y}` do wygładzania, najpierw gracze, zawsze ta sama długość i kolejność. Rzeczy, które się pojawiają i znikają, trzymaj w stałych przegródkach (wzór: `games/sniezki/sim.js`)

**`bot.js`**: `createBotMemory(seed, level)` i `bot(state, miejsce, pamięć)` zwracające bity przycisków. Bot gra jak człowiek, bez oszukiwania.

**`client.js`**: `createView({ audio, calm })` zwracające `{ resize(cam), event(e), draw(ctx, state, frame) }`. Rysuje w jednostkach świata. Tło ma wypełniać całe `cam.left…right` i `cam.top…bottom`, bo okno bywa szersze niż świat. `frame.hub` oznacza pokaz w menu, `calm` ograniczenie ruchu, `frame.slot` własną pozycję (`null` przy wspólnej klawiaturze), `frame.names` imiona. Na początku pokaż każdemu, kim jest.

### Zasady, od których zależy gra po sieci

- Stan jest mały: do 4000 znaków JSON (pilnuje test), najlepiej poniżej 1200, żeby zmieścił się w jednym pakiecie. Gdy obiektów jest dużo, `sim.js` eksportuje `pack(state)` i `unpack(packed)`, które działają tylko na drodze przez sieć (wzór: 20 aut w `games/autokros/sim.js`, 870 zamiast 3900 znaków). Muszą być bezstratne, więc symulacja sama zaokrągla stan. Planszę trzymaj jako napis (wzór: `games/bombki/sim.js`), długą linię też (ślady w `games/lyzwy/sim.js`: dwa znaki na odcinek).
- Stan to zwykły JSON: bez klas, `Map`, `undefined`, `NaN`.
- W `sim.js` nie ma `Math.random`, `Date` ani zmiennych modułu. Losowość tylko z ziarna trzymanego w stanie.
- Serwer liczy prawdę. Przeglądarka przewiduje i po każdej migawce odtwarza ostatnie ticki, więc `step` musi być tani (poniżej 0,1 ms).
- Zdarzenie to `{ type, k, … }`, gdzie `k` to zwykle numer gracza. Powtórka tego samego `type` i `k` w ciągu 12 ticków jest pomijana, więc różne rzeczy muszą mieć różne `k`.
- Punkty i wygrana dostają `sure: true`: pokażą się dopiero po potwierdzeniu przez serwer.
- Po `winner !== null` symulacja dalej liczy kroki, ale wynik się nie zmienia.
- Kolory graczy to `PLAYER_COLORS` z `shared/constants.js`, te same co `--p1`…`--p4` w CSS. W grze z podziałem na strony gracz 0 jest po lewej.
- Przeciwnik na ekranie jest przewidywany, więc jego nagłe zwroty widać z opóźnieniem 1-3 ticków. Unikaj mechanik, w których decyduje ułamek sekundy między dwiema osobami.
- Gdy użytkownik prosi o grę odporną na skoki pingu, wzorem są Skoki (gra się po kolei, więc na ekranie zawsze porusza się tylko jeden gracz) i Elfie figle (liczy się obserwacja i blef). W Figlach krok gracza rusza z opóźnieniem `DELAY`, bo inaczej szarpnięcie po spóźnionym pakiecie zdradzałoby, który elf jest człowiekiem.
- Przyciski: `left right up down a b`. Klawisze przypisuje `public/core/input.js`; jeśli gra nie używa `a`, niech znaczy to samo co główna akcja. Na własnym komputerze działają naraz strzałki i WSAD, a pasek podpowiedzi pokazuje oba zestawy.
- Nie może istnieć pozycja, z której mecz nigdy się nie skończy (zaklinowana piłka, wieczna obrona za osłoną, rundy bez rozstrzygnięcia). Dodaj coś, co kończy przestój: zamieć w Bombkach, pękająca kra, sanie nad Śnieżną bitwą. Sprawdź to botami i losowym wciskaniem klawiszy.
- Boty na serwerze liczą się co tick, więc szukanie drogi rób co kilka ticków, a nie w każdym.

### Styl

Poprzeczka jest wysoko: użytkownik chce polotu i finezji, więc każda gra ma wyglądać jak kadr z filmu, a nie jak schemat. Font Grandstander, zmienne kolorów w `public/app.css`. Wspólna kreska: miękkie gradienty, ciemny kontur postaci, ciepłe światła, śnieg.

Każda gra ma inną porę i miejsce: Siatkogluty to zmierzch na wsi, Łyżwy leśny staw nocą z lotu ptaka, Bombki nocne podwórko z latarniami, Kraksa noc polarna z zorzą, Śnieżna bitwa słoneczny dzień w górach, Kulig cztery pory na czterech trasach, Łap karpia wieczór w kuchni przy ogniu, Skoki osiem skoczni od świtu w Gorlicach po zorzę nad Magurą, Elfie figle nocna zmiana w warsztacie z zabawkami, Autokros dziesięć tras od wieczornego rynku w Gorlicach po noc w Betlejem. HUB pokazuje na żywo scenę wybranej gry.

**Etap filmowy** (`core/cinema.js`). Gra rysuje na zwykłym płótnie, a karta graficzna dokłada niebo, światła, odbicia, poświatę, fale uderzeniowe, ruch kamery i kolory.

- Widok tworzy raz `const look = new Look({…})` i zwraca go obok `resize`, `event`, `draw`. Pola opisuje sam plik; nieba do wyboru to `dusk`, `polar`, `day`, `dawn` i `night`, a we wnętrzu `null`.
- W `draw` co klatkę: `look.light(x, y, promień, kolor, siła)`, najważniejsze najpierw, najwyżej 64. W `event`: `flash` (błysk), `wave` (fala), `jolt` (wstrząs), `punch` (krótkie zbliżenie), `follow` (najazd kamery).
- Napisy, imiona i dymki rysuj na `frame.ui`, a nie na płótnie gry, inaczej dostaną światło i ziarno.
- `cam.film` mówi, czy etap działa. Bez WebGL2 gra ma sama namalować niebo i nadal być czytelna. Z filmem jasne powierzchnie (śnieg, lód) maluj o ton ciemniej, bo światła je rozjaśnią. `peak` ogranicza prześwietlenia; obejrzyj wybuchy i zderzenia, nie tylko spokojne kadry.
- Mocne efekty mają szanować `calm`.
- **Obraz nie może męczyć oczu.** Piękna ma być scena, a nie błyski. To, co dzieje się co chwilę (odbicie, krok, zwykłe trafienie), nie dostaje `wave`, `jolt` ani `punch`, a `flash` najwyżej ok. 0,25. Mocniejszy akcent zostaw na punkt i koniec meczu, i też bez białych plam. Nic nie mruga szybciej niż raz na sekundę. Wzór: `games/siatkogluty/client.js`.

**Pomocnicze** z `core/fx.js`: cząsteczki (kształt `puff` to miękki obłok), sprężyny, `glowSprite`, `Sprites` na obrazki rysowane raz, `Snowfall` i `NearSnow` (płatki przy obiektywie), `Fireworks`, `ribbon` (smuga za ruchem), `bigText` (duże napisy z wyskakujących liter: rundy, zwycięzcy, punkty). Litery `bigText` są gotowymi obrazkami, a z `warm: true` powstają na zapas przed rozgrywką. **Nie obrysowuj dużego tekstu na nowo w każdej klatce i nie maluj nowych obrazków w środku akcji:** szerokie `strokeText` zatykało kartę graficzną i Autokros szarpał przy każdym napisie. `core/audio.js` daje ton, szum, dzwonek i `hum`, czyli dźwięk ciągły (silnik, opony), który sam cichnie, gdy gra przestaje go odświeżać.

## Gotowe znaczy

1. `npm test` przechodzi. Kontrakt sam obejmuje nową grę: koniec każdego meczu, równe miejsca, poziomy bota, rozmiar stanu i pełny mecz przez Wi-Fi gubiące pakiety. Test wypisuje też, ile trwa mecz.
2. `npm run e2e -- <id>` przechodzi (wymaga zainstalowanego Chrome). Po zmianach w menu, zapraszaniu i turnieju także `npm run e2e -- turniej` i `npm run e2e -- trojboj`, a na koniec `npm run solo` i `npm run e2e -- solo`.
3. Zrzuty z `.e2e/` są **obejrzane**, nie tylko wygenerowane: menu, mecz, pauza, wynik, telefon. Sprawdź oba okna meczu: 16:10 i MacBook z paskiem przeglądarki (1512×830).
4. Plakat w menu jest czytelny jako mała karta.
5. README ma nową grę na liście.
6. `INSTRUKCJA.md` (dla kogoś, kto uruchamia grę pierwszy raz, prostym językiem, Windows i macOS) nadal się zgadza. Trzeba ją poprawić, gdy zmieniają się pliki startowe, port albo napisy na przyciskach w menu. Obrazek `docs/menu.jpg` ma przykładowe imię i adres, nie prawdziwe.

Podgląd w trakcie pracy: `npm run dev`. Tryb LAN na jednym komputerze: drugie okno otwórz jako incognito, bo zwykła druga karta przejmuje miejsce pierwszej.

## Opóźnienia i telefon

- Klawisz `I` pokazuje opóźnienie i płynność na żywo, to samo jest w oknie pauzy. Po meczu serwer wypisuje podsumowanie w terminalu. Od tego zaczynaj, gdy ktoś zgłasza lagi.
- **Dwa kanały.** WebSocket niesie wszystko, co musi dojść (zaproszenia, pauza, start). Dane z meczu idą kanałem WebRTC bez kolejności i powtórek, czyli jak UDP (`server/udp.js`, `core/link.js`), bo w TCP jeden zgubiony pakiet na Wi-Fi zatrzymywał grę na 300 ms i więcej. Gdy kanał nie działa, te same wiadomości idą przez WebSocket.
- Pakiety z meczu mogą ginąć i przychodzić w złej kolejności, więc każdy jest samowystarczalny: wejście niesie 12 ostatnich ticków, a migawka wszystkie zdarzenia, których gracz jeszcze nie potwierdził.
- Gdy raport pokazuje przerwy powyżej 150 ms u jednego gracza, a u gospodarza nie, winne jest Wi-Fi, a nie serwer. Sprawdź `ping` do routera i pasmo gospodarza: 25.12.2026 Mac siedział na 2,4 GHz i co minutę stawał na 0,4 s. Pomaga 5 GHz albo kabel do komputera z serwerem.
- Raport pokazuje, którym kanałem szła gra: `[UDP]` albo `[TCP]`. Na tym samym komputerze zawsze jest TCP, bo tam nic nie ginie.
- Serwer przekazuje zmiany przycisków od razu (`o`), a przy zatorze zmniejsza liczbę migawek. Przeglądarka dobiera zapas do łącza (`NetSession.need`), a rozdzielczość płótna do sprzętu (`Stage.measure`).
- Gra z ruchem w cztery strony (`pad` ze wszystkimi kierunkami) dostaje na telefonie okrągły pad z ośmioma kierunkami.
- iPhone nie daje stronom pełnego ekranu. Zostaje ikona na ekranie początkowym albo zwinięcie paska przesunięciem palca (`core/fullscreen.js`). Android i iPad wchodzą w pełny ekran po dotknięciu startu.

## Pomysły na rozwój Siatkoglutów

Przedstawione użytkownikowi 25.12.2026. Po kolei, każdy oddany do zagrania osobno:

1. Ścięcie i kiwka zależne od ruchu gluta: zrobione, czeka na ocenę.
2. Rywale z charakterem w trybie solo: zrobione. Po pierwszej szóstce użytkownik poprosił o trudniejszych, więc za Halnym jest druga (`games/siatkogluty/master.js`), a po jej przejściu trzecia: kolędnicy, którzy radzą sobie z blokiem. Czekają na ocenę. Kart mieści się osiemnaście; przy czwartej szóstce trzeba przemyśleć okno wyboru.
3. Historia pojedynków z bratem: bilans, najdłuższa wymiana, seria, rewanż jednym klawiszem.
4. Inne boiska o innym tempie, te same zasady. Na końcu.

## Pomysły na kolejne gry

Luźne propozycje agenta, jeszcze nieocenione. Najpierw porównaj je z sekcją „Oceny po graniu”; użytkownik może wybrać cokolwiek innego:

- **Lodowe bandy** (2 osoby): jeden krążek, dwie bramki, odbicia od band. Sterowanie to tylko ruch.

Odrzucone przez agenta, bo mają za dużo zasad: Prezenty z komina, Pasterka, Pierogi na czas.
