export type Role = 'admin' | 'agent' | 'partner' | 'client';

export interface StaffProfile {
  id: string;
  auth_user_id?: string | null;
  username: string;
  email: string;
  name: string;
  phone: string;
  role: Role;
  role_label: string;
  permissions: string[];
  active: boolean;
  version: number;
  created_at: string;
  updated_at: string;
  updated_by?: string | null;
}

export interface Property {
  id: string;
  code: string;
  type_id?: string | null;
  purpose: 'sale' | 'rent';
  status: 'available' | 'sold' | 'rented' | 'pending';
  is_draft: boolean;
  governorate: string;
  area: string;
  civil_number: string;
  price: number;
  size: number;
  source_type: string;
  marketer_id?: string | null;
  partner_id?: string | null;
  external_broker_id?: string | null;
  data: Record<string, unknown>;
  version: number;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
  updated_by?: string | null;
}

export interface CustomerRequest {
  id: string;
  client_name: string;
  phone: string;
  type_id?: string | null;
  governorate: string;
  area: string;
  status: 'active' | 'matched' | 'closed';
  min_price: number;
  max_price: number;
  data: Record<string, unknown>;
  version: number;
  created_at: string;
  updated_at: string;
  updated_by?: string | null;
}

export interface PropertyMatch {
  id: string;
  property_id: string;
  client_request_id: string;
  score: number;
  match_reason: string;
  status: 'suggested' | 'contacted' | 'accepted' | 'rejected';
  created_at: string;
  updated_at: string;
  updated_by?: string | null;
}

export interface Appointment {
  id: string;
  property_id: string;
  client_request_id?: string | null;
  staff_id?: string | null;
  scheduled_at: string;
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  notes: string;
  created_at: string;
  updated_at: string;
  updated_by?: string | null;
}

export interface Deal {
  id: string;
  property_id: string;
  client_request_id?: string | null;
  staff_id?: string | null;
  type: 'sale' | 'rent';
  price: number;
  commission: number;
  currency: string;
  contract_date?: string | null;
  expiry_date?: string | null;
  status: 'draft' | 'active' | 'completed' | 'cancelled';
  contract_url: string;
  created_at: string;
  updated_at: string;
  updated_by?: string | null;
}

export interface GovernmentRenewal {
  id: string;
  deal_id: string;
  renewal_type: 'residency' | 'commercial_registration' | 'municipality' | 'trade_license' | 'other';
  due_date: string;
  status: 'pending' | 'completed' | 'overdue';
  amount: number;
  currency: string;
  notes: string;
  created_at: string;
  updated_at: string;
  updated_by?: string | null;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: Pagination;
}

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}
