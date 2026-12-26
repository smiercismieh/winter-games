# GORLICJADA

Świąteczne minigry dla dwóch osób, a niektóre nawet dla czterech. Jeden komputer uruchamia grę, pozostali wchodzą przez przeglądarkę w tej samej sieci Wi-Fi.

## Uruchomienie

**Robisz to pierwszy raz? Zajrzyj do [instrukcji krok po kroku](INSTRUKCJA.md)** dla Windows i macOS. Poniżej jest wersja skrócona.

Potrzebny jest [Node.js](https://nodejs.org) w wersji 20 lub nowszej, i to tylko na jednym komputerze.

- **Mac:** kliknij dwukrotnie `Start Mac.command`
- **Windows:** kliknij dwukrotnie `Start Windows.bat`
- **Terminal:** `npm install`, a potem `npm start`

Pierwsze uruchomienie pobiera kilka małych pakietów, więc wymaga internetu. Później wystarczy sama sieć lokalna.

Gra otworzy się w przeglądarce. Kolejne osoby wpisują adres widoczny w menu (np. `http://192.168.0.12:2412`) albo skanują kod QR telefonem.

### Solo, bez serwera

Kliknij dwukrotnie `Graj solo.html`. To cała gra w jednym pliku: nie potrzebuje Node.js, serwera ani internetu i można ją komuś po prostu wysłać. Są w niej wszystkie gry, ale tylko z botami i rywalami.

Postępy (rywale, kariera, rekordy) przeglądarka trzyma osobno dla wersji solo i dla gry z serwerem. Przenosi je odnośnik **przenieś postępy** w menu, pod imieniem: w jednej wersji „Zapisz do pliku”, w drugiej „Wczytaj z pliku”. Z dwóch wyników zostaje lepszy.

## Gry

W menu stoją cztery główne tytuły i Trójbój. Starsze gierki i Turniej są za kaflem **Arcade** (`Enter` otwiera, `Esc` wraca).

| Gra | Osoby | O co chodzi |
| --- | --- | --- |
| **Siatkogluty** | 2 | Siatkówka dla dwóch glutów. Trzy odbicia, gra do 11 z przewagą dwóch. W wyskoku lot na piłkę to ścięcie, a cofanie się to kiwka tuż za siatkę. W trybie solo czeka osiemnastu rywali w trzech coraz trudniejszych szóstkach. Każdy gra inaczej, a kolejny odsłania się po wygranej. Na końcu przychodzą kolędnicy z Królem Herodem. W oknie rywali wybiera się też stronę boiska. |
| **Skoki** | 2-4 | Skoki narciarskie w duchu starych pecetowych klasyków. Skacze się po kolei: chwila na belce, aż wiatr zawieje pod narty, wybicie z progu, położenie się na nartach i telemark. Pięciu sędziów daje noty, a wygrywa suma ze wszystkich serii. Osiem skoczni, od Gorlic K 50 po mamuta pod Magurą. Solo to kariera: dwudziestu skoczków, a podium otwiera następną skocznię. Przy każdej skoczni widać własny rekord, osobny na każdym urządzeniu. |
| **Elfie figle** | 2-4 | Warsztat pełen takich samych elfów, a wśród nich gracze. Trzeba wypatrzyć rywala po zachowaniu i naciągnąć mu czapkę na oczy. Kto się pomyli, przegrywa rundę. We dwoje gra się do czterech punktów. |
| **Autokros** | 2-4 | Wyścig dwudziestu aut widziany z góry, w duchu klasyka z 2007 roku. Trzy okrążenia po asfalcie, śniegu, lodzie, błocie i piachu; poślizgi, nitro, plamy ropy, boczne drogi i serwis przy starcie. Wygrywa najlepszy z graczy. Solo to kariera: podium otwiera następną z dziesięciu tras, a nagrody idą na lepsze auta. Tempo rywali wybiera się w oknie kariery: spokojni, ostrzy albo bezlitośni. |
| **Trójbój** | 2 | Siatkogluty, Skoki i Elfie figle, zawsze w tej kolejności. Zwycięzca konkurencji dostaje 100 punktów, a przegrany tyle, jaki procent jego wyniku uzbierał (w skokach traci jeden punkt za każdy punkt noty). Na końcu jest puchar. |
| **Łyżwy** | 2-4 | Krasnale jeżdżą bez przerwy po leśnym stawie i zostawiają ślady. Kto wjedzie w ślad albo w zaspę, odpada, a ostatni na lodzie bierze rundę. We dwoje gra się do pięciu rund, w większej grupie do czterech. |
| **Bombki** | 2-4 | Pierniki podkładają bombki, rozbijają prezenty i zbierają ulepszenia. Ostatni na planszy wygrywa rundę. We dwoje gra się do trzech rund, w większej grupie do dwóch. |
| **Kraksa** | 2-4 | Pingwiny spychają się z kry, która pęka i maleje. Zjedzona ryba dodaje wagi. |
| **Śnieżna bitwa** | 2 | Lepienie śnieżek za murkiem i rzuty po łuku. Mikołaj zrzuca z sań prezenty i bryły śniegu. Gra do 12 trafień. |
| **Kulig** | 2-4 | Trzy okrążenia zaprzęgiem na jednej z czterech tras. Marchewka przyspiesza konia, śnieżna kula leci w rywali. |
| **Łap karpia** | 2-4 | Koty łapią karpia, który wyskoczył z wanny, i niosą go do swojej miski. Skokiem można wytrącić rybę, a babcia wymiata wszystkich miotłą. |
| **Turniej** | 2-4 | Trzy gry albo wszystkie, jedna po drugiej. Punkty są za miejsca, ostatnia gra liczy się podwójnie, a na końcu jest podium z pucharem. |

Gry z półki Arcade to Łyżwy, Bombki, Kraksa, Śnieżna bitwa, Kulig, Łap karpia i Turniej.

W każdą można grać po sieci, solo z botami (w Siatkoglutach z rywalami, w Autokrosie i Skokach w karierze) albo we dwoje na jednej klawiaturze. W grach dla 2-4 osób wolne miejsca mogą zająć boty, a gdy ktoś wyjdzie w trakcie, bot gra za niego.

## Sterowanie

| | Własny komputer | Wspólna klawiatura: lewy | Wspólna klawiatura: prawy |
| --- | --- | --- | --- |
| Ruch | strzałki albo W A S D | W A S D | strzałki |
| Główna akcja | spacja | spacja | Enter |

Główna akcja to figiel w Elfich figlach, bombka w Bombkach, marchewka albo kula w Kuligu, skok i rzut karpiem w Łap karpia, a w Kraksie i Śnieżnej bitwie przytrzymanie ładuje ślizg albo rzut. W Śnieżnej bitwie strzałka w górę to skok, a w dół kucanie i lepienie. W Siatkoglutach skacze zarówno strzałka w górę, jak i główna akcja. W Skokach strzałka w górę rusza z belki, wybija z progu i ląduje telemarkiem, w prawo kładzie skoczka na nartach, w lewo go podnosi, a w dół to pewniejsze lądowanie na dwie nogi, za które sędziowie dają mniej. Za mocne wychylenie kończy się saltem. Kto akurat nie skacze, może strzałką w górę zatrąbić z trybun. W Autokrosie strzałka w górę to gaz, w dół hamulec i wsteczny, lewo i prawo skręcają, a główna akcja włącza nitro; żeby naprawić auto i dolać nitro, zatrzymaj się na pasie serwisowym przy linii startu. W Łyżwach wystarczą dwa klawisze: lewo i prawo skręcają krasnala względem kierunku jazdy.

W menu: strzałki i Enter. `P` lub `Esc` to pauza, `M` dźwięk, `F` pełny ekran (tylko w menu i w czasie pauzy), `I` opóźnienie i płynność.

W pełnym ekranie najlepiej pauzować klawiszem `P`. `Esc` też pauzuje, ale przeglądarka zamyka przy nim pełny ekran; gra wraca na niego sama po wybraniu „Graj dalej”.

## Telefon

Trzymaj go poziomo. Android i iPad same włączają pełny ekran.

Na iPhonie pasek adresu znika po dodaniu gry do ekranu początkowego: w Safari **Udostępnij → Do ekranu początkowego**, potem uruchom grę z ikony. Jeśli router zmieni adres komputera, ikonę trzeba dodać od nowa.

## Gdy coś nie działa

- **Druga osoba nie może wejść:** oba urządzenia muszą być w tej samej sieci (nie w sieci dla gości). Gdy zapora systemowa zapyta o Node.js, pozwól na połączenia; w Windows zaznacz sieci prywatne.
- **Gra się opóźnia:** wciśnij `I` albo pauzę i sprawdź liczby. Na początku powinno być `UDP`; jeśli jest `TCP`, szybki kanał blokuje zapora i na słabym Wi-Fi gra będzie się zacinać. Duże opóźnienie to Wi-Fi: podejdźcie bliżej routera, wybierzcie sieć 5 GHz, a komputer z grą podłączcie kablem. Mało kl./s to samo urządzenie: na telefonie wyłącz tryb niskiego zużycia energii, na laptopie podłącz zasilacz.
- **Adres się zmienił:** aktualny jest zawsze w menu gry i w oknie terminala.
- **Wyzerowanie wygranych i pucharów:** zatrzymaj grę i usuń plik `data/tally.json`.

Zasady tworzenia kolejnych gier są w [CLAUDE.md](CLAUDE.md). Font Grandstander jest na licencji [SIL OFL](public/fonts/LICENSE-Grandstander.txt).
