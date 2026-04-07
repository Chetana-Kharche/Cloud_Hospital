# 🚑 Emergency Patient Tracking System
### B.Tech College Project | Node.js + MySQL + AWS

---

## 📁 FOLDER STRUCTURE

```
emergency-patient-tracking/
│
├── database/
│   └── schema.sql              ← All CREATE TABLE queries + seed data
│
├── backend/
│   ├── server.js               ← Main Express app entry point
│   ├── package.json            ← Dependencies
│   ├── .env.example            ← Template for environment variables
│   │
│   ├── config/
│   │   ├── db.js               ← MySQL connection pool (RDS)
│   │   └── s3.js               ← AWS S3 upload helper
│   │
│   ├── middleware/
│   │   └── auth.js             ← JWT verification middleware
│   │
│   └── routes/
│       ├── auth.js             ← POST /login, /register
│       ├── patients.js         ← GET /patients, POST /addPatient, PUT /:id/status
│       ├── tracking.js         ← POST /updateLocation, GET /live/all
│       ├── reports.js          ← POST /uploadReport, GET /:patient_id
│       ├── ambulances.js       ← GET /ambulances, POST, PUT /:id/status
│       ├── doctors.js          ← GET /doctors, PUT /:id/availability
│       └── alerts.js           ← POST /send (AWS SNS SMS)
│
├── frontend/
│   ├── index.html              ← Login page
│   ├── css/
│   │   └── style.css           ← Global stylesheet
│   ├── js/
│   │   └── api.js              ← Shared API utility functions
│   └── pages/
│       ├── dashboard.html      ← Admin dashboard
│       ├── map.html            ← Live ambulance map (Google Maps)
│       ├── ambulance.html      ← Ambulance staff panel
│       ├── reports.html        ← View patient reports (S3)
│       └── public-track.html   ← Public patient tracking (no login)
│
├── AWS_DEPLOYMENT.md           ← Complete AWS setup guide
├── VIVA_GUIDE.md               ← Viva Q&A preparation
└── README.md                   ← This file
```

---

## 🔌 ALL API ENDPOINTS

### Authentication
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | None | Register new user |
| POST | `/api/auth/login` | None | Login → returns JWT token |

### Patients
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/patients/addPatient` | Staff | Add new patient |
| GET | `/api/patients` | Admin | Get all patients |
| GET | `/api/patients/:id` | Any | Get patient by ID |
| GET | `/api/patients/track/:code` | None | Public tracking by code |
| PUT | `/api/patients/:id/status` | Admin | Update status/doctor/hospital |

### Tracking (GPS)
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/tracking/updateLocation` | Staff | Send GPS coordinates |
| GET | `/api/tracking/:patient_id` | Any | Get GPS history |
| GET | `/api/tracking/live/all` | Any | All active ambulance positions |

### Reports (S3)
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/reports/uploadReport` | Staff | Upload PDF/image to S3 |
| GET | `/api/reports/:patient_id` | Any | Get all reports for patient |

### Ambulances
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/ambulances` | Any | List all ambulances |
| POST | `/api/ambulances` | Admin | Add new ambulance |
| PUT | `/api/ambulances/:id/status` | Staff | Update ambulance status |

### Doctors
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/doctors` | Any | List doctors (filter by hospital/availability) |
| PUT | `/api/doctors/:id/availability` | Admin | Toggle doctor availability |

### Alerts (SNS)
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/alerts/send` | Admin | Send manual SMS alert |
| POST | `/api/alerts/critical` | Any | Send critical patient alert |
| GET | `/api/alerts/:patient_id` | Any | Get alert history |

---

## 🚀 LOCAL DEVELOPMENT SETUP

```bash
# 1. Clone the repository
git clone https://github.com/YOUR_USERNAME/emergency-patient-tracking.git
cd emergency-patient-tracking

# 2. Setup backend
cd backend
cp .env.example .env
# Edit .env with your DB credentials

# 3. Install dependencies
npm install

# 4. Setup database (local MySQL)
mysql -u root -p < ../database/schema.sql

# 5. Start the server
npm run dev    # uses nodemon for auto-restart

# 6. Open in browser
# http://localhost:3000
```

---

## 👥 USER ROLES

| Role | Access | Default Credentials |
|------|--------|---------------------|
| **Admin** | Full dashboard, update patients, assign doctors, send alerts | admin@hospital.com |
| **Ambulance** | Add patients, update GPS, upload reports | raj@ambulance.com |
| **Public** | Track patient by code (no login required) | — |

Default password for demo accounts: `password123`  
*(Change these immediately in production!)*

---

## ⚡ TECH STACK SUMMARY

| Layer | Technology | Why |
|-------|-----------|-----|
| Frontend | HTML + CSS + JS | Simple, no build step needed |
| Backend | Node.js + Express | Fast, non-blocking, huge ecosystem |
| Database | MySQL (AWS RDS) | Relational data, free tier available |
| File Storage | AWS S3 | Cheap, reliable, scalable |
| Auth | JWT tokens | Stateless, works across servers |
| Maps | Google Maps API | Best-in-class mapping |
| SMS | AWS SNS | Easy API, global coverage |
| Hosting | AWS EC2 | Full control, free tier |
| Process Mgmt | PM2 | Auto-restart, zero downtime |
