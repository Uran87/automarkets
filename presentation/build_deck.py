# -*- coding: utf-8 -*-
"""Генератор редактируемой презентации (PPTX) + HTML-прокси для визуальной проверки."""
import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR, MSO_AUTO_SIZE
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
from pptx.oxml.ns import qn
from lxml import etree

W, H = 13.333, 7.5
BASE = r"D:\automarkets\presentation"

INK      = "0C1A2B"
MUTED    = "566A80"
SOFT     = "8A99AB"
BORDER   = "E2E8F0"
BG       = "F4F6F9"
TEAL     = "0D6B63"
GREEN    = "0D9488"
BLUE     = "2563EB"
ORANGE   = "EA580C"
VIOLET   = "7C3AED"
DARK     = "0B1A2A"
DARK_2   = "16324A"
WHITE    = "FFFFFF"

FONT = "Segoe UI"

ALIGN = {"l": PP_ALIGN.LEFT, "c": PP_ALIGN.CENTER, "r": PP_ALIGN.RIGHT}
ANCHOR = {"t": MSO_ANCHOR.TOP, "m": MSO_ANCHOR.MIDDLE, "b": MSO_ANCHOR.BOTTOM}

slides = []


def new_slide():
    slides.append([])
    return slides[-1]


def rect(sl, x, y, w, h, fill=WHITE, line=None, r=0.12, lw=1.0):
    sl.append(dict(k="rect", x=x, y=y, w=w, h=h, fill=fill, line=line, r=r, lw=lw))


def text(sl, x, y, w, h, s, size=12, bold=False, color=INK, align="l", anchor="t",
         ls=1.15, track=0, sa=0):
    sl.append(dict(k="text", x=x, y=y, w=w, h=h, paras=[[dict(t=s, b=bold, s=size, c=color)]],
                   align=align, anchor=anchor, ls=ls, track=track, sa=sa))


def rich(sl, x, y, w, h, paras, align="l", anchor="t", ls=1.15, track=0, sa=0):
    sl.append(dict(k="text", x=x, y=y, w=w, h=h, paras=paras, align=align,
                   anchor=anchor, ls=ls, track=track, sa=sa))


def line(sl, x1, y1, x2, y2, color="B8C4D4", w=1.75, arrow=True, both=False):
    sl.append(dict(k="line", x1=x1, y1=y1, x2=x2, y2=y2, color=color, w=w, arrow=arrow, both=both))


def image(sl, x, y, w, h, path):
    sl.append(dict(k="img", x=x, y=y, w=w, h=h, path=path))


def code(sl, x, y, w, h, lines, size=8.5):
    sl.append(dict(k="code", x=x, y=y, w=w, h=h, lines=lines, size=size))


def chip(sl, x, y, w, h, s, color, bg, size=7.5, bold=True):
    rect(sl, x, y, w, h, fill=bg, line=None, r=h / 2 if h < 0.3 else 0.06)
    text(sl, x, y, w, h, s, size=size, bold=bold, color=color, align="c", anchor="m", ls=1.0)


# ----------------------------------------------------------------------------
def header(sl, label, title, sub=None, top=0.38):
    rect(sl, 0.62, top + 0.03, 0.34, 0.035, fill=GREEN, r=0.02)
    text(sl, 1.05, top - 0.05, 10.5, 0.24, label, size=9.5, bold=True, color=TEAL, track=1.6)
    text(sl, 0.6, top + 0.32, 11.9, 0.55, title, size=27, bold=True, color=INK, ls=1.05)
    if sub:
        text(sl, 0.6, top + 0.95, 11.4, 0.34, sub, size=12, color=MUTED, ls=1.3)


def footer(sl, left, right=None):
    line(sl, 0.6, 7.03, 12.73, 7.03, color="DDE5EE", w=1.0, arrow=False)
    text(sl, 0.6, 7.1, 7.6, 0.26, left, size=8.5, color=SOFT)
    if right:
        text(sl, 8.3, 7.1, 4.43, 0.26, right, size=8.5, color=SOFT, align="r")


# ============================== SLIDE 1 =====================================
def s_title():
    sl = new_slide()
    rect(sl, 0.62, 1.05, 0.34, 0.035, fill=GREEN, r=0.02)
    text(sl, 1.05, 0.97, 7.4, 0.24, "ПИЛОТНЫЙ ПРОЕКТ · АВТОМАГАЗИНЫ",
         size=10, bold=True, color=TEAL, track=1.8)

    text(sl, 0.6, 1.45, 8.2, 1.75, "От PDF-реестров\nдо карты маршрутов",
         size=38, bold=True, color=INK, ls=1.08)

    text(sl, 0.62, 3.25, 7.3, 1.05,
         "Конвейер обработки данных об автомагазинах: локальная модель извлекает "
         "расписания из документов, база хранит маршруты и остановки, карта "
         "показывает их с рассчитанным расписанием.",
         size=13, color=MUTED, ls=1.45)

    # короткие факты
    facts = [("28", "маршрутов"), ("197", "остановок"), ("7", "шагов конвейера")]
    x = 0.62
    for num, cap in facts:
        text(sl, x, 4.88, 0.8, 0.45, num, size=20, bold=True, color=TEAL)
        text(sl, x + 0.72, 4.99, 1.65, 0.3, cap, size=9, color=MUTED)
        x += 2.45

    rect(sl, 0.62, 6.28, 0.035, 0.62, fill=GREEN, r=0.02)
    text(sl, 0.8, 6.26, 4.0, 0.3, "Быховский район · 2026", size=11.5, bold=True, color=INK)
    text(sl, 0.8, 6.56, 6.0, 0.3, "Источник: сайт Быховского райисполкома", size=10, color=SOFT)

    # правая схема-превью
    rect(sl, 8.35, 0.9, 4.9, 5.5, fill=WHITE, line=BORDER, r=0.22)
    rect(sl, 8.35, 0.9, 4.9, 0.06, fill=GREEN, r=0.03)
    text(sl, 8.72, 1.24, 4.2, 0.26, "ПУТЬ ДАННЫХ", size=8.5, bold=True, color=SOFT, track=1.6)

    items = [("PDF-реестры", "документы перевозчиков", "E8EFFD", BLUE),
             ("JSON + PostGIS", "маршруты, остановки, координаты", "E0F5F1", GREEN),
             ("Карта и расписание", "публикация для людей и сервисов", "F1E9FE", VIOLET)]
    y = 1.62
    for i, (t1, t2, bg, ac) in enumerate(items):
        rect(sl, 8.72, y, 4.2, 1.0, fill=bg, line=None, r=0.14)
        rect(sl, 8.72, y, 0.05, 1.0, fill=ac, r=0.03)
        text(sl, 9.0, y + 0.18, 3.7, 0.3, t1, size=13, bold=True, color=INK)
        text(sl, 9.0, y + 0.52, 3.7, 0.3, t2, size=9.5, color=MUTED)
        if i < 2:
            line(sl, 10.82, y + 1.0, 10.82, y + 1.34, color="B8C4D4", w=1.5)
        y += 1.34

    text(sl, 8.72, 5.8, 4.2, 0.3, "7 шагов: от документа до готового слоя", size=9, color=SOFT)


