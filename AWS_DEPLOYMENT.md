# ☁️ AWS Deployment Guide — Emergency Patient Tracking System
## Step-by-step for B.Tech Students

---

## 📋 PRE-REQUISITES
- AWS account (free tier works)
- GitHub account
- Your project code ready

---

## STEP 1 — AWS RDS (MySQL Database)

### 1.1 Create the RDS Instance
1. Go to **AWS Console → RDS → Create Database**
2. Choose:
   - Engine: **MySQL 8.0**
   - Template: **Free Tier**
   - DB Instance Identifier: `emergency-db`
   - Master Username: `admin`
   - Master Password: `YourStrongPassword123!`
3. Instance class: `db.t3.micro` (free tier)
4. Storage: 20 GB (default)
5. **Connectivity**:
   - VPC: Default
   - Public Access: **NO** ← very important for security
   - VPC Security Group: Create new → name it `rds-sg`
6. Click **Create Database** — wait ~5 minutes

### 1.2 Configure RDS Security Group
1. Go to **EC2 → Security Groups → rds-sg**
2. **Inbound Rules → Add Rule**:
   - Type: MySQL/Aurora
   - Port: 3306
   - Source: (your EC2 security group — add this after EC2 is created)

### 1.3 Note Your RDS Endpoint
- Go to RDS → Your DB → **Connectivity & Security**
- Copy the **Endpoint** — looks like:
  `emergency-db.xxxxxxxxx.ap-south-1.rds.amazonaws.com`

### 1.4 Initialize the Database
```bash
# From your local machine (if RDS is temporarily public) OR from EC2
mysql -h emergency-db.xxxx.ap-south-1.rds.amazonaws.com -u admin -p emergency_db < database/schema.sql
```

---

## STEP 2 — AWS S3 (File Storage)

### 2.1 Create S3 Bucket
1. Go to **AWS Console → S3 → Create Bucket**
2. Bucket name: `emergency-patient-reports` (must be globally unique — add your name)
3. Region: `ap-south-1` (Mumbai)
4. **Block Public Access**: Keep all CHECKED (files accessed via pre-signed URLs)
5. Click **Create Bucket**

### 2.2 Set Bucket CORS Policy
1. Go to your bucket → **Permissions → CORS**
2. Paste this JSON:
```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "PUT", "POST", "DELETE"],
    "AllowedOrigins": ["*"],
    "ExposeHeaders": []
  }
]
```

### 2.3 Create IAM Role for EC2
1. Go to **IAM → Roles → Create Role**
2. Trusted entity: **AWS service → EC2**
3. Attach policies:
   - `AmazonS3FullAccess`
   - `AmazonSNSFullAccess`
4. Role name: `EC2-Emergency-Role`
5. Create role

---

## STEP 3 — AWS EC2 (Web Server)

### 3.1 Launch EC2 Instance
1. Go to **EC2 → Launch Instance**
2. Settings:
   - Name: `emergency-tracking-server`
   - AMI: **Ubuntu Server 22.04 LTS** (Free Tier)
   - Instance type: `t2.micro` (free tier)
   - Key pair: Create new → `emergency-key` → Download .pem file
3. **Network Settings**:
   - Allow SSH (port 22) from My IP
   - Allow HTTP (port 80)
   - Allow Custom TCP **port 3000** from Anywhere
4. **Advanced Details → IAM Instance Profile**: Select `EC2-Emergency-Role`
5. Click **Launch Instance**

### 3.2 Configure EC2 Security Group
Go to EC2 → Security Groups → your EC2 SG → Edit Inbound Rules:

| Type       | Protocol | Port | Source    |
|------------|----------|------|-----------|
| SSH        | TCP      | 22   | My IP     |
| HTTP       | TCP      | 80   | 0.0.0.0/0 |
| Custom TCP | TCP      | 3000 | 0.0.0.0/0 |

Then add EC2 SG to RDS inbound rules (port 3306).

### 3.3 Connect to EC2
```bash
# On your local machine
chmod 400 emergency-key.pem

ssh -i emergency-key.pem ubuntu@YOUR_EC2_PUBLIC_IP
```

### 3.4 Install Node.js on EC2
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 18 (LTS)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify installation
node --version    # should show v18.x.x
npm --version

# Install Git
sudo apt install git -y

# Install MySQL client (to run schema)
sudo apt install mysql-client -y

# Install PM2 (keeps app running after logout)
sudo npm install -g pm2
```

### 3.5 Upload Your Project
```bash
# On EC2 — clone from GitHub
git clone https://github.com/YOUR_USERNAME/emergency-patient-tracking.git
cd emergency-patient-tracking

