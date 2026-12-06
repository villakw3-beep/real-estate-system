import { Property, CustomerRequest, PropertyMatch, Appointment, Deal, GovernmentRenewal, DashboardStats, PaginatedResponse } from '../types';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

let token = '';

export function setAuthToken(t: string) {
  token = '';
  token = t;
}

export function clearAuthToken() {
  token = '';
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) h['Authorization'] = `Bearer ${token}`;
  return h;
}

async function handleResponse(res: Response) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.message || `خطأ ${res.status}`);
  }
  return res.json();
}

/* ---------- عقارات ---------- */
export function fetchProperties(params?: {
  page?: number; limit?: number; status?: string; purpose?: string;
  governorate?: string; area?: string; type_id?: string; search?: string; is_draft?: boolean;
}) {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.status) qs.set('status', params.status);
  if (params?.purpose) qs.set('purpose', params.purpose);
  if (params?.governorate) qs.set('governorate', params.governorate);
  if (params?.area) qs.set('area', params.area);
  if (params?.type_id) qs.set('type_id', params.type_id);
  if (params?.search) qs.set('search', params.search);
  if (params?.is_draft !== undefined) qs.set('is_draft', String(params.is_draft));
  return fetch(`${API_BASE}/properties?${qs}`, { headers: headers() }).then(handleResponse) as Promise<PaginatedResponse<Property>>;
}

export function fetchProperty(id: string) {
  return fetch(`${API_BASE}/properties/${id}`, { headers: headers() }).then(handleResponse) as Promise<{ data: Property }>;
}

export function createProperty(body: Partial<Property>) {
  return fetch(`${API_BASE}/properties`, { method: 'POST', headers: headers(), body: JSON.stringify(body) }).then(handleResponse) as Promise<{ data: Property }>;
}

export function updateProperty(id: string, body: Partial<Property>) {
  return fetch(`${API_BASE}/properties/${id}`, { method: 'PUT', headers: headers(), body: JSON.stringify(body) }).then(handleResponse) as Promise<{ data: Property }>;
}

export function deleteProperty(id: string) {
  return fetch(`${API_BASE}/properties/${id}`, { method: 'DELETE', headers: headers() }).then(handleResponse);
}

/* ---------- طلبات العملاء ---------- */
export function fetchRequests(params?: { page?: number; limit?: number; status?: string; governorate?: string; area?: string; type_id?: string; search?: string }) {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.status) qs.set('status', params.status);
  if (params?.governorate) qs.set('governorate', params.governorate);
  if (params?.area) qs.set('area', params.area);
  if (params?.type_id) qs.set('type_id', params.type_id);
  if (params?.search) qs.set('search', params.search);
  return fetch(`${API_BASE}/requests?${qs}`, { headers: headers() }).then(handleResponse) as Promise<PaginatedResponse<CustomerRequest>>;
}

export function createRequest(body: Partial<CustomerRequest>) {
  return fetch(`${API_BASE}/requests`, { method: 'POST', headers: headers(), body: JSON.stringify(body) }).then(handleResponse) as Promise<{ data: CustomerRequest }>;
}

export function updateRequest(id: string, body: Partial<CustomerRequest>) {
  return fetch(`${API_BASE}/requests/${id}`, { method: 'PUT', headers: headers(), body: JSON.stringify(body) }).then(handleResponse) as Promise<{ data: CustomerRequest }>;
}

export function deleteRequest(id: string) {
  return fetch(`${API_BASE}/requests/${id}`, { method: 'DELETE', headers: headers() }).then(handleResponse);
}

/* ---------- المطابقة ---------- */
export function fetchMatches(params?: { property_id?: string; client_request_id?: string; status?: string }) {
  const qs = new URLSearchParams();
  if (params?.property_id) qs.set('property_id', params.property_id);
  if (params?.client_request_id) qs.set('client_request_id', params.client_request_id);
  if (params?.status) qs.set('status', params.status);
  return fetch(`${API_BASE}/matching?${qs}`, { headers: headers() }).then(handleResponse) as Promise<{ data: PropertyMatch[] }>;
}

export function suggestMatches(client_request_id: string) {
  return fetch(`${API_BASE}/matching/suggest`, { method: 'POST', headers: headers(), body: JSON.stringify({ client_request_id }) }).then(handleResponse) as Promise<{ data: PropertyMatch[]; count: number }>;
}

export function updateMatchStatus(id: string, status: PropertyMatch['status']) {
  return fetch(`${API_BASE}/matching/${id}/status`, { method: 'PUT', headers: headers(), body: JSON.stringify({ status }) }).then(handleResponse) as Promise<{ data: PropertyMatch }>;
}