# ============================== SLIDE 2 =====================================
def s_problem():
    sl = new_slide()
    header(sl, "01 · КОНТЕКСТ", "Почему это задача, а не таблица",
           "Расписания автомагазинов существуют только в PDF — их нельзя отфильтровать, показать на карте или обновить без ручной работы.")

    cards = [
        ("Данные в PDF",
         "Реестры приходят документами от райисполкомов и перевозчиков — у каждой организации свой формат и свои обозначения.", BLUE, "E8EFFD"),
        ("Ручная сборка",
         "Каждое обновление — часы переноса адресов и времени в таблицы, а ошибка в одном адресе ломает маршрут.", ORANGE, "FDEEE2"),
        ("Нет карты и расписания",
         "Житель не видит, где проходит маршрут и когда автолавка будет на конкретной остановке.", VIOLET, "F1E9FE"),
    ]
    x = 0.6
    for t1, t2, ac, bg in cards:
        rect(sl, x, 2.3, 3.87, 2.5, fill=WHITE, line=BORDER, r=0.16)
        rect(sl, x, 2.3, 3.87, 0.055, fill=ac, r=0.03)
        text(sl, x + 0.3, 2.62, 3.25, 0.55, t1, size=15.5, bold=True, color=INK, ls=1.1)
        text(sl, x + 0.3, 3.24, 3.25, 1.2, t2, size=10.5, color=MUTED, ls=1.4)
        x += 4.13

    rect(sl, 0.6, 5.35, 12.13, 1.15, fill=DARK, line=None, r=0.14)
    text(sl, 0.95, 5.57, 2.0, 0.3, "ЧТО НУЖНО", size=8.5, bold=True, color="7FE2C0", track=1.6)
    text(sl, 0.95, 5.85, 11.4, 0.45,
         "Машиночитаемые данные   ·   маршруты на карте   ·   расписание, которое обновляется само",
         size=13, bold=True, color=WHITE)

    footer(sl, "Пилот: Быховский район", "Проблема → конвейер → результат")


# ============================== SLIDE 3 =====================================
def s_data():
    sl = new_slide()
    header(sl, "02 · ВХОДНЫЕ ДАННЫЕ", "Данные для пилотного проекта",
           "Один открытый источник, один формат и четыре поля — этого достаточно, чтобы собрать маршрут, расписание и слой на карте.")

    # левая панель с документом
    text(sl, 0.6, 1.86, 2.4, 0.24, "ИСТОЧНИК", size=8.5, bold=True, color=SOFT, track=1.6)
    chip(sl, 3.43, 1.83, 0.52, 0.26, "PDF", "B42318", "FDECEA", size=7.5)

    rect(sl, 0.6, 2.16, 3.35, 4.05, fill=DARK, line=DARK_2, r=0.14)
    img_w = 3.85 * 595.0 / 783.0
    image(sl, 0.6 + (3.35 - img_w) / 2, 2.26, img_w, 3.85,
          os.path.join(BASE, "assets", "source-route-page.png"))
    text(sl, 0.6, 6.3, 2.6, 0.26, "сайт Быховского райисполкома", size=9, color=MUTED)
    text(sl, 3.05, 6.3, 0.9, 0.26, "фрагмент", size=9, color=SOFT, align="r")

    # правая колонка — четыре поля
    fields = [
        ("Адрес", "Населённый пункт, улица и дом остановки. Дальше геокодер превращает адрес в координаты.", "address", "шаг 04 · геокодер", BLUE, "E8EFFD"),
        ("Время", "Когда автолавка стоит на остановке. Основа для расчёта расписания движения.", "time", "шаг 06 · расписание", GREEN, "E0F5F1"),
        ("Номер маршрута", "Идентификатор рейса: связывает остановки в один маршрут и задаёт порядок движения.", "route", "шаг 03 · маршрут", ORANGE, "FDEEE2"),
        ("Перевозчик", "Организация, обслуживающая маршрут: подпись в карточке и цвет линии на карте.", "carrier", "шаг 03 · БД", VIOLET, "F1E9FE"),
    ]
    y = 2.16
    for name, desc, tag, step, ac, bg in fields:
        rect(sl, 4.3, y, 8.43, 0.93, fill=WHITE, line=BORDER, r=0.12)
        rect(sl, 4.3, y + 0.16, 0.05, 0.61, fill=ac, r=0.025)
        text(sl, 4.55, y + 0.14, 2.0, 0.28, name, size=13, bold=True, color=INK)
        text(sl, 4.55, y + 0.46, 5.9, 0.34, desc, size=9.5, color=MUTED, ls=1.2)
        chip(sl, 11.45, y + 0.14, 0.95, 0.27, tag, ac, bg, size=7.2)
        text(sl, 10.2, y + 0.52, 2.2, 0.24, "→ " + step, size=8, color=SOFT, align="r")
        y += 1.03

    footer(sl, "Четыре поля из PDF — минимум для маршрута, расписания и слоя на карте",
           "далее: шаг 02 конвейера — локальная LLM")


