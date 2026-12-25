[← Jade documentation](../../README.md#documentation)

# Seasonal themes

Built in: 🎭 Carnival, 🐰 Easter, 💘 Valentine's Day, 🎃 Halloween and 🎄 Christmas, each in light and dark. While the theme is `'system'` (Automatic) and today is inside a seasonal theme's `dateRange`, it replaces the base theme, in the variant matching the mode. Seasonal themes can also be picked directly, any day.

Add your own with `seasonal: true` and a `dateRange`. The range is inclusive and wraps across the new year when `end` comes before `start`. Each bound is a fixed `MM-DD` date or, for movable holidays, a number of days relative to Easter Sunday (`easter`, `easter-47`, `easter+1`):

```typescript
color: {
  themes: {
    blackFriday: {
      seasonal: true,
      dateRange: { start: '11-24', end: '11-30' },
      dark: { primary: '#FFD400', background: '#000000' },
      light: { primary: '#111111', background: '#FFF8D6' },
    },
    corpusChristi: {
      seasonal: true,
      dateRange: { start: 'easter+60', end: 'easter+60' }, // a single day, every year
      light: { primary: '#B8860B', background: '#FFFBEF' },
      dark: { primary: '#F2C94C', background: '#17130A' },
    },
  },
}
```

A seasonal theme with a single variant only takes over automatically when the mode matches it.

To turn seasonal themes off, set `color.seasonal: false`. All of them, built-in and custom, are removed: they get no CSS, aren't listed in pickers and never take over by date. "Automatic" then always means the base theme, so it's left out of the theme list too.

The built-in Carnival theme uses `easter-65` to `easter-46`: 20 days, from the pre-Carnival weeks up to Ash Wednesday. Easter uses `easter-7` to `easter+1`: from Palm Sunday to Easter Monday. Halloween uses `10-01` to `10-31` and Christmas `12-01` to `12-26`. Valentine's Day (`valentines`) uses `02-07` to `02-14`, and `06-01` to `06-12`, the date in Brazil, for who sees the site in Brazilian Portuguese (see [dates by language](#dates-by-language)). When two seasons overlap, the shorter one wins, so it takes over from Carnival for its week.

<a id="dates-by-language"></a>**Dates by language.** A holiday that isn't on the same day everywhere can set `localeDateRanges`, next to `dateRange`: the keys are locales (`'pt-BR'`) or languages (`'pt'`), and `dateRange` serves everyone else. The language is the one the site is shown in (`translation.locale`, the language cookie, the URL prefix or the browser, as for the theme names), so it also follows [`locale.set()`](use-jade.md):

```ts
valentines: {
  dateRange: { start: '02-07', end: '02-14' },
  localeDateRanges: {
    'pt-BR': { start: '06-01', end: '06-12' },
    'es-CO': { start: '09-12', end: '09-19' },
  },
}
```

Only languages the theme names are translated to are told apart: any other is shown as the closest one, or the default. Setting just `dateRange` on a built-in theme replaces its dates in every language.
