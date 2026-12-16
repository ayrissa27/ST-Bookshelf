# Готовый набор декора / Decor pack

Положи сюда PNG или WebP с прозрачным фоном и перечисли их в `pack.json`. Предметы появятся в окне «Декор» по категориям.
Put PNG or WebP files with a transparent background here and list them in `pack.json`.

```json
{
    "items": [
        { "id": "candle-jar", "name": "Свеча в банке", "name_en": "Jar candle", "category": "candles", "file": "candle-jar.png", "height": 70, "glow": "#ffb347" },
        { "id": "athena", "name": "Афина", "category": "figures", "file": "athena.png", "height": 148 },
        { "id": "bonsai", "name": "Бонсай", "category": "plants", "file": "bonsai.png", "height": 120 },
        { "id": "mobile", "name": "Подвеска", "category": "hanging", "file": "mobile.png", "height": 110, "hang": true }
    ]
}
```

- `category`: `candles`, `figures`, `plants`, `hanging` или `other`
- `height`: высота на полке в пикселях, не больше 150
- `glow`: цвет свечения (необязательно), `hang`: предмет висит сверху (необязательно)
- `id` должен быть уникальным и не меняться, иначе предмет пропадёт с полки