# ============================== SLIDE 4 =====================================
def s_pipeline():
    sl = new_slide()
    header(sl, "03 · КОНВЕЙЕР", "Как данные превращаются в карту",
           "Семь шагов: от разбора PDF локальной моделью до публикации маршрутов и расписания.")

    steps = [
        ("01", "PDF-источники", "Реестры маршрутов, графики движения и перечни остановок от перевозчиков.", ["PDF", "сканы"], BLUE, "E8EFFD"),
        ("02", "Извлечение LLM", "Локальная модель разбирает документ в JSON: маршруты, остановки, время, перевозчик.", ["Ollama", "Qwen2.5"], BLUE, "E8EFFD"),
        ("03", "Запись в БД", "Остановки ложатся в разрез маршрута: прибытие, отправление, перевозчик, адрес.", ["PostgreSQL", "PostGIS"], GREEN, "E0F5F1"),
        ("04", "Геокодирование", "Адрес превращается в координаты; неточные адреса уходят на ручную проверку.", ["Nominatim", "Яндекс"], GREEN, "E0F5F1"),
        ("05", "Отрисовка", "Линии движения по координатам: вручную по дорогам или сервисом маршрутизации.", ["QGIS", "OSRM"], ORANGE, "FDEEE2"),
        ("06", "Расписание", "Время движения между остановками и окна стоянок на весь период работы.", ["SQL", "pg_cron"], ORANGE, "FDEEE2"),
        ("07", "Публикация", "Готовый слой с расписанием уходит на веб-карту и в API.", ["OpenLayers", "REST"], VIOLET, "F1E9FE"),
    ]

    cw, gap, ch = 2.808, 0.3, 2.2
    top, bottom = 1.88, 4.54

    def card(x, y, num, title, desc, tags, ac, bg):
        rect(sl, x, y, cw, ch, fill=WHITE, line=BORDER, r=0.14)
        rect(sl, x, y, cw, 0.055, fill=ac, r=0.03)
        text(sl, x + 0.2, y + 0.19, 0.6, 0.26, num, size=11, bold=True, color=ac)
        text(sl, x + 0.2, y + 0.52, cw - 0.4, 0.52, title, size=12.5, bold=True, color=INK, ls=1.1)
        text(sl, x + 0.2, y + 1.0, cw - 0.4, 0.72, desc, size=8.8, color=MUTED, ls=1.3)
        cx = x + 0.2
        for t in tags:
            wid = 0.14 + len(t) * 0.052
            chip(sl, cx, y + ch - 0.42, wid, 0.24, t, ac, bg, size=6.8)
            cx += wid + 0.08

    # верхний ряд 1-4
    for i in range(4):
        card(0.6 + i * (cw + gap), top, *steps[i])
        if i < 3:
            line(sl, 0.6 + i * (cw + gap) + cw + 0.06, top + ch / 2,
                 0.6 + i * (cw + gap) + cw + gap - 0.06, top + ch / 2)

    # вертикальная стрелка
    line(sl, 0.6 + 3 * (cw + gap) + cw / 2, top + ch + 0.06,
         0.6 + 3 * (cw + gap) + cw / 2, bottom - 0.06)

    # нижний ряд: 05, 06, 07 и результат — справа налево
    res_x = 0.6
    rect(sl, res_x, bottom, cw, ch, fill=DARK, line=None, r=0.14)
    rect(sl, res_x, bottom, cw, 0.055, fill="34D399", r=0.03)
    text(sl, res_x + 0.2, bottom + 0.19, cw - 0.4, 0.24, "РЕЗУЛЬТАТ", size=7.5, bold=True, color="7FE2C0", track=1.8)
    text(sl, res_x + 0.2, bottom + 0.5, cw - 0.4, 0.6, "Данные готовы\nк публикации", size=13, bold=True, color=WHITE, ls=1.15)
    text(sl, res_x + 0.2, bottom + 1.18, cw - 0.4, 0.5, "Карта и API с актуальным расписанием.", size=8.8, color="B9C8D6", ls=1.3)
    text(sl, res_x + 0.2, bottom + ch - 0.42, cw - 0.4, 0.26, "28 маршрутов · 197 остановок", size=7.5, bold=True, color="8FB3C7")

    for i, idx in enumerate([4, 5, 6]):
        x = 0.6 + (3 - i) * (cw + gap)
        card(x, bottom, *steps[idx])
        line(sl, x - 0.06, bottom + ch / 2, x - gap + 0.06, bottom + ch / 2)

    footer(sl, "Каждый шаг можно запускать отдельно и переиспользовать в других районах",
           "источник данных: PDF-реестры перевозчиков")


