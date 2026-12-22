# Вступ до TypeScript: конспект лекції

**Тривалість:** 90 хвилин
**Для кого:** студенти, які знають базовий JavaScript (змінні, функції, об'єкти, масиви, модулі)
**Версії:** TypeScript 7.1, Node.js 22.18 або новіший

**Після лекції ви зможете:**

- пояснити, що робить компілятор TypeScript і що залишається від типів під час виконання;
- типізувати примітиви, об'єкти, масиви, кортежі та функції;
- безпечно працювати зі значеннями, які можуть мати кілька типів;
- налаштувати `tsconfig.json` і запустити код у Node.js та в браузері.

## План заняття

| Час | Розділ | Хвилин |
|---|---|---|
| 0:00 | [0. Підготовка проєкту](#0-підготовка-проєкту) | 5 |
| 0:05 | [1. Екосистема та філософія TypeScript](#1-екосистема-та-філософія-typescript) | 12 |
| 0:17 | [2. Примітивні типи](#2-примітивні-типи) | 14 |
| 0:31 | [3. Об'єкти, масиви та кортежі](#3-обєкти-масиви-та-кортежі) | 16 |
| 0:47 | [4. Функції, void і never](#4-функції-void-і-never) | 11 |
| 0:58 | [5. Об'єднання, літерали та звуження типів](#5-обєднання-літерали-та-звуження-типів) | 17 |
| 1:15 | [6. Конфігурація tsconfig.json](#6-конфігурація-tsconfigjson) | 11 |
| 1:26 | [7. Підсумок і домашнє завдання](#7-підсумок-і-домашнє-завдання) | 4 |

> **Для викладача.** Програма щільна, тому Node.js і залежності краще встановити до заняття. Якщо бракує часу, залиште на самостійне опрацювання підрозділи з позначкою ➕.

### Як читати приклади

- `// → текст`: що виведе `console.log`. Об'єкти й масиви показано так, як їх друкує Node.js; у консолі браузера вигляд трохи інший.
- `// ❌ код; // TS2322`: рядок із помилкою типів. Він закоментований, щоб файл компілювався. **Приберіть `// ❌`** і подивіться, що скаже компілятор.

---

## 0. Підготовка проєкту

### Крок 1. Створюємо проєкт

```bash
mkdir ts-intro
cd ts-intro
npm init -y
npm pkg set type=module
npm install -D typescript tsx http-server
```

| Пакет | Навіщо |
|---|---|
| `typescript` | компілятор `tsc`: перевіряє типи та створює `.js` |
| `tsx` | швидко запускає `.ts` у Node.js, але **не перевіряє типи** |
| `http-server` | локальний сервер, щоб відкрити приклади в браузері |

### Крок 2. Створюємо `tsconfig.json`

```jsonc
// tsconfig.json
{
  "compilerOptions": {
    "target": "es2023",
    "module": "nodenext",
    "lib": ["es2023", "dom"],
    "rootDir": "./src",
    "outDir": "./dist",
    "strict": true,
    "sourceMap": true,
    "declaration": true,
    "skipLibCheck": true,
    "paths": {
      "@lib/*": ["./src/lib/*"]
    }
  },
  "include": ["src"]
}
```

Кожну опцію розберемо в розділі 6.

### Крок 3. Створюємо `index.html` для браузера

```html
<!doctype html>
<!-- index.html -->
<html lang="uk">
  <head>
    <meta charset="utf-8" />
    <title>TypeScript: приклади</title>
    <script type="importmap">
      { "imports": { "@lib/": "./dist/lib/" } }
    </script>
  </head>
  <body>
    <h1>Приклади з лекції</h1>
    <p>Відкрийте консоль (F12 → Console) і оберіть приклад:</p>
    <ul id="list"></ul>
    <script type="module">
      const files = [
        "js/01-pitfalls.js",
        "dist/01-erasure.js",
        "dist/02-primitives.js",
        "dist/02-any-unknown.js",
        "dist/03-objects.js",
        "dist/03-arrays-tuples.js",
        "dist/03-destructuring.js",
        "dist/04-functions.js",
        "dist/04-never.js",
        "dist/05-narrowing.js",
        "dist/05-enums.js",
        "dist/05-discriminated.js",
        "dist/05-type-vs-interface.js",
        "dist/06-modules.js",
        "dist/06-strict.js",
        "dist/06-alias.js",
      ];

      document.querySelector("#list").innerHTML = files
        .map((file) => `<li><a href="?f=${file}">${file}</a></li>`)
        .join("");

      const selected = new URLSearchParams(location.search).get("f");
      if (files.includes(selected)) {
        await import(`./${selected}`);
      }
    </script>
  </body>
</html>
```

### Крок 4. Як запускати приклади

Кожен файл із прикладом починається з коментаря з його шляхом, наприклад `// src/02-primitives.ts`. Створіть файл за цим шляхом і скопіюйте код.

| Де | Команди |
|---|---|
| **Node.js, швидко** | `npx tsx src/02-primitives.ts` |
| **Node.js, через компіляцію** | `npx tsc`, потім `node dist/02-primitives.js` |
| **Браузер** | `npx tsc`, потім `npx http-server -c-1` і відкрити <http://localhost:8080> |
| **Лише перевірка типів** | `npx tsc --noEmit` |

Після зміни `.ts` знову виконайте `npx tsc` та оновіть сторінку. Щоб не робити цього вручну, запустіть `npx tsc --watch` в окремому терміналі.

> **Чому не можна просто двічі клацнути `index.html`?** Браузер блокує ES-модулі, відкриті через `file://`. Потрібен локальний сервер.
>
> **Запасний варіант без встановлення:** [TypeScript Playground](https://www.typescriptlang.org/play). Для прикладів з одного файлу його достатньо.

---

## 1. Екосистема та філософія TypeScript

⏱ 12 хвилин

### 1.1. Динамічна та статична типізація

У JavaScript тип належить **значенню** і стає відомим під час виконання. Тому помилку часто помічає вже користувач.

```js
// js/01-pitfalls.js
const order = { price: "100", qty: 2 };

console.log(order.price + order.qty); // → 1002
console.log(order.prise); // → undefined

try {
  order.getTotal();
} catch (error) {
  console.log(error.name); // → TypeError
}
```

Запуск: `node js/01-pitfalls.js` або перший пункт на сторінці в браузері.

Три різні помилки, і лише одна з них зупинила б програму. Дві інші тихо дають неправильний результат. Що зробить TypeScript:

- одрук `prise` і відсутній метод `getTotal` він покаже одразу, ще до запуску;
- рядок `"100"` замість числа він помітить, якщо описати тип: `price: number`. Сам вираз `"100" + 2` для нього коректний, бо склеювання рядка з числом дозволене.

| | Динамічна типізація (JS) | Статична типізація (TS) |
|---|---|---|
| Коли видно помилку | під час виконання | в редакторі та під час компіляції |
| Старт | швидкий, без налаштувань | потрібні компілятор і конфігурація |
| Рефакторинг | доводиться покладатися на тести й пошук | компілятор показує всі місця, які зламалися |
| Підказки в редакторі | часткові | точні |
| Ціна | помилки в production | час на опис типів |

### 1.2. TypeScript як надмножина JavaScript

- **Синтаксис JavaScript є синтаксисом TypeScript.** TS лише додає до нього типи. При цьому перевірка типів може знайти помилки в коді, який у JS «якось працює».
- **Типи не впливають на швидкість програми.** Їх немає у фінальному коді, тож вони нічого не коштують під час виконання.
- **Поведінка JavaScript не змінюється.** `"5" * 2` дасть `10` і в JS, і в TS. Але TS повідомить про помилку.

> Виняток: кілька старих конструкцій, як-от `enum`, усе ж генерують JavaScript-код. До них повернемося в розділі 5.

### 1.3. Як працює компілятор

```text
файл .ts
   │
   ▼
1. Парсинг          текст перетворюється на AST (дерево синтаксису)
   │
   ▼
2. Перевірка типів  компілятор обходить AST і шукає невідповідності
   │
   ▼
3. Генерація коду   типи стираються (type erasure)
   │
   ▼
файли .js, .d.ts, .js.map
```

**AST** (Abstract Syntax Tree) описує код як дерево. Наприклад, `let age: number = 30` стає вузлом «оголошення змінної» з трьома гілками: ім'я `age`, тип `number`, значення `30`. На етапі генерації гілка з типом просто не потрапляє в результат.

**Перевірка типів і генерація коду незалежні.** Типово `tsc` створить `.js`, навіть якщо знайшов помилки типів. Змінити це можна опцією `noEmitOnError`.

### 1.4. Стирання типів (type erasure)

```ts
// src/01-erasure.ts
interface User {
  name: string;
  age: number;
}

function greet(user: User): string {
  return `Привіт, ${user.name}!`;
}

console.log(greet({ name: "Оля", age: 20 })); // → Привіт, Оля!

// Типів під час виконання немає, тому неправдиві дані ніхто не перевірить:
const fromServer = JSON.parse('{"name":"Іван","age":"двадцять"}') as User;
console.log(typeof fromServer.age); // → string
```

Після `npx tsc` файл `dist/01-erasure.js` міститиме:

```text
function greet(user) {
    return `Привіт, ${user.name}!`;
}
```

`interface User` і всі анотації зникли. Звідси два важливі висновки:

1. Перевірити `if (user instanceof User)` не можна: `User` не існує під час виконання.
2. **TypeScript не перевіряє зовнішні дані** (відповідь сервера, форму, файл). Конструкція `as User` є обіцянкою компілятору, а не перевіркою.

### 1.5. Інструменти

| Інструмент | Перевіряє типи? | Коли використовувати |
|---|---|---|
| `npx tsc` | так | збірка проєкту |
| `npx tsc --noEmit` | так | перевірка в CI або перед комітом |
| `npx tsx file.ts` | **ні** | швидкий запуск під час розробки |
| `node file.ts` | **ні** | прості скрипти, Node.js 22.18+ |
| `ts-node` | так | лише старі проєкти |

- **Встановлюйте TypeScript локально** (`npm install -D typescript`), а не глобально. Тоді версія зафіксована в `package.json` і однакова в усієї команди. `npx tsc` запускає саме локальну версію.
- **`node file.ts`** просто викидає типи з файлу. Конструкції, які потребують генерації коду (зокрема `enum`), він не підтримує.
- **`ts-node`** часто трапляється в старих статтях, але з TypeScript 7 він не запускається. Беріть `tsx`.

**❓ Перевірте себе.** `npx tsx app.ts` відпрацював без помилок. Чи означає це, що типи в порядку?

<details>
<summary>Відповідь</summary>

Ні. `tsx` лише стирає типи й запускає код. Для перевірки потрібен `npx tsc --noEmit`.

</details>

---

## 2. Примітивні типи

⏱ 14 хвилин

### 2.1. Анотації та основні примітиви

Синтаксис анотації: `ім'я: Тип`.

```ts
// src/02-primitives.ts

// 1. Явні анотації
let age: number = 30;
let city: string = "Київ";
let isStudent: boolean = true;
let population: bigint = 9_007_199_254_740_993n;
let id: symbol = Symbol("id");

console.log(typeof age, typeof city, typeof isStudent); // → number string boolean
console.log(typeof population, typeof id); // → bigint symbol

// ❌ age = "тридцять"; // TS2322: string не можна присвоїти number
// ❌ const total = population + 1; // TS2365: bigint і number не змішуються

// 2. Виведення типу: анотація не потрібна, TS сам бачить string
let country = "Україна";
// ❌ country = 42; // TS2322
console.log(country.toUpperCase()); // → УКРАЇНА

// 3. number охоплює цілі, дробові, NaN та Infinity
const values: number[] = [1, 1.5, NaN, Infinity];
console.log(values.length); // → 4

// 4. null і undefined є окремими типами
let nickname: string | null = null; // навмисно порожнє значення
let phone: string | undefined; // значення ще не задано
console.log(nickname, phone); // → null undefined

// ❌ let title: string = null; // TS2322: працює завдяки strictNullChecks

// 5. Безпечна робота з порожніми значеннями
function getLength(text: string | null | undefined): number {
  // ❌ return text.length; // TS18049: text може бути null або undefined
  return text?.length ?? 0;
}
console.log(getLength("TypeScript"), getLength(null)); // → 10 0

// 6. ?? реагує лише на null і undefined, а || на будь-яке falsy-значення
const discount: number | null = Number("0");
console.log(discount ?? 10, discount || 10); // → 0 10
```

**Коли писати анотацію?**

- Змінна з початковим значенням: не пишіть, TypeScript виведе тип сам.
- Параметри функцій: пишіть завжди.
- Змінна без початкового значення або з `null`: пишіть.

**Пишіть `string`, а не `String`.** Типи з великої літери (`String`, `Number`, `Boolean`) описують об'єкти-обгортки, і вони майже ніколи не потрібні.

### 2.2. `null` і `undefined`

| | `undefined` | `null` |
|---|---|---|
| Зміст | значення не задано | значення навмисно порожнє |
| Звідки береться | неініціалізована змінна, відсутня властивість, функція без `return` | його присвоює розробник або API |
| `typeof` | `"undefined"` | `"object"` (історична помилка JS) |

З увімкненим `strictNullChecks` (частина `strict`) жодне з них не можна присвоїти типу `string` чи `number`. Порожнє значення треба явно дозволити: `string | null`.

### 2.3. `any` та `unknown`

`any` вимикає перевірку типів. `unknown` означає «тип поки невідомий, спочатку перевір».

```ts
// src/02-any-unknown.ts

// 1. any: компілятор мовчить, програма падає
const risky: any = 42;
try {
  risky.toUpperCase(); // помилки компіляції немає!
} catch (error) {
  console.log("any пропустив помилку"); // → any пропустив помилку
}

// 2. any «заражає» інші змінні
const length: string = risky; // у змінній типу string насправді число
console.log(typeof length); // → number

// 3. unknown: спочатку перевірка, потім використання
const safe: unknown = "привіт";
// ❌ safe.toUpperCase(); // TS18046: safe має тип unknown

if (typeof safe === "string") {
  console.log(safe.toUpperCase()); // → ПРИВІТ
}

// 4. Неявний any: параметр без типу
// ❌ const triple = (n) => n * 3; // TS7006: параметр n неявно має тип any
const double = (n: number) => n * 2;
console.log(double(21)); // → 42

// 5. Практика: у catch помилка має тип unknown
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    // ❌ console.log(error.message); // TS18046
    if (error instanceof Error) {
      console.log(error.name); // → SyntaxError
    }
    return null;
  }
}
parseJson("{ зламаний json");
```

| | `any` | `unknown` |
|---|---|---|
| Можна присвоїти будь-що | так | так |
| Можна використати без перевірки | так, це небезпечно | ні |
| Можна присвоїти змінній типу `string` | так | лише після перевірки |
| Коли використовувати | тимчасово, під час міграції з JS | дані ззовні: JSON, API, `catch` |

**❓ Перевірте себе.** Який тип повертає `JSON.parse()` і чому це небезпечно?

<details>
<summary>Відповідь</summary>

`any`. Результат можна використати як завгодно, і компілятор не попередить про помилку. Безпечніше одразу записати його у змінну типу `unknown`: `const data: unknown = JSON.parse(text)`.

</details>

---

## 3. Об'єкти, масиви та кортежі

⏱ 16 хвилин

### 3.1. Об'єкти

```ts
// src/03-objects.ts

// 1. Форма об'єкта; ? позначає необов'язкову властивість
type Product = {
  title: string;
  price: number;
  description?: string;
};

const book: Product = { title: "Кобзар", price: 250 };
// ❌ const pen: Product = { title: "Ручка" }; // TS2741: бракує price
// ❌ console.log(book.prise); // TS2551: можливо, ви мали на увазі price?

// 2. Необов'язкова властивість має тип string | undefined
// ❌ console.log(book.description.length); // TS18048
console.log(book.description?.length ?? "без опису"); // → без опису

// 3. Перевірка зайвих властивостей працює для літерала об'єкта
// ❌ const cup: Product = { title: "Чашка", price: 120, colour: "синя" }; // TS2353

// 4. Але не для об'єкта, який уже є у змінній
const raw = { title: "Чашка", price: 120, colour: "синя" };
const mug: Product = raw; // помилки немає
console.log(mug.title); // → Чашка
// ❌ console.log(mug.colour); // TS2339: у типі Product немає colour
```

**Чому п. 3 і п. 4 поводяться по-різному?** У TypeScript **структурна типізація**: якщо об'єкт має всі потрібні властивості, він підходить, а зайві не заважають. Для літерала, записаного прямо на місці, діє додаткова перевірка, бо зайва властивість там майже завжди є одруком.

### 3.2. Масиви та кортежі

- **Масив:** багато елементів одного типу, довжина довільна.
- **Кортеж (tuple):** фіксована кількість елементів, у кожної позиції свій тип.

```ts
// src/03-arrays-tuples.ts

// 1. Два рівнозначні записи
const scores: number[] = [90, 75, 100];
const names: Array<string> = ["Оля", "Іван"];
// ❌ scores.push("80"); // TS2345
console.log(scores.length, names.length); // → 3 2

// 2. Дужки важливі: масив із рядків і чисел
const mixed: (string | number)[] = ["a", 1];
console.log(mixed.length); // → 2

// 3. Матриця: масив масивів
const matrix: number[][] = [
  [1, 2, 3],
  [4, 5, 6],
];
console.log(matrix[1]?.[2]); // → 6

// 4. Кортеж: тип залежить від позиції
const point: [string, number] = ["Львів", 717_000];
console.log(point[0].toUpperCase()); // → ЛЬВІВ
// ❌ const wrong: [string, number] = [717_000, "Львів"]; // TS2322
// ❌ console.log(point[2]); // TS2493: у кортежі лише 2 елементи

// 5. Пастка: push() змінює довжину кортежу, а TS цього не бачить
point.push(2024);
console.log(point); // → [ 'Львів', 717000, 2024 ]

// 6. readonly забороняє зміни
const fixed: readonly [string, number] = ["Одеса", 1_010_000];
// ❌ fixed.push(1); // TS2339: методу push немає в readonly-типі
// ❌ fixed[0] = "Харків"; // TS2540
console.log(fixed.length); // → 2

const days: readonly string[] = ["пн", "вт"];
// ❌ days.push("ср"); // TS2339
console.log(days.includes("вт")); // → true

// 7. as const: readonly + максимально точні типи
const config = { env: "production", ports: [80, 443] } as const;
// тип: { readonly env: "production"; readonly ports: readonly [80, 443] }
// ❌ config.env = "test"; // TS2540
console.log(config.ports[1]); // → 443
```

> **Важливо:** `readonly` та `as const` діють лише під час компіляції. У JavaScript такий масив залишається змінним. Для захисту під час виконання є `Object.freeze()`.

### 3.3. Деструктуризація

```ts
// src/03-destructuring.ts

const student = { name: "Марко", group: "КН-21", grade: 95 };

// 1. Типи виводяться автоматично: name: string, grade: number
const { name, grade } = student;
console.log(name, grade); // → Марко 95

// 2. Перейменування та значення за замовчуванням
// Увага: двокрапка тут означає НОВЕ ІМ'Я, а не тип!
const { group: groupName } = student;
console.log(groupName); // → КН-21

// 3. Тип пишемо після всього шаблону
type Options = { host: string; port?: number };
function connect({ host, port = 3000 }: Options): string {
  return `${host}:${port}`;
}
console.log(connect({ host: "localhost" })); // → localhost:3000

// 4. Масив і rest
const [first, ...rest] = [10, 20, 30]; // first: number, rest: number[]
console.log(first, rest.length); // → 10 2

// 5. Кортеж зручно повертати з функції
function minMax(numbers: number[]): [min: number, max: number] {
  return [Math.min(...numbers), Math.max(...numbers)];
}
const [min, max] = minMax([5, 1, 9]);
console.log(min, max); // → 1 9
```

**❓ Перевірте себе.** Що означає `const { name: string } = student`?

<details>
<summary>Відповідь</summary>

Створюється змінна з іменем `string`, у якій лежить `student.name`. Це перейменування, а не анотація типу. Правильно: `const { name }: { name: string } = student`.

</details>

---

## 4. Функції, void і never

⏱ 11 хвилин

### 4.1. Сигнатура, необов'язкові параметри, void

```ts
// src/04-functions.ts

// 1. Типи параметрів і результату
function add(a: number, b: number): number {
  return a + b;
}
const multiply = (a: number, b: number): number => a * b;
console.log(add(2, 3), multiply(2, 3)); // → 5 6

// ❌ add(2); // TS2554: очікується 2 аргументи
// ❌ add(2, "3"); // TS2345

// 2. Явний тип результату ловить помилку всередині функції
function isAdult(age: number): boolean {
  // ❌ return age; // TS2322: number замість boolean
  return age >= 18;
}
console.log(isAdult(20)); // → true

// 3. Необов'язковий параметр: string | undefined, стоїть після обов'язкових
function fullName(first: string, last?: string): string {
  return last ? `${first} ${last}` : first;
}
console.log(fullName("Леся"), "|", fullName("Леся", "Українка")); // → Леся | Леся Українка
// ❌ function bad(a?: string, b: string) {} // TS1016

// 4. Значення за замовчуванням: тип виводиться сам
function withTax(price: number, rate = 0.2): number {
  return price * (1 + rate);
}
console.log(withTax(100), withTax(100, 0)); // → 120 100
console.log(withTax(100, undefined)); // → 120

// 5. void: результат функції не призначений для використання
function log(message: string): void {
  console.log("LOG:", message); // → LOG: старт
}
log("старт");

// 6. Колбек типу void може щось повертати, але результат ігнорується
type Callback = () => void;
const callback: Callback = () => 42; // помилки немає
callback();
```

**`void` чи `undefined`?**

- `void`: «результат не важливий». `return` можна не писати.
- `undefined`: конкретне значення, яке функція повертає.

Пункт 6 не є дивацтвом. Завдяки цьому правилу працює звичний код `[1, 2].forEach((n) => list.push(n))`: `push` повертає число, а `forEach` очікує колбек із `void`.

### 4.2. Тип `never`

`never` означає «такого значення не може бути». Він з'являється в трьох випадках.

```ts
// src/04-never.ts

// 1. Функція завжди кидає помилку
function fail(message: string): never {
  throw new Error(message);
}

function getPort(value: string | undefined): number {
  if (value === undefined) {
    fail("Порт не задано");
  }
  return Number(value); // тут TS уже знає, що value: string
}
console.log(getPort("8080")); // → 8080

// 2. Нескінченний цикл (функцію не викликаємо!)
function runForever(): never {
  while (true) {
    // обробка подій
  }
}
console.log(typeof runForever); // → function

// 3. Вичерпна перевірка: чи всі варіанти оброблено?
type Status = "new" | "paid" | "shipped";

function label(status: Status): string {
  switch (status) {
    case "new":
      return "Нове";
    case "paid":
      return "Оплачено";
    case "shipped":
      return "Відправлено";
    default: {
      const unhandled: never = status;
      return fail(`Невідомий статус: ${unhandled}`);
    }
  }
}
console.log(label("paid")); // → Оплачено
```

**Спробуйте:** додайте до `Status` варіант `"cancelled"`. Компілятор покаже помилку TS2322 саме в `default`, бо `status` там більше не `never`. Так TypeScript сам знаходить усі `switch`, які треба оновити.

| | `void` | `never` |
|---|---|---|
| Функція завершується? | так | ніколи не завершується нормально |
| Приклад | `console.log(...)` | `throw`, `while (true)` |

---

## 5. Об'єднання, літерали та звуження типів

⏱ 17 хвилин

### 5.1. Union, літеральні типи та звуження

- **Union** `A | B`: значення має тип A **або** B.
- **Літеральний тип** `"sm"`: дозволене лише одне конкретне значення.
- **Звуження (narrowing):** після перевірки в `if` TypeScript знає точніший тип.

```ts
// src/05-narrowing.ts

// 1. Літеральний union обмежує набір значень
type Size = "sm" | "md" | "lg";
let size: Size = "md";
// ❌ size = "xl"; // TS2322
console.log(size); // → md

// 2. let розширює тип до string, const зберігає літерал
let wide = "sm"; // string
const exact = "sm"; // "sm"
// ❌ size = wide; // TS2322: string ширший за Size
size = exact;
console.log(size, wide); // → sm sm

// 3. typeof
function formatId(id: string | number): string {
  // ❌ id.toUpperCase(); // TS2339: у number немає цього методу
  if (typeof id === "string") {
    return id.toUpperCase(); // id: string
  }
  return id.toFixed(2); // id: number
}
console.log(formatId("ab1"), formatId(7)); // → AB1 7.00

// 4. Перевірка на істинність (truthiness)
function greet(name: string | null): string {
  if (name) {
    return `Привіт, ${name}`; // name: string
  }
  return "Привіт, гостю";
}
console.log(greet(null)); // → Привіт, гостю

// 5. Пастка: 0 і "" теж falsy
function showCount(count: number | undefined): string {
  if (count !== undefined) { // а не if (count)
    return `Кількість: ${count}`;
  }
  return "Немає даних";
}
console.log(showCount(0)); // → Кількість: 0

// 6. Перевірка на рівність
function same(a: string | number, b: string | boolean): string {
  if (a === b) {
    return a.toUpperCase(); // спільний тип лише один: string
  }
  return "різні";
}
console.log(same("так", "так")); // → ТАК
```

### 5.2. `enum` чи union рядків?

```ts
// src/05-enums.ts

// 1. enum створює справжній об'єкт у JavaScript
enum RoleEnum {
  Admin = "ADMIN",
  User = "USER",
}
console.log(RoleEnum.Admin); // → ADMIN
console.log(Object.keys(RoleEnum)); // → [ 'Admin', 'User' ]
// ❌ const enumRole: RoleEnum = "ADMIN"; // TS2322: рядок не підходить

// 2. Union рядків повністю зникає після компіляції
type Role = "admin" | "user";
const role: Role = "admin";
console.log(role); // → admin

// 3. Якщо потрібен і список значень, і тип: об'єкт + as const
const ROLES = { Admin: "admin", User: "user" } as const;
type RoleFromObject = (typeof ROLES)[keyof typeof ROLES]; // "admin" | "user"
const current: RoleFromObject = ROLES.User;
console.log(current, Object.values(ROLES)); // → user [ 'admin', 'user' ]
```

Відкрийте `dist/05-enums.js`: від `type Role` не лишилося нічого, а `enum` перетворився на функцію, що заповнює об'єкт.

| | `enum` | Union рядків |
|---|---|---|
| Код у JavaScript | є | немає |
| `node file.ts` без компіляції | не працює | працює |
| Використання | `RoleEnum.Admin` | просто `"admin"` |
| Перебір значень | є | потрібен об'єкт з `as const` |

**Рекомендація:** у новому коді беріть union рядків, а якщо потрібен перебір значень, то об'єкт з `as const`. `enum` ви часто зустрінете в наявних проєктах, тому його треба вміти читати.

### 5.3. Дискриміновані об'єднання

Кілька типів об'єктів мають спільну властивість (**дискримінант**) з різними літеральними значеннями. За нею TypeScript визначає, з яким варіантом має справу.

```ts
// src/05-discriminated.ts

type RequestState =
  | { status: "loading" }
  | { status: "success"; data: string[] }
  | { status: "error"; message: string };

function render(state: RequestState): string {
  // ❌ state.data.join(); // TS2339: data є не в усіх варіантах
  switch (state.status) {
    case "loading":
      return "Завантаження...";
    case "success":
      return `Отримано: ${state.data.join(", ")}`; // data доступна
    case "error":
      return `Помилка: ${state.message}`; // message доступна
    default: {
      const unhandled: never = state;
      return unhandled;
    }
  }
}

console.log(render({ status: "loading" })); // → Завантаження...
console.log(render({ status: "success", data: ["Оля", "Іван"] })); // → Отримано: Оля, Іван
console.log(render({ status: "error", message: "404" })); // → Помилка: 404

// Неможливий стан описати не вдасться:
// ❌ render({ status: "loading", message: "404" }); // TS2353
```

Порівняйте з типом `{ loading: boolean; data?: string[]; error?: string }`. Він дозволяє нісенітницю: одночасно `loading: true` і заповнений `error`. Дискримінований union такого не допускає.

### 5.4. `type` чи `interface`? ➕

```ts
// src/05-type-vs-interface.ts

// 1. Обидва описують форму об'єкта
interface Animal {
  name: string;
}
type Point = { x: number; y: number };

// 2. Розширення
interface Dog extends Animal {
  breed: string;
}
type Point3D = Point & { z: number };

const dog: Dog = { name: "Рекс", breed: "вівчарка" };
const point: Point3D = { x: 1, y: 2, z: 3 };
console.log(dog.name, point.z); // → Рекс 3

// 3. Лише type: union, кортежі, імена для примітивів
type ID = string | number;
type Pair = [ID, ID];
const pair: Pair = [1, "2"];
console.log(pair.length); // → 2

// 4. Лише interface: повторне оголошення доповнює попереднє
interface Settings {
  theme: string;
}
interface Settings {
  language: string;
}
const settings: Settings = { theme: "dark", language: "uk" };
console.log(settings.language); // → uk
```

**Просте правило:** для форми об'єкта підходять обидва, для union і кортежів потрібен `type`. Головне, щоб у проєкті був один стиль.

**❓ Перевірте себе.** Чому для `count: number | undefined` перевірка `if (count)` небезпечна?

<details>
<summary>Відповідь</summary>

Вона відкине й `0`, бо це falsy-значення. Потрібно писати `if (count !== undefined)`.

</details>

---

## 6. Конфігурація tsconfig.json

⏱ 11 хвилин

### 6.1. Корінь проєкту та вибір файлів

Папка з `tsconfig.json` є коренем проєкту. Команда `npx tsc` шукає цей файл у поточній папці та вище. Створити заготовку можна командою `npx tsc --init`.

| Опція | Що робить |
|---|---|
| `include` | папки або шаблони файлів для компіляції: `["src"]` |
| `exclude` | що прибрати з `include`: `["src/**/*.test.ts"]` |
| `files` | точний перелік файлів, для дуже малих проєктів |

- `exclude` впливає лише на `include`. Якщо виключений файл десь імпортовано, він усе одно потрапить у компіляцію.
- `npx tsc src/file.ts` у папці з `tsconfig.json` дасть помилку TS5112. Запускайте `npx tsc` без імені файлу.

### 6.2. `target`, `module`, `moduleResolution`

Ці три опції часто плутають, хоча вони відповідають на різні питання.

| Опція | Питання | Приклад |
|---|---|---|
| `target` | Який **синтаксис** JS розуміє середовище? | `es2023` |
| `module` | У якому **форматі** записати `import` / `export`? | `nodenext`, `esnext` |
| `moduleResolution` | Як **знайти файл** за рядком імпорту? | `nodenext`, `bundler` |

| Проєкт | `module` | `moduleResolution` |
|---|---|---|
| Node.js або браузер без збирача (наш випадок) | `nodenext` | `nodenext` (задається автоматично) |
| Vite, webpack та інші збирачі | `esnext` | `bundler` |

З `nodenext` в імпорті пишемо розширення **`.js`**, хоча файл має розширення `.ts`. TypeScript не змінює шляхи, а після компіляції файл справді матиме розширення `.js`.

```ts
// src/lib/math.ts
export function square(n: number): number {
  return n * n;
}
```

```ts
// src/06-modules.ts
import { square } from "./lib/math.js";

console.log(square(5)); // → 25

// Один і той самий код може визначити, де він працює:
const runtime = "document" in globalThis ? "браузер" : "Node.js";
console.log(`Середовище: ${runtime}`); // → Середовище: Node.js
```

У браузері другий рядок буде `Середовище: браузер`.

### 6.3. Набір `strict`

`"strict": true` вмикає групу перевірок. У TypeScript 6 і новіших вона ввімкнена за замовчуванням, але в проєктах її зазвичай записують явно.

| Опція | Що ловить | Приклад помилки |
|---|---|---|
| `noImplicitAny` | параметри без типу | `(n) => n * 2` |
| `strictNullChecks` | забуті `null` та `undefined` | `let s: string = null` |
| `strictFunctionTypes` | несумісні параметри функцій | нижче |

```ts
// src/06-strict.ts
type Handler = (value: string | number) => void;

// Обробник має приймати і string, і number, а цей приймає лише string:
// ❌ const broken: Handler = (value: string) => console.log(value.trim()); // TS2322

const handler: Handler = (value) => console.log(String(value).trim());
handler(42); // → 42
```

Якби TypeScript дозволив `broken`, виклик `broken(42)` упав би: у числа немає `trim()`.

> **Порада:** починайте новий проєкт зі `strict: true`. Вмикати його у великому готовому проєкті значно важче.

### 6.4. Що створює компілятор

| Опція | Результат |
|---|---|
| `outDir` | папка для готових файлів |
| `noEmit: true` | лише перевірка типів; файли створює інший інструмент, наприклад Vite |
| `declaration: true` | файли `.d.ts` з описом типів, потрібні бібліотекам |
| `sourceMap: true` | файли `.js.map`: у DevTools видно й можна налагоджувати вихідний `.ts` |

Для `src/lib/math.ts` компілятор створить `dist/lib/math.d.ts`:

```text
export declare function square(n: number): number;
```

**Спробуйте в браузері:** DevTools → Sources → знайдіть `src/06-modules.ts` і поставте точку зупинки прямо в TypeScript-коді.

### 6.5. Псевдоніми шляхів: `paths` і `baseUrl` ➕

Псевдоніми замінюють довгі шляхи на кшталт `../../../lib/math.js`.

```ts
// src/06-alias.ts
import { square } from "@lib/math.js";

console.log(square(6)); // → 36
```

У нашому `tsconfig.json` це описано так: `"paths": { "@lib/*": ["./src/lib/*"] }`.

> **⚠️ `baseUrl` більше немає.** Опція застаріла в TypeScript 6, а в TypeScript 7 її видалено: компілятор поверне помилку TS5102. Тепер шляхи в `paths` записують відносно `tsconfig.json`, починаючи з `./`. У старих проєктах і статтях ви ще побачите `"baseUrl": "."`.

**Головна пастка:** `paths` потрібен лише компілятору, а в готовому `.js` залишиться `"@lib/math.js"`. Середовище виконання має саме знати цей псевдонім:

| Запуск | Чи працює | Чому |
|---|---|---|
| `npx tsx src/06-alias.ts` | так | `tsx` читає `paths` |
| Браузер | так | псевдонім описано в `importmap` в `index.html` |
| Vite, webpack | так, після налаштування | псевдонім описують у конфігурації збирача |
| `node dist/06-alias.js` | **ні**, `ERR_MODULE_NOT_FOUND` | Node.js не читає `tsconfig.json` |

Для Node.js є вбудований механізм: поле `imports` у `package.json`, де псевдоніми починаються з `#`:

```json
{
  "imports": {
    "#lib/*": "./dist/lib/*"
  }
}
```

Тоді `import { square } from "#lib/math.js"` працює в `node`, і TypeScript його теж розуміє без `paths`.

**❓ Перевірте себе.** Проєкт збирає Vite. Навіщо тоді `tsc` і яка опція йому потрібна?

<details>
<summary>Відповідь</summary>

Vite лише стирає типи й не перевіряє їх. `tsc` потрібен для перевірки, з опцією `noEmit: true`, бо файли створює Vite.

</details>

---

## 7. Підсумок і домашнє завдання

⏱ 4 хвилини

### Головне за лекцію

1. Типи існують лише до запуску. У JavaScript їх немає, тому зовнішні дані треба перевіряти самостійно.
2. `tsx` і `node` запускають код, але типи перевіряє тільки `tsc`.
3. Дозвольте TypeScript виводити типи, але параметри функцій типізуйте завжди.
4. Замість `any` використовуйте `unknown` і перевірку.
5. Різні стани описуйте дискримінованим union, а повноту `switch` перевіряйте через `never`.
6. Завжди вмикайте `strict`.

### Домашнє завдання

**Завдання 1. Типізація (базове).** Перепишіть на TypeScript без `any`:

```js
function calcTotal(items, discount) {
  let total = 0;
  for (const item of items) total += item.price * item.qty;
  return discount ? total - discount : total;
}
```

Вимоги: окремий тип для товару, `discount` необов'язковий, явний тип результату.

**Завдання 2. Дискримінований union (середнє).** Опишіть тип `Shape` для кола (`radius`), прямокутника (`width`, `height`) і трикутника (`base`, `height`). Напишіть `area(shape: Shape): number` з вичерпною перевіркою через `never`.

**Завдання 3. Безпечні дані (складніше).** Напишіть `parseUser(json: string): User | null`, де `User` має `name: string` і `age: number`. Результат `JSON.parse` запишіть у змінну типу `unknown`. Для некоректного JSON або неправильної структури поверніть `null`. Використання `as User` заборонене.

**Критерії прийняття:**

- `npx tsc --noEmit` не показує помилок зі `strict: true`;
- у коді немає `any`;
- кожна функція викликана щонайменше двічі з різними даними, код запущено в Node.js **і** в браузері.

> **Підказка до завдання 3:** перевіряйте по черзі `typeof data === "object"`, `data !== null`, `"name" in data`, `typeof data.name === "string"`.

### Корисні посилання

- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html): офіційний підручник
- [TSConfig Reference](https://www.typescriptlang.org/tsconfig/): опис усіх опцій
- [TypeScript Playground](https://www.typescriptlang.org/play): редактор у браузері
