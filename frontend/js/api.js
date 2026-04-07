// js/api.js — Shared API utilities for all pages

const API_BASE = 'http://localhost:3000/api';

// ── Token helpers ─────────────────────────────────────────────
function getToken()           { return localStorage.getItem('ept_token'); }
function setToken(t)          { localStorage.setItem('ept_token', t); }
function getUser()            { return JSON.parse(localStorage.getItem('ept_user') || 'null'); }
function setUser(u)           { localStorage.setItem('ept_user', JSON.stringify(u)); }
function clearAuth()          { localStorage.removeItem('ept_token'); localStorage.removeItem('ept_user'); }

function isLoggedIn()         { return !!getToken(); }
function isAdmin()            { const u = getUser(); return u && u.role === 'admin'; }
function isAmbulance()        { const u = getUser(); return u && u.role === 'ambulance'; }

// Redirect if not logged in
function requireAuth()        { if (!isLoggedIn()) { window.location.href = '/'; } }
// Redirect if not admin
function requireAdmin()       { requireAuth(); if (!isAdmin()) window.location.href = '/pages/ambulance.html'; }

// ── Fetch wrapper ─────────────────────────────────────────────
async function apiFetch(endpoint, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = 'Bearer ' + token;

  const res  = await fetch(API_BASE + endpoint, { ...options, headers });
  const data = await res.json();

  if (res.status === 401 || res.status === 403) {
    clearAuth();
    window.location.href = '/';
    return;
  }
  return data;
}

// ── Auth API ──────────────────────────────────────────────────
async function apiLogin(email, password) {
  const data = await apiFetch('/auth/login', {
    method: 'POST',
    body:   JSON.stringify({ email, password })
  });
  if (data.success) { setToken(data.token); setUser(data.user); }
  return data;
}

function apiLogout() { clearAuth(); window.location.href = '/'; }

// ── Patient API ───────────────────────────────────────────────
async function apiGetPatients()          { return apiFetch('/patients'); }
async function apiGetPatient(id)         { return apiFetch('/patients/' + id); }
async function apiTrackPatient(code)     { return apiFetch('/patients/track/' + code); }

async function apiAddPatient(data) {
  return apiFetch('/patients/addPatient', { method: 'POST', body: JSON.stringify(data) });
}

async function apiUpdatePatientStatus(id, data) {
  return apiFetch('/patients/' + id + '/status', { method: 'PUT', body: JSON.stringify(data) });
}

// ── Tracking API ──────────────────────────────────────────────
async function apiUpdateLocation(data) {
  return apiFetch('/tracking/updateLocation', { method: 'POST', body: JSON.stringify(data) });
}
async function apiGetTracking(patientId) { return apiFetch('/tracking/' + patientId); }
async function apiGetLiveAmbulances()   { return apiFetch('/tracking/live/all'); }

// ── Reports API ───────────────────────────────────────────────
async function apiUploadReport(formData) {
  const token = getToken();
  const res   = await fetch(API_BASE + '/reports/uploadReport', {
    method:  'POST',
    headers: { 'Authorization': 'Bearer ' + token },
    body:    formData
  });
  return res.json();
}
async function apiGetReports(patientId) { return apiFetch('/reports/' + patientId); }

// ── Ambulance API ─────────────────────────────────────────────
async function apiGetAmbulances()       { return apiFetch('/ambulances'); }

// ── Doctors API ───────────────────────────────────────────────
async function apiGetDoctors(params = '') { return apiFetch('/doctors' + (params ? '?' + params : '')); }

// ── UI Helpers ────────────────────────────────────────────────
function showAlert(containerId, message, type = 'success') {
  const el = document.getElementById(containerId);
  if (!el) return;
  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  el.innerHTML = `<div class="alert alert-${type}">${icons[type] || ''} ${message}</div>`;
  setTimeout(() => { el.innerHTML = ''; }, 4000);
}

function formatDate(dt) {
  if (!dt) return '—';
  return new Date(dt).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function priorityBadge(p) {
  const labels = { critical: '🔴 Critical', high: '🟠 High', medium: '🟡 Medium', low: '🟢 Low' };
  return `<span class="badge badge-${p}">${labels[p] || p}</span>`;
}

function statusBadge(s) {
  const labels = {
    in_transit: '🚑 In Transit', admitted: '🏥 Admitted',
    stable: '✅ Stable', discharged: '🏠 Discharged', deceased: '💀 Deceased'
  };
  return `<span class="badge badge-${s}">${labels[s] || s}</span>`;
}
