# API и модели данных

Базовый URL:

```
https://nipd.by/elitegis/rest/services/ec_MART/VeiwmyautoMarkets/MapServer
```

Запрос:

```
GET {base}/{layerId}/query
  ?where=1=1
  &outFields=*
  &returnGeometry=true
  &outSR=4326
  &f=json
  &resultOffset=0
  &resultRecordCount=1000
```

Если в ответе `exceededTransferLimit: true`, запрос повторяется с
`resultOffset += features.size`.

## Слой 0 — остановки

Поля `attributes`:

| Поле | Тип | Назначение |
|---|---|---|
| `address` | string | адрес остановки |
| `schedule` | string | расписание: `Среда - 16:00–16:30, Организация; ...` |
| `time_to_arrival_text` | string | резерв: `3 д 0 ч 16 мин` |

`geometry`: `{ "x": 30.24, "y": 53.12 }` (WGS84, `outSR=4326`).

## Слой 1 — маршруты

Поля `attributes`:

| Поле | Тип | Назначение |
|---|---|---|
| `id` | number | идентификатор |
| `ObjectName` | string | организация |
| `Route` | string | номер маршрута |
| `shadule` | string | расписание маршрута |

`geometry.paths`: массив линий, каждая линия — массив точек `[lon, lat]`.

## Состояние остановки

Портировано из веб-версии (`src/lib/schedule.ts`):

- `ARRIVED` — сейчас идёт окно стоянки;
- `SOON` — ближайшее прибытие меньше чем через 60 минут;
- `LATER` — остальные случаи.

Для `ARRIVED` в табло выводится **«Прибыла»**, сортировка — по времени
окончания стоянки. Остальные — по минутам до прибытия.

## Ограничения

- расписание в сервисе есть только на понедельник–субботу;
- у части маршрутов пустой номер;
- связь «остановка → маршрут» в API не задана и вычисляется отдельно;
- данные и тайлы карт требуют интернета.
