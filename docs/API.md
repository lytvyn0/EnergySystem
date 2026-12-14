# EnergySystem — документація REST API

## 1. Загальна інформація

Backend: Node.js, Express, TypeScript; база даних та авторизація: Supabase.
Локальна адреса: `http://localhost:3001` (порт може бути змінено через PORT).
Формат запитів і відповідей: JSON. Для POST та PUT використовується `Content-Type: application/json`.

Захищені маршрути потребують заголовка `Authorization: Bearer <accessToken>`. Реєстрація, вхід, перевірка стану сервера та обидва маршрути `/api/energy` не мають authMiddleware у наданому коді. Решта маршрутів захищені. Доступ до записів забезпечується перевірками власника та/або політиками RLS.

Типова відповідь: `{"status":"success", ...}`. Помилка: `{"status":"error","message":"..."}`; окремі помилки авторизації також містять `code`.

| HTTP | Значення |
|---|---|
| 200 | Успішне виконання |
| 201 | Створення запису |
| 400 | Некоректні параметри або помилка операції БД |
| 401 | Невірні облікові дані або поточний пароль |
| 403 | Пошта не підтверджена при вході |
| 404 | Запис не знайдено або недоступний |
| 409 | Конфлікт унікальності |
| 500 | Внутрішня помилка |

Реєстрація, вхід та зміна пароля використовують обмежувачі частоти запитів. Їх точні ліміти та формат відповіді не наведено, оскільки файл middleware не входив до наданих матеріалів.

## 2. Стан сервера

| Метод | Маршрут | Успішна відповідь |
|---|---|---|
| GET | `/` | 200: project, status, message |
| GET | `/api/health` | 200: status=ok, server=running, database=connected |

Health виконує запит до households; при помилці повертає 500.

## 3. Авторизація та профіль

| Метод | Маршрут | Тіло запиту | Успішна відповідь |
|---|---|---|---|
| POST | `/api/auth/register` | email, password, fullName, username | 201: message, user, session |
| POST | `/api/auth/login` | email, password | 200: message, user (id, email), accessToken, refreshToken |
| GET | `/api/auth/profile` | — | 200: profile (включно з email) |
| PUT | `/api/auth/profile` | fullName, username | 200: message, profile |
| PUT | `/api/auth/password` | currentPassword, newPassword | 200: message |

Приклад реєстрації:

```json
{"email":"demo@example.com","password":"ExamplePassword123","fullName":"Тестовий користувач","username":"demo_user"}
```

Пошта та username нормалізуються до нижнього регістру. Username: 3–30 латинських літер, цифр або підкреслень. Пароль: мінімум 8 символів. Реєстрація перевіряє унікальність через check_registration; конфлікти EMAIL_EXISTS та USERNAME_EXISTS повертають 409. Непідтверджена пошта при вході: 403 EMAIL_NOT_CONFIRMED. При оновленні профілю повне ім'я має бути непорожнім і не довшим за 100 символів; відповідь PUT не додає email окремо. Зміна пароля перевіряє поточний пароль, новий має відрізнятися та містити мінімум 8 символів. Після зміни сервер намагається завершити всі сесії; помилка завершення лише журналюється. Окремих маршрутів refresh/logout у наданому коді немає.

## 4. Домогосподарства

| Метод | Маршрут | Успішна відповідь |
|---|---|---|
| GET | `/api/households` | 200: households[] |
| POST | `/api/households` | 201: household |
| PUT | `/api/households/:id` | 200: household |
| DELETE | `/api/households/:id` | 200: message |

POST/PUT: `{"name":"Будинок 1","address":"Приклад адреси"}`. name — непорожній рядок; address — рядок, null або відсутнє поле. Власник визначається сервером. Список сортується за датою створення від нових до старих.

## 5. Побутові прилади

| Метод | Маршрут | Успішна відповідь |
|---|---|---|
| GET | `/api/devices/:householdId` | 200: devices[] |
| POST | `/api/devices/:householdId` | 201: device |
| PUT | `/api/devices/:householdId/:id` | 200: device |
| DELETE | `/api/devices/:householdId/:id` | 200: message |

POST/PUT:
```json
{"name":"Холодильник","category":"Побутова техніка","power_w":100,"startup_power_w":300,"quantity":1,"hours_per_day":2,"priority":1,"is_active":true}
```

Валідація: name 2–100 символів після обрізання пробілів; category — рядок до 100 символів; power_w 1–100000 Вт; startup_power_w від power_w до 500000 Вт; quantity ціле 1–1000; hours_per_day 0–24; priority ціле 1–3; is_active — boolean. Список сортується за назвою.

## 6. Резервне живлення