/* ---------- المواعيد ---------- */
export function fetchAppointments(params?: { page?: number; limit?: number; status?: string; staff_id?: string; property_id?: string }) {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.status) qs.set('status', params.status);
  if (params?.staff_id) qs.set('staff_id', params.staff_id);
  if (params?.property_id) qs.set('property_id', params.property_id);
  return fetch(`${API_BASE}/appointments?${qs}`, { headers: headers() }).then(handleResponse) as Promise<PaginatedResponse<Appointment>>;
}

export function createAppointment(body: Partial<Appointment>) {
  return fetch(`${API_BASE}/appointments`, { method: 'POST', headers: headers(), body: JSON.stringify(body) }).then(handleResponse) as Promise<{ data: Appointment }>;
}

export function updateAppointment(id: string, body: Partial<Appointment>) {
  return fetch(`${API_BASE}/appointments/${id}`, { method: 'PUT', headers: headers(), body: JSON.stringify(body) }).then(handleResponse) as Promise<{ data: Appointment }>;
}

export function deleteAppointment(id: string) {
  return fetch(`${API_BASE}/appointments/${id}`, { method: 'DELETE', headers: headers() }).then(handleResponse);
}
/* ---------- الصفقات ---------- */
export function fetchDeals(params?: { page?: number; limit?: number; status?: string; type?: string; staff_id?: string }) {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.status) qs.set('status', params.status);
  if (params?.type) qs.set('type', params.type);
  if (params?.staff_id) qs.set('staff_id', params.staff_id);
  return fetch(`${API_BASE}/deals?${qs}`, { headers: headers() }).then(handleResponse) as Promise<PaginatedResponse<Deal>>;
}

export function fetchDealStats() {
  return fetch(`${API_BASE}/deals/stats`, { headers: headers() }).then(handleResponse) as Promise<{ data: any }>;
}

export function createDeal(body: Partial<Deal>) {
  return fetch(`${API_BASE}/deals`, { method: 'POST', headers: headers(), body: JSON.stringify(body) }).then(handleResponse) as Promise<{ data: Deal }>;
}

export function updateDeal(id: string, body: Partial<Deal>) {
  return fetch(`${API_BASE}/deals/${id}`, { method: 'PUT', headers: headers(), body: JSON.stringify(body) }).then(handleResponse) as Promise<{ data: Deal }>;
}

export function deleteDeal(id: string) {
  return fetch(`${API_BASE}/deals/${id}`, { method: 'DELETE', headers: headers() }).then(handleResponse);
}

/* ---------- التجديدات الحكومية ---------- */
export function fetchRenewals(params?: { page?: number; limit?: number; status?: string; renewal_type?: string; deal_id?: string }) {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.status) qs.set('status', params.status);
  if (params?.renewal_type) qs.set('renewal_type', params.renewal_type);
  if (params?.deal_id) qs.set('deal_id', params.deal_id);
  return fetch(`${API_BASE}/renewals?${qs}`, { headers: headers() }).then(handleResponse) as Promise<PaginatedResponse<GovernmentRenewal>>;
}

export function fetchUpcomingRenewals() {
  return fetch(`${API_BASE}/renewals/upcoming`, { headers: headers() }).then(handleResponse) as Promise<{ data: GovernmentRenewal[] }>;
}

export function createRenewal(body: Partial<GovernmentRenewal>) {
  return fetch(`${API_BASE}/renewals`, { method: 'POST', headers: headers(), body: JSON.stringify(body) }).then(handleResponse) as Promise<{ data: GovernmentRenewal }>;
}

export function updateRenewal(id: string, body: Partial<GovernmentRenewal>) {
  return fetch(`${API_BASE}/renewals/${id}`, { method: 'PUT', headers: headers(), body: JSON.stringify(body) }).then(handleResponse) as Promise<{ data: GovernmentRenewal }>;
}

export function deleteRenewal(id: string) {
  return fetch(`${API_BASE}/renewals/${id}`, { method: 'DELETE', headers: headers() }).then(handleResponse);
}

/* ---------- التقارير ---------- */
export function fetchDashboardStats() {
  return fetch(`${API_BASE}/reports/dashboard`, { headers: headers() }).then(handleResponse) as Promise<{ data: DashboardStats }>;
}

export function fetchOverdueRenewals() {
  return fetch(`${API_BASE}/reports/renewals-overdue`, { headers: headers() }).then(handleResponse) as Promise<{ data: GovernmentRenewal[] }>;
}

/* ---------- المصادقة ---------- */
export function login(email: string, password: string) {
  return fetch(`${API_BASE}/auth/login`, { method: 'POST', headers: headers(), body: JSON.stringify({ email, password }) }).then(handleResponse) as Promise<{ data: { access_token: string; refresh_token: string; user: any } }>;
}

export function me() {
  return fetch(`${API_BASE}/auth/me`, { headers: headers() }).then(handleResponse) as Promise<{ data: { id: string; email: string | null; profile: any } }>;
}

}