# ============================== SLIDE 5 =====================================
def s_stack():
    sl = new_slide()
    header(sl, "04 · ТЕХНОЛОГИИ", "Из чего собран конвейер",
           "Открытые и локальные инструменты: данные и модель не покидают инфраструктуру организации.")

    rows = [
        ("Извлечение", "Ollama + Qwen2.5-14B", "локальный разбор PDF в JSON, без облака", BLUE, "E8EFFD"),
        ("Хранение", "PostgreSQL + PostGIS", "маршруты, остановки, расписание, геометрия", GREEN, "E0F5F1"),
        ("Геокодирование", "Nominatim (OSM) · Яндекс.Геокодер", "адрес остановки → координаты", GREEN, "E0F5F1"),
        ("Отрисовка", "QGIS · OSRM / GraphHopper", "линии по дорогам: вручную или сервисом", ORANGE, "FDEEE2"),
        ("Расписание", "SQL-функция + pg_cron / Python", "время движения и период функционирования", ORANGE, "FDEEE2"),
        ("Публикация", "OpenLayers · REST / GeoJSON", "веб-карта и API для потребителей", VIOLET, "F1E9FE"),
    ]
    y = 2.0
    for name, tool, role, ac, bg in rows:
        rect(sl, 0.6, y, 12.13, 0.72, fill=WHITE, line=BORDER, r=0.1)
        rect(sl, 0.6, y + 0.12, 0.05, 0.48, fill=ac, r=0.025)
        text(sl, 0.88, y, 2.3, 0.72, name, size=11.5, bold=True, color=INK, anchor="m")
        text(sl, 3.2, y, 4.4, 0.72, tool, size=10.5, color=INK, anchor="m")
        text(sl, 7.75, y, 4.8, 0.72, role, size=9.5, color=MUTED, anchor="m")
        y += 0.82

    footer(sl, "Всё, кроме геокодера и карт, работает в локальном контуре",
           "лицензии: открытые, без платных подписок")


# ============================== SLIDE 6 =====================================
AR = {"cogis.png": 3.4, "atemiko.png": 4.422, "react_c.png": 1.125,
      "openlayers_c.png": 1.08, "postgres.png": 0.969}


def s_architecture():
    sl = new_slide()
    header(sl, "05 · АРХИТЕКТУРА", "Схема программного обеспечения",
           "Три слоя: клиент на React + OpenLayers, ГИС-сервер eLiteGIS и база PostgreSQL/PostGIS.")

    cw, gap, ch = 3.68, 0.55, 2.7
    top = 2.0
    xs = [0.6 + i * (cw + gap) for i in range(3)]
    tiers = ["КЛИЕНТ · БРАУЗЕР", "СЕРВЕР · ГИС-СЕРВИСЫ", "ХРАНИЛИЩЕ · БД"]
    accents = [BLUE, GREEN, VIOLET]

    for x, t in zip(xs, tiers):
        text(sl, x + 0.02, 1.72, cw, 0.24, t, size=8.5, bold=True, color=SOFT, track=1.6)

    cards = [
        ("CoGIS Portal", "Веб-клиент: карта, слои, карточки объектов",
         [("React", BLUE, "E8EFFD"), ("OpenLayers", BLUE, "E8EFFD")], "portal"),
        ("eLiteGIS Manager", "ГИС-сервер АТЕМИКО: публикация слоёв",
         [("REST API", GREEN, "E0F5F1"), ("WMS / WFS", GREEN, "E0F5F1")], "server"),
        ("PostgreSQL + PostGIS", "Маршруты, остановки, геометрия, расписание",
         [("SQL", VIOLET, "F1E9FE"), ("PostGIS", VIOLET, "F1E9FE")], "db"),
    ]

    for x, (name, sub, chips, kind), ac in zip(xs, cards, accents):
        rect(sl, x, top, cw, ch, fill=WHITE, line=BORDER, r=0.16)
        rect(sl, x, top, cw, 0.055, fill=ac, r=0.03)

        # полоса с логотипами
        rect(sl, x + 0.25, top + 0.22, cw - 0.5, 0.93, fill=WHITE, line="E9EFF7", r=0.12)
        cy = top + 0.22 + 0.93 / 2
        logo_dir = os.path.join(BASE, "assets", "logos")

        if kind == "portal":
            logos = [("cogis.png", 0.33), ("react_c.png", 0.36), ("openlayers_c.png", 0.36)]
            widths = [h * AR[n] for n, h in logos]
            total = sum(widths) + 0.3 * (len(logos) - 1)
            lx = x + 0.25 + (cw - 0.5 - total) / 2
            for (n, h), w in zip(logos, widths):
                image(sl, lx, cy - h / 2, w, h, os.path.join(logo_dir, n))
                lx += w + 0.3
        elif kind == "server":
            n, h = "atemiko.png", 0.3
            w = h * AR[n]
            image(sl, x + cw / 2 - w / 2, cy - h / 2, w, h, os.path.join(logo_dir, n))
        else:
            n, h = "postgres.png", 0.74
            w = h * AR[n]
            image(sl, x + cw / 2 - w / 2, cy - h / 2, w, h, os.path.join(logo_dir, n))

        text(sl, x + 0.25, top + 1.26, cw - 0.5, 0.32, name, size=14.5, bold=True, color=INK)
        text(sl, x + 0.25, top + 1.6, cw - 0.5, 0.46, sub, size=9.5, color=MUTED, ls=1.25)

        cx = x + 0.25
        for t, c1, bg in chips:
            wch = 0.3 + len(t) * 0.07
            chip(sl, cx, top + 2.2, wch, 0.28, t, c1, bg, size=7.5)
            cx += wch + 0.08

    # двусторонние стрелки между слоями
    for i in range(2):
        y = top + ch / 2 - 0.2
        line(sl, xs[i] + cw + 0.08, y, xs[i + 1] - 0.08, y, both=True)

    # принцип
    rect(sl, 0.6, 5.3, 12.13, 1.15, fill=DARK, line=None, r=0.14)
    text(sl, 0.95, 5.5, 2.0, 0.24, "ПРИНЦИП", size=8.5, bold=True, color="7FE2C0", track=1.6)
    text(sl, 0.95, 5.78, 11.4, 0.4,
         "Портал не обращается к базе напрямую: карта и данные приходят только через сервисы eLiteGIS",
         size=13, bold=True, color=WHITE)

    footer(sl, "Клиент — браузер, установка не нужна",
           "React · OpenLayers · eLiteGIS · PostgreSQL/PostGIS")


