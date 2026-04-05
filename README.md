# ⚡ Energy Saver App

![logo](assets/logo.png)

A full-stack, AI-powered energy monitoring and management application built with Node.js, Express, and MongoDB.

---

## 🚀 Features

- **📊 Dashboard** — Interactive charts (daily/weekly/monthly) with kWh, cost, and carbon footprint KPIs
- **🤖 AI Recommendations** — Anthropic-powered energy saving tips based on your actual usage data
- **🔌 Device Management** — Full CRUD for tracking energy-consuming appliances with wattage and usage hours
- **📋 Kanban Board** — Drag-and-drop task board for energy maintenance and upgrade projects
- **📈 Energy Log** — Paginated log of energy entries with category filtering and CSV export
- **⚙️ Settings** — Configurable electricity rate, currency, notifications, dashboard, and theme
- **🔐 Authentication** — Secure registration/login with bcrypt password hashing and session management
- **📱 Responsive Design** — Works on desktop, tablet, and mobile

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js ≥ 18 |
| Framework | Express 4 |
| Database | MongoDB + Mongoose |
| Auth | express-session + bcryptjs |
| AI | Anthropic Claude API |
| Frontend | Vanilla JS + Chart.js |
| Fonts | Syne + DM Sans (Google Fonts) |

---

## 📦 Project Structure

```
energy-saver-app/
├── config/
│   ├── database.js        # MongoDB connection
│   └── session.js         # Session configuration
├── controllers/
│   ├── authController.js      # Login, register, profile
│   ├── dashboardController.js # Dashboard page + analytics API
│   ├── deviceController.js    # Device CRUD
│   ├── energyController.js    # Energy log CRUD
│   ├── kanbanController.js    # Kanban board + task API
│   └── settingsController.js  # User settings
├── middleware/
│   ├── auth.js            # requireAuth, requireGuest, attachUser
│   ├── errorHandler.js    # 404 + global error handler
│   └── validate.js        # express-validator rules
├── model/
│   ├── Device.js          # Device schema
│   ├── EnergyEntry.js     # Energy log schema with aggregation statics
│   ├── KanbanTask.js      # Kanban task schema
│   └── User.js            # User schema with bcrypt hooks
├── routes/
│   ├── auth.js
│   ├── dashboard.js
│   ├── devices.js
│   ├── energy.js
│   ├── kanban.js
│   └── settings.js
├── service/
│   ├── aiService.js       # Anthropic API integration + fallback
│   └── energyService.js   # Analytics calculations
├── public/
│   ├── css/
│   │   ├── main.css       # Design system (variables, components)
│   │   ├── auth.css
│   │   ├── dashboard.css
│   │   ├── devices.css
│   │   ├── kanban.css
│   │   └── settings.css
│   └── js/
│       ├── main.js        # Theme, Toast, API helper, export
│       ├── dashboard.js   # Chart.js charts + AI recommendations
│       └── kanban.js      # Drag & drop + task modal
├── scripts/
│   └── seed.js            # Demo data seeder
├── app.js                 # Express app factory
├── server.js              # Entry point + graceful shutdown
├── package.json
└── .env.example
```

---

## ⚡ Quick Start

### 1. Prerequisites

- Node.js ≥ 18
- MongoDB running locally on port 27017

### 2. Clone & Install

```bash
git clone <repo-url>
cd energy-saver-app
npm install
```

### 3. Configure Environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/energy-saver
SESSION_SECRET=change-this-to-a-long-random-string
ANTHROPIC_API_KEY=sk-ant-your-key-here   # Optional — fallback used if not set
NODE_ENV=development
```

### 4. Seed Demo Data (Optional)

```bash
npm run seed
```

Creates a demo account with 90 days of energy data, 8 devices, and sample kanban tasks.

```
Email:    demo@energysaver.app
Password: demo1234
```

### 5. Start the Server

```bash
# Development (auto-restart with nodemon)
npm run dev

# Production
npm start
```

Open [http://localhost:3000](http://localhost:3000)

---

## 🔌 API Reference

### Authentication
| Method | Path | Description |
|--------|------|-------------|
| GET | `/auth/login` | Login page |
| POST | `/auth/login` | Authenticate user |
| GET | `/auth/register` | Register page |
| POST | `/auth/register` | Create account |
| GET | `/auth/logout` | Destroy session |

### Dashboard API
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/dashboard/stats` | KPI stats |
| GET | `/api/dashboard/chart?period=weekly` | Chart data |
| GET | `/api/dashboard/categories` | Category breakdown |
| POST | `/api/dashboard/recommendations` | AI recommendations |

### Devices API
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/devices` | List devices |
| PATCH | `/api/devices/:id/status` | Update device status |

### Energy API
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/energy` | List entries (supports `limit`, `startDate`, `endDate`) |

### Kanban API
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/kanban/tasks` | List all tasks |
| POST | `/api/kanban/tasks` | Create task |
| PATCH | `/api/kanban/tasks/:id` | Update task |
| PATCH | `/api/kanban/tasks/:id/move` | Move task (drag & drop) |
| DELETE | `/api/kanban/tasks/:id` | Delete task |

### Settings API
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/settings` | Get user settings |

---

## 🤖 AI Integration

The app uses the Anthropic Claude API to generate personalized energy-saving recommendations based on:

- Registered devices and their wattage/usage hours
- Monthly energy consumption and cost
- Carbon footprint data

If the `ANTHROPIC_API_KEY` is not configured or the API is unavailable, the app automatically falls back to a curated set of default recommendations.

---

## 🎨 Design System

The UI uses CSS custom properties for easy theming:

- **Fonts**: Syne (display/headings) + DM Sans (body)
- **Colors**: `--primary` (#0ea5e9), `--accent` (#22d3ee), `--success` (#22c55e)
- **Themes**: Light / Dark / Auto (follows OS preference)
- **Components**: Cards, badges, tables, toggles, modals, toast notifications

---

## 🔒 Security

- Passwords hashed with bcrypt (12 rounds)
- Sessions stored in MongoDB with 7-day TTL
- `httpOnly` and `sameSite=lax` cookie flags
- Input validation with express-validator on all forms
- MongoDB ObjectId ownership checks on all CRUD operations
- Security headers: X-Content-Type-Options, X-Frame-Options, X-XSS-Protection

---

## 📄 License

MIT — free to use and modify.