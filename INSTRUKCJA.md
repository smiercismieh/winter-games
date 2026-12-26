# Jak uruchomić GORLICJADĘ

Instrukcja dla kogoś, kto robi to pierwszy raz, na komputerze z **Windows** albo **macOS** (Mac). Tam, gdzie kroki się różnią, są dwie wersje. Czytaj tylko swoją.

**Grę instaluje jedna osoba, na jednym komputerze.** Pozostali niczego nie instalują. Otwierają grę w przeglądarce, na swoim komputerze albo telefonie.

Za pierwszym razem potrzebujesz internetu i około 10 minut. Później wystarczy podwójne kliknięcie.

## Chcesz grać tylko w pojedynkę?

Wtedy niczego nie instalujesz:

1. Pobierz i rozpakuj grę tak, jak w [kroku 2](#krok-2-pobierz-grę).
2. Otwórz folder **winter-games-main** i kliknij dwukrotnie **Graj solo** (albo **Graj solo.html**, to ten sam plik). Gra otworzy się w przeglądarce.

To wszystko, internet nie jest już potrzebny. Kończysz, zamykając kartę przeglądarki.

Żeby grać z kimś, przejdź wszystkie kroki poniżej.

## Krok 1. Zainstaluj Node.js

Node.js to darmowy program, bez którego gra nie ruszy. Instalujesz go tylko raz.

1. Wejdź na stronę [nodejs.org/en/download](https://nodejs.org/en/download).
2. Omiń ramkę z kodem u góry. Pod nią są zielone przyciski. Kliknij:
   - **Windows:** `Windows Installer (.msi)`
   - **macOS:** `macOS Installer (.pkg)`
3. Otwórz pobrany plik, zgódź się na licencję i przechodź dalej, aż instalacja się skończy. Niczego innego nie zmieniaj. Komputer może poprosić o zgodę albo o hasło, to normalne.

## Krok 2. Pobierz grę

1. Kliknij: **[pobierz grę (plik ZIP)](https://github.com/smiercismieh/winter-games/archive/refs/heads/main.zip)**.
2. Rozpakuj pobrany plik:
   - **Windows:** kliknij go prawym przyciskiem myszy, wybierz **Wyodrębnij wszystkie**, a potem **Wyodrębnij**. Nie pomijaj tego: ze środka pliku ZIP gra się nie uruchomi.
   - **macOS:** kliknij go dwukrotnie. Jeśli w Pobranych od razu jest folder, a nie plik ZIP, przeglądarka rozpakowała go za ciebie.
3. Masz teraz folder **winter-games-main**. Możesz go przenieść w dowolne miejsce, na przykład do Dokumentów.

## Krok 3. Uruchom grę

Otwórz folder **winter-games-main**. Plik startowy pochodzi z internetu, więc za pierwszym razem komputer zapyta, czy mu ufasz.

### Windows

1. Kliknij dwukrotnie **Start Windows** (albo **Start Windows.bat**, to ten sam plik).
2. Gdy pojawi się okno „System Windows ochronił ten komputer”, kliknij **Więcej informacji**, a potem **Uruchom mimo to**. Gdy pojawi się mniejsze okno z ostrzeżeniem, kliknij **Uruchom**.
3. Gdy zapora zapyta o Node.js, kliknij **Zezwalaj** albo **Zezwalaj na dostęp**. Bez tej zgody inni nie dołączą do gry. To okno czasem chowa się za przeglądarką.

### macOS

1. Kliknij dwukrotnie **Start Mac** (albo **Start Mac.command**, to ten sam plik).
2. Pojawi się ostrzeżenie, że Apple nie może zweryfikować pliku. Kliknij **Gotowe**, a nie „Przenieś do Kosza”.
3. Kliknij jabłko w lewym górnym rogu ekranu i wybierz **Ustawienia systemowe**, a w nich **Prywatność i ochrona**. Przewiń w dół i przy nazwie pliku kliknij **Otwórz mimo to**.
4. Gdy ostrzeżenie pojawi się jeszcze raz, potwierdź, że chcesz otworzyć plik. Mac może poprosić o hasło, którym się na nim logujesz.
5. Gdy Mac zapyta, czy „node” ma akceptować połączenia przychodzące, zgódź się. Bez tej zgody inni nie dołączą do gry.

### Udało się, gdy…

Otworzy się okno z tekstem, a po chwili pojawi się w nim napis **GORLICJADA działa**. Za pierwszym razem gra dociąga kilka małych dodatków, więc może to potrwać minutę. Potem sama otworzy się w przeglądarce i zapyta o imię. Tak wygląda menu:

![Menu gry: na dole przyciski do grania, po prawej adres i kod QR dla kolejnych osób](docs/menu.jpg)

**Nie zamykaj okna z tekstem, dopóki gracie**, bo gra się wyłączy. Możesz je zminimalizować.

Jeśli przeglądarka się nie otworzy, wpisz w niej adres `http://localhost:2412`.

## Krok 4. Zagrajcie

**Na dwóch urządzeniach:**

1. Druga osoba łączy się z **tym samym Wi-Fi** co komputer z grą.
2. W przeglądarce wpisuje adres, który widać w menu gry po prawej stronie, na przykład `http://192.168.0.12:2412`. Telefonem może po prostu zeskanować kod QR.
3. Wpisuje swoje imię.
4. Jedna osoba wybiera grę i klika **Zagraj z: …**, a druga klika **Gramy!**

**Na jednym komputerze:** wybierz **Dwie osoby, jedna klawiatura**.

**W pojedynkę:** wybierz **Zagraj solo**.

| Klawisz | Co robi |
| --- | --- |
| strzałki albo W A S D | ruch, także po menu |
| spacja | główna akcja w grze, na przykład skok |
| Enter | wybór w menu |
| P | pauza |
| F | pełny ekran, tylko w menu i w czasie pauzy |
| M | dźwięk |

Na wspólnej klawiaturze lewy gracz używa W A S D i spacji, a prawy strzałek i Enter. Telefon trzymaj poziomo, przyciski pojawią się na ekranie.

## Jak wyłączyć grę

Zamknij okno z tekstem. Jeśli komputer zapyta, czy na pewno, potwierdź.

## Jak zagrać następnym razem

Kliknij dwukrotnie **Start Windows** albo **Start Mac** i gotowe. Internet nie jest już potrzebny, wystarczy domowe Wi-Fi. Jeśli Windows znowu o coś zapyta, kliknij to samo co za pierwszym razem.

## Jak pobrać nowszą wersję

1. Wyłącz grę, usuń stary plik ZIP i powtórz krok 2. Od tej pory uruchamiaj grę z nowego folderu. Za pierwszym razem komputer znów zapyta, czy ufasz plikowi.
2. Żeby zachować licznik wygranych, skopiuj folder **data** ze starego folderu do nowego.
3. Postępy z gry solo i własne rekordy zostaną, bo pamięta je przeglądarka.

## Gdy coś nie działa

### Gra się nie uruchamia

- **Widać napis „Brakuje Node.js”.** Wróć do kroku 1, a po instalacji kliknij plik startowy jeszcze raz.
- **Widać napis „Nie udało się pobrać pakietów”.** Sprawdź, czy działa internet, i kliknij plik startowy jeszcze raz.
- **Node.js był na komputerze już wcześniej, a gra kończy się błędem.** Może być za stary. Potrzebna jest wersja 20 lub nowsza, więc zainstaluj nową według kroku 1.
- **Windows nie pozwala uruchomić pliku albo okno od razu znika.** Usuń rozpakowany folder. Kliknij plik ZIP prawym przyciskiem, wybierz **Właściwości**, zaznacz na dole **Odblokuj** i kliknij **OK**. Potem rozpakuj go jeszcze raz.
- **Na Macu nie ma przycisku „Otwórz mimo to”.** Pojawia się dopiero po próbie otwarcia pliku. Kliknij dwukrotnie plik startowy, zamknij ostrzeżenie przyciskiem **Gotowe** i od razu wróć do ustawień.

### Druga osoba nie może wejść

- Sprawdźcie, czy oba urządzenia są w tym samym Wi-Fi. Sieć dla gości się nie nadaje.
- Adres trzeba przepisać z menu w całości, razem z `http://` i cyframi po dwukropku. Adres z `localhost` działa tylko na komputerze z grą.
- Adres może się zmienić z dnia na dzień. Aktualny jest zawsze w menu gry.
- Komputer z grą musi mieć zgodę na połączenia z kroku 3. W Windows sprawdź też, czy domowe Wi-Fi jest **siecią prywatną**: Ustawienia → Sieć i internet → Wi-Fi → właściwości sieci.
- Jeśli druga osoba ma Maca, a przeglądarka zapyta o dostęp do urządzeń w sieci lokalnej, trzeba się zgodzić.

### Zniknęły postępy z gry solo

- **Graj solo** i gra uruchamiana plikiem **Start** pamiętają postępy osobno. Żeby je przenieść, kliknij w menu **przenieś postępy** (pod imieniem) i wybierz **Zapisz do pliku**. Potem otwórz drugą wersję, kliknij to samo i wybierz **Wczytaj z pliku**.
- Każda przeglądarka pamięta je osobno. Graj zawsze w tej samej.
- Być może działa jeszcze poprzednie okno z tekstem i gra otworzyła się pod innym adresem. Zamknij wszystkie takie okna i uruchom ją od nowa.

### Gra się zacina

Usiądźcie bliżej routera, a laptopa podłączcie do prądu. Więcej wskazówek jest w [README](README.md#gdy-coś-nie-działa).
