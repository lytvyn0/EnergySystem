
# EnergySystem

## Опис проєкту

EnergySystem — вебзастосунок для аналізу енергоспоживання
домогосподарств та моделювання роботи систем резервного живлення
під час відключень електроенергії.

## Основні можливості

- Реєстрація та авторизація користувачів.
- Керування домогосподарствами.
- Додавання та редагування побутових приладів.
- Налаштування акумуляторів та інверторів.
- Керування сонячними панелями.
- Налаштування тарифів на електроенергію.
- Створення графіків відключень.
- Розрахунок енергоспоживання та вартості.
- Розрахунок автономності резервного живлення.
- Добова симуляція роботи енергосистеми.
- Візуалізація результатів за допомогою графіків.
- Збереження та перегляд історії симуляцій.
- Керування особистим профілем.

## Використані технології

### Frontend

- React
- TypeScript
- Vite
- Zustand
- Axios
- React Router
- Chart.js
- Lucide React
- CSS

### Backend

- Node.js
- Express
- TypeScript
- REST API
- Supabase Auth
- Express Rate Limit

### База даних

- PostgreSQL
- Supabase
- Row Level Security (RLS)

### Інструменти розробки

- Visual Studio Code
- Git
- Docker
- Postman
- Supabase CLI

## Структура проєкту

    EnergySystem/
    ├── backend/
    │   └── src/
    │       ├── routes/
    │       ├── services/
    │       ├── middleware/
    │       └── index.ts
    ├── frontend/
    │   └── src/
    │       ├── components/
    │       ├── layouts/
    │       ├── pages/
    │       ├── services/
    │       ├── store/
    │       ├── styles/
    │       └── types/
    ├── database/
    │   └── schema.sql
    ├── docs/
    └── README.md

## Встановлення та запуск

Необхідно встановити Node.js та створити проєкт Supabase.

### Backend

    cd backend
    npm install
    npm run dev

Адреса сервера: http://localhost:3001

### Frontend

    cd frontend
    npm install
    npm run dev

Адреса застосунку: http://localhost:5173

## Налаштування середовища

Створіть файли .env у папках backend та frontend
на основі відповідних файлів .env.example.

Заповніть параметри підключення до Supabase.

## База даних

Структура бази даних зберігається у database/schema.sql.

База даних містить 12 основних таблиць:

- profiles
- households
- devices
- backup_systems
- batteries
- inverters
- solar_panels
- tariffs
- outages
- schedules
- simulations
- simulation_results

Для захисту даних користувачів використовуються політики RLS.

## Перевірка та збірка

Backend:

    npx tsc --noEmit

Frontend:

    npm run build

Результат збірки Frontend зберігається у папці dist.

## Особливості моделювання

Симуляція виконується протягом 24 годин із погодинним
розрахунком навантаження, сонячної генерації, заряду
акумулятора та доступності зовнішньої електромережі.

Сонячна генерація розраховується за спрощеною
математичною моделлю без урахування реальних погодних умов.

Результати є розрахунковими, а не фактичними вимірюваннями.

## Документація REST API

Детальний опис API-маршрутів, параметрів запитів,
форматів відповідей та авторизації:

[Документація REST API](docs/API.md)