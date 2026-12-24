# GORLICJADA: zasady projektu

Zestaw przeglądarkowych minigier do grania w jednej sieci lokalnej, przede wszystkim we dwoje z bratem, a gdy tytuł na to pozwala, także w więcej osób. Jedna sesja = jedna nowa, kompletna gra. Teksty w grach i dokumentach po polsku.

## Jak pracujemy

- **Samodzielnie.** Użytkownik podaje pomysł albo sam tytuł, resztę decyduje agent: mechanikę, wygląd, dźwięk, balans. Pytaj tylko wtedy, gdy bez odpowiedzi nie da się ruszyć.
- **Kompletne od pierwszej wersji.** Żadnych zaślepek, „TODO” ani „wkrótce”. Gra jest skończona, gdy przechodzi całą listę z sekcji „Gotowe znaczy”.
- **Inspiracja, nie kopia.** Można mocno czerpać z klasyków, ale nazwa, grafika, dźwięk i kod są własne.
- **Nie psuj poprzednich gier.** Zmiany w `shared/`, `server/` i `public/core/` wymagają przejścia testów wszystkich gier.

## Wymagania dla każdej gry

1. **Trzy tryby:** we dwoje po LAN, solo z botem (łatwy, średni, trudny) i dwie osoby na jednej klawiaturze. HUB daje je za darmo, jeśli gra spełnia kontrakt.
2. **Najpierw klawiatura.** Wszystko, także menu, da się zrobić bez myszy. Mysz działa w menu, ale żadna gra nie może jej wymagać.
3. **Komputer przede wszystkim** (Mac i Windows; Chrome, Safari, Edge, Firefox). Telefon w poziomie to miły dodatek: wystarczy pole `touch` w `game.json`.
4. **Dotyk bez gestów systemowych.** Podwójne stuknięcie nie powiększa, a przytrzymanie nic nie zaznacza ani nie otwiera menu. Załatwia to silnik (`core/gestures.js` i początek `app.css`), a pilnuje `npm run e2e`. Nowa gra ma używać przycisków z `game.json`; jeśli dokłada własne elementy DOM, umieszcza je w `#game` i sprawdza oba gesty.
5. **Ładne.** Własna scena, animowane postacie, cząsteczki, dźwięk przy każdej akcji. Bez emoji i bez gołych prostokątów. Zimowo i świątecznie, chyba że pomysł na grę mówi inaczej.
6. **Krótki mecz:** 2-6 minut, jasny zwycięzca, zasady do pojęcia w 10 sekund.
7. **Działa bez internetu.** Żadnych CDN-ów, fontów z sieci ani zewnętrznych API. Adres to `http://192.168…`, więc nie ma API wymagających HTTPS (clipboard, wake lock, `crypto.randomUUID`, AudioWorklet).

## Ile osób

Przy każdej nowej grze rozważ, czy tytuł zyska na więcej niż dwóch graczach, i napisz użytkownikowi w jednym zdaniu, co wybrałeś i dlaczego. Siatkogluty zostają na dwie osoby. Gra dla większej grupy musi nadal być dobra we dwoje, a wolne miejsca mogą zająć boty.

**Silnik obsługuje dziś dokładnie dwa miejsca.** Pierwsza gra dla 3-4 osób najpierw go rozszerza, tak żeby gry dwuosobowe działały bez zmian:

- `game.json`: pole `players: { "min": 2, "max": 4 }`, domyślnie dwie osoby
- `server/room.js`: tablica miejsc zamiast pary (`1 - seat`), zaproszenie do wszystkich, start po zgodzie zaproszonych, rozłączenie jednej osoby
- `public/core/session.js`: ruchy każdego z pozostałych graczy osobno, nie jednego `opponent`
- `public/app.js` i `app.css`: lista graczy w menu, wynik dla 3-4 osób, kolory `--p3` i `--p4`
- `sim.js`: `create(seed, liczbaGraczy)`, `score` i wejścia tej samej długości co liczba graczy
- `tests/`: kontrakt i symulacja sieci dla każdej dozwolonej liczby osób
- Jedna klawiatura zostaje na dwie osoby

## Stack

Node 20+, `ws`, czysty JavaScript (moduły ES), Canvas 2D, WebAudio. Bez frameworka i bez kroku budowania. Nowa zależność tylko wtedy, gdy naprawdę oszczędza dużo pracy.

```
server/   HTTP, WebSocket, pokój na dwie osoby, wygrane (data/tally.json)
shared/   stałe i Match: wspólne dla serwera i przeglądarki
public/   HUB (app.js, app.css) i silnik (core/)
games/    po jednym katalogu na grę, wykrywane automatycznie
tests/    kontrakt gier, pokój, symulacja sieci
tools/    test w dwóch prawdziwych przeglądarkach
```

## Nowa gra: `games/<id>/`

Wzorzec do naśladowania: `games/siatkogluty/`. Niczego nie trzeba nigdzie rejestrować.

**`game.json`**: `title`, `description` (zasady w 1-2 zdaniach), `order`, `accent` (kontrast z bielą min. 4,5:1), `keys` (podpowiedzi), `touch` (`pad`, `buttons`).