| Метод | Маршрут | Успішна відповідь |
|---|---|---|
| GET | `/api/backup/:householdId` | 200: systems[] |
| POST | `/api/backup/:householdId` | 201: system |
| PUT | `/api/backup/systems/:systemId` | 200: system |
| DELETE | `/api/backup/systems/:systemId` | 200: message |
| POST | `/api/backup/systems/:systemId/batteries` | 201: item |
| PUT | `/api/backup/systems/:systemId/batteries/:id` | 200: item |
| DELETE | `/api/backup/systems/:systemId/batteries/:id` | 200: message |
| POST | `/api/backup/systems/:systemId/inverters` | 201: item |
| PUT | `/api/backup/systems/:systemId/inverters/:id` | 200: item |
| DELETE | `/api/backup/systems/:systemId/inverters/:id` | 200: message |

Системи повертаються разом із вкладеними batteries та inverters. Окремого GET для обладнання немає.

Система (POST/PUT):
```json
{"name":"Резервна система","system_type":"hybrid"}
```
Типи: ups, battery_inverter, hybrid.

Акумулятор (POST/PUT):
```json
{"name":"Акумулятор","battery_type":"LiFePO4","capacity_wh":1000,"voltage_v":12,"depth_of_discharge":0.8,"state_of_health":1,"initial_charge":1}
```
Типи: LiFePO4, Li-ion, AGM, GEL, Other. Ємність 1–10000000 Вт·год, напруга 1–1000 В, глибина розряду 0.01–1, стан здоров'я та початковий заряд 0–1.

Інвертор (POST/PUT):
```json
{"name":"Інвертор","rated_power_w":1000,"peak_power_w":2000,"efficiency":0.9}
```
Номінальна потужність 1–1000000 Вт; пікова — від номінальної до 5000000 Вт; ККД 0.01–1. Назви системи й обладнання: 2–100 символів після обрізання пробілів.

## 7. Сонячні панелі

| Метод | Маршрут | Успішна відповідь |
|---|---|---|
| GET | `/api/solar/:systemId` | 200: panels[] |
| POST | `/api/solar/:systemId` | 201: panel |
| PUT | `/api/solar/:systemId/:id` | 200: panel |
| DELETE | `/api/solar/:systemId/:id` | 200: message |

POST/PUT:
```json
{"name":"Сонячна панель","power_w":450,"quantity":1,"efficiency":0.85}
```
Назва 2–100 символів після обрізання пробілів; потужність більше 0 і до 10000 Вт; кількість ціла 1–10000; efficiency більше 0 і до 1. Список сортується за назвою.

## 8. Тарифи

| Метод | Маршрут | Успішна відповідь |
|---|---|---|
| GET | `/api/tariffs/:householdId` | 200: tariffs[] |
| POST | `/api/tariffs/:householdId` | 201: tariff |
| PUT | `/api/tariffs/:householdId/:id` | 200: tariff |
| DELETE | `/api/tariffs/:householdId/:id` | 200: message |

POST/PUT:
```json
{"name":"Двозонний тариф","day_rate":4.32,"night_rate":2.16,"night_start":"23:00","night_end":"07:00"}
```
Ціни наведені як тестові значення, а не підтверджені чинні тарифи. Назва 2–100 символів після обрізання пробілів; ставки 0–1000 грн/кВт·год; час HH:mm, початок і кінець різні. Типові значення нічного періоду 23:00–07:00. Валюта встановлюється сервером: UAH.

## 9. Графіки відключень

| Метод | Маршрут | Успішна відповідь |
|---|---|---|
| GET | `/api/outages/:householdId` | 200: outages[] |
| POST | `/api/outages/:householdId` | 201: outage |
| PUT | `/api/outages/:householdId/:id` | 200: outage |
| DELETE | `/api/outages/:householdId/:id` | 200: message |

POST/PUT:
```json
{"start_at":"2026-12-14T08:00:00+02:00","end_at":"2026-12-14T12:00:00+02:00","description":"Планове відключення"}
```
Дати мають бути коректними, кінець пізніше початку. description необов'язковий, null або рядок до 500 символів. Сервер перетворює дати на ISO UTC. Список сортується за start_at.

## 10. Калькулятор енергоспоживання

`POST /api/energy/calculate` — без авторизації, не зберігає результати.

```json
{
  "devices":[{"name":"Холодильник","powerW":100,"startupPowerW":300,"quantity":1,"hoursPerDay":2}],
  "battery":{"capacityWh":1000,"depthOfDischarge":0.8,"stateOfHealth":1,"initialCharge":1},
  "inverter":{"ratedPowerW":1000,"peakPowerW":2000,"efficiency":0.9},
  "tariff":{"dayRate":4.32,"nightRate":2.16,"nightShare":0.3}
}
```

Обов'язкові devices (непорожній масив), battery, inverter. tariff необов'язковий. Для приладів: name рядок, powerW >= 0.01, startupPowerW >= 0, quantity додатне ціле, hoursPerDay 0–24. Для батареї: capacityWh >= 0.01, depthOfDischarge 0.01–1, stateOfHealth та initialCharge 0–1. Для інвертора: ratedPowerW >= 0.01, peakPowerW >= ratedPowerW, efficiency 0.01–1. Ставки тарифу невід'ємні, nightShare 0–1. Усі числові значення мають бути скінченними.

