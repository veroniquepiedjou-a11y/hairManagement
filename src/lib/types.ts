export type Service = { id: string; name: string; description: string | null; price: number | null; duration: number; category: string; is_active: boolean };
export type Client = {
  id: string; full_name: string; phone: string | null; email: string | null; birth_date: string | null;
  first_visit_date: string | null; notes: string | null; hair_preferences: string | null; preferences_consent: boolean;
};
export type Appointment = {
  id: string; appointment_date: string; start_time: string; end_time: string; status: string;
  salon_client_id: string | null; service_id: string | null; employee_id: string | null; hairstyle_type: string; hairstyle_description: string;
  additional_notes: string | null; clients: { full_name: string; phone: string | null } | null;
};
export type Balance = {
  id: string; client_id: string; client_name: string; service_label: string; visit_date: string; comment: string | null;
  amount_due: number; amount_paid: number; balance: number;
};
export type Employee = { id: string; full_name: string; phone: string | null; email: string | null; access: "GERANT" | "COIFFEUR"; is_active: boolean; user_id: string | null };
export type Membership = { salon_id: string; access: "PROPRIETAIRE" | "GERANT" | "COIFFEUR"; employee_id: string | null };
