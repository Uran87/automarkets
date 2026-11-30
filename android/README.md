# Автолавки — Android (Kotlin)

Нативное Android-приложение на **Kotlin + Jetpack Compose + osmdroid**.
Использует тот же открытый ArcGIS-сервис, что и веб-версия:

```
https://nipd.by/elitegis/rest/services/ec_MART/VeiwmyautoMarkets/MapServer
```

Слои: `0` — остановки, `1` — маршруты. Запросы идут напрямую из приложения,
бэкенд не нужен.

## Что уже есть

- карта на osmdroid с базовыми картами БЕЛГЕОДЕЗИИ (`{z}/{y}/{x}`);
- маршруты (полилинии, цвет по организации) и остановки (маркеры трёх состояний);
- загрузка данных через ArcGIS REST с пагинацией `resultOffset`;
- разбор расписаний и расчёт состояния остановки (`Прибыла`, `N мин`, `N ч`, `N д`);
- онлайн-табло по **текущей области карты**: прибывшие показываются первыми
  с подписью **«Прибыла»**, список пересчитывается каждую секунду;
  открывается кнопкой **«Онлайн-табло»** по центру внизу; высота списка —
  не более 2/5 экрана, остальное прокручивается;
- поиск остановок по адресу с подсказками — поле поиска с синим контуром поверх карты;
- карточка остановки: адрес, организации, статус, время прибытия/стоянки и
  расписание, свёрнутое по умолчанию (открывается нажатием на строку «Расписание»);
- геолокация: при первом запуске запрашивается разрешение, карта центрируется
  по местоположению пользователя, на карте показывается маркер;
- при нажатии на кнопку определения местоположения показывается расстояние
  до ближайшей остановки автолавки, её адрес и ссылка **«Показать»**,
  которая перемещает карту к остановке;
- пиктограмма **«Я на карте»** возвращает карту к текущему местоположению;
- три базовые карты — кнопки с миниатюрами справа внизу, по умолчанию «Навигационная»;
- автоматическое обновление, индикатор загрузки и баннер ошибки;
- масштабирование жестами (кнопки «+» и «−» убраны);
- unit-тесты парсера расписания и расчёта состояния;
- GitHub Actions: сборка debug APK и unit-тесты.

Остались офлайн-режим, кэш последнего снимка и карточка маршрута с расписанием
по адресам. Веб-версия остаётся эталоном функциональности.

## Структура

```
android/
  app/src/main/java/by/automarkets/app/
    MainActivity.kt              Compose-точка входа
    AutomarketsApplication.kt    настройка osmdroid
    data/api/                    ArcGIS REST: модели и клиент
    data/map/                    базовые карты и шаблон {z}/{y}/{x}
    data/repository/             загрузка и преобразование в доменные модели
    domain/model/                Stop, Route, BoardEntry, цвета организаций
    domain/schedule/             парсер расписания и расчёт StopState
    ui/                          ViewModel, карта, табло, тема
  app/src/test/                  unit-тесты
  gradle/libs.versions.toml      версии зависимостей
```

## Требования

- **Android Studio** (рекомендуется) или JDK 17+ и Android SDK 36;
- Android SDK Platform 36 и Build-Tools 36.0.0;
- устройство/эмулятор Android 8.0+ (`minSdk 26`).

На текущей машине уже установлены JDK 21 и Android SDK:

- JDK: `D:\tools\jdk-21.0.13.1+2`
- SDK: `D:\android-sdk`
- Gradle-кэш: `D:\gradle-home`
- `android/local.properties` указывает на `D:\android-sdk`.

Альтернатива — собирать в GitHub Actions: workflow лежит в
`.github/workflows/android.yml`.

## Быстрый старт

1. Открыть папку `android/` в Android Studio.
2. Создать `android/local.properties`:

