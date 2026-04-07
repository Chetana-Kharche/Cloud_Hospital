-- ============================================================
--  Emergency Patient Tracking System — MySQL Schema (AWS RDS)
-- ============================================================

CREATE DATABASE IF NOT EXISTS emergency_db;
USE emergency_db;

-- 1. Users (Admin + Ambulance Staff)
CREATE TABLE users (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100)  NOT NULL,
    email       VARCHAR(150)  NOT NULL UNIQUE,
    password    VARCHAR(255)  NOT NULL,          -- bcrypt hash
    role        ENUM('admin','ambulance','patient') NOT NULL DEFAULT 'ambulance',
    created_at  DATETIME      DEFAULT CURRENT_TIMESTAMP
);

-- 2. Hospitals
CREATE TABLE hospitals (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(150)  NOT NULL,
    address     TEXT,
    phone       VARCHAR(20),
    latitude    DECIMAL(10,8),
    longitude   DECIMAL(11,8),
    created_at  DATETIME      DEFAULT CURRENT_TIMESTAMP
);

-- 3. Doctors
CREATE TABLE doctors (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id  INT           NOT NULL,
    name         VARCHAR(100)  NOT NULL,
    specialization VARCHAR(100),
    available    TINYINT(1)    DEFAULT 1,         -- 1=available, 0=busy
    FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE
);

-- 4. Ambulances
CREATE TABLE ambulances (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    vehicle_no       VARCHAR(20)  NOT NULL UNIQUE,
    driver_name      VARCHAR(100) NOT NULL,
    driver_user_id   INT,
    current_lat      DECIMAL(10,8),
    current_lng      DECIMAL(11,8),
    status           ENUM('available','dispatched','returning') DEFAULT 'available',
    updated_at       DATETIME     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (driver_user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- 5. Patients
CREATE TABLE patients (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    name            VARCHAR(100)  NOT NULL,
    age             INT,
    gender          ENUM('male','female','other'),
    condition_desc  TEXT,
    priority        ENUM('critical','high','medium','low') DEFAULT 'medium',
    status          ENUM('in_transit','admitted','stable','discharged','deceased') DEFAULT 'in_transit',
    ambulance_id    INT,
    hospital_id     INT,
    doctor_id       INT,
    tracking_code   VARCHAR(10)   NOT NULL UNIQUE, -- shared with relatives
    created_at      DATETIME      DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME      DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (ambulance_id) REFERENCES ambulances(id) ON DELETE SET NULL,
    FOREIGN KEY (hospital_id)  REFERENCES hospitals(id)  ON DELETE SET NULL,
    FOREIGN KEY (doctor_id)    REFERENCES doctors(id)    ON DELETE SET NULL
);

-- 6. Live Tracking (GPS history)
CREATE TABLE tracking (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    patient_id  INT           NOT NULL,
    latitude    DECIMAL(10,8) NOT NULL,
    longitude   DECIMAL(11,8) NOT NULL,
    speed_kmh   DECIMAL(5,2)  DEFAULT 0,
    recorded_at DATETIME      DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

-- 7. Patient Reports (PDFs / images → S3 URLs)
CREATE TABLE reports (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    patient_id  INT          NOT NULL,
    file_name   VARCHAR(255),
    file_url    TEXT         NOT NULL,            -- S3 pre-signed / public URL
    file_type   VARCHAR(50),
    uploaded_at DATETIME     DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

-- 8. Alerts log (SNS / SMS history)
CREATE TABLE alerts (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    patient_id  INT,
    alert_type  VARCHAR(50),
    message     TEXT,
    sent_to     VARCHAR(150),
    sent_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE SET NULL
);

-- ── Seed Data ──────────────────────────────────────────────
INSERT INTO users (name, email, password, role) VALUES
('Admin User',  'admin@hospital.com',     '$2b$10$examplehashADMIN',     'admin'),
('Raj Kumar',   'raj@ambulance.com',       '$2b$10$examplehashRAJ',       'ambulance'),
('Priya Singh', 'priya@ambulance.com',     '$2b$10$examplehashPRIYA',     'ambulance');

INSERT INTO hospitals (name, address, phone, latitude, longitude) VALUES
('City General Hospital', 'MG Road, Pune, Maharashtra', '020-12345678', 18.5204, 73.8567),
('Apollo Hospital',       'Nagar Road, Pune',           '020-87654321', 18.5314, 73.8446);

INSERT INTO doctors (hospital_id, name, specialization, available) VALUES
(1, 'Dr. Amit Shah',   'Emergency Medicine', 1),
(1, 'Dr. Neha Patil',  'Cardiology',         1),
(2, 'Dr. Suresh Rao',  'Trauma Surgery',     0);

INSERT INTO ambulances (vehicle_no, driver_name, driver_user_id, status) VALUES
('MH12-AB-1234', 'Raj Kumar',   2, 'available'),
('MH12-CD-5678', 'Priya Singh', 3, 'available');