# ============================== SLIDE 7 =====================================
K, S, N, P, L = "7FE2C0", "DCE7F2", "FFB86B", "6F8499", "C6B4FF"

JSON_LINES = [
    [("{", P)],
    [("  ", P), ('"routes"', K), (": [{", P)],
    [("    ", P), ('"number"', K), (": ", P), ('"1044"', S), (",", P)],
    [("    ", P), ('"organization"', K), (": ", P), ('"Могилевское райпо"', S), (",", P)],
    [("    ", P), ('"schedule"', K), (": {", P)],
    [("      ", P), ('"mon"', K), (": ", P), ('"11:00–15:15"', S), (",", P)],
    [("      ", P), ('"wed"', K), (": ", P), ('"11:00–15:15"', S), (",", P)],
    [("      ", P), ('"sat"', K), (": ", P), ('"10:00–14:00"', S), (",", P)],
    [("      ", P), ('"sun"', K), (": ", P), ("null", L)],
    [("    ", P), ("},", P)],
    [("    ", P), ('"geometry"', K), (": ", P), ('"LINESTRING (30.24 53.12, …)"', S), (",", P)],
    [("    ", P), ('"stops"', K), (": [{", P)],
    [("      ", P), ('"address"', K), (": ", P), ('"Быховский р-н, д. Дружба, ул. 29-й, 18"', S), (",", P)],
    [("      ", P), ('"location"', K), (": [", P), ("30.24", N), (", ", P), ("53.12", N), ("],", P)],
    [("      ", P), ('"schedule"', K), (": { ", P), ('"mon"', K), (": ", P), ('"11:45–12:00"', S), (" },", P)],
    [("      ", P), ('"route"', K), (": ", P), ('"1044"', S)],
    [("    ", P), ("}]", P)],
    [("  ", P), ("}]", P)],
    [("}", P)],
]


def s_format():
    sl = new_slide()
    header(sl, "06 · ФОРМАТ ДАННЫХ", "В каком виде отдаём данные",
           "Один набор данных — три канала доступа. В ответе маршруты и остановки: номер, организация, расписание по дням недели, геометрия.")

    protocols = [
        ("REST API", "JSON по HTTPS — для своих приложений и внешних интеграций",
         "GET /api/routes", BLUE, "E8EFFD"),
        ("ArcGIS REST", "MapServer и FeatureServer: слои, объекты, фильтры по атрибутам",
         "/rest/services/…/MapServer", GREEN, "E0F5F1"),
        ("OGC", "Картографические стандарты: картинка, объекты, тайлы",
         "WMS · WFS · WMTS", ORANGE, "FDEEE2"),
    ]
    x, w, h = 0.6, 4.35, 1.45
    y = 1.95
    for name, desc, tag, ac, bg in protocols:
        rect(sl, x, y, w, h, fill=WHITE, line=BORDER, r=0.14)
        rect(sl, x, y, w, 0.055, fill=ac, r=0.03)
        text(sl, x + 0.22, y + 0.16, w - 0.44, 0.3, name, size=12.5, bold=True, color=INK)
        text(sl, x + 0.22, y + 0.46, w - 0.44, 0.5, desc, size=8.8, color=MUTED, ls=1.3)
        chip(sl, x + 0.22, y + 1.02, 0.3 + len(tag) * 0.066, 0.27, tag, ac, bg, size=7.2)
        y += 1.6

    # правая панель: структура ответа
    px, py, pw, ph = 5.25, 1.95, 7.48, 4.65
    rect(sl, px, py, pw, ph, fill=DARK, line=None, r=0.16)
    text(sl, px + 0.3, py + 0.2, 5.0, 0.24, "СТРУКТУРА ОТВЕТА · JSON", size=8.5, bold=True, color="7FE2C0", track=1.6)
    text(sl, px + 6.2, py + 0.2, 0.98, 0.24, "200 OK", size=8, color="4E6579", align="r")
    code(sl, px + 0.3, py + 0.62, pw - 0.6, ph - 1.1, JSON_LINES, size=9.4)
    text(sl, px + 0.3, py + ph - 0.42, pw - 0.6, 0.26,
         "Те же поля — в атрибутах слоя ArcGIS REST и в свойствах объектов WFS",
         size=8.5, color="7E93A6")

    footer(sl, "Одна структура ответа — независимо от канала",
           "маршруты · остановки · расписание · геометрия")


