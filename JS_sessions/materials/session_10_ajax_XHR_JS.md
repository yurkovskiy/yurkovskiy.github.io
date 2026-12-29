# Лекція: Технологія AJAX та об'єкт XMLHttpRequest

## 1. Вступ до AJAX

**AJAX** (*Asynchronous JavaScript and XML*) — це підхід до побудови інтерактивних інтерфейсів вебзастосунків, який полягає у «фоновому» обміні даними браузера з вебсервером. Завдяки цьому вебсторінка може оновлюватися частково, без повного перезавантаження.

### Головні переваги:

* **Асинхронність:** Користувач може продовжувати взаємодіяти зі сторінкою, поки дані завантажуються у фоні.

* **Швидкодія та економія трафіку:** З сервера завантажуються лише необхідні дані (текст, JSON, XML), а не вся HTML-сторінка з усіма стилями та скриптами.

* **Кращий UX (користувацький досвід):** Інтерфейс стає схожим на настільний застосунок.

## 2. Об'єкт `XMLHttpRequest` (XHR)

Основою класичного AJAX є вбудований у браузер об'єкт **`XMLHttpRequest`**. Він надає API для надсилання HTTP-запитів на сервер та отримання відповідей.

### Базовий приклад створення:

```javascript
const xhr = new XMLHttpRequest();
```

### Властивість `readyState`

Властивість `readyState` відображає поточний стан запиту. Вона може набувати одного з 5 числових значень (від `0` до `4`):

| Значення | Константа | Опис | 
| ----- | ----- | ----- | 
| **0** | `UNSENT` | Об'єкт створено, але метод `open()` ще не викликано. | 
| **1** | `OPENED` | Метод `open()` було викликано. | 
| **2** | `HEADERS_RECEIVED` | Метод `send()` викликано, заголовки та статус відповіді вже отримані. | 
| **3** | `LOADING` | Завантаження даних; властивість `responseText` містить часткові дані. | 
| **4** | `DONE` | Операцію повністю завершено. Дані отримано повністю або сталася помилка. | 

### Подія `readystatechange`

Подія `readystatechange` спрацьовує щоразу, коли змінюється значення властивості `readyState`. Зазвичай нас цікавить момент, коли запит завершено (`readyState === 4`), а сервер повернув успішний статус (наприклад, `status === 200` — OK).

```javascript
xhr.addEventListener('readystatechange', function() {
    // Перевіряємо, чи запит завершено
    if (xhr.readyState === 4) {
        if (xhr.status === 200) {
            console.log("Успішна відповідь отримана!");
        } else {
            console.error("Помилка запиту: " + xhr.status);
        }
    }
});
```

*(Також у сучасному коді замість `readystatechange` часто використовують подію `load`, яка спрацьовує лише один раз — коли запит повністю завершено).*

## 3. Отримання відповіді: `responseText` та `responseXML`

Після завершення запиту дані від сервера доступні у відповідних властивостях об'єкта `xhr`:

* **`responseText`** — повертає відповідь сервера у вигляді звичайного рядка (тексту). Це найпопулярніша властивість, оскільки через неї отримують звичайний текст, HTML-фрагменти та **JSON**.

* **`responseXML`** — якщо сервер повернув коректний XML-документ (із заголовком `Content-Type: text/xml` або `application/xml`), ця властивість автоматично розпарсить його та поверне об'єкт `Document` (DOM-дерево). З ним можна працювати за допомогою стандартних методів: `getElementsByTagName()`, `querySelector()` тощо.

```javascript
// Приклад роботи з responseXML
const xmlDoc = xhr.responseXML;
const titles = xmlDoc.getElementsByTagName("title");
console.log(titles[0].textContent);
```

## 4. Налаштування та метод `send()`

Перед надсиланням запиту його потрібно ініціалізувати методом **`open(method, url, async)`**:

* `method` — HTTP-метод (`"GET"`, `"POST"`, `"PUT"`, `"DELETE"`).

* `url` — адреса ресурсу на сервері.

* `async` — необов'язковий параметр (`true` за замовчуванням для асинхронного запиту).

### Метод `send([body])`

Метод **`send()`** фактично ініціює надсилання запиту на сервер.

* Для **`GET`-запитів** параметри передаються безпосередньо в URL, тому в `send()` передають нічого або `null`:

  ```javascript
  xhr.open('GET', '/api/users?id=10', true);
  xhr.send();
  ```

* Для **`POST`- та `PUT`-запитів** у `send(body)` передається тіло запиту (наприклад, рядок JSON або об'єкт `FormData`). Перед цим зазвичай потрібно вказати заголовок `Content-Type`:

  ```javascript
  xhr.open('POST', '/api/users', true);
  xhr.setRequestHeader('Content-Type', 'application/json; charset=UTF-8');
  xhr.send(JSON.stringify({ name: "Олена", role: "admin" }));
  ```

## 5. AJAX та JSON

Хоча літера "X" у назві AJAX означає XML, сьогодні стандартом де-факто для обміну даними є **JSON** (*JavaScript Object Notation*). Він легший, швидший та нативно підтримується в JavaScript.

Для роботи з JSON використовуються два методи глобального об'єкта `JSON`:

1. **`JSON.parse(text)`** — перетворює JSON-рядок (отриманий з `xhr.responseText`) у повноцінний JavaScript-об'єкт або масив.

2. **`JSON.stringify(obj)`** — перетворює JavaScript-об'єкт у JSON-рядок (для передачі на сервер у методі `send()`).

### Повний приклад GET-запиту з JSON:

```javascript
const xhr = new XMLHttpRequest();

xhr.open('GET', 'https://jsonplaceholder.typicode.com/users/1', true);

xhr.addEventListener('readystatechange', function() {
    if (xhr.readyState === 4 && xhr.status === 200) {
        // Перетворюємо текстову відповідь у JS-об'єкт
        const user = JSON.parse(xhr.responseText);
        console.log(`Користувач: ${user.name}, Email: ${user.email}`);
    }
});

xhr.send();
```

## 6. Короткий конспект (Шпаргалка)

* **AJAX** дозволяє оновлювати частини сторінки без її повного перезавантаження.

* **Етапи роботи з `XMLHttpRequest`:**

  1. Створити екземпляр: `const xhr = new XMLHttpRequest();`

  2. Налаштувати запит: `xhr.open('GET', 'url', true);`

  3. Підписатися на подію: `xhr.addEventListener('readystatechange', ...);`

  4. Надіслати запит: `xhr.send();`

* **Значення `readyState`:** `0` (не відкрито) $\rightarrow$ `1` (відкрито) $\rightarrow$ `2` (заголовки отримано) $\rightarrow$ `3` (завантажується) $\rightarrow$ `4` (готово).

* **`responseText`** — для тексту, HTML та JSON.

* **`responseXML`** — для XML (повертає DOM-об'єкт).

* **`JSON.parse()`** — рядок $\rightarrow$ об'єкт (при отриманні).

* **`JSON.stringify()`** — об'єкт $\rightarrow$ рядок (при відправленні через `send()`).