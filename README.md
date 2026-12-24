# GORLICJADA

Świąteczne minigry dla dwóch osób. Jeden komputer uruchamia grę, druga osoba wchodzi przez przeglądarkę w tej samej sieci Wi-Fi.

## Uruchomienie

Potrzebny jest [Node.js](https://nodejs.org) w wersji 20 lub nowszej, i to tylko na jednym komputerze.

- **Mac:** kliknij dwukrotnie `Start Mac.command`
- **Windows:** kliknij dwukrotnie `Start Windows.bat`
- **Terminal:** `npm install`, a potem `npm start`

Pierwsze uruchomienie pobiera dwa małe pakiety, więc wymaga internetu. Później wystarczy sama sieć lokalna.

Gra otworzy się w przeglądarce. Druga osoba wpisuje adres widoczny w menu (np. `http://192.168.0.12:2412`) albo skanuje kod QR telefonem.

## Gry

| Gra | O co chodzi |
| --- | --- |
| **Siatkogluty** | Siatkówka dla dwóch glutów. Trzy odbicia, gra do 11 z przewagą dwóch. |

W każdą można grać we dwoje po sieci, solo z botem albo na jednej klawiaturze.

## Sterowanie

| | Własny komputer | Wspólna klawiatura: lewy | Wspólna klawiatura: prawy |
| --- | --- | --- | --- |
| Ruch | strzałki lub A / D | A / D | ← / → |
| Skok | ↑, W lub spacja | W lub spacja | ↑ lub Enter |

W menu: strzałki i Enter. `Esc` lub `P` to pauza, `M` dźwięk, `F` pełny ekran, `I` opóźnienie i płynność.

## Telefon

Trzymaj go poziomo. Android i iPad same włączają pełny ekran.

Na iPhonie pasek adresu znika po dodaniu gry do ekranu początkowego: w Safari **Udostępnij → Do ekranu początkowego**, potem uruchom grę z ikony. Jeśli router zmieni adres komputera, ikonę trzeba dodać od nowa.

## Gdy coś nie działa

- **Druga osoba nie może wejść:** oba urządzenia muszą być w tej samej sieci (nie w sieci dla gości). Gdy zapora systemowa zapyta o Node.js, pozwól na połączenia; w Windows zaznacz sieci prywatne.
- **Gra się opóźnia:** wciśnij `I` albo pauzę i sprawdź liczby. Duże opóźnienie to Wi-Fi: podejdźcie bliżej routera, wybierzcie sieć 5 GHz, a komputer z grą podłączcie kablem. Mało kl./s to telefon: wyłącz tryb niskiego zużycia energii.
- **Adres się zmienił:** aktualny jest zawsze w menu gry i w oknie terminala.
- **Wyzerowanie wygranych:** zatrzymaj grę i usuń plik `data/tally.json`.

Zasady tworzenia kolejnych gier są w [CLAUDE.md](CLAUDE.md). Font Grandstander jest na licencji [SIL OFL](public/fonts/LICENSE-Grandstander.txt).