# ============================== SLIDE 8 =====================================
def s_schedule():
    sl = new_slide()
    header(sl, "07 · РАСЧЁТ", "Как считается расписание",
           "Из времени на остановках собирается расписание движения на весь период работы маршрута.")

    blocks = [
        ("Время на остановке", "Прибытие и отправление из реестра: 11:00 → 11:10", "01", BLUE, "E8EFFD"),
        ("Время движения", "Расстояние по дорогам и скорость на участке", "02", GREEN, "E0F5F1"),
        ("Период работы", "Сезон и дни недели: с 1 мая по 30 сентября", "03", ORANGE, "FDEEE2"),
        ("Расписание рейса", "Окна стоянок на каждую дату периода", "04", VIOLET, "F1E9FE"),
    ]
    cw, gap = 2.72, 0.35
    x = 0.6
    for t1, t2, num, ac, bg in blocks:
        rect(sl, x, 2.05, cw, 1.75, fill=WHITE, line=BORDER, r=0.14)
        rect(sl, x, 2.05, cw, 0.055, fill=ac, r=0.03)
        text(sl, x + 0.22, 2.24, 0.5, 0.24, num, size=9.5, bold=True, color=ac)
        text(sl, x + 0.22, 2.52, cw - 0.44, 0.3, t1, size=12, bold=True, color=INK)
        text(sl, x + 0.22, 2.86, cw - 0.44, 0.85, t2, size=9, color=MUTED, ls=1.3)
        if x + cw + gap < 12.7:
            line(sl, x + cw + 0.05, 2.86, x + cw + gap - 0.05, 2.86)
        x += cw + gap

    # пример таймлайна
    rect(sl, 0.6, 4.0, 12.13, 1.55, fill=WHITE, line=BORDER, r=0.14)
    text(sl, 0.9, 4.2, 2.0, 0.24, "ПРИМЕР РЕЙСА", size=8.5, bold=True, color=SOFT, track=1.6)

    tl = [("11:00", "прибытие на остановку"), ("11:10", "отправление"), ("+12 мин", "время в пути"),
          ("11:22", "прибытие на следующую")]
    x = 0.9
    for i, (t1, t2) in enumerate(tl):
        text(sl, x, 4.52, 1.9, 0.36, t1, size=17, bold=True,
             color=(GREEN if i in (0, 1, 3) else ORANGE))
        text(sl, x, 4.92, 1.95, 0.26, t2, size=8.5, color=MUTED)
        if i < 3:
            line(sl, x + 1.95, 4.68, x + 2.55, 4.68, color="C9D4E2", w=1.5)
        x += 2.62

    # где живёт логика
    rect(sl, 0.6, 5.85, 6.0, 0.85, fill="F1F5F9", line=BORDER, r=0.12)
    text(sl, 0.85, 5.98, 2.4, 0.26, "ФУНКЦИЯ В БД", size=8.5, bold=True, color=TEAL, track=1.4)
    text(sl, 0.85, 6.24, 5.5, 0.3, "SQL-функция считает окна и хранит расписание рядом с маршрутом", size=9.5, color=MUTED)
    rect(sl, 6.73, 5.85, 6.0, 0.85, fill="F1F5F9", line=BORDER, r=0.12)
    text(sl, 6.98, 5.98, 3.4, 0.26, "ИЛИ ВНЕШНИЙ ПЛАНИРОВЩИК", size=8.5, bold=True, color=ORANGE, track=1.4)
    text(sl, 6.98, 6.24, 5.5, 0.3, "pg_cron или Python пересобирает окна по регламенту", size=9.5, color=MUTED)

    footer(sl, "Период функционирования задаётся на маршрут: сезон, дни недели, исключения",
           "расписание пересобирается автоматически")


# ============================== SLIDE 7 =====================================
def s_result():
    sl = new_slide()
    header(sl, "08 · РЕЗУЛЬТАТ", "Что получается на выходе",
           "Один слой данных, из которого собираются карта, API и расписание — без ручной сборки каждого выпуска.")

    # показатели
    stats = [("28", "маршрутов автомагазинов"), ("197", "остановок с адресами"), ("1", "API для карты и приложений")]
    x = 0.6
    for num, cap in stats:
        rect(sl, x, 1.95, 3.87, 1.1, fill=WHITE, line=BORDER, r=0.14)
        text(sl, x + 0.3, 2.08, 2.0, 0.46, num, size=24, bold=True, color=TEAL)
        text(sl, x + 0.3, 2.56, 3.3, 0.28, cap, size=9.5, color=MUTED, ls=1.2)
        x += 4.13

    cards = [
        ("Карта", "Маршруты, окрашенные по перевозчику, остановки со статусом «автолавка на остановке».", VIOLET, "F1E9FE"),
        ("API", "REST и GeoJSON: маршруты, остановки и расписание для внешних сервисов и приложений.", GREEN, "E0F5F1"),
        ("Расписание", "Окна стоянок по дням недели и ближайшее прибытие в минутах для каждой остановки.", ORANGE, "FDEEE2"),
    ]
    x = 0.6
    for (t1, t2, ac, bg), tag in zip(cards, ["openlayers", "REST / GeoJSON", "jsonb"]):
        rect(sl, x, 3.3, 3.87, 2.2, fill=WHITE, line=BORDER, r=0.16)
        rect(sl, x, 3.3, 3.87, 0.055, fill=ac, r=0.03)
        text(sl, x + 0.3, 3.56, 3.27, 0.35, t1, size=16, bold=True, color=INK)
        text(sl, x + 0.3, 4.04, 3.27, 1.2, t2, size=10.5, color=MUTED, ls=1.4)
        chip(sl, x + 0.3, 4.92, 0.2 + len(tag) * 0.075, 0.28, tag, ac, bg, size=7.5)
        x += 4.13

    line(sl, 0.6, 5.85, 12.73, 5.85, color="DDE5EE", w=1.0, arrow=False)
    text(sl, 0.6, 5.98, 8.4, 0.3, "Обновление — по мере поступления новых реестров", size=10.5, bold=True, color=INK)
    text(sl, 0.6, 6.26, 9.4, 0.3, "Чем свежее исходные документы, тем точнее статус «на остановке» и ближайшее прибытие.",
         size=9.5, color=MUTED)
    rect(sl, 10.83, 6.0, 1.9, 0.48, fill=TEAL, line=None, r=0.1)
    text(sl, 10.83, 6.0, 1.9, 0.48, "готово к публикации", size=8.5, bold=True, color=WHITE, align="c", anchor="m")

    footer(sl, "Пилот: Быховский район", "данные: сайт Быховского райисполкома")


