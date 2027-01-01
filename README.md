# luci-app-radar

![Радар](docs/screenshot-radar.png)

Приложение LuCI для OpenWrt 25.x: живой радар окружающих Wi-Fi-сетей и
автоматический выбор наименее загруженного канала.

## Возможности

- **Радар (SVG)** — точки видимых сетей: расстояние оценивается по RSSI
  (модель свободного пространства), угол берётся из хэша MAC-адреса,
  цвет точки зависит от диапазона (2,4 / 5 / 6 ГГц).
- **Таблица Radios** — текущие радио, диапазоны, интерфейсы и каналы.
- **Auto-channel** — скрипт `/usr/bin/auto-channel` сканирует каждую полосу
  несколько раз и переводит радио на канал с наименьшим числом соседей,
  учитывая regulatory domain из `iw phy`. DFS-каналы исключаются, пока
  не включено `allow_dfs`.
- **rpcd-плагин** `luci.radar` с методами `scan`, `status`, `apply`.
- Настройки периодического запуска (cron) прямо из веб-интерфейса.

## Установка из релиза

Пакет собран под x86_64 (OpenWrt 25.12, apk). На втором роутере с той же
архитектурой:

```sh
apk add --force-broken-world \
  https://github.com/pc-rzn/luci-app-radar/releases/download/v1.0.0/luci-app-radar-0.261231.82930.apk
/etc/init.d/rpcd restart
ubus call luci.radar scan | head -c 300
```

Страница приложения: `Сеть → Radar` (`/cgi-bin/luci/admin/network/radar`).
После установки жестко обновите страницу (Ctrl+Shift+R), чтобы сбросить кэш
старого JS.

## Установка из исходников

Скопируйте каталог `package/luci-app-radar` в дерево OpenWrt SDK и соберите:

```sh
make package/luci-app-radar/{clean,compile} V=s
# пакет появится в bin/packages/<arch>/base/
```

## Использование auto-channel вручную

```sh
auto-channel              # обработать все радио
auto-channel radio1       # обработать одно радио
ITERATIONS=5 DEBUG=1 auto-channel radio0
```

Переменные окружения: `ITERATIONS` (сканов на радио, по умолчанию 3),
`TEST_INTERVAL` (пауза между сканами, с), `SIGNAL_MIN` (порог RSSI, dBm),
`ALLOW_DFS=1` (разрешить DFS-каналы 52+).

## Как это работает

- `root/usr/bin/auto-channel` — шелл-скрипт: кандидаты берутся из
  `iw phy channels`, счёт соседей — из повторных `iw scan`, переключение —
  через `uci` + `wifi reload`.
- `root/usr/libexec/rpcd/luci.radar` — rpcd-плагин, метод `scan` делегирует
  в `auto-channel scan` и отдаёт JSON со списком радио и сетей.
- SSID соседей экранируются побайтово (управляющие и не-UTF-8 байты —
  в `\uXXXX`), чтобы битое имя одной чужой точки доступа не ломало
  разбор всего JSON на стороне rpcd/jsonfilter.

## Ограничения

- Расстояние по RSSI — оценка сверху по модели свободного пространства;
  в реальных помещениях радиус завышен.
- Пакет собран под x86_64; для других архитектур пересоберите из исходников
  (нативного кода в пакете нет, только шелл и JS).
- DFS-каналы по умолчанию исключены: переключение на них требует CAC
  (до 60 секунд молчания эфира).

![Демонстрация работы](assets/demo.gif)

## Поддержать проект 💰
Если luci-app-radar оказался полезен, поддержи разработку переводом:
[![Donate with YooMoney](https://img.shields.io/badge/Donate-YooMoney-yellow)](https://yoomoney.ru/to/410014877313879)