# OR upload directly using scp (from local machine):
scp -i emergency-key.pem -r ./emergency-patient-tracking ubuntu@YOUR_EC2_IP:~/
```

### 3.6 Configure Environment Variables
```bash
cd emergency-patient-tracking/backend

# Create .env file (NEVER commit this to GitHub!)
nano .env
```

Paste and fill in your values:
```env
PORT=3000
NODE_ENV=production
JWT_SECRET=change_this_to_a_long_random_string_at_least_32_chars

DB_HOST=emergency-db.xxxx.ap-south-1.rds.amazonaws.com
DB_PORT=3306
DB_NAME=emergency_db
DB_USER=admin
DB_PASS=YourStrongPassword123!

AWS_REGION=ap-south-1
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
S3_BUCKET_NAME=emergency-patient-reports-yourname

GOOGLE_MAPS_API_KEY=your_google_maps_api_key

FRONTEND_URL=http://YOUR_EC2_PUBLIC_IP:3000
```

### 3.7 Initialize Database
```bash
mysql -h YOUR_RDS_ENDPOINT -u admin -p < ~/emergency-patient-tracking/database/schema.sql
# Enter your RDS password when prompted
```

### 3.8 Install Dependencies & Start Server
```bash
cd ~/emergency-patient-tracking/backend
npm install

# Test run first
node server.js
# Should show: 🚑 Emergency Patient Tracking System running on port 3000
# Press Ctrl+C to stop

# Start with PM2 (production — keeps running after logout)
pm2 start server.js --name emergency-app
pm2 startup    # copy and run the command it gives you
pm2 save       # save process list
```

### 3.9 Verify Deployment
Open in your browser:
```
http://YOUR_EC2_PUBLIC_IP:3000
```
You should see the login page!

---

## STEP 4 — AWS SNS (SMS Alerts) — Optional

### 4.1 Setup SNS
1. Go to **SNS → Topics → Create Topic**
2. Type: Standard, Name: `EmergencyAlerts`
3. Copy the **ARN** → paste into `.env` as `SNS_TOPIC_ARN`

### 4.2 Enable SMS Sandbox (for testing)
1. Go to **SNS → Text messaging (SMS)**
2. Add your phone number as a sandbox destination
3. Verify via OTP

### 4.3 Move to Production SMS (for real deployment)
- Request to move out of SMS Sandbox via AWS Support
- This allows sending SMS to any number

---

## STEP 5 — Google Maps API Key

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a new project
3. Enable **Maps JavaScript API**
4. Go to **Credentials → Create API Key**
5. Restrict the key to your EC2 IP for security
6. Replace `YOUR_GOOGLE_MAPS_API_KEY` in:
   - `/frontend/pages/map.html`
   - `/frontend/pages/public-track.html`

---

## STEP 6 — PM2 Process Management

```bash
# Check app status
pm2 status

# View logs
pm2 logs emergency-app

# Restart after code changes
pm2 restart emergency-app

# Stop app
pm2 stop emergency-app

# Auto-start on EC2 reboot
pm2 startup
pm2 save
```

---

## 🔒 SECURITY BEST PRACTICES

| Practice | How |
|----------|-----|
| Never expose RDS publicly | Set Public Access = NO |
| Use env variables | Never hardcode passwords in code |
| Restrict SSH | Only from your IP in Security Group |
| Use IAM roles | Never put AWS keys directly on EC2 |
| HTTPS in production | Use AWS Certificate Manager + Load Balancer |
| .gitignore .env | Add .env to .gitignore — never push to GitHub |

### .gitignore file (create this in root):
```
backend/.env
backend/node_modules/
*.pem
*.log
```

---

## 🧪 TESTING YOUR APIS

You can test with **curl** or **Postman**:

```bash
# Health check
curl http://YOUR_EC2_IP:3000/api/health

# Login
curl -X POST http://YOUR_EC2_IP:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@hospital.com","password":"password123"}'

# Get all patients (use token from login response)
curl http://YOUR_EC2_IP:3000/api/patients \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Update location
curl -X POST http://YOUR_EC2_IP:3000/api/tracking/updateLocation \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{"patient_id":1,"latitude":18.5204,"longitude":73.8567}'
```

---

## 💰 AWS Free Tier Limits (won't be charged if you stay within)

| Service | Free Tier |
|---------|-----------|
| EC2 t2.micro | 750 hours/month |
| RDS db.t3.micro | 750 hours/month |
| S3 | 5 GB storage, 20K GET, 2K PUT |
| SNS | 1 million publishes free |

**⚠️ IMPORTANT**: Stop/delete instances after demo to avoid charges!

```bash
# To stop EC2 (not delete — preserves data)
# AWS Console → EC2 → Select Instance → Instance State → Stop

# To stop RDS
# AWS Console → RDS → Select DB → Actions → Stop temporarily
```