# ============================== SLIDE 8 =====================================
def s_next():
    sl = new_slide()
    header(sl, "09 · ДАЛЬШЕ", "План развития",
           "Пилот проверяет конвейер на одном районе — дальше его можно тиражировать.")

    steps = [
        ("01", "Пилот", "Быховский район: проверить качество извлечения данных и геокодирования адресов.", BLUE, "E8EFFD"),
        ("02", "Контроль качества", "Ручная сверка спорных адресов и расписаний, метрики точности по каждому шагу.", GREEN, "E0F5F1"),
        ("03", "Автообновление", "Регламент загрузки новых PDF и мониторинг: что изменилось после обновления реестра.", ORANGE, "FDEEE2"),
        ("04", "Масштабирование", "Другие районы и перевозчики подключаются к тому же конвейеру без переделки.", VIOLET, "F1E9FE"),
    ]
    x = 0.6
    for i, (num, t1, t2, ac, bg) in enumerate(steps):
        x = 0.6 + i * 3.13
        rect(sl, x, 2.1, 2.75, 2.55, fill=WHITE, line=BORDER, r=0.16)
        rect(sl, x + 0.25, 2.33, 0.62, 0.62, fill=bg, line=None, r=0.5)
        text(sl, x + 0.25, 2.33, 0.62, 0.62, num, size=11, bold=True, color=ac, align="c", anchor="m")
        text(sl, x + 0.25, 3.09, 2.3, 0.35, t1, size=13.5, bold=True, color=INK)
        text(sl, x + 0.25, 3.49, 2.3, 1.0, t2, size=9.5, color=MUTED, ls=1.35)
        if i < 3:
            line(sl, x + 2.75 + 0.04, 3.35, x + 3.13 - 0.04, 3.35)

    rect(sl, 0.6, 5.4, 12.13, 1.4, fill=DARK, line=None, r=0.14)
    text(sl, 0.95, 5.55, 7.2, 0.55, "Спасибо — готовы обсудить масштабирование",
         size=17, bold=True, color=WHITE)
    text(sl, 0.95, 6.12, 7.4, 0.3, "Покажем живой прототип карты и результат разбора реального PDF.",
         size=10, color="B9C8D6")
    text(sl, 9.2, 5.55, 3.2, 0.26, "КОНТАКТЫ", size=8.5, bold=True, color="7FE2C0", track=1.6, align="r")
    text(sl, 9.2, 5.85, 3.2, 0.5, "имя · почта · телефон", size=9.5, color="8FB3C7", align="r")


# ============================== RENDERERS ===================================
def rgb(h):
    return RGBColor.from_string(h)


def build_pptx(path):
    prs = Presentation()
    prs.slide_width = Inches(W)
    prs.slide_height = Inches(H)
    blank = prs.slide_layouts[6]

    for elements in slides:
        slide = prs.slides.add_slide(blank)
        slide.background.fill.solid()
        slide.background.fill.fore_color.rgb = rgb(BG)

        for e in elements:
            if e["k"] == "rect":
                shp = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE,
                                             Inches(e["x"]), Inches(e["y"]),
                                             Inches(e["w"]), Inches(e["h"]))
                r = e.get("r", 0.12)
                if r is not None:
                    shp.adjustments[0] = min(0.5, r / max(0.01, min(e["w"], e["h"])))
                shp.fill.solid()
                shp.fill.fore_color.rgb = rgb(e["fill"])
                if e.get("line"):
                    shp.line.color.rgb = rgb(e["line"])
                    shp.line.width = Pt(e.get("lw", 1.0))
                else:
                    shp.line.fill.background()
                shp.shadow.inherit = False
                shp.text_frame.word_wrap = True

            elif e["k"] == "img":
                slide.shapes.add_picture(e["path"], Inches(e["x"]), Inches(e["y"]),
                                         Inches(e["w"]), Inches(e["h"]))

            elif e["k"] == "line":
                cn = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT,
                                                Inches(e["x1"]), Inches(e["y1"]),
                                                Inches(e["x2"]), Inches(e["y2"]))
                cn.line.color.rgb = rgb(e["color"])
                cn.line.width = Pt(e["w"])
                if e.get("arrow"):
                    ln = cn.line._get_or_add_ln()
                    tail = etree.SubElement(ln, qn("a:tailEnd"))
                    tail.set("type", "triangle")
                    tail.set("w", "med")
                    tail.set("len", "med")
                    if e.get("both"):
                        head = etree.SubElement(ln, qn("a:headEnd"))
                        head.set("type", "triangle")
                        head.set("w", "med")
                        head.set("len", "med")

            elif e["k"] == "text":
                tb = slide.shapes.add_textbox(Inches(e["x"]), Inches(e["y"]),
                                             Inches(e["w"]), Inches(e["h"]))
                tf = tb.text_frame
                tf.word_wrap = True
                tf.auto_size = MSO_AUTO_SIZE.NONE
                tf.margin_left = 0
                tf.margin_right = 0
                tf.margin_top = 0
                tf.margin_bottom = 0
                tf.vertical_anchor = ANCHOR[e.get("anchor", "t")]

                for i, para in enumerate(e["paras"]):
                    p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
                    p.alignment = ALIGN[e.get("align", "l")]
                    p.line_spacing = e.get("ls", 1.15)
                    p.space_before = Pt(0)
                    p.space_after = Pt(0)
                    for run in para:
                        r = p.add_run()
                        r.text = run["t"]
                        f = r.font
                        f.name = FONT
                        f.size = Pt(run["s"])
                        f.bold = run.get("b", False)
                        f.color.rgb = rgb(run.get("c", INK))
                        if e.get("track"):
                            r.font._rPr.set("spc", str(int(e["track"] * 100)))

            elif e["k"] == "code":
                tb = slide.shapes.add_textbox(Inches(e["x"]), Inches(e["y"]),
                                             Inches(e["w"]), Inches(e["h"]))
                tf = tb.text_frame
                tf.word_wrap = False
                tf.auto_size = MSO_AUTO_SIZE.NONE
                tf.margin_left = 0
                tf.margin_right = 0
                tf.margin_top = 0
                tf.margin_bottom = 0
                for i, ln in enumerate(e["lines"]):
                    p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
                    p.line_spacing = 1.32
                    p.space_before = Pt(0)
                    p.space_after = Pt(0)
                    for t, c in ln:
                        r = p.add_run()
                        r.text = t
                        f = r.font
                        f.name = "Consolas"
                        f.size = Pt(e["size"])
                        f.color.rgb = rgb(c)

    prs.save(path)
    return prs


def esc(s):
    return (s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))


