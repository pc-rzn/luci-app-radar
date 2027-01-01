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

Пакет собран для OpenWrt 25.x (apk). Скачайте файл под архитектуру вашего
роутера из раздела [Releases](https://github.com/pc-rzn/luci-app-radar/releases).

| Архитектура пакета | Примеры устройств / таргетов | Файл |
|---|---|---|
| `x86_64` | PC, виртуалки (`x86/64`) | `luci-app-radar-*.apk` |
| `aarch64_cortex-a53` | Xiaomi AX3000T, Redmi AX6 (`mediatek/filogic`, `ipq807x`) | `luci-app-radar-*.apk` |
| `arm_cortex-a15_neon-vfpv4` | Netgear R7800 (`ipq806x`) | `luci-app-radar-*.apk` |
| `armv8` / `aarch64_generic` | ARM-платы (`armsr/armv8`) | `luci-app-radar-*.apk` |
| `mipsel_24kc` | MT7621, MT7620 (`ramips/mt7621`, `mt7620`) | `luci-app-radar-*.apk` |

Архитектуру своего роутера можно узнать командой:

```sh
ubus call system board | grep system
# или на устройстве: opkg print-architecture / apk — см. подпись пакета
```
Затем:
apk add --force-broken-world <URL-файла-под-вашу-архитектуру>
/etc/init.d/rpcd restart
ubus call luci.radar scan | head -c 300
Проверить, какой файл подходит, проще всего по подписи пакета в списке релиза или по содержимому /etc/apk/arch на роутере:
cat /etc/apk/arch

```markdown
- Собранные пакеты есть не для всех архитектур; если Вашего нет в списке
  релиза — соберите из исходников (нативного кода в пакете нет, только
  шелл и JS, так что обычно достаточно собраться без правок).
```
## Пример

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