Відповідь 200: status та results:

| Поле results | Значення |
|---|---|
| dailyEnergyKwh | Добове споживання, кВт·год |
| monthlyEnergyKwh | Споживання за 30 днів |
| totalPowerW | Сумарна потужність, Вт |
| startupPowerW | Пускова потужність, Вт |
| usableCapacityWh | Доступна ємність, Вт·год |
| autonomyHours | Автономність, год; null при перевантаженні або невизначеному результаті |
| ratedOverload | Перевищення номінальної потужності (boolean) |
| startupOverload | Перевищення пускової потужності (boolean) |
| dailyCostUah | Добова вартість, грн; null без тарифу |
| monthlyCostUah | Вартість за 30 днів, грн; null без тарифу |

## 11. Симулятор

`POST /api/energy/simulate` — без авторизації, без збереження.

```json
{
  "devices":[{"name":"Холодильник","powerW":100,"startupPowerW":300,"quantity":1,"startHour":8,"endHour":10}],
  "battery":{"capacityWh":1000,"depthOfDischarge":0.8,"stateOfHealth":1,"initialCharge":1},
  "inverter":{"ratedPowerW":1000,"peakPowerW":2000,"efficiency":0.9},
  "solarPanels":[{"powerW":450,"quantity":1,"efficiency":0.85}],
  "outages":[{"startHour":8,"endHour":12}],
  "tariff":{"dayRate":4.32,"nightRate":2.16,"nightStart":23,"nightEnd":7}
}
```

Усі шість полів обов'язкові; масиви можуть бути порожніми. Валідація батареї, інвертора та потужності приладів аналогічна калькулятору. Замість hoursPerDay задається період: початок ціле 0–23, кінець ціле 0–24, значення різні. Це також стосується відключень та нічного тарифу. Панелі: powerW >= 0.01, quantity додатне ціле, efficiency 0.01–1. Ставки невід'ємні.

Відповідь 200: status, summary, hourlyResults. Маршрут передає результат функції simulateEnergySystem. Детальний контракт цієї функції потребує її вихідного файлу; наведені нижче поля підтверджені кодом збереження.

## 12. Історія симуляцій

| Метод | Маршрут | Успішна відповідь |
|---|---|---|
| POST | `/api/simulations` | 201: message, simulationId, summary, hourlyResults |
| GET | `/api/simulations` | 200: simulations[] |
| GET | `/api/simulations/:id` | 200: simulation, hourlyResults[] |
| DELETE | `/api/simulations/:id` | 200: message |

POST приймає тіло симулятора з двома додатковими полями: householdId (ідентифікатор власного домогосподарства) та name (непорожня назва). Сервер повторно виконує симуляцію та атомарно зберігає дані через RPC save_energy_simulation.

Поля загального запису: household_id, name, duration_hours, total_energy_kwh, total_cost, peak_load_w, has_overload, input_snapshot. Вони формуються з summary.durationHours, totalEnergyKwh, totalCostUah, peakLoadW, hasOverload та вхідних параметрів.

Погодинні поля, які передаються до БД:

| Поле БД | Поле результату симулятора |
|---|---|
| hour_index | hour |
| load_w | loadW |
| energy_kwh | energyKwh |
| battery_charge_percent | batteryChargePercent |
| solar_generation_w | solarGenerationW |
| grid_available | gridAvailable |
| overload | overload |
| cost | cost |

Історія сортується за created_at (нові спочатку), погодинні записи — за hour_index. GET деталей повертає записи БД, а не той самий формат, що POST симуляції. Доступ до історії та видалення залежить від RLS. Окремі значення енергії з мережі та непокритого споживання не передаються в погодинні записи RPC у цьому коді.

## 13. Приклад запиту PowerShell

```powershell
Invoke-RestMethod -Uri 'http://localhost:3001/api/health'
$headers = @{ Authorization = "Bearer $token" }
Invoke-RestMethod -Uri 'http://localhost:3001/api/households' -Headers $headers
```

Змінна $token має містити accessToken, отриманий після входу. Не публікуйте токени, паролі та ключі Supabase.

## 14. Примітки до розгортання

- У authRoutes.ts адреса підтвердження пошти наразі жорстко задана як http://localhost:5173/login; для публічного розгортання її потрібно замінити на адресу frontend та налаштувати дозволені redirect URL у Supabase.
- У index.ts використано cors() без обмеження джерел. Для публічного розгортання доцільно обмежити дозволені origins.
- Документація описує наданий вихідний код маршрутів та index.ts, а не результати нового інтеграційного тестування. Приклади JSON є демонстраційними. Ідентифікатори в шляхах необхідно замінити на реальні значення.
