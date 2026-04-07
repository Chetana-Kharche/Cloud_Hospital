# 🎓 VIVA PREPARATION GUIDE
## Emergency Patient Tracking System

---

## 🏗️ SYSTEM ARCHITECTURE

```
Patient/Relative         Ambulance Staff           Hospital Admin
      |                        |                         |
      | (Public URL)           | (Staff Login)           | (Admin Login)
      v                        v                         v
 ┌─────────────────────────────────────────────────────────────┐
 │               FRONTEND (HTML + CSS + JS)                    │
 │  public-track.html  |  ambulance.html  |  dashboard.html    │
 └──────────────────────────────┬──────────────────────────────┘
                                │ HTTP REST API calls
                                v
 ┌─────────────────────────────────────────────────────────────┐
 │          BACKEND (Node.js + Express) on AWS EC2             │
 │                                                             │
 │  /api/auth      → JWT login/register                        │
 │  /api/patients  → CRUD patient records                      │
 │  /api/tracking  → GPS location updates                      │
 │  /api/reports   → File upload via multer                    │
 │  /api/alerts    → SNS SMS notifications                     │
 └────────┬─────────────────────────────┬───────────────────────┘
          │                             │
          v                             v
 ┌─────────────────┐          ┌─────────────────────┐
 │  AWS RDS        │          │  AWS S3             │
 │  (MySQL DB)     │          │  (Report Files)     │
 │                 │          │                     │
 │  - users        │          │  PDF/Images stored  │
 │  - patients     │          │  with unique keys   │
 │  - ambulances   │          └─────────────────────┘
 │  - tracking     │
 │  - reports      │          ┌─────────────────────┐
 │  - alerts       │          │  AWS SNS            │
 └─────────────────┘          │  (SMS Alerts)       │
                              └─────────────────────┘
```

---

## ❓ EXPECTED VIVA QUESTIONS & ANSWERS

### Q1: What is the purpose of this project?
**Answer**: This system tracks emergency patients in real-time from when they enter an ambulance until they are admitted to a hospital. It allows ambulance staff to add patient details and share GPS location, hospital admins to monitor all patients and assign doctors, and relatives to track the patient using a simple code — without needing to call anyone.

---

### Q2: Why did you use Node.js and Express?
**Answer**: Node.js is fast, lightweight, and handles many concurrent connections efficiently using its non-blocking event loop. This is critical for a real-time system where many ambulances might send GPS updates simultaneously. Express.js simplifies creating REST API endpoints with minimal code.

---

### Q3: What is JWT and why did you use it?
**Answer**: JWT stands for JSON Web Token. It's a secure way to authenticate users without storing session data on the server. When a user logs in, the server creates a digitally signed token containing the user's ID, name, and role. This token is sent with every API request in the Authorization header. The server verifies the signature to confirm identity — no database lookup needed for every request.

---

### Q4: Why AWS RDS instead of a local MySQL database?
**Answer**: RDS is a managed database service. AWS handles backups, patching, scaling, and high availability automatically. It also provides Multi-AZ deployment for disaster recovery. For a real emergency system, uptime is critical — we cannot afford the database to go down. RDS provides 99.95% uptime SLA.

---

### Q5: How does file upload to S3 work?
**Answer**: 
1. Ambulance staff selects a file (PDF/image) on the frontend
2. JavaScript sends it as multipart/form-data to our backend API
3. `multer` library parses the incoming file and stores it in memory (memoryStorage)
4. We use the AWS SDK's `PutObjectCommand` to upload the buffer to S3
5. S3 returns a URL which we save in the MySQL `reports` table
6. Admins can click the URL to view/download the file

---

### Q6: What are Security Groups in AWS?
**Answer**: Security Groups act as virtual firewalls for EC2 and RDS instances. They control which IP addresses and ports can send/receive traffic. In our project:
- EC2 Security Group allows: port 22 (SSH), port 3000 (app)  
- RDS Security Group allows: port 3306 ONLY from the EC2 security group (not public internet)
This ensures the database is never directly accessible from outside.

---

### Q7: Why is RDS not made publicly accessible?
**Answer**: Exposing RDS to the public internet would allow anyone to attempt to connect to the database directly, making it vulnerable to brute-force attacks and SQL injection from external sources. By keeping it private and only allowing connections from our EC2 instance, we follow the principle of defense in depth.

---

### Q8: What is the Tracking Code and how does it work?
**Answer**: When a patient is added by ambulance staff, the system generates a random 8-character alphanumeric code like `PT-3X9KQ`. This code is stored in the `patients` table as a unique identifier. Staff share this code with relatives, who visit the public tracking page, enter the code, and see real-time patient status, GPS location, and hospital information — without needing to create an account.

---

### Q9: How does real-time GPS tracking work?
**Answer**: 
1. Ambulance app calls `navigator.geolocation.getCurrentPosition()` (browser GPS API)
2. The coordinates are sent to `POST /api/tracking/updateLocation`
3. Backend inserts the coordinates into the `tracking` table (GPS history)
4. Backend also updates `ambulances.current_lat/lng` for the latest position
5. Admin dashboard and public tracker poll this data every 10–15 seconds
6. Google Maps API renders the ambulance as a marker and updates its position