```properties
sdk.dir=C\:\\Users\\<user>\\AppData\\Local\\Android\\Sdk
# необязательно: публичный ключ maps.by для навигационной подложки
MAPS_BY_KEY=...
```

`local.properties` и `keystore.properties` в Git не попадают.

3. Собрать debug APK:

```bash
cd android
chmod +x gradlew   # Linux/macOS
./gradlew :app:assembleDebug
```

В Windows PowerShell:

```powershell
cd D:\automarkets\android
.\gradlew.bat :app:assembleDebug
```

APK: `android/app/build/outputs/apk/debug/app-debug.apk`.

4. Тесты:

```bash
cd android
./gradlew :app:testDebugUnitTest
```

## Базовые карты и ключ maps.by

Доступны три карты:

1. **Навигационная** (maps.by) — включена по умолчанию;
2. **Мультимасштабная** (БЕЛГЕОДЕЗИЯ);
3. **Мозаика аэрофото** (БЕЛГЕОДЕЗИЯ).

Переключатель находится внизу справа и выглядит как три кнопки с миниатюрами
самих карт. Выбранная карта обведена синим. Публичный ключ maps.by задан
в `gradle.properties` (`MAPS_BY_KEY`) и может быть переопределён
в `local.properties`. Это публичный ключ из документации сервиса.

osmdroid по умолчанию формирует `{z}/{x}/{y}`, а сервисы ждут `{z}/{y}/{x}`,
поэтому используется собственный `TemplateTileSource`.

## Геолокация

При первом запуске приложение запрашивает `ACCESS_FINE_LOCATION` /
`ACCESS_COARSE_LOCATION`. Если разрешение выдано:

- на карте включается стандартный слой `MyLocationNewOverlay` (маркер местоположения);
- после первого определения координат карта один раз центрируется на пользователе
  с zoom 15;
- нажатие на пиктограмму определения местоположения показывает расстояние
  до ближайшей остановки автолавки и её адрес;
- ссылка **«Показать»** в этом сообщении перемещает карту к остановке;
- пиктограмма **«Я на карте»** возвращает к текущему местоположению.

Если разрешение отклонено, приложение работает как раньше: открывается обзор
Могилёвской области, а кнопка «Я на карте» повторно запрашивает разрешение.
Координаты никуда не отправляются и не сохраняются.

## Подпись и Google Play

Release-сборка подписывается, если рядом с `app/` есть `keystore.properties`:

```properties
storeFile=release.keystore
storePassword=...
keyAlias=automarkets
keyPassword=...
```

Создание ключа:

```bash
keytool -genkeypair -v \
  -keystore release.keystore \
  -alias automarkets \
  -keyalg RSA -keysize 2048 -validity 10000
```

Сборка AAB:

```bash
cd android
./gradlew :app:bundleRelease
```

Файл: `android/app/build/outputs/bundle/release/app-release.aab`.

Для сборки AAB в GitHub Actions вручную (workflow `android-release.yml`) добавьте
секреты репозитория:

- `ANDROID_KEYSTORE_BASE64` — `base64` от файла `release.keystore`;
- `ANDROID_STORE_PASSWORD`;
- `ANDROID_KEY_ALIAS`;
- `ANDROID_KEY_PASSWORD`.

Для Play:

- аккаунт Google Play Developer ($25 разово);
- package ID `by.automarkets.app` (после публикации не меняется);
- иконка 512×512, скриншоты, feature graphic;
- Privacy Policy и Data Safety;
- Play App Signing (upload key храните отдельно, в Git не коммитим);
- `targetSdk 36` — актуальное требование на момент подготовки.

## Что дальше по функциональности

1. Кэш последнего снимка (Room/DataStore) и офлайн-режим.
2. Карточка маршрута: номер, организация и расписание по адресам.
3. Сохранение выбранной базовой карты между запусками.
4. Подписанный AAB и загрузка в Play.

## Данные

Подробный контракт API и соответствие полям — в [docs/API.md](docs/API.md).
