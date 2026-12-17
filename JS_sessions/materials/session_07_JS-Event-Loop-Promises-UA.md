# JavaScript: Runtime, Event Loop, Microtasks і Promises — навчальні матеріали

> **Для кого:** розробники, які впевнено пишуть на JS і хочуть точно розуміти, *у якому порядку* та *чому саме так* виконується асинхронний код.
> **Як користуватися:** кожен розділ відповідає пункту чекліста (ID у дужках). Наприкінці розділів є питання для самоперевірки, а в розділі 6 — задачі на трасування з відповідями.

---

## Зміст

1. [Конкурентність і архітектура рантайму JavaScript](#1-конкурентність-і-архітектура-рантайму-javascript)
2. [Модель виконання Event Loop](#2-модель-виконання-event-loop)
3. [Мікротаски: поглиблено](#3-мікротаски-поглиблено)
4. [Внутрішня будова та життєвий цикл Promise](#4-внутрішня-будова-та-життєвий-цикл-promise)
5. [Комбінатори Promise та сучасні async-патерни](#5-комбінатори-promise-та-сучасні-async-патерни)
6. [Складне трасування виконання та граничні випадки](#6-складне-трасування-виконання-та-граничні-випадки)
7. [Шпаргалка](#7-шпаргалка)

---

## 1. Конкурентність і архітектура рантайму JavaScript

### 1.1 Однопотокова модель і контексти виконання (101)

JavaScript-код в одному **агенті** (вкладка, worker, процес Node.js) виконується **в одному потоці**. У кожен момент часу виконується рівно один фрагмент JS-коду, і він **ніколи не переривається** іншим JS-кодом цього ж агента. Це називається **run-to-completion**.

```js
let counter = 0;
setTimeout(() => console.log('timeout бачить:', counter), 0);

for (let i = 0; i < 1e9; i++) counter++; // ~1 с блокування
// Таймер давно "сплив", але колбек чекає, поки звільниться стек
console.log('синхронний код завершено');
```

> **Важливо:** однопотоковим є *виконання JS*, а не весь рантайм. Браузер і Node.js мають десятки потоків (мережа, таймери, файлова система, GPU, парсинг). Конкурентність досягається тим, що важка робота **відвантажується** середовищу, а JS лише отримує колбеки з результатами.

Паралелізм у JS усе-таки можливий, але лише через **окремі агенти**: Web Workers, Worker Threads у Node.js. Вони мають власний стек, купу та event loop і спілкуються повідомленнями (`postMessage`) або через `SharedArrayBuffer` + `Atomics`.

#### Контекст виконання (Execution Context)

Контекст виконання — це внутрішня структура, що описує *де і як* зараз виконується код. Типи:

| Тип | Коли створюється |
|---|---|
| **Глобальний** | Один на скрипт/модуль при старті |
| **Функціональний** | При кожному *виклику* функції |
| **Eval** | При виклику `eval()` |

Кожен контекст містить:

- **LexicalEnvironment** — прив'язки `let`, `const`, `class`, функцій і посилання на зовнішнє оточення (`outer`) — саме так утворюється ланцюжок областей видимості та замикання;
- **VariableEnvironment** — прив'язки `var`;
- **this binding**;
- для async-функцій і генераторів — стан, що дозволяє **призупинити** і **відновити** контекст (див. 5.5).

Створення контексту має дві фази:

1. **Creation phase** — створюються прив'язки (hoisting): `var` → `undefined`, function declarations → повна функція, `let/const` → неініціалізовані (Temporal Dead Zone).
2. **Execution phase** — код виконується рядок за рядком.

```js
console.log(a); // undefined (var піднято)
console.log(f()); // 'ok' (function declaration піднято повністю)
console.log(b); // ReferenceError: Cannot access 'b' before initialization (TDZ)

var a = 1;
let b = 2;
function f() { return 'ok'; }
```

### 1.2 Call Stack (LIFO) і Memory Heap (102)

**Call Stack (стек викликів)** — структура LIFO (Last In, First Out), у якій лежать контексти виконання. Виклик функції → **push** нового кадру; `return` (або виняток) → **pop**.

```js
function multiply(a, b) { return a * b; }
function square(n) { return multiply(n, n); }
function printSquare(n) { console.log(square(n)); }

printSquare(4);
```

```
Крок 1:  [global]
Крок 2:  [global, printSquare]
Крок 3:  [global, printSquare, square]
Крок 4:  [global, printSquare, square, multiply]   ← вершина
Крок 5:  [global, printSquare, square]             ← multiply повернув 16
Крок 6:  [global, printSquare]
Крок 7:  [global, printSquare, console.log]
Крок 8:  [global]
```

**Memory Heap (купа)** — неструктурована область пам'яті для об'єктів, масивів, функцій, замикань. Стек зберігає *посилання* на них. Пам'ять купи звільняє **Garbage Collector** (у V8 — поколіннєвий: Young Generation/Scavenger + Old Generation/Mark-Compact), орієнтуючись на досяжність від коренів (стек, глобальний об'єкт, активні замикання).

```js
function makeUser() {
  const user = { name: 'Оля' }; // об'єкт — у купі; змінна user — у кадрі стеку
  return () => user.name;        // замикання утримує посилання → об'єкт живий
}
const getName = makeUser();      // кадр makeUser знято зі стеку, але об'єкт не зібрано
```

**Ключовий інваріант для event loop:** нова задача (task) чи мікрозадача (microtask) може почати виконуватися **лише коли стек викликів порожній** (точніше — коли в ньому немає JS-кадрів).

### 1.3 Кадри стеку і Stack Overflow (103)

**Кадр стеку (stack frame)** містить: адресу повернення, аргументи, локальні змінні, посилання на оточення, `this`. Розмір стеку обмежений (у V8 ~ 984 КБ за замовчуванням, це зазвичай ~10 000 кадрів, точна кількість залежить від розміру кадру).

```js
function recurse(n) { return recurse(n + 1); }
recurse(0);
// RangeError: Maximum call stack size exceeded
```

Типові сценарії переповнення:

- рекурсія без базового випадку або з занадто глибоким деревом;
- взаємна рекурсія (`a → b → a → …`);
- геттер/сеттер, що звертається сам до себе: `get value() { return this.value; }`;
- `toString`/`toJSON`, що неявно викликає себе;
- `JSON.stringify` або глибоке клонування дуже глибоких структур;
- `fn.apply(null, hugeArray)` / `Math.max(...hugeArray)` — кожен аргумент займає місце в кадрі.

**Як уникати:**

```js
// 1. Ітерація замість рекурсії
function sumTo(n) { let s = 0; for (let i = 1; i <= n; i++) s += i; return s; }

// 2. Трамплін: функція повертає "продовження", цикл його викликає
const trampoline = (fn) => (...args) => {
  let result = fn(...args);
  while (typeof result === 'function') result = result();
  return result;
};
const sumT = trampoline(function go(n, acc = 0) {
  return n === 0 ? acc : () => go(n - 1, acc + n);
});
sumT(1e6); // працює

// 3. Розбиття через асинхронність (кожен крок — новий порожній стек)
function countdown(n) {
  if (n === 0) return;
  setTimeout(() => countdown(n - 1), 0); // стек не росте
}
```

> **Tail Call Optimization (TCO)** є у специфікації ES2015, але реалізована лише в Safari (JavaScriptCore). У V8 (Chrome, Node.js) і SpiderMonkey її немає — не покладайтеся на неї.

> **Нюанс:** рекурсія через `await` / `.then()` **не** переповнює стек (кожен крок — окрема мікрозадача з порожнього стеку), але може спричинити **голодування** event loop (див. 3.3) і зростання пам'яті.

### 1.4 Середовища виконання та відвантаження: Web APIs vs Node.js libuv (104)

Рушій (V8, SpiderMonkey, JavaScriptCore) — це лише **стек + купа + інтерпретатор/JIT**. У ньому немає `setTimeout`, `fetch`, `fs`, DOM. Усе це надає **хост-середовище**.

```
┌──────────────────── Хост-середовище ─────────────────────┐
│  ┌──────── Рушій JS ────────┐                            │
│  │  Call Stack   Heap       │   Web APIs / libuv         │
│  └──────────┬───────────────┘   (таймери, мережа, FS,    │
│             │                    DOM-події, crypto…)     │
│             │ виклик API ──────────────►  ▼              │
│             │                    робота в інших потоках  │
│             │                             │              │
│             ▼                             ▼              │
│        Event Loop  ◄──── Task Queues / Microtask Queue   │
└──────────────────────────────────────────────────────────┘
```

#### Браузер (Web APIs)

| API | Де фактично виконується |
|---|---|
| `setTimeout`/`setInterval` | Таймерна підсистема браузера |
| `fetch`/XHR/WebSocket | Мережевий процес/потік |
| DOM-події (click, input) | Потік UI браузера → черга задач рендерера |
| `requestAnimationFrame` | Планувальник кадрів (vsync) |
| `IndexedDB`, `crypto.subtle` | Окремі потоки |

Специфікація HTML описує **кілька черг задач** (task sources): DOM manipulation, user interaction, networking, timers, history тощо. Браузер **сам обирає**, з якої черги брати наступну задачу (наприклад, Chrome надає пріоритет вводу користувача). Порядок FIFO гарантовано лише **всередині однієї черги**.

#### Node.js (libuv)

Node.js використовує **libuv** — C-бібліотеку з event loop і пулом потоків.

| Операція | Механізм |
|---|---|
| TCP/UDP, pipes, HTTP | Асинхронні механізми ОС: **epoll** (Linux), **kqueue** (macOS), **IOCP** (Windows) — без пулу потоків |
| `fs.*` (крім sync-версій), `dns.lookup`, `crypto.pbkdf2`/`scrypt`/`randomBytes`, `zlib` | **Пул потоків libuv** (за замовчуванням 4 потоки, змінюється `UV_THREADPOOL_SIZE`, макс. 1024) |
| Таймери | Мін-купа таймерів у самому циклі |

```js
// Демонстрація обмеження пулу в 4 потоки
const crypto = require('node:crypto');
const start = Date.now();
for (let i = 1; i <= 6; i++) {
  crypto.pbkdf2('pwd', 'salt', 1e6, 64, 'sha512', () =>
    console.log(`hash ${i}: ${Date.now() - start} мс`));
}
// Перші 4 завершаться приблизно одночасно, 5-й і 6-й — приблизно вдвічі пізніше
```

#### Фази event loop у Node.js (libuv)

```
   ┌───────────────────────────┐
┌─►│          timers           │  setTimeout / setInterval
│  └─────────────┬─────────────┘
│  ┌─────────────┴─────────────┐
│  │     pending callbacks     │  відкладені I/O-помилки (напр. ECONNREFUSED)
│  └─────────────┬─────────────┘
│  ┌─────────────┴─────────────┐
│  │       idle, prepare       │  внутрішнє
│  └─────────────┬─────────────┘
│  ┌─────────────┴─────────────┐
│  │           poll            │  отримання нових I/O-подій, колбеки I/O
│  └─────────────┬─────────────┘
│  ┌─────────────┴─────────────┐
│  │           check           │  setImmediate
│  └─────────────┬─────────────┘
│  ┌─────────────┴─────────────┐
└──┤      close callbacks      │  socket.on('close')
   └───────────────────────────┘
```

Між **кожним окремим колбеком** (з Node.js 11+) повністю спорожнюються черга `process.nextTick`, а потім черга мікрозадач Promise.

### ✅ Самоперевірка (розділ 1)

1. Чому `setTimeout(fn, 0)` не виконується "через 0 мс"?
2. Що саме лежить у кадрі стеку, а що — в купі?
3. Чому `Math.max(...arr)` для масиву з мільйоном елементів може впасти?
4. Які операції Node.js йдуть у пул потоків, а які — ні?

---

## 2. Модель виконання Event Loop

### 2.1 Алгоритм одного оберту (turn) і незмінний життєвий цикл (201)

Спрощений алгоритм для браузера (за HTML Living Standard):

```
loop forever:
  1. Обрати чергу задач, у якій є задача (браузер обирає пріоритет).
  2. Взяти НАЙСТАРІШУ задачу з цієї черги і виконати її до кінця
     (стек стає порожнім).
  3. Microtask checkpoint: виконувати мікрозадачі, доки черга мікрозадач
     не стане ПОРОЖНЬОЮ (включно з тими, що додались під час виконання).
  4. Якщо настала "можливість рендерингу" (rendering opportunity):
       a. для кожного документа: resize/scroll-події, media queries, анімації,
          fullscreen-події
       b. виконати колбеки requestAnimationFrame
       c. IntersectionObserver, ResizeObserver
       d. перерахувати стилі, layout, paint (оновити рендеринг)
  5. Якщо є вільний час до наступного кадру — requestIdleCallback.
```

**Інваріанти, які варто запам'ятати:**

1. **За один оберт виконується максимум ОДНА задача (macrotask).**
2. **Після кожної задачі черга мікрозадач спорожнюється ПОВНІСТЮ.**
3. Мікрозадачі також виконуються щоразу, коли JS-стек стає порожнім, наприклад **між обробниками подій**, які браузер викликає сам (див. 6.2), і після кожного колбека rAF.
4. Рендеринг **ніколи не відбувається посеред задачі** чи посеред черги мікрозадач.
5. Рендеринг відбувається **не після кожної задачі**, а лише коли браузер вирішує, що час малювати кадр (зазвичай з частотою оновлення екрана).

```
┌─ Task ─┐┌─ Microtasks ─┐ [Render?] ┌─ Task ─┐┌ Micro ┐ [Render?] ...
```

### 2.2 Черга задач (Macrotask Queue) і FIFO-порядок (202)

**Задача (task, macrotask)** — це одиниця роботи, яку планує хост. Джерела:

- виконання `<script>` (первинне завантаження скрипта — теж задача!);
- `setTimeout`, `setInterval`;
- події вводу користувача (click, keydown) — коли їх відправляє браузер;
- мережеві колбеки (XHR `onload`, WebSocket `onmessage`);
- `MessageChannel` / `postMessage`;
- у Node.js: `setImmediate`, I/O-колбеки.

```js
setTimeout(() => console.log('A'), 0);
setTimeout(() => console.log('B'), 0);
setTimeout(() => console.log('C'), 0);
// A, B, C — FIFO в межах однієї черги (таймери з однаковою затримкою)
```

**Тонкощі таймерів:**

- `delay` — це **мінімальна** затримка, а не гарантована: колбек стає в чергу після спливання таймера і чекає звільнення стеку та своєї черги.
- **Клемпінг 4 мс:** після 5 рівнів вкладеності `setTimeout`/`setInterval` браузер підвищує мінімальну затримку до 4 мс.
- **Фонові вкладки:** таймери уповільнюються до ≥ 1 с, а в Chrome за "інтенсивного" тротлінгу — до 1 разу на хвилину.
- Порядок між **різними** чергами (наприклад, таймер vs клік) не гарантований.

```js
// Довгий таймер може "обігнати" короткий? Ні, якщо вони в одній черзі
// і стек зайнятий. Але:
setTimeout(() => console.log('10ms'), 10);
setTimeout(() => console.log('0ms'), 0);
// '0ms', потім '10ms' — порядок визначає момент спливання, а не порядок реєстрації
```

### 2.3 Черга мікрозадач і правило «спорожнити до кінця» (203)

**Мікрозадача (microtask)** — дрібна одиниця роботи, що виконується **одразу після** поточного синхронного коду, **до** наступної задачі та **до** рендерингу.

**Drain-to-empty rule:** під час microtask checkpoint рушій бере мікрозадачі з черги **доти, доки вона не порожня**. Якщо мікрозадача додає нову мікрозадачу — та виконається **в цьому ж checkpoint**.

```js
setTimeout(() => console.log('task'), 0);

Promise.resolve().then(() => {
  console.log('micro 1');
  Promise.resolve().then(() => {
    console.log('micro 2 (додана з micro 1)');
    queueMicrotask(() => console.log('micro 3 (додана з micro 2)'));
  });
});

// micro 1
// micro 2 (додана з micro 1)
// micro 3 (додана з micro 2)
// task
```

**Чому так задумано:** мікрозадачі дають гарантію, що реакції на зміну стану (Promise, DOM-мутації) відпрацюють **атомарно відносно рендерингу й наступних подій** — користувач не побачить "напівоновлений" стан.

### 2.4 Конвеєр рендерингу: Style, Layout, Paint і вікно 16,6 мс (204)

При 60 Гц у браузера є **1000 / 60 ≈ 16,67 мс** на кадр (при 120 Гц ≈ 8,33 мс). У цей бюджет мають вміститися: JS-задачі, мікрозадачі, rAF і власна робота браузера.

```
│◄──────────────────────── ~16,6 мс ────────────────────────►│
│ Task │ Microtasks │ rAF │ Style │ Layout │ Paint │ Composite │ idle │
```

| Етап | Що відбувається |
|---|---|
| **Style** (Recalculate Style) | Обчислення фінальних CSS-властивостей кожного елемента |
| **Layout** (Reflow) | Обчислення геометрії: розміри та позиції |
| **Paint** | Формування списків відмальовування для шарів |
| **Composite** | Збирання шарів (часто на GPU, в окремому потоці) |

**Наслідки:**

- Задача довша за 50 мс вважається **Long Task** (так її позначає Long Tasks API) — інтерфейс "підвисає", страждає метрика **INP**.
- Якщо задача + мікрозадачі тривають 100 мс, браузер **пропустить** ~6 кадрів.

```js
// ❌ Користувач НЕ побачить червоного кольору — рендеринг не відбувається посеред задачі
box.style.background = 'red';
heavySyncWork(200); // 200 мс
box.style.background = 'blue';
```

**Layout thrashing** — чергування запису і читання геометрії змушує браузер робити синхронний (forced) layout усередині задачі:

```js
// ❌ N примусових layout
items.forEach(el => { el.style.width = el.parentNode.offsetWidth / 2 + 'px'; });

// ✅ Спочатку всі читання, потім усі записи
const widths = items.map(el => el.parentNode.offsetWidth);
items.forEach((el, i) => { el.style.width = widths[i] / 2 + 'px'; });
```

**Розбиття довгої роботи:**

```js
async function processAll(items) {
  for (let i = 0; i < items.length; i++) {
    process(items[i]);
    if (i % 100 === 0) {
      // Віддаємо керування браузеру (нова задача → шанс на рендер і ввід)
      await (globalThis.scheduler?.yield?.() ?? new Promise(r => setTimeout(r, 0)));
    }
  }
}
```

> ⚠️ `await Promise.resolve()` **не** віддає керування браузеру — це лише мікрозадача, рендер не відбудеться.

### 2.5 requestAnimationFrame vs setTimeout (205)

| | `requestAnimationFrame(cb)` | `setTimeout(cb, 16)` |
|---|---|---|
| Коли виконується | Безпосередньо **перед** Style/Layout/Paint наступного кадру | Коли спливе таймер і настане черга задачі — у **довільній** точці кадру |
| Синхронізація з екраном | Так (vsync, частота монітора) | Ні — дрейф, пропущені/подвійні кадри (jank) |
| Аргумент | `DOMHighResTimeStamp` початку кадру | — |
| Фонова вкладка | **Призупиняється** | Тротлінг до ≥ 1 с |
| Тип | Окремий крок "update the rendering" (не task і не microtask) | Task |

```js
// Плавна анімація, незалежна від частоти кадрів
function animate(el, durationMs) {
  const start = performance.now();
  function frame(now) {
    const progress = Math.min((now - start) / durationMs, 1);
    el.style.transform = `translateX(${progress * 300}px)`;
    if (progress < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
```

**Нюанси rAF:**

- Усі колбеки rAF, зареєстровані **до** початку кадру, виконуються в цьому кадрі; rAF, зареєстрований **всередині** rAF-колбека, — у **наступному** кадрі.
- Між окремими rAF-колбеками виконується microtask checkpoint.
- Класичний трюк "застосувати стиль у наступному кадрі" (для CSS-переходів):

```js
el.style.opacity = 0;
requestAnimationFrame(() => {
  requestAnimationFrame(() => {   // подвійний rAF: перший кадр зафіксує opacity: 0
    el.style.transition = 'opacity .3s';
    el.style.opacity = 1;
  });
});
```

```js
// Порядок: що раніше — setTimeout(0) чи rAF?
setTimeout(() => console.log('timeout'), 0);
requestAnimationFrame(() => console.log('rAF'));
// Зазвичай 'timeout' першим, але НЕ гарантовано: залежить від того,
// в якій точці кадру був виконаний скрипт. Не будуйте логіку на цьому порядку.
```

### ✅ Самоперевірка (розділ 2)

1. Скільки макрозадач виконується за один оберт циклу? Скільки мікрозадач?
2. Чи може рендеринг статися між двома `.then()` одного ланцюжка?
3. Чому `await Promise.resolve()` у циклі не розблоковує UI?
4. Чим rAF кращий за `setTimeout(cb, 16)` для анімацій?

---

## 3. Мікротаски: поглиблено

### 3.1 Джерела мікрозадач (301)

| Джерело | Коли ставить мікрозадачу |
|---|---|
| **Promise reactions** (`.then`, `.catch`, `.finally`) | Коли промис settled *і* обробник зареєстровано (у будь-якому порядку) |
| **`await`** | Продовження async-функції після `await` — реакція на промис |
| **`queueMicrotask(fn)`** | Одразу при виклику |
| **`MutationObserver`** | Після DOM-мутацій; один колбек на пакет змін (батчинг) |
| Node.js: `process.nextTick` | Окрема черга з **вищим** пріоритетом (див. 3.4) |

```js
const target = document.createElement('div');
new MutationObserver((records) => {
  console.log('MO:', records.length, 'мутацій');
}).observe(target, { attributes: true });

target.setAttribute('a', 1);
target.setAttribute('b', 2);
target.setAttribute('c', 3);
Promise.resolve().then(() => console.log('promise'));
console.log('sync');

// sync
// MO: 3 мутацій   ← одна мікрозадача на весь пакет, поставлена при ПЕРШІЙ мутації
// promise
```

> Історично `MutationObserver` використовували як поліфіл "швидкого асинхронного виклику" (бібліотеки `asap`, ранній Vue `nextTick`) — саме тому, що він ставить мікрозадачу.

### 3.2 Явне планування через `queueMicrotask()` (302)

```js
queueMicrotask(() => {
  console.log('виконаюсь після поточного синхронного коду, але до будь-якої задачі');
});
```

**Відмінності від `Promise.resolve().then(fn)`:**

| | `queueMicrotask(fn)` | `Promise.resolve().then(fn)` |
|---|---|---|
| Алокація проміса | Ні | Так (2 промиси) |
| Виняток у `fn` | Звичайна неперехоплена помилка → `window.onerror` / `uncaughtException` | Відхилений промис → `unhandledrejection` |
| Повернене значення | Ігнорується | Стає значенням нового промиса |
| Семантика | "Запланувати роботу" | "Реагувати на значення" |

**Практичні випадки:**

```js
// 1. Батчинг: зібрати кілька синхронних змін і обробити один раз
class Store {
  #pending = false;
  #listeners = new Set();
  state = {};
  set(patch) {
    Object.assign(this.state, patch);
    if (!this.#pending) {
      this.#pending = true;
      queueMicrotask(() => {
        this.#pending = false;
        this.#listeners.forEach(l => l(this.state));
      });
    }
  }
  subscribe(l) { this.#listeners.add(l); }
}
const s = new Store();
s.subscribe(st => console.log('notify', st));
s.set({ a: 1 }); s.set({ b: 2 }); s.set({ c: 3 });
// notify { a: 1, b: 2, c: 3 } — один раз

// 2. Узгодженість API: завжди асинхронний колбек (уникнення "Zalgo")
function getData(key, cb) {
  if (cache.has(key)) {
    queueMicrotask(() => cb(cache.get(key))); // а не cb(...) синхронно!
    return;
  }
  fetchData(key).then(cb);
}
```

> **Zalgo** — антипатерн, коли API іноді викликає колбек синхронно, а іноді асинхронно. Порядок виконання стає непередбачуваним.

### 3.3 Голодування мікрозадачами (Microtask starvation) (303)

Оскільки черга мікрозадач спорожнюється **до кінця**, мікрозадача, яка постійно ставить нову мікрозадачу, **ніколи не дасть** циклу перейти до задач і рендерингу. Сторінка повністю "замерзає", хоча формально стек весь час звільняється.

```js
// ❌ Вкладка зависне: ні кліків, ні таймерів, ні рендерингу
function loop() { queueMicrotask(loop); }
loop();

// ❌ Те саме у "асинхронному" вигляді
async function poll() {
  while (true) {
    await null; // лише мікрозадача — керування НЕ віддається
    if (done) break;
  }
}

// ✅ Макрозадачі не блокують: між ними можливі рендер і ввід
function loopSafe() { setTimeout(loopSafe, 0); }
```

**Порівняння:**

| | Нескінченна синхронна рекурсія | Нескінченні мікрозадачі | Нескінченні `setTimeout` |
|---|---|---|---|
| Стек | Переповнюється → `RangeError` | Порожніє щоразу | Порожніє щоразу |
| UI | Завис до помилки | **Завис назавжди** | Працює |
| Помилка | Так | Ні (тиха заморозка) | Ні |

**Thread starvation у Node.js:** рекурсивний `process.nextTick` блокує **всі** фази libuv, включно з I/O — сервер перестане приймати з'єднання. Документація Node.js прямо радить надавати перевагу `setImmediate` для рекурсивного планування.

```js
// ❌ Сервер "мертвий"
function tick() { process.nextTick(tick); }
// ✅
function tickSafe() { setImmediate(tickSafe); }
```

### 3.4 Особливості Node.js: `process.nextTick` vs мікрозадачі Promise (304)

У Node.js дві "мікро-черги":

1. **nextTick queue** — `process.nextTick(fn)` (реалізована в Node.js, не у V8);
2. **microtask queue** V8 — Promise, `queueMicrotask`.

**Порядок спорожнення** (після кожного колбека libuv та після основного скрипта CommonJS): спочатку **вся** черга nextTick, потім **вся** черга мікрозадач; якщо мікрозадачі додали нові nextTick — повторити.

```js
// CommonJS (index.js / .cjs)
setTimeout(() => console.log('timeout'), 0);
setImmediate(() => console.log('immediate'));
Promise.resolve().then(() => console.log('promise'));
queueMicrotask(() => console.log('microtask'));
process.nextTick(() => console.log('nextTick'));
console.log('sync');

// sync
// nextTick
// promise
// microtask
// timeout / immediate — порядок НЕ детермінований у головному модулі!
```

**Чому `timeout` vs `immediate` недетермінований:** `setTimeout(fn, 0)` насправді означає 1 мс. Якщо цикл стартував швидше за 1 мс — таймер ще не сплив, і першою спрацює фаза `check` (`immediate`).

```js
// А всередині I/O-колбека порядок ГАРАНТОВАНИЙ: poll → check → timers
const fs = require('node:fs');
fs.readFile(__filename, () => {
  setTimeout(() => console.log('timeout'), 0);
  setImmediate(() => console.log('immediate'));
});
// immediate
// timeout
```

**Пастка ES-модулів:**

```js
// file.mjs (ESM)
Promise.resolve().then(() => console.log('promise'));
process.nextTick(() => console.log('nextTick'));
// promise
// nextTick   ← навпаки!
```

Причина: ESM-модуль виконується як частина асинхронного графа модулів (сам є продовженням промісу, тобто вже знаходиться всередині обробки мікрозадач). Черга V8 спорожнюється до кінця, а nextTick обробляється вже після.

**Коли використовувати `process.nextTick`:** щоб викликати колбек/емітувати подію *після* того, як користувач встиг підписатися, але *до* будь-якого I/O:

```js
const { EventEmitter } = require('node:events');
class Conn extends EventEmitter {
  constructor() {
    super();
    // this.emit('ready'); // ❌ ніхто ще не підписався
    process.nextTick(() => this.emit('ready')); // ✅
  }
}
new Conn().on('ready', () => console.log('ready!'));
```

### ✅ Самоперевірка (розділ 3)

1. Які три основні джерела мікрозадач у браузері?
2. Чим відрізняється обробка винятку в `queueMicrotask` і в `.then`?
3. Чому нескінченний ланцюжок мікрозадач гірший за нескінченну рекурсію?
4. Чому порядок `nextTick`/`promise` різний у `.cjs` і `.mjs`?

---

## 4. Внутрішня будова та життєвий цикл Promise

### 4.1 Внутрішні слоти `[[PromiseState]]` і `[[PromiseResult]]` (401)

Специфікація ECMAScript описує проміс як об'єкт із внутрішніми слотами (недоступні з коду, але видимі в DevTools):

| Слот | Значення |
|---|---|
| `[[PromiseState]]` | `"pending"` → `"fulfilled"` або `"rejected"` |
| `[[PromiseResult]]` | `undefined` поки pending; потім значення або причина відхилення |
| `[[PromiseFulfillReactions]]` | Список PromiseReaction-записів для успіху |
| `[[PromiseRejectReactions]]` | Список PromiseReaction-записів для помилки |
| `[[PromiseIsHandled]]` | Чи був колись доданий обробник (для `unhandledrejection`) |

```js
const p = new Promise(r => setTimeout(() => r(42), 100));
console.log(p); // Promise {<pending>}
setTimeout(() => console.log(p), 200); // Promise {<fulfilled>: 42}
```

**Термінологія (важливо розрізняти!):**

- **pending** — очікує;
- **settled** = fulfilled **або** rejected (остаточний стан);
- **resolved** — долю промиса **визначено**: він або вже settled, або "прив'язаний" до іншого промиса/thenable. *Resolved-промис може бути ще pending!*

```js
const inner = new Promise(r => setTimeout(() => r('done'), 1000));
const outer = new Promise(resolve => resolve(inner));
// outer тепер RESOLVED (його доля прив'язана до inner), але ще PENDING
```

### 4.2 Записи реакцій: `[[PromiseFulfillReactions]]` і `[[PromiseRejectReactions]]` (402)

Кожен виклик `.then(onFulfilled, onRejected)` створює:

1. **новий промис** (derived promise) з його resolve/reject-функціями (PromiseCapability);
2. два **PromiseReaction**-записи: `{ Capability, Type: Fulfill, Handler: onFulfilled }` і `{ Capability, Type: Reject, Handler: onRejected }`.

Далі (алгоритм `PerformPromiseThen`):

- якщо промис **pending** → записи додаються в кінець `[[PromiseFulfillReactions]]` / `[[PromiseRejectReactions]]`;
- якщо вже **fulfilled** → одразу ставиться мікрозадача `PromiseReactionJob` з fulfill-реакцією;
- якщо вже **rejected** → мікрозадача з reject-реакцією (і, якщо проміс не був оброблений, браузер фіксує "rejection handled").

Коли промис settled (`FulfillPromise`/`RejectPromise`):

1. Записати стан і результат.
2. Взяти відповідний список реакцій, **обидва списки очистити** (`undefined`).
3. Для кожної реакції **в порядку реєстрації** поставити `PromiseReactionJob` у чергу мікрозадач.

`PromiseReactionJob` виконує обробник і резолвить derived-промис його результатом (або відхиляє, якщо обробник кинув виняток). Якщо обробника немає (`undefined`), значення/помилка **проходить наскрізь** ("pass-through") — саме тому `.catch` у кінці ланцюжка ловить помилку з будь-якої ланки.

```js
const p = new Promise(r => setTimeout(r, 100, 'v'));
p.then(v => console.log('1', v));
p.then(v => console.log('2', v));
p.then(v => console.log('3', v));
// 1 v, 2 v, 3 v — FIFO-порядок реєстрації гарантований
```

**Мінімальна модель (для розуміння, не для продакшну):**

```js
class MyPromise {
  #state = 'pending';
  #result;
  #fulfillReactions = [];
  #rejectReactions = [];

  constructor(executor) {
    let alreadyResolved = false;
    const resolve = (value) => {
      if (alreadyResolved) return;
      alreadyResolved = true;
      this.#resolveWith(value);
    };
    const reject = (reason) => {
      if (alreadyResolved) return;
      alreadyResolved = true;
      this.#settle('rejected', reason);
    };
    try { executor(resolve, reject); } catch (e) { reject(e); }
  }

  #resolveWith(value) {
    if (value === this) return this.#settle('rejected', new TypeError('Chaining cycle'));
    if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
      let then;
      try { then = value.then; } catch (e) { return this.#settle('rejected', e); }
      if (typeof then === 'function') {
        // NewPromiseResolveThenableJob — окрема мікрозадача!
        queueMicrotask(() => {
          let called = false;
          try {
            then.call(value,
              v => { if (!called) { called = true; this.#resolveWith(v); } },
              e => { if (!called) { called = true; this.#settle('rejected', e); } });
          } catch (e) { if (!called) { called = true; this.#settle('rejected', e); } }
        });
        return;
      }
    }
    this.#settle('fulfilled', value);
  }

  #settle(state, result) {
    if (this.#state !== 'pending') return;
    this.#state = state;
    this.#result = result;
    const reactions = state === 'fulfilled' ? this.#fulfillReactions : this.#rejectReactions;
    this.#fulfillReactions = this.#rejectReactions = undefined; // очищення
    reactions.forEach(r => queueMicrotask(() => r(result)));
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      const wrap = (handler, passThrough) => (arg) => {
        if (typeof handler !== 'function') return passThrough(arg);
        try { resolve(handler(arg)); } catch (e) { reject(e); }
      };
      const f = wrap(onFulfilled, resolve);
      const r = wrap(onRejected, reject);
      if (this.#state === 'pending') {
        this.#fulfillReactions.push(f);
        this.#rejectReactions.push(r);
      } else if (this.#state === 'fulfilled') {
        queueMicrotask(() => f(this.#result));
      } else {
        queueMicrotask(() => r(this.#result));
      }
    });
  }

  catch(onRejected) { return this.then(undefined, onRejected); }
}
```

### 4.3 Незмінність стану після settle (settled invariant) (403)

Промис змінює стан **рівно один раз**. Усі наступні виклики `resolve`/`reject` **мовчки ігноруються** (прапорець `[[AlreadyResolved]]` у resolving functions).

```js
const p = new Promise((resolve, reject) => {
  resolve('перший');
  resolve('другий');       // ігнорується
  reject(new Error('x'));  // ігнорується
  throw new Error('y');    // теж ігнорується — промис уже resolved
});
p.then(console.log); // 'перший'
```

**Наслідки:**

- Обробник, доданий **після** settle, все одно отримає результат (асинхронно, через мікрозадачу) — тому промиси безпечно кешувати.
- Код у виконавці **після** `resolve()` продовжує виконуватися — `resolve` не є `return`.

```js
new Promise((resolve) => {
  resolve(1);
  console.log('я все одно виконаюсь');
});

// Кешування запитів (memoization промисів)
const cache = new Map();
function getUser(id) {
  if (!cache.has(id)) cache.set(id, fetch(`/api/users/${id}`).then(r => r.json()));
  return cache.get(id); // один і той самий промис для всіх викликів
}
```

> Об'єкт результату **не заморожується**: `[[PromiseResult]]` — посилання, тож мутація об'єкта видна всім споживачам. Незмінним є лише *сам зв'язок* "промис → значення".

### 4.4 Ланцюжки й розгортання thenable (Promise Resolution Procedure) (404)

**Thenable** — будь-який об'єкт або функція з методом `then`. Промиси працюють із thenable "за протоколом" (duck typing), що забезпечує сумісність бібліотек (Promises/A+).

**Процедура резолву** (`resolve(x)` або повернення `x` з `.then`):

1. `x === promise` → reject `TypeError` (цикл).
2. `x` не об'єкт/функція → fulfill значенням `x`.
3. Прочитати `x.then` (якщо читання кидає → reject).
4. `then` не функція → fulfill значенням `x`.
5. `then` функція → поставити мікрозадачу **`NewPromiseResolveThenableJob`**, яка викличе `x.then(resolve, reject)`. Результат рекурсивно проходить ту саму процедуру (глибоке розгортання).

```js
const thenable = {
  then(onFulfilled) {
    console.log('then викликано');
    setTimeout(() => onFulfilled('з thenable'), 100);
  },
};

Promise.resolve(thenable).then(v => console.log(v));
// then викликано
// (через 100 мс) з thenable

// Глибоке розгортання: промис ніколи не fulfill-иться іншим промисом
Promise.resolve(Promise.resolve(Promise.resolve(7))).then(console.log); // 7
```

**Ціна розгортання в мікрозадачах.** Повернення промиса з `.then` коштує **+2 мікрозадачі** (одна — `NewPromiseResolveThenableJob`, друга — реакція на внутрішній промис):

```js
const p = Promise.resolve();

p.then(() => console.log('a1'))
 .then(() => console.log('a2'))
 .then(() => console.log('a3'))
 .then(() => console.log('a4'));

p.then(() => { console.log('b1'); return Promise.resolve(); })
 .then(() => console.log('b2'));

// a1 b1 a2 a3 a4 b2
```

<details>
<summary>Покрокове трасування</summary>

| Крок | Виконується | Черга мікрозадач після кроку |
|---|---|---|
| sync | — | `[a1, b1]` |
| 1 | a1 | `[b1, a2]` |
| 2 | b1 → повертає промис X | `[a2, ThenableJob(X)]` |
| 3 | a2 | `[ThenableJob(X), a3]` |
| 4 | ThenableJob: `X.then(resolveB)`; X вже fulfilled | `[a3, resolveB]` |
| 5 | a3 | `[resolveB, a4]` |
| 6 | resolveB → derived-промис fulfilled | `[a4, b2]` |
| 7 | a4 | `[b2]` |
| 8 | b2 | `[]` |

</details>

**`Promise.resolve(p)` проти `new Promise(r => r(p))`:**

```js
const native = Promise.resolve(1);
console.log(Promise.resolve(native) === native);            // true — той самий об'єкт, 0 додаткових тиків
console.log(new Promise(r => r(native)) === native);        // false — новий промис, +2 тики
```

### 4.5 Поширення помилок, «спливання» і подія `unhandledrejection` (405)

**Правила поширення:**

- Виняток (`throw`) у виконавці або в обробнику → derived-промис **rejected**.
- Відхилення "пропливає" повз усі `.then(onFulfilled)` без другого аргументу, доки не знайде `onRejected` / `.catch`.
- `.catch` **повертає fulfilled-промис** (якщо сам не кинув) — ланцюжок "відновлюється".
- `.finally(fn)` не отримує аргументів і **прозоро передає** значення/помилку далі; але якщо `fn` кине виняток або поверне rejected-промис — ця помилка замінить оригінальну.

```js
Promise.resolve(1)
  .then(v => { throw new Error('збій на кроці 2'); })
  .then(v => console.log('пропущено'))
  .then(v => console.log('теж пропущено'))
  .catch(e => { console.log('спіймано:', e.message); return 'відновлено'; })
  .then(v => console.log('далі:', v))
  .finally(() => console.log('finally'));

// спіймано: збій на кроці 2
// далі: відновлено
// finally
```

**`.then(ok, fail)` vs `.then(ok).catch(fail)`:**

```js
// ❌ fail НЕ спіймає помилку, кинуту в ok
p.then(v => { throw new Error('у ok'); }, e => console.log('не спрацює'));

// ✅ catch ловить помилки і з p, і з ok
p.then(v => { throw new Error('у ok'); }).catch(e => console.log('спіймано'));
```

**`try/catch` не ловить асинхронні помилки без `await`:**

```js
try {
  Promise.reject(new Error('boom')); // ❌ не спіймано
  setTimeout(() => { throw new Error('boom2'); }); // ❌ не спіймано
} catch (e) { /* сюди не потрапимо */ }

async function ok() {
  try { await Promise.reject(new Error('boom')); } // ✅
  catch (e) { console.log('спіймано', e.message); }
}
```

**Необроблені відхилення.** Відхилений промис, у якого `[[PromiseIsHandled]] === false`, хост відстежує через хук `HostPromiseRejectionTracker`.

*Браузер:*

```js
window.addEventListener('unhandledrejection', (event) => {
  console.warn('Необроблено:', event.reason);
  event.preventDefault(); // прибрати стандартне повідомлення в консолі
});

window.addEventListener('rejectionhandled', (event) => {
  console.log('Оброблено із запізненням:', event.reason);
});

const p = Promise.reject(new Error('late'));
setTimeout(() => p.catch(() => {}), 1000);
// 1) unhandledrejection (після microtask checkpoint)
// 2) через 1 с — rejectionhandled
```

*Node.js:*

```js
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled:', reason);
});
// З Node.js 15 режим за замовчуванням --unhandled-rejections=throw:
// без обробника процес ЗАВЕРШУЄТЬСЯ з помилкою.
```

**Правило:** кожен ланцюжок має закінчуватися або `return` (передача відповідальності викликачу), або `.catch`/`try-catch`.

### ✅ Самоперевірка (розділ 4)

1. Чим відрізняються стани "resolved" і "settled"?
2. Що відбувається зі списками реакцій у момент settle?
3. Чому `return promise` у `.then` "запізнюється" на 2 мікрозадачі?
4. Коли `.finally` змінює результат ланцюжка?
5. Коли саме браузер генерує `unhandledrejection`?

---

## 5. Комбінатори Promise та сучасні async-патерни

### Зведена таблиця

| Комбінатор | Fulfilled, коли | Rejected, коли | Порожній масив `[]` |
|---|---|---|---|
| `Promise.all` | **всі** fulfilled → масив значень | **перший** rejected (fail-fast) | fulfilled `[]` |
| `Promise.allSettled` | **всі** settled → масив описів | ніколи | fulfilled `[]` |
| `Promise.race` | **перший settled** — fulfilled | **перший settled** — rejected | **вічно pending** |
| `Promise.any` | **перший** fulfilled | **всі** rejected → `AggregateError` | rejected `AggregateError` |

Усі комбінатори приймають **будь-який ітерабельний об'єкт**, а не-промиси обгортають через `Promise.resolve`. Порядок результатів у `all`/`allSettled` відповідає **порядку вхідних елементів**, а не порядку завершення.

### 5.1 `Promise.all()` — fail-fast і порожній масив (501)

```js
const delay = (ms, v, fail = false) =>
  new Promise((res, rej) => setTimeout(() => (fail ? rej(new Error(v)) : res(v)), ms));

const results = await Promise.all([delay(300, 'A'), delay(100, 'B'), 42]);
console.log(results); // ['A', 'B', 42] — порядок входу, а не завершення
```

**Fail-fast:**

```js
try {
  await Promise.all([
    delay(1000, 'повільний'),
    delay(100, 'помилка', true),
    delay(500, 'середній'),
  ]);
} catch (e) {
  console.log(e.message); // 'помилка' — через ~100 мс
}
// ⚠️ 'повільний' і 'середній' продовжують виконуватися! all не скасовує роботу.
```

Для реального скасування використовуйте `AbortController`:

```js
const ac = new AbortController();
try {
  await Promise.all(urls.map(u =>
    fetch(u, { signal: ac.signal }).then(r => {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    })));
} catch (e) {
  ac.abort(); // скасувати решту запитів
  throw e;
}
```

**Порожній масив:**

```js
Promise.all([]).then(v => console.log(v)); // [] — промис fulfilled одразу
```

> Пастка: `await Promise.all(items.filter(...).map(load))` "успішно" завершиться миттєво, якщо фільтр нічого не повернув. Іноді це баг логіки, а не очікувана поведінка.

**Типова помилка — послідовне замість паралельного:**

```js
// ❌ послідовно: 3 × 1 с = 3 с
const a = await load('a'); const b = await load('b'); const c = await load('c');

// ✅ паралельно: ~1 с
const [a2, b2, c2] = await Promise.all([load('a'), load('b'), load('c')]);
```

### 5.2 `Promise.allSettled()` — структура результатів (502)

Чекає на **всі** промиси, ніколи не відхиляється. Кожен елемент результату:

```ts
{ status: 'fulfilled', value: T }
{ status: 'rejected',  reason: any }
```

```js
const results = await Promise.allSettled([
  fetch('/api/a').then(r => r.json()),
  fetch('/api/broken').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
  Promise.resolve('кеш'),
]);

const ok = results.filter(r => r.status === 'fulfilled').map(r => r.value);
const failed = results.filter(r => r.status === 'rejected').map(r => r.reason);

console.log(`Успішно: ${ok.length}, помилок: ${failed.length}`);
failed.forEach(e => console.error(e));
```

**Коли використовувати:** незалежні операції, де часткова невдача допустима (дашборд із віджетами, масова розсилка, пакетне завантаження файлів зі звітом).

### 5.3 `Promise.race()` — перший settled перемагає (503)

```js
const timeout = (ms) => new Promise((_, rej) =>
  setTimeout(() => rej(new Error(`Timeout ${ms} мс`)), ms));

try {
  const data = await Promise.race([fetch('/api/slow'), timeout(2000)]);
} catch (e) {
  console.log(e.message); // 'Timeout 2000 мс', якщо fetch не встиг
}
```

**Важливо:**

- "Перемагає" перший **settled** — як fulfilled, так і **rejected**.
- `Promise.race([])` — **вічно pending** (нема кому завершитися).
- Програвші промиси **не скасовуються**. Таймер у прикладі вище продовжить жити — краще використовувати `AbortSignal.timeout()`:

```js
const res = await fetch('/api/slow', { signal: AbortSignal.timeout(2000) });
// реально скасовує запит; помилка має name === 'TimeoutError'
```

- Якщо в масиві є вже settled-промиси чи не-промиси, переможе **перший з них за порядком у масиві**:

```js
await Promise.race([delay(0, 'таймер'), 'значення', Promise.resolve('проміс')]); // 'значення'
```

### 5.4 `Promise.any()` — перший fulfilled і `AggregateError` (504)

Ігнорує відхилення, доки є шанс на успіх. Rejected лише тоді, коли відхилено **всі**.

```js
const fastest = await Promise.any([
  fetch('https://mirror1.example.com/file'),
  fetch('https://mirror2.example.com/file'),
  fetch('https://mirror3.example.com/file'),
]); // перше дзеркало, що відповіло успішно

try {
  await Promise.any([
    Promise.reject(new Error('e1')),
    Promise.reject(new Error('e2')),
  ]);
} catch (e) {
  console.log(e instanceof AggregateError); // true
  console.log(e.message);                   // 'All promises were rejected'
  console.log(e.errors.map(x => x.message)); // ['e1', 'e2'] — у порядку входу
}

Promise.any([]).catch(e => console.log(e.errors)); // [] — одразу rejected
```

**`race` vs `any`:** якщо перший завершений промис упав, `race` відхиляється, а `any` чекає на наступний.

### 5.5 Async/await як синтаксичний цукор і розкладання на генератори/корутини (505)

`async`-функція:

- **завжди** повертає промис;
- `return v` → промис fulfilled `v` (якщо `v` — промис, він розгортається);
- `throw e` → промис rejected `e`;
- `await x` = призупинити функцію (зберегти її контекст виконання поза стеком), підписатися на `Promise.resolve(x)` і продовжити в **мікрозадачі**, коли він settled.

```js
async function demo() {
  console.log('2: синхронно до першого await');
  await null;
  console.log('4: продовження — у мікрозадачі');
}
console.log('1');
demo();
console.log('3');
// 1 2 3 4
```

**Корутина** — функція, що може призупинятися й відновлюватися, зберігаючи локальний стан. Генератори (`function*` / `yield`) — це корутини в JS. Async/await можна виразити через генератор + "раннер" (так працювали бібліотеки `co` і транспіляція Babel/TypeScript у `__awaiter`):

```js
// Те, що ми пишемо:
async function loadUser(id) {
  const res = await fetch(`/api/users/${id}`);
  const user = await res.json();
  return user.name;
}

// Як це можна розкласти:
function loadUserGen(id) {
  return run(function* () {
    const res = yield fetch(`/api/users/${id}`);
    const user = yield res.json();
    return user.name;
  });
}

function run(genFn) {
  return new Promise((resolve, reject) => {
    const gen = genFn();

    function step(method, arg) {
      let result;
      try {
        result = gen[method](arg);           // відновити корутину
      } catch (err) {
        return reject(err);                  // throw всередині → reject
      }
      const { value, done } = result;
      if (done) return resolve(value);       // return → resolve
      Promise.resolve(value).then(           // await → підписка + мікрозадача
        v => step('next', v),
        e => step('throw', e),               // rejected → throw у точці yield (try/catch працює!)
      );
    }

    step('next', undefined);
  });
}
```

**Відповідність:**

| async/await | Генератор + раннер |
|---|---|
| `async function` | `run(function* () {...})` |
| `await x` | `yield x` + `Promise.resolve(x).then(next, throw)` |
| `try/catch` навколо `await` | `gen.throw(err)` у точці `yield` |
| `return v` | `{ done: true, value: v }` → `resolve(v)` |
| збереження локальних змінних | стан генератора (контекст виконання знято зі стеку, але не знищено) |

**Кількість тиків `await`** (після оптимізації ES2019):

- `await nativePromise` / `await значення` — **1 мікрозадача**;
- `await thenable` (не нативний) — **+1** на `NewPromiseResolveThenableJob`;
- `return promise` з async-функції — **+2** (розгортання при resolve). Тому `return await p` всередині `try` не лише коректніший (помилка ловиться в `catch`), а й не повільніший.

```js
async function f() {
  try {
    return await mayFail(); // ✅ помилка буде спіймана нижче
    // return mayFail();     // ❌ помилка "пролетить" повз catch
  } catch (e) {
    return 'fallback';
  }
}
```

**Top-level await** (у ES-модулях) призупиняє виконання модуля та всіх модулів, які його імпортують.

**Корисно знати — `Promise.withResolvers()` (ES2024):**

```js
const { promise, resolve, reject } = Promise.withResolvers();
button.addEventListener('click', resolve, { once: true });
await promise;
```

### ✅ Самоперевірка (розділ 5)

1. Що поверне кожен комбінатор для порожнього масиву?
2. Чи скасовує `Promise.all` інші операції після першої помилки?
3. Чим `race` відрізняється від `any`, якщо перший промис rejected?
4. Розкладіть `async` функцію з двома `await` і `try/catch` на генератор.
5. Чому `return await` у `try` — не зайве?

---

## 6. Складне трасування виконання та граничні випадки

### 6.1 Покрокове трасування: синхронний код + мікро + макро (601)

**Алгоритм трасування (тримайте три колонки):**

1. **Stack / sync output** — виконуйте весь синхронний код зверху вниз.
2. **Microtask queue** — записуйте `.then`/`await`-продовження/`queueMicrotask` у момент, коли вони *стають готовими* (промис settled і обробник зареєстровано).
3. **Task queue** — записуйте `setTimeout`/`setInterval` у порядку спливання.
4. Після sync → спорожніть мікрозадачі до кінця (з новими!) → одна задача → знову всі мікрозадачі → …

> Пам'ятайте: код **до першого `await`** в async-функції та **виконавець** `new Promise(executor)` — **синхронні**.

#### Задача 1 (розминка)

```js
console.log('1');
setTimeout(() => console.log('2'), 0);
Promise.resolve().then(() => console.log('3'));
queueMicrotask(() => console.log('4'));
(async () => {
  console.log('5');
  await null;
  console.log('6');
})();
new Promise(r => { console.log('7'); r(); }).then(() => console.log('8'));
console.log('9');
```

<details>
<summary>Відповідь</summary>

`1 5 7 9 3 4 6 8 2`

| Фаза | Дія | Micro | Macro |
|---|---|---|---|
| sync | log 1 | | |
| sync | setTimeout | | [2] |
| sync | then(3) | [3] | [2] |
| sync | queueMicrotask(4) | [3,4] | [2] |
| sync | async: log 5, await null | [3,4,6] | [2] |
| sync | executor: log 7, then(8) | [3,4,6,8] | [2] |
| sync | log 9 | | |
| micro | 3, 4, 6, 8 | [] | [2] |
| macro | 2 | | |

</details>

#### Задача 2 (вкладені задачі й мікрозадачі)

```js
setTimeout(() => console.log('t1'), 0);

Promise.resolve().then(() => {
  console.log('p1');
  setTimeout(() => console.log('t2'), 0);
  Promise.resolve().then(() => console.log('p2'));
});

setTimeout(() => {
  console.log('t3');
  Promise.resolve().then(() => console.log('p3'));
}, 0);

console.log('s');
```

<details>
<summary>Відповідь</summary>

`s p1 p2 t1 t3 p3 t2`

- sync: macro = [t1, t3], micro = [p1]; log `s`.
- micro: `p1` → macro = [t1, t3, t2], micro = [p2] → `p2` (drain-to-empty).
- macro `t1` → micro порожня.
- macro `t3` → micro = [p3] → `p3` **до** наступної задачі.
- macro `t2`.

</details>

#### Задача 3 (async/await + ланцюжки)

```js
async function a1() {
  console.log('a1 start');
  await a2();
  console.log('a1 end');
}
async function a2() {
  console.log('a2');
}

console.log('script start');
setTimeout(() => console.log('setTimeout'), 0);
a1();
new Promise(resolve => {
  console.log('promise1');
  resolve();
}).then(() => console.log('promise2'));
console.log('script end');
```

<details>
<summary>Відповідь</summary>

```
script start
a1 start
a2
promise1
script end
a1 end
promise2
setTimeout
```

`a2()` повертає вже fulfilled нативний промис → `await` коштує 1 тик → `a1 end` стає в чергу **раніше** за `promise2`. (У старих рушіях до 2019 року було 3 тики, і порядок був зворотним — класичне питання на співбесідах.)

</details>

#### Задача 4 (вартість `return promise`)

```js
async function withReturn() { return Promise.resolve('R'); }
async function withValue()  { return 'V'; }

withReturn().then(console.log);
withValue().then(console.log);
Promise.resolve()
  .then(() => console.log('t1'))
  .then(() => console.log('t2'))
  .then(() => console.log('t3'));
```

<details>
<summary>Відповідь</summary>

`V t1 t2 R t3`

- `withValue()` — fulfilled одразу → реакція в черзі на 1-му тику.
- `withReturn()` — resolve з промисом → `ThenableJob` (тик 1) → внутрішня реакція (тик 2) → реакція `console.log` (тик 3).
- Ланцюжок t: t1 (тик 1), t2 (тик 2), t3 (тик 3).
- Порядок у межах тиків: тик 1: [ThenableJob, V, t1]; тик 2: [resolveOuter, t2]; тик 3: [R, t3].

</details>

#### Задача 5 (Node.js, CommonJS)

```js
const fs = require('node:fs');

console.log('A');
setTimeout(() => console.log('B'), 0);
setImmediate(() => console.log('C'));
process.nextTick(() => console.log('D'));
Promise.resolve().then(() => {
  console.log('E');
  process.nextTick(() => console.log('F'));
});
fs.readFile(__filename, () => {
  console.log('G');
  setTimeout(() => console.log('H'), 0);
  setImmediate(() => console.log('I'));
  process.nextTick(() => console.log('J'));
});
console.log('K');
```

<details>
<summary>Відповідь</summary>

`A K D E F` → далі `B` і `C` (порядок між ними недетермінований, але зазвичай `B C`) → `G J I H`

- sync: A, K.
- nextTick: D. Мікрозадачі: E (додає nextTick F). Знову nextTick: F.
- Перший оберт: timers (B) / check (C).
- Коли файл прочитано: poll → G, після колбека — nextTick J; далі фаза check → I; наступний оберт timers → H.

</details>

### 6.2 Каскад DOM-подій: диспетчеризація браузером vs `element.click()` (602)

```js
const btn = document.querySelector('button');

btn.addEventListener('click', () => {
  Promise.resolve().then(() => console.log('Micro 1'));
  console.log('Listener 1');
});

btn.addEventListener('click', () => {
  Promise.resolve().then(() => console.log('Micro 2'));
  console.log('Listener 2');
});
```

**Сценарій А — користувач клікає мишею:**

```
Listener 1
Micro 1
Listener 2
Micro 2
```

Браузер викликає кожен обробник **окремо** з нативного коду. Після повернення з `Listener 1` JS-стек **порожній** → спрацьовує microtask checkpoint ("clean up after running script") → `Micro 1`. Лише потім викликається `Listener 2`.

**Сценарій Б — програмно: `btn.click()`:**

```js
btn.click();
console.log('після click()');
```

```
Listener 1
Listener 2
після click()
Micro 1
Micro 2
```

`btn.click()` диспетчеризує подію **синхронно**, всередині поточного скрипта. На стеку лежить кадр скрипта, що викликав `click()`, тому між обробниками стек **не порожній** і мікрозадачі виконуються лише після завершення всього скрипта.

```
Сценарій А (користувач)          Сценарій Б (btn.click())
Stack: [Listener1]               Stack: [script, click, Listener1]
Stack: []  → microtasks          Stack: [script, click]        ← не порожній!
Stack: [Listener2]               Stack: [script, click, Listener2]
Stack: []  → microtasks          Stack: [script] → ... → [] → microtasks
```

**Практичні наслідки:**

```js
link.addEventListener('click', (e) => {
  Promise.resolve().then(() => e.preventDefault()); // ❌
});
```

- Для **реального** кліку: мікрозадача виконається після обробника, але дефолтна дія вже може бути визначена — `preventDefault` у мікрозадачі ненадійний.
- Для `link.click()`: мікрозадача виконається **після** завершення диспетчеризації, тож `preventDefault` гарантовано не спрацює.
- **Висновок:** `preventDefault()`, `stopPropagation()` викликайте **синхронно** в обробнику.
- Те саме з `dispatchEvent(new Event(...))` — він теж синхронний.
- Тести (Jest, Testing Library), які використовують `element.click()`/`fireEvent`, можуть показувати інший порядок, ніж реальний браузер.

**Фази поширення події:** capture (від `window` до цілі) → target → bubble (назад угору). Мікрозадачі між обробниками на *різних* елементах при реальному кліку також виконуються між ними.

### 6.3 Поширені антипатерни (603)

#### Антипатерн 1: Explicit Promise Construction (Deferred antipattern)

Загортання в `new Promise` того, що **вже** є промисом.

```js
// ❌
function getUser(id) {
  return new Promise((resolve, reject) => {
    fetch(`/api/users/${id}`)
      .then(res => res.json())
      .then(data => resolve(data))
      .catch(err => reject(err));
  });
}
```

Проблеми: зайвий код і алокації; легко **забути `reject`** у якійсь гілці → промис "зависне" назавжди; виняток у `.then` всередині може загубитися.

```js
// ✅
function getUser(id) {
  return fetch(`/api/users/${id}`).then(res => res.json());
}
// ✅ або
async function getUser2(id) {
  const res = await fetch(`/api/users/${id}`);
  return res.json();
}
```

**`new Promise` доречний лише** для перетворення callback-API або подій у промис:

```js
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const readFileP = (path) => new Promise((resolve, reject) =>
  fs.readFile(path, 'utf8', (err, data) => (err ? reject(err) : resolve(data))));
// (у Node.js краще util.promisify або fs/promises)

const once = (el, type) => new Promise(r => el.addEventListener(type, r, { once: true }));
```

#### Антипатерн 2: Розірваний ланцюжок (забутий `return`)

```js
// ❌ Наступний .then не чекає на збереження; помилка saveUser нікуди не потрапить
fetchUser()
  .then(user => { saveUser(user); })
  .then(() => console.log('збережено?')) // виконається ДО завершення saveUser
  .catch(handleError);                    // НЕ спіймає помилку saveUser

// ✅
fetchUser()
  .then(user => saveUser(user)) // повертаємо промис
  .then(() => console.log('збережено'))
  .catch(handleError);
```

> ⚠️ Стрілкова функція з фігурними дужками `{ ... }` **не повертає значення** без явного `return`.

#### Антипатерн 3: Вкладені `.then` (Promise hell)

```js
// ❌
getUser().then(user => {
  getOrders(user.id).then(orders => {
    getItems(orders[0].id).then(items => render(items));
  });
});

// ✅
const user = await getUser();
const orders = await getOrders(user.id);
render(await getItems(orders[0].id));
```

#### Антипатерн 4: `async` у `forEach`

```js
// ❌ forEach не чекає на промиси; "готово" виведеться одразу, помилки — unhandled
items.forEach(async (item) => { await save(item); });
console.log('готово');

// ✅ послідовно
for (const item of items) await save(item);

// ✅ паралельно
await Promise.all(items.map(item => save(item)));
```

#### Антипатерн 5: Промис без обробника / «fire-and-forget»

```js
// ❌ помилка стане unhandledrejection (у Node.js 15+ — падіння процесу)
sendAnalytics(event);

// ✅ якщо результат не потрібен — явно обробіть помилку
sendAnalytics(event).catch(err => logger.warn('analytics failed', err));
```

#### Антипатерн 6: Повернення промиса з `async`-функції в `try` без `await`

Див. 5.5 — `return promise` усередині `try` пропускає помилку повз `catch`.

#### Антипатерн 7: Змішування колбеків і промисів

```js
// ❌ колбек може бути викликаний двічі (успіх + помилка в самому колбеку)
function load(cb) {
  fetchData().then(data => cb(null, data)).catch(err => cb(err));
}

// ✅ відокремити: помилки колбека не повинні потрапляти в catch промиса
function load2(cb) {
  fetchData().then(
    data => queueMicrotask(() => cb(null, data)),
    err => queueMicrotask(() => cb(err)),
  );
}
```

### ✅ Самоперевірка (розділ 6)

1. Чому порядок логів різний при реальному кліку і при `element.click()`?
2. Чому `preventDefault()` не можна викликати в `.then`?
3. Коли `new Promise(...)` — правильне рішення, а коли — антипатерн?
4. Знайдіть три помилки:
   ```js
   async function sync(items) {
     return new Promise(async (resolve) => {
       items.forEach(async i => { await upload(i); });
       resolve('ok');
     });
   }
   ```
   <details><summary>Відповідь</summary>
   1) Explicit construction + `async`-виконавець (помилки всередині виконавця не відхилять промис); 2) `forEach` з `async` — нікого не чекаємо; 3) `resolve('ok')` до завершення завантажень, помилки `upload` — unhandled. Правильно: `await Promise.all(items.map(upload)); return 'ok';`
   </details>

---

## 7. Шпаргалка

### Порядок виконання (браузер)

```
1. Весь синхронний код (включно з executor у new Promise і кодом async-функції до першого await)
2. ВСІ мікрозадачі (Promise reactions, await-продовження, queueMicrotask, MutationObserver),
   включно з новими, доданими під час спорожнення
3. [Якщо час кадру] rAF → Style → Layout → Paint
4. ОДНА макрозадача (setTimeout, подія, повідомлення…)
5. → п. 2
```

### Порядок виконання (Node.js, CommonJS)

```
sync → nextTick queue → microtasks → [timers → pending → poll → check → close]
                         ↑ між КОЖНИМ колбеком: nextTick → microtasks
```

### Пам'ятка

| Що | Тип |
|---|---|
| `new Promise(executor)` — executor | **sync** |
| `.then` / `.catch` / `.finally` | microtask |
| `await` (продовження) | microtask |
| `queueMicrotask` | microtask |
| `MutationObserver` | microtask |
| `process.nextTick` | nextTick queue (до мікрозадач) |
| `setTimeout` / `setInterval` | task |
| `setImmediate` (Node) | task (фаза check) |
| `MessageChannel.postMessage` | task |
| Подія від користувача | task |
| `element.click()` / `dispatchEvent` | **sync** |
| `requestAnimationFrame` | крок рендерингу (перед paint) |
| `requestIdleCallback` | після рендерингу, якщо є вільний час |

### Корисні посилання

- [HTML Living Standard — Event loops](https://html.spec.whatwg.org/multipage/webappapis.html#event-loops)
- [ECMAScript — Promise Objects](https://tc39.es/ecma262/#sec-promise-objects)
- [Node.js — The Node.js Event Loop](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick)
- [MDN — Using microtasks in JavaScript with queueMicrotask()](https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide)
- [Jake Archibald — Tasks, microtasks, queues and schedules](https://jakearchibald.com/2015/tasks-microtasks-queues-and-schedules/)
- [Jake Archibald — In The Loop (JSConf.Asia)](https://www.youtube.com/watch?v=cCOL7MC4Pl0)
- [V8 blog — Faster async functions and promises](https://v8.dev/blog/fast-async)
- [Promises/A+ Specification](https://promisesaplus.com/)