def build_html(path):
    px = 96.0
    out = ["""<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{background:#dfe4ea;font-family:'Segoe UI',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
    .slide{position:relative;overflow:hidden;margin:0 auto 28px;box-shadow:0 10px 30px rgba(0,0,0,.18)}
    .t{position:absolute;display:flex;flex-direction:column}
    .t p{margin:0}
    </style></head><body>"""]

    for elements in slides:
        out.append(f'<div class="slide" style="width:{W*px:.0f}px;height:{H*px:.0f}px;background:#{BG}">')
        for e in elements:
            if e["k"] == "rect":
                rad = e.get("r", 0.12) * px
                bd = f'1px solid #{e["line"]}' if e.get("line") else "none"
                out.append(
                    f'<div style="position:absolute;left:{e["x"]*px:.1f}px;top:{e["y"]*px:.1f}px;'
                    f'width:{e["w"]*px:.1f}px;height:{e["h"]*px:.1f}px;background:#{e["fill"]};'
                    f'border:{bd};border-radius:{min(rad, e["h"]*px/2):.1f}px"></div>')
            elif e["k"] == "img":
                out.append(
                    f'<img src="{os.path.relpath(e["path"], os.path.dirname(path))}" style="position:absolute;'
                    f'left:{e["x"]*px:.1f}px;top:{e["y"]*px:.1f}px;width:{e["w"]*px:.1f}px;'
                    f'height:{e["h"]*px:.1f}px;object-fit:contain;background:#fff">')
            elif e["k"] == "line":
                x1, y1, x2, y2 = e["x1"] * px, e["y1"] * px, e["x2"] * px, e["y2"] * px
                import math
                L = math.hypot(x2 - x1, y2 - y1)
                ang = math.degrees(math.atan2(y2 - y1, x2 - x1))
                arrow = ""
                if e.get("arrow"):
                    arrow = ('<div style="position:absolute;right:-1px;top:50%;transform:translateY(-50%);'
                             'width:0;height:0;border-left:7px solid #' + e["color"] +
                             ';border-top:4px solid transparent;border-bottom:4px solid transparent"></div>')
                    if e.get("both"):
                        arrow += ('<div style="position:absolute;left:-1px;top:50%;transform:translateY(-50%);'
                                  'width:0;height:0;border-right:7px solid #' + e["color"] +
                                  ';border-top:4px solid transparent;border-bottom:4px solid transparent"></div>')
                out.append(
                    f'<div style="position:absolute;left:{x1:.1f}px;top:{y1 - e["w"]*1.33/2:.1f}px;'
                    f'width:{L:.1f}px;height:{e["w"]*1.33:.1f}px;transform:rotate({ang:.2f}deg);'
                    f'transform-origin:0 50%;background:#{e["color"]}">{arrow}</div>')
            elif e["k"] == "code":
                rows = []
                for ln in e["lines"]:
                    spans = "".join(
                        f'<span style="color:#{c}">{esc(t)}</span>' for t, c in ln)
                    rows.append(f"<div>{spans}</div>")
                out.append(
                    f'<div style="position:absolute;left:{e["x"]*px:.1f}px;top:{e["y"]*px:.1f}px;'
                    f'width:{e["w"]*px:.1f}px;height:{e["h"]*px:.1f}px;'
                    f'font-family:Consolas,ui-monospace,monospace;font-size:{e["size"]*4/3:.2f}px;'
                    f'line-height:1.32;white-space:pre">{"".join(rows)}</div>')

            elif e["k"] == "text":
                just = {"t": "flex-start", "m": "center", "b": "flex-end"}[e.get("anchor", "t")]
                al = {"l": "left", "c": "center", "r": "right"}[e.get("align", "l")]
                ls = e.get("ls", 1.15)
                tr = f'letter-spacing:{e["track"]:.2f}pt;' if e.get("track") else ""
                paras = []
                for i, para in enumerate(e["paras"]):
                    mt = f'margin-top:{e.get("sa", 0):.1f}pt;' if i > 0 else ""
                    runs = "".join(
                        f'<span style="font-size:{r["s"]:.1f}pt;font-weight:{700 if r.get("b") else 400};'
                        f'color:#{r.get("c", INK)}">{esc(r["t"])}</span>'
                        for r in para)
                    paras.append(f'<p style="{mt}">{runs}</p>')
                out.append(
                    f'<div class="t" style="left:{e["x"]*px:.1f}px;top:{e["y"]*px:.1f}px;'
                    f'width:{e["w"]*px:.1f}px;height:{e["h"]*px:.1f}px;justify-content:{just};'
                    f'text-align:{al};line-height:{ls};{tr}">{"".join(paras)}</div>')
        out.append("</div>")

    out.append("</body></html>")
    open(path, "w", encoding="utf-8").write("\n".join(out))


s_title()
s_problem()
s_data()
s_pipeline()
s_stack()
s_architecture()
s_format()
s_schedule()
s_result()
s_next()

out_pptx = os.path.join(BASE, "deck-editable.pptx")
out_html = os.path.join(BASE, "_preview.html")
build_html(out_html)

tmp_pptx = os.path.join(BASE, "_build.pptx")
prs = build_pptx(tmp_pptx)
prs.core_properties.title = "Автомагазины: от PDF-реестров до карты маршрутов"
prs.core_properties.subject = "Пилотный проект, Быховский район"
prs.core_properties.comments = "Редактируемая презентация: тексты, карточки и схема собраны нативными фигурами."
prs.save(tmp_pptx)

try:
    os.replace(tmp_pptx, out_pptx)
    print("slides:", len(slides), "->", out_pptx)
except PermissionError:
    fallback = os.path.join(BASE, "deck-editable-new.pptx")
    try:
        os.replace(tmp_pptx, fallback)
        print("LOCKED:", out_pptx, "-> saved as", fallback)
    except PermissionError:
        print("LOCKED: cannot replace, build kept at", tmp_pptx)