---

### Q10: What is PM2 and why is it used?
**Answer**: PM2 is a process manager for Node.js. Without it, if our Node.js server crashes or the EC2 instance reboots, the app stays down. PM2 automatically restarts the app if it crashes, starts it on system boot, provides log management, and supports zero-downtime reloads for code updates.

---

### Q11: What are the database relationships?
**Answer**:
- `patients.ambulance_id` → Foreign Key → `ambulances.id` (which ambulance carries the patient)
- `patients.hospital_id`  → Foreign Key → `hospitals.id`  (destination hospital)
- `patients.doctor_id`    → Foreign Key → `doctors.id`    (assigned doctor)
- `tracking.patient_id`   → Foreign Key → `patients.id`   (GPS history belongs to a patient)
- `reports.patient_id`    → Foreign Key → `patients.id`   (files belong to a patient)
- `doctors.hospital_id`   → Foreign Key → `hospitals.id`  (doctor works at a hospital)

---

### Q12: How does AWS SNS work for SMS alerts?
**Answer**: AWS SNS (Simple Notification Service) lets us send SMS messages to any phone number via API. When a patient is marked critical, we call the SNS PublishCommand with the phone number and message. SNS routes it through telecom carriers. This is useful for alerting hospitals before a patient arrives so they can prepare the emergency team, equipment, and operating rooms.

---

### Q13: What is the role of multer in file uploads?
**Answer**: Multer is a Node.js middleware for handling `multipart/form-data`, which is the encoding type used for file uploads. It intercepts the incoming HTTP request, extracts the file data, and makes it available as `req.file` in our route handler. We configured it with `memoryStorage()` so the file is held in RAM as a Buffer, which we then directly pass to the S3 upload function — avoiding any temporary disk writes.

---

### Q14: How would you scale this system for a whole city/state?
**Answer**: 
- **EC2**: Use an Auto Scaling Group with a Load Balancer (ALB) to handle traffic spikes
- **RDS**: Enable Multi-AZ deployment + Read Replicas for heavy reads
- **WebSockets**: Replace polling with Socket.io for true real-time push updates
- **Caching**: Add Redis (ElastiCache) to cache frequent queries like active patients list
- **CDN**: Put CloudFront in front of S3 for faster file delivery
- **Microservices**: Split tracking, alerts, and patient management into separate services

---

## 📊 SYSTEM FLOW DIAGRAM (for whiteboard)

```
AMBULANCE STAFF              BACKEND (EC2)           DATABASE (RDS/S3)
      |                           |                         |
      |-- POST /addPatient ------>|                         |
      |                           |-- INSERT patients ----->|
      |<-- { tracking_code } -----|<-- patient_id ----------|
      |                           |                         |
      |-- POST /updateLocation -->|                         |
      |                           |-- INSERT tracking ----->|
      |                           |-- UPDATE ambulances --->|
      |                           |                         |
      |-- POST /uploadReport ---->|                         |
      |   (multipart/form-data)   |-- PutObject to S3 ----->|
      |                           |-- INSERT reports ------->|
      |                           |                         |

ADMIN DASHBOARD              BACKEND (EC2)           DATABASE (RDS)
      |                           |                         |
      |-- GET /patients ---------->|                         |
      |                           |-- SELECT w/ JOINs ----->|
      |<-- [ all patients ] -------|<-- rows ----------------|
      |                           |                         |
      |-- PUT /patients/:id/status>|                         |
      |                           |-- UPDATE patients ------>|
      |                           |-- UPDATE doctors ------->|

PATIENT/RELATIVE             BACKEND (EC2)           DATABASE (RDS)
      |                           |                         |
      |-- GET /patients/track/:code>|                       |
      |                           |-- SELECT by code ------->|
      |<-- { status, GPS, hosp } --|<-- patient data --------|
```

---

## 🔑 KEY TECHNICAL TERMS TO KNOW

| Term | Simple Explanation |
|------|--------------------|
| REST API | A way for frontend and backend to communicate using HTTP methods (GET, POST, PUT, DELETE) |
| JWT | A secure token used to prove identity without storing sessions |
| Middleware | Code that runs between receiving a request and sending a response |
| Foreign Key | A link between two database tables |
| EC2 | Amazon's virtual server — where our Node.js app runs |
| RDS | Amazon's managed MySQL database service |
| S3 | Amazon's file/object storage service |
| SNS | Amazon's notification service for sending SMS/email |
| IAM Role | AWS permission system — gives EC2 access to S3/SNS without hardcoded keys |
| Security Group | AWS virtual firewall controlling network traffic |
| PM2 | Node.js process manager — keeps app running 24/7 |
| multer | Node.js library for handling file uploads |
| bcrypt | Algorithm for securely hashing passwords |
| GPS Polling | Frontend repeatedly asking backend for latest coordinates |
