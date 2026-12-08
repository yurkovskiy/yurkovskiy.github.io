# ООП у JavaScript: будуємо «Розумний дім»

Протягом лекції ми розвиватимемо один проєкт — систему керування розумним будинком. Почнемо зі звичайних об'єктів, натрапимо на їхні обмеження, і кожен новий інструмент ООП вирішуватиме конкретну проблему.

**Після лекції ви зможете:**

- пояснити, чому `this` «губиться», і виправити це;
- описати, як JavaScript шукає метод у ланцюжку прототипів;
- написати клас із приватним станом, валідацією та статичними членами;
- замінити `switch` за типом об'єкта на поліморфізм;
- обґрунтувати вибір між успадкуванням і композицією;
- зв'язати об'єкти з інтерфейсом у браузері.

**Що потрібно знати:** змінні, функції (зокрема стрілкові), масиви, основи DOM.

## План лекції

| № | Тема | Проблема, яку вирішуємо | Час |
|---|---|---|---|
| 1 | [Життя без ООП](#1-життя-без-ооп) | Дані та поведінка розкидані по коду | 5 хв |
| 2 | [Об'єкт і this](#2-обєкт-і-this) | Метод «не бачить» свій об'єкт | 10 хв |
| 3 | [Прототипи](#3-прототипи) | Кожен об'єкт має власну копію методу | 10 хв |
| 4 | [Класи](#4-класи) | Прототипи незручно писати вручну | 10 хв |
| 5 | [Інкапсуляція](#5-інкапсуляція) | Будь-хто може зіпсувати стан об'єкта | 15 хв |
| 6 | [Успадкування](#6-успадкування) | Однаковий код у різних класах | 10 хв |
| 7 | [Поліморфізм та абстракція](#7-поліморфізм-та-абстракція) | `switch`, який росте з кожним типом | 10 хв |
| 8 | [Композиція](#8-композиція) | Ієрархія класів вийшла з-під контролю | 10 хв |
| 9 | [ООП у браузері](#9-ооп-у-браузері) | Як показати об'єкти на сторінці | 10 хв |

Далі — матеріали для самостійної роботи: [пастки](#10-пастки), [шпаргалка](#11-шпаргалка), [самоперевірка](#12-самоперевірка), [домашнє завдання](#13-домашнє-завдання).

> **Як читати приклади.** Запис `// →` показує, що виведе `console.log`. Позначка `❌` — код, який містить помилку. Код кожного розділу незалежний від інших розділів. Приклади розраховані на строгий режим, тому підключайте скрипти через `<script type="module">`.

---

## 1. Життя без ООП

Маємо два пристрої: лампу та обігрівач. Опишемо їх найпростішим способом — дані окремо, функції окремо.

```js
const lamp = { type: "lamp", name: "Лампа", isOn: true, brightness: 50 };
const heater = { type: "heater", name: "Обігрівач", isOn: true };

function getPower(device) {
  if (!device.isOn) return 0;

  switch (device.type) {
    case "lamp":
      return (10 * device.brightness) / 100;
    case "heater":
      return 1500;
    default:
      throw new Error(`Невідомий тип: ${device.type}`);
  }
}

console.log(getPower(lamp) + getPower(heater));
// → 1505
```

Код працює. Але погляньмо на нього через місяць розробки:

1. **Стан не захищений.** Ніщо не завадить написати `lamp.brightness = -500`, і лампа почне «виробляти» електроенергію.
2. **Типи зашиті у функції.** Для нового пристрою доведеться знайти й змінити кожен `switch` у проєкті.
3. **Зв'язок неочевидний.** Дивлячись на `lamp`, не зрозуміло, що з нею можна робити.

**ООП** пропонує об'єднати дані та функції, що з ними працюють, в одну сутність — об'єкт. До кінця розділу 7 ми усунемо всі три проблеми.

---

## 2. Об'єкт і this

Перенесімо поведінку всередину об'єкта. Функція, що є властивістю об'єкта, називається **методом**.

```js
const lamp = {
  name: "Лампа",
  isOn: false,

  toggle() {
    this.isOn = !this.isOn;
  },

  describe() {
    return `${this.name}: ${this.isOn ? "увімкнено" : "вимкнено"}`;
  },
};

lamp.toggle();
console.log(lamp.describe());
// → Лампа: увімкнено
```

### Головне правило

> Для звичайної функції `this` визначається **в момент виклику**. Дивіться, що стоїть **ліворуч від крапки**.

Тому одна функція може працювати з різними об'єктами:

```js
const fan = { name: "Вентилятор", isOn: false, describe: lamp.describe };

console.log(fan.describe());
// → Вентилятор: вимкнено
```

| Як викликано | Чому дорівнює `this` |
|---|---|
| `lamp.describe()` | `lamp` — об'єкт перед крапкою |
| `describe()` | `undefined` (у строгому режимі) |
| `describe.call(fan)` | `fan` — указали явно |
| `new Lamp()` | новостворений об'єкт |
| стрілкова функція | `this` із зовнішнього коду, власного немає |

### 🤔 Що виведе цей код?

```js
const describeLamp = lamp.describe;

try {
  console.log(describeLamp());
} catch (error) {
  console.log(error.name);
}
// → TypeError
```

<details>
<summary>Чому саме так?</summary>

Ми скопіювали в змінну саму функцію, без об'єкта. Під час виклику `describeLamp()` ліворуч немає крапки, отже, `this` дорівнює `undefined`, і читання `this.name` спричиняє помилку.

</details>

Те саме відбувається щоразу, коли метод передають кудись як функцію: `setTimeout(lamp.describe, 1000)` або `button.addEventListener("click", lamp.toggle)`.

### Два способи виправити

```js
// 1. Обгорнути виклик у стрілкову функцію: крапка знову на місці
const viaArrow = () => lamp.describe();
console.log(viaArrow());
// → Лампа: увімкнено

// 2. Прив'язати this назавжди
const viaBind = lamp.describe.bind(lamp);
console.log(viaBind());
// → Лампа: увімкнено
```

---

## 3. Прототипи

У будинку багато ламп. Напишемо **фабричну функцію**, що створює їх:

```js
function createLamp(name) {
  return {
    name,
    describe() {
      return `Лампа «${this.name}»`;
    },
  };
}

const a = createLamp("Кухня");
const b = createLamp("Спальня");

console.log(a.describe === b.describe);
// → false
```

Сто ламп — сто однакових функцій `describe`. Хотілося б мати одну спільну. Для цього існує **прототип** — об'єкт, у якому JavaScript шукає властивість, якщо не знайшов її в самому об'єкті.

```js
const lampMethods = {
  describe() {
    return `Лампа «${this.name}»`;
  },
};

const kitchen = Object.create(lampMethods); // прототип kitchen — lampMethods
kitchen.name = "Кухня";

const bedroom = Object.create(lampMethods);
bedroom.name = "Спальня";

console.log(kitchen.describe());
// → Лампа «Кухня»
console.log(kitchen.describe === bedroom.describe);
// → true
console.log(Object.hasOwn(kitchen, "describe"));
// → false
```

У `kitchen` немає власного `describe`, але виклик спрацював. Ось як відбувався пошук:

```mermaid
flowchart LR
    A["kitchen<br/>name: 'Кухня'"] -->|не знайдено| B["lampMethods<br/>describe()"]
    B -->|не знайдено| C["Object.prototype<br/>toString(), ..."]
    C -->|не знайдено| D["null → undefined"]
```

Це **ланцюжок прототипів**. Зверніть увагу: метод знайдено в `lampMethods`, але `this` — це `kitchen`, бо саме він стоїть перед крапкою.

> **Пошук угору працює лише для читання.** Звичайний запис `kitchen.name = "..."` створює або змінює властивість самого об'єкта, а не прототипу.

---

## 4. Класи

Синтаксис `class` автоматизує те, що ми щойно робили вручну: створює об'єкти та пов'язує їх зі спільним прототипом.

```js
class Lamp {
  isOn = false; // поле: у кожного об'єкта своє

  constructor(name) { // виконується під час new
    this.name = name;
  }

  toggle() { // метод: один на всіх, лежить у Lamp.prototype
    this.isOn = !this.isOn;
  }
}

const kitchen = new Lamp("Кухня");
const bedroom = new Lamp("Спальня");

kitchen.toggle();
console.log(kitchen.isOn, bedroom.isOn);
// → true false
```

**Клас** — це креслення, а **екземпляр** — готовий виріб за цим кресленням.

### Що робить `new`

1. Створює порожній об'єкт.
2. Призначає йому прототип `Lamp.prototype`.
3. Додає поля та виконує `constructor`, де `this` — цей новий об'єкт.
4. Повертає об'єкт.

### Під капотом — ті самі прототипи

```js
console.log(typeof Lamp);
// → function
console.log(Object.getPrototypeOf(kitchen) === Lamp.prototype);
// → true
console.log(kitchen.toggle === bedroom.toggle);
// → true
console.log(kitchen instanceof Lamp);
// → true
```

### А як було до класів?

До 2015 року те саме писали через функцію-конструктор. Ви ще зустрінете такий код у старих проєктах:

```js
function OldLamp(name) {
  this.name = name;
  this.isOn = false;
}

OldLamp.prototype.toggle = function () {
  this.isOn = !this.isOn;
};

const oldLamp = new OldLamp("Коридор");
oldLamp.toggle();
console.log(oldLamp.isOn);
// → true
```

Але `class` — не лише коротший запис: його не можна викликати без `new`, код усередині завжди виконується у строгому режимі, і тільки він підтримує приватні поля, про які йтиметься далі.

---

## 5. Інкапсуляція

Повернімося до першої проблеми — `lamp.brightness = -500`. **Інкапсуляція** означає: об'єкт сам відповідає за коректність свого стану й не дає змінювати його напряму.

### Крок 1. Ховаємо дані: `#`

```js
class SimpleLamp {
  #brightness = 100;

  getBrightness() {
    return this.#brightness;
  }
}

const simple = new SimpleLamp();
console.log(simple.getBrightness());
// → 100
console.log(simple.brightness);
// → undefined
```

До приватного поля `#brightness` можна звернутися лише в тілі класу. Спроба зробити це ззовні — синтаксична помилка:

```js
// ❌ SyntaxError
simple.#brightness = -500;
```

> У старому коді приватність позначали підкресленням: `_brightness`. Це лише домовленість, мова її не контролює.

### Крок 2. Контролюємо доступ: `get` і `set`

Геттер і сеттер ззовні виглядають як звичайна властивість, але насправді це методи.

```js
class Lamp {
  #brightness = 100;

  get brightness() {
    return this.#brightness;
  }

  set brightness(value) {
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      throw new RangeError("Яскравість має бути числом від 0 до 100");
    }
    this.#brightness = value;
  }
}

const lamp = new Lamp();

lamp.brightness = 40; // без дужок!
console.log(lamp.brightness);
// → 40

try {
  lamp.brightness = -500;
} catch (error) {
  console.log(error.message);
}
// → Яскравість має бути числом від 0 до 100

console.log(lamp.brightness);
// → 40
```

Якщо оголосити лише `get`, властивість буде доступна **тільки для читання**.

### Крок 3. Спільне для всього класу: `static`

Деякі речі належать не конкретній лампі, а класу загалом: лічильники, константи, альтернативні способи створення.

```js
class Device {
  static #count = 0;

  static get count() {
    return Device.#count;
  }

  static fromJSON(json) {
    const { name } = JSON.parse(json);
    return new Device(name);
  }

  constructor(name) {
    this.name = name;
    Device.#count += 1;
  }
}

const tv = new Device("Телевізор");
const fridge = Device.fromJSON('{"name": "Холодильник"}');

console.log(fridge.name);
// → Холодильник
console.log(Device.count);
// → 2
console.log(tv.count);
// → undefined
```

### ✍️ Вправа (3 хв)

Напишіть клас `Thermostat` із приватним полем `#celsius`. Властивість `celsius` приймає лише значення від 5 до 30, а `fahrenheit` доступна тільки для читання. Формула: `F = C * 9 / 5 + 32`.

<details>
<summary>Розв'язок</summary>

```js
class Thermostat {
  #celsius = 20;

  get celsius() {
    return this.#celsius;
  }

  set celsius(value) {
    if (!Number.isFinite(value) || value < 5 || value > 30) {
      throw new RangeError("Температура має бути від 5 до 30 °C");
    }
    this.#celsius = value;
  }

  get fahrenheit() {
    return (this.#celsius * 9) / 5 + 32;
  }
}

const thermostat = new Thermostat();
thermostat.celsius = 25;
console.log(thermostat.fahrenheit);
// → 77
```

</details>

---

## 6. Успадкування

Лампа й обігрівач мають назву, вмикаються та вимикаються. Щоб не дублювати цей код, винесемо спільне в **батьківський клас**.

```js
class Device {
  #isOn = false;

  constructor(name) {
    this.name = name;
  }

  get isOn() {
    return this.#isOn;
  }

  toggle() {
    this.#isOn = !this.#isOn;
  }

  describe() {
    return `${this.name} (${this.isOn ? "увімк." : "вимк."})`;
  }
}

class Heater extends Device {} // усе успадковано

const heater = new Heater("Обігрівач");
heater.toggle();
console.log(heater.describe());
// → Обігрівач (увімк.)
```

### `super`: звертаємося до батька

```js
class Lamp extends Device {
  constructor(name, color) {
    super(name); // 1. спочатку конструктор батька
    this.color = color; // 2. лише потім this
  }

  describe() { // перевизначаємо метод батька
    return `${super.describe()}, колір: ${this.color}`;
  }
}

const lamp = new Lamp("Торшер", "теплий білий");
console.log(lamp.describe());
// → Торшер (вимк.), колір: теплий білий
console.log(lamp instanceof Lamp, lamp instanceof Device);
// → true true
```

| Запис | Де використовують | Що робить |
|---|---|---|
| `super(...)` | у `constructor` | викликає конструктор батька |
| `super.method()` | у методах | викликає батьківську версію методу |

> **Приватне — означає приватне навіть для нащадків.** `Lamp` не може звернутися до `this.#isOn`, тому користується публічними `isOn` і `toggle()`.

---

## 7. Поліморфізм та абстракція

Залишилася проблема `switch`. Спробуймо інакше: нехай кожен пристрій **сам знає**, скільки споживає.

```js
class Device {
  #isOn = false;

  constructor(name) {
    if (new.target === Device) {
      throw new TypeError("Device — абстрактний клас");
    }
    this.name = name;
  }

  toggle() {
    this.#isOn = !this.#isOn;
  }

  // Спільна логіка для всіх пристроїв
  get power() {
    return this.#isOn ? this.getActivePower() : 0;
  }

  // Кожен нащадок зобов'язаний реалізувати сам
  getActivePower() {
    throw new Error(`${this.constructor.name} має реалізувати getActivePower()`);
  }
}

class Lamp extends Device {
  brightness = 50;

  getActivePower() {
    return (10 * this.brightness) / 100;
  }
}

class Heater extends Device {
  getActivePower() {
    return 1500;
  }
}
```

Тепер рахуємо загальне споживання:

```js
const devices = [new Lamp("Лампа"), new Heater("Обігрівач")];
devices.forEach((device) => device.toggle());

const getTotalPower = (list) => list.reduce((sum, device) => sum + device.power, 0);

console.log(getTotalPower(devices));
// → 1505
```

Додамо новий тип пристрою. **Жодного рядка наявного коду змінювати не треба:**

```js
class Kettle extends Device {
  getActivePower() {
    return 2000;
  }
}

const kettle = new Kettle("Чайник");
kettle.toggle();

console.log(getTotalPower([...devices, kettle]));
// → 3505
```

Ми використали одразу два принципи:

- **Поліморфізм** — однаковий виклик `device.power` дає різний результат залежно від об'єкта.
- **Абстракція** — `getTotalPower` знає лише, *що* вміє пристрій (`power`), але не *як* він це робить.

У JavaScript немає ключового слова `abstract`, тому ми імітували його через `new.target`:

```js
try {
  new Device("Щось незрозуміле");
} catch (error) {
  console.log(error.message);
}
// → Device — абстрактний клас
```

### Качина типізація

> «Якщо щось ходить як качка і крякає як качка — це качка».

JavaScript не перевіряє, від якого класу походить об'єкт. Достатньо, щоб він мав потрібну властивість:

```js
const solarPanel = { name: "Сонячна панель", power: -300 };

console.log(getTotalPower([...devices, solarPanel]));
// → 1205
```

---

## 8. Композиція

Замовник просить: деякі пристрої мають таймер, деякі — датчик руху, деякі — і те, й інше. Спробуємо успадкування:

```text
Device
├── Lamp
│   ├── LampWithTimer
│   ├── LampWithMotionSensor
│   └── LampWithTimerAndMotionSensor   ← ой
└── Heater
    ├── HeaterWithTimer
    └── ...                            ← ой-ой
```

Кожна нова можливість приблизно подвоює кількість класів, а успадкувати від двох батьків JavaScript не дозволяє.

**Композиція** — інший підхід: об'єкт не *є* чимось, а *має* щось. Зробимо можливості окремими об'єктами.

```js
class Timer {
  constructor(minutes) {
    this.minutes = minutes;
  }

  describe() {
    return `таймер на ${this.minutes} хв`;
  }
}

class MotionSensor {
  describe() {
    return "датчик руху";
  }
}

class Device {
  #features;

  constructor(name, features = []) {
    this.name = name;
    this.#features = [...features];
  }

  describe() {
    const list = this.#features.map((feature) => feature.describe());
    return `${this.name}: ${list.join(", ") || "без додаткових функцій"}`;
  }
}

const hallLamp = new Device("Лампа в коридорі", [new MotionSensor(), new Timer(5)]);
const heater = new Device("Обігрівач", [new Timer(60)]);
const tv = new Device("Телевізор");

console.log(hallLamp.describe());
// → Лампа в коридорі: датчик руху, таймер на 5 хв
console.log(heater.describe());
// → Обігрівач: таймер на 60 хв
console.log(tv.describe());
// → Телевізор: без додаткових функцій
```

Два класи можливостей дають будь-які комбінації.

### Що обрати?

```mermaid
flowchart TD
    Q1{"Чи правда, що<br/>B є різновидом A?"} -->|Ні| C["Композиція"]
    Q1 -->|Так| Q2{"Чи можна B використати<br/>всюди, де очікують A?"}
    Q2 -->|Ні| C
    Q2 -->|Так| I["Успадкування"]
```

| | Успадкування | Композиція |
|---|---|---|
| Відношення | «є» (*is-a*): лампа **є** пристроєм | «має» (*has-a*): лампа **має** таймер |
| Коли визначається | під час написання класу | під час створення об'єкта |
| Головний ризик | зміна батька ламає нащадків | більше дрібних об'єктів |

Якщо сумніваєтеся — починайте з композиції.

---

## 9. ООП у браузері

Покажемо пристрої на сторінці. Розділимо обов'язки:

- `Device` зберігає **стан** і нічого не знає про HTML;
- `DeviceCard` відповідає за **відображення** одного пристрою.

Збережіть код як `smart-home.html` і відкрийте в браузері:

```html
<!DOCTYPE html>
<html lang="uk">
  <head>
    <meta charset="UTF-8" />
    <title>Розумний дім</title>
  </head>
  <body>
    <h1>Розумний дім</h1>
    <div id="app"></div>

    <script type="module">
      class Device {
        #isOn = false;

        constructor(name) {
          this.name = name;
        }

        get isOn() {
          return this.#isOn;
        }

        toggle() {
          this.#isOn = !this.#isOn;
        }
      }

      class DeviceCard {
        #device; // композиція: картка МАЄ пристрій
        #button = document.createElement("button");

        constructor(device) {
          this.#device = device;
          // стрілкова функція зберігає this
          this.#button.addEventListener("click", () => this.#handleClick());
          this.#render();
        }

        mount(parent) {
          parent.append(this.#button);
        }

        #handleClick() {
          this.#device.toggle();
          this.#render();
        }

        #render() {
          const { name, isOn } = this.#device;
          this.#button.textContent = `${isOn ? "🟢" : "⚪"} ${name}`;
        }
      }

      const app = document.querySelector("#app");
      const devices = [new Device("Лампа"), new Device("Обігрівач"), new Device("Чайник")];

      devices.forEach((device) => new DeviceCard(device).mount(app));
    </script>
  </body>
</html>
```

Знайдіть у цьому коді все, що ми вивчили: приватні поля, геттер, композицію, збереження `this`, приватні методи.

### 🧪 Експеримент

Замініть рядок з `addEventListener` на такий і натисніть кнопку:

```js
// ❌ Помилка в консолі
this.#button.addEventListener("click", this.#handleClick);
```

Чому виникла помилка? Підказка: розділ 2. Який елемент опинився в ролі `this`?

---

## 10. Пастки

### Пастка 1. Нескінченний сеттер

```js
class BrokenLamp {
  set brightness(value) {
    this.brightness = value; // ❌ сеттер викликає сам себе
  }
}

try {
  new BrokenLamp().brightness = 10;
} catch (error) {
  console.log(error.name);
}
// → RangeError
```

**Рішення:** зберігайте значення в полі з іншою назвою — `this.#brightness`.

### Пастка 2. Приватний масив, який не приватний

```js
class LeakyHome {
  #devices = [];

  get devices() {
    return this.#devices; // ❌ віддали посилання на оригінал
  }
}

const home = new LeakyHome();
home.devices.push("Чужий пристрій");
console.log(home.devices.length);
// → 1
```

**Рішення:** повертайте копію — `return [...this.#devices]`.

### Пастка 3. Стрілкова функція замість методу

```js
const lamp = {
  name: "Лампа",
  getName: () => typeof this, // ❌ this — не lamp
};

console.log(lamp.getName());
// → undefined
```

**Рішення:** у літералі об'єкта використовуйте короткий запис методу — `getName() { ... }`.

### Пастка 4. Клас використано до оголошення

```js
try {
  new Sensor();
} catch (error) {
  console.log(error.name);
}
// → ReferenceError

class Sensor {}
```

**Рішення:** на відміну від функцій, класи слід оголошувати до використання.

### Пастка 5. Клас там, де вистачить функції

```js
// ❌ Немає стану — не потрібен і клас
class PriceCalculator {
  calculate(kilowatts, tariff) {
    return kilowatts * tariff;
  }
}

// ✅
const calculatePrice = (kilowatts, tariff) => kilowatts * tariff;

console.log(calculatePrice(100, 4));
// → 400
```

**Орієнтир:** клас доречний, коли є **стан**, який змінюється, і **правила**, що його захищають.

---

## 11. Шпаргалка

| Що потрібно | Синтаксис |
|---|---|
| Оголосити клас | `class Lamp { }` |
| Створити екземпляр | `new Lamp("Кухня")` |
| Публічне / приватне поле | `isOn = false` / `#isOn = false` |
| Приватний метод | `#render() { }` |
| Геттер / сеттер | `get power() { }` / `set power(value) { }` |
| Статичний член | `static count = 0` |
| Успадкувати | `class Lamp extends Device { }` |
| Викликати конструктор / метод батька | `super(name)` / `super.describe()` |
| Перевірити належність до класу | `lamp instanceof Device` |
| Дізнатися прототип | `Object.getPrototypeOf(lamp)` |
| Зафіксувати `this` | `() => lamp.toggle()` або `lamp.toggle.bind(lamp)` |

| Принцип | Одним реченням | У нашому проєкті |
|---|---|---|
| Інкапсуляція | Об'єкт сам захищає свій стан | `#brightness` і сеттер із перевіркою |
| Успадкування | Нащадок отримує можливості батька | `Lamp extends Device` |
| Поліморфізм | Один виклик — різна поведінка | `device.power` |
| Абстракція | Важливо «що», а не «як» | `getTotalPower` не знає типів |

---

## 12. Самоперевірка

Спершу дайте відповідь самостійно, потім розгорніть підказку.

**1.** Що виведе код?

```js
class Counter {
  static total = 0;
  value = 0;

  increment() {
    this.value += 1;
    Counter.total += 1;
  }
}

const x = new Counter();
const y = new Counter();
x.increment();
x.increment();
y.increment();

console.log(x.value, y.value, Counter.total);
```

<details>
<summary>Відповідь</summary>

`2 1 3`. Поле `value` у кожного екземпляра своє, а статичне `total` — одне на весь клас.

</details>

**2.** Що виведе код?

```js
class Parent {
  constructor() {
    this.setup();
  }

  setup() {}
}

class Child extends Parent {
  status = "початковий";

  setup() {
    this.status = "змінений";
  }
}

console.log(new Child().status);
```

<details>
<summary>Відповідь</summary>

`початковий`. Спочатку виконується конструктор батька, який викликає `setup()`. І лише після завершення `super()` ініціалізуються поля нащадка, перезаписуючи значення. Висновок: не викликайте в конструкторі методи, які можуть бути перевизначені.

</details>

**3.** Клас `Stack` (стек) має методи `push` і `pop`. Чи варто писати `class Stack extends Array`?

<details>
<summary>Відповідь</summary>

Ні. `Stack` отримав би й `splice`, `sort`, `shift` та інші методи, які порушують правила стека. Краще композиція: приватне поле `#items = []` і лише потрібні публічні методи.

</details>

**4.** Чим `lamp.describe` відрізняється від `lamp.describe()`?

<details>
<summary>Відповідь</summary>

Перше — посилання на функцію, друге — її виклик, у якому `this` дорівнює `lamp`.

</details>

**5.** Де фізично зберігається метод `toggle`, якщо `lamp` — екземпляр `Lamp`, а метод оголошено в `Device`?

<details>
<summary>Відповідь</summary>

У `Device.prototype`. Шлях пошуку: `lamp` → `Lamp.prototype` → `Device.prototype`.

</details>

---

## 13. Домашнє завдання

Створіть систему **«Музичний плеєр»**. Оберіть рівень складності: кожен наступний включає попередній.

### Рівень 1. Базовий (60 балів)

- Клас `Track`: назва, виконавець, тривалість у секундах. Тривалість має бути додатним числом.
- Геттер `formattedDuration`: для `185` повертає `"3:05"`.
- Клас `Playlist` із приватним масивом треків, методами `add(track)`, `remove(title)` і геттером `totalDuration`.

### Рівень 2. Середній (+25 балів)

- Абстрактний клас `MediaItem` і нащадки `Track`, `Podcast`, `Audiobook`.
- Кожен нащадок по-своєму реалізує `describe()`.
- `Playlist` працює з будь-яким `MediaItem` без `switch` та `instanceof`.

### Рівень 3. Просунутий (+15 балів)

- Клас `Player`, який **має** `Playlist` і вміє `play()`, `pause()`, `next()`.
- Клас `PlayerView`, який показує плеєр на сторінці.
- `Player` не повинен звертатися до DOM.

### Перевірте себе перед здачею

Цей код для рівня 1 має працювати без змін:

```js
// ❌ Запрацює, коли ви напишете свої класи
const playlist = new Playlist();
playlist.add(new Track("Пісня А", "Гурт 1", 185));
playlist.add(new Track("Пісня Б", "Гурт 2", 60));

console.log(playlist.totalDuration); // 245
playlist.remove("Пісня А");
console.log(playlist.totalDuration); // 60

new Track("Пісня В", "Гурт 3", -5); // має спричинити помилку
```

- [ ] Стан не можна зіпсувати ззовні.
- [ ] Немає дубльованого коду.
- [ ] Для кожного `extends` ви можете сказати «B є різновидом A».
- [ ] Назва кожного методу пояснює, що він робить.

---

## Корисні посилання

- [MDN: Класи](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes)
- [MDN: this](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/this)
- [MDN: Успадкування та ланцюжок прототипів](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain)
- [Сучасний підручник JavaScript (українською)](https://uk.javascript.info/classes)