**`sim.js`**: czysta symulacja, 60 kroków na sekundę. Importuje tylko z `shared/`, zawsze ścieżką względną.
- `WORLD = { w, h, margin }`: stały rozmiar świata, z marginesami w proporcji ok. 16:9 (Siatkogluty: 1360×800, margines 46). `margin` to miejsce po bokach, które zawsze ma być w kadrze, np. na słupy. Wszystkie pozycje licz od `WORLD`, nie wpisuj liczb na sztywno
- `create(seed)`: stan początkowy z polami `score: [0, 0]` i `winner: null`
- `step(state, [bity0, bity1])`: zmienia stan w miejscu, zwraca listę zdarzeń
- `tracked(state)`: tablica obiektów `{x, y}` do wygładzania, zawsze w tej samej kolejności

**`bot.js`**: `createBotMemory(seed, level)` i `bot(state, miejsce, pamięć)` zwracające bity przycisków. Bot gra jak człowiek, bez oszukiwania.

**`client.js`**: `createView({ audio, calm })` zwracające `{ resize(cam), event(e), draw(ctx, state, frame) }`. Rysuje w jednostkach świata. Tło ma wypełniać całe `cam.left…right` i `cam.top…bottom`, bo okno bywa szersze niż świat. `frame.hub` oznacza pokaz w menu, `calm` ograniczenie ruchu.

### Zasady, od których zależy gra po sieci

- Stan to zwykły JSON: bez klas, `Map`, `undefined`, `NaN`.
- W `sim.js` nie ma `Math.random`, `Date` ani zmiennych modułu. Losowość tylko z ziarna trzymanego w stanie.
- Serwer liczy prawdę. Przeglądarka przewiduje i po każdej migawce odtwarza ostatnie ticki, więc `step` musi być tani (poniżej 0,1 ms).
- Zdarzenie to `{ type, k, … }`, gdzie `k` to zwykle numer gracza. Powtórka tego samego `type` i `k` w ciągu 12 ticków jest pomijana, więc różne rzeczy muszą mieć różne `k`.
- Punkty i wygrana dostają `sure: true`: pokażą się dopiero po potwierdzeniu przez serwer.
- Po `winner !== null` symulacja dalej liczy kroki, ale wynik się nie zmienia.
- Gracz 0 ma kolor `--p1`, gracz 1 `--p2`. W grze z podziałem na strony gracz 0 jest po lewej.
- Przeciwnik na ekranie jest przewidywany, więc jego nagłe zwroty widać z opóźnieniem 1-3 ticków. Unikaj mechanik, w których decyduje ułamek sekundy między dwiema osobami.
- Przyciski: `left right up down a b`. Klawisze przypisuje `public/core/input.js`; jeśli gra nie używa `a`, niech znaczy to samo co główna akcja.
- Nie może istnieć pozycja, z której mecz nigdy się nie skończy (zaklinowana piłka, wieczna obrona). Sprawdź to botami i losowym wciskaniem klawiszy.

### Styl

Font Grandstander, zmienne kolorów w `public/app.css`. HUB to zmierzch w Beskidzie Niskim i menu na śnieżnej zaspie. Nowa gra ma własną scenę, ale tę samą kreskę: miękkie gradienty, ciemny kontur postaci, ciepłe światła, śnieg. Pomocnicze: `core/fx.js` (cząsteczki, sprężyny, poświaty), `core/audio.js` (ton, szum, dzwonek).

## Gotowe znaczy

1. `npm test` przechodzi. Kontrakt sam obejmuje nową grę: koniec każdego meczu, równe strony, poziomy bota.
2. `npm run e2e -- <id>` przechodzi (wymaga zainstalowanego Chrome).
3. Zrzuty z `.e2e/` są **obejrzane**, nie tylko wygenerowane: menu, mecz, pauza, wynik, telefon. Sprawdź oba okna meczu: 16:10 i MacBook z paskiem przeglądarki (1512×830).
4. README ma nową grę na liście.

Podgląd w trakcie pracy: `npm run dev`. Tryb LAN na jednym komputerze: drugie okno otwórz jako incognito, bo zwykła druga karta przejmuje miejsce pierwszej.

## Opóźnienia i telefon

- Klawisz `I` pokazuje opóźnienie i płynność na żywo, to samo jest w oknie pauzy. Po meczu serwer wypisuje podsumowanie w terminalu. Od tego zaczynaj, gdy ktoś zgłasza lagi.
- Serwer przekazuje zmiany przycisków od razu (`o`), a przy zatorze zmniejsza liczbę migawek. Przeglądarka dobiera zapas do łącza (`NetSession.need`), a rozdzielczość płótna do sprzętu (`Stage.measure`).
- iPhone nie daje stronom pełnego ekranu. Zostaje ikona na ekranie początkowym albo zwinięcie paska przesunięciem palca (`core/fullscreen.js`). Android i iPad wchodzą w pełny ekran po dotknięciu startu.

## Pomysły na kolejne gry

Luźne propozycje, użytkownik może wybrać cokolwiek innego:

- **Bitwa na śnieżki**: dwa forty, lepienie i rzucanie po łuku, mur topnieje od trafień
- **Karp w wannie**: dwie osoby łapią śliskiego karpia przed Wigilią
- **Kulig**: wyścig sań z przeszkodami i spychaniem
- **Prezenty z komina**: łapanie spadających paczek i podkładanie rózg przeciwnikowi
- **Lodowe bandy**: hokej jeden na jednego z odbiciami od band
