// Datenformat der Datenbankdatei (apptracker.json), Schema 15. Nur Typen für
// "npm run typecheck"; zur Laufzeit wird diese Datei nicht geladen.
// Zeitpunkte sind ISO-Zeitstempel, Tage "JJJJ-MM-TT". IDs beginnen bei 1,
// 0 steht für "fehlte in der Datei".

export interface Meta {
  schemaVersion: number;
  nextApplicationId: number;
  nextContactId: number;
  nextActivityId: number;
  nextTagId: number;
  nextCompanyId: number;
  nextDocumentId: number;
  nextProofSubmissionId: number;
  nextExpenseId: number;
}

export interface Settings {
  applicant_name: string | null;
  customer_number: string | null;
  bg_number: string | null;
  monthly_goal: number | null;
  proof_due_day: number | null;
  follow_up_days: number;
  no_response_days: number;
  upcoming_days: number;
  event_minutes: number;
  reminders_enabled: boolean;
  cost_reminders_enabled: boolean;
  theme: "system" | "dark" | "light" | null;
}

export interface StatusChange {
  from: string | null;
  to: string;
  at: string;
}

// Die Felder aus APPLICATION_FIELDS (src/applicationFields.js). Auswahlfelder
// speichern stabile Schlüssel.
export interface ApplicationFields {
  applied_at: string | null;
  channel: string | null;
  source: string | null;
  placement_proposal: boolean;
  vv_number: string | null;
  vv_response_due: string | null;
  employer_street: string | null;
  employer_zip: string | null;
  employer_city: string | null;
  location: string | null;
  work_mode: string | null;
  employment_type: string | null;
  salary_range: string | null;
  reference_number: string | null;
  closed_at: string | null;
  archived: boolean;
  deadline: string | null;
  follow_up_at: string | null;
  job_ad_text: string | null;
}

export interface Application extends ApplicationFields {
  id: number;
  company: string;
  role: string | null;
  status: string; // Schlüssel aus src/statusOptions.json
  url: string | null;
  notes: string | null;
  status_history: StatusChange[];
  company_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface Company {
  id: number;
  name: string;
  street: string | null;
  zip: string | null;
  city: string | null;
  website: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Contact {
  id: number;
  company_id: number | null;
  name: string;
  email: string | null;
  phone: string | null;
  title: string | null;
  linkedin: string | null;
  created_at: string;
}

export interface Prep {
  questions: string | null;
  salary: string | null;
  travel: string | null;
  checklist: { text: string; done: boolean }[];
}

export interface Activity {
  id: number;
  application_id: number;
  type: string; // Schlüssel aus src/activityTypes.js
  type_detail: string | null; // nur bei "other"
  date: string | null;
  notes: string | null;
  location: string | null;
  participants: string | null;
  outcome: string | null;
  prep: Prep | null;
  cost_request: "requested" | "not_needed" | null; // Reisekosten-Antrag
  created_at: string;
}

export interface Tag {
  id: number;
  name: string;
}

export interface ApplicationTag {
  application_id: number;
  tag_id: number;
}

export interface ContactApplication {
  contact_id: number;
  application_id: number;
}

export interface DocumentEntry {
  id: number;
  application_id: number;
  kind: string; // Wert aus DOCUMENT_KINDS (rows.js)
  original_name: string;
  stored_name: string;
  size: number;
  created_at: string;
}

export interface ProofSubmission {
  id: number;
  exported_at: string;
  period_from: string;
  period_to: string;
  format: "pdf" | "csv";
  count: number;
  application_ids: number[];
  entries: { id: number; applied_at: string | null; company: string; role: string }[];
}

export interface Expense {
  id: number;
  application_id: number | null;
  deleted_application: string | null; // Bezeichnung, falls die Bewerbung gelöscht ist
  date: string;
  kind: string; // Wert aus EXPENSE_KINDS (src/expenses.mjs)
  description: string | null;
  amount_cents: number;
  claim_status: string; // Wert aus CLAIM_STATUSES (src/expenses.mjs)
  created_at: string;
}

export interface TrashEntry {
  deleted_at: string;
  application: Application;
  activities: Activity[];
  documents: DocumentEntry[];
  contact_ids: number[];
  tag_names: string[];
}

export interface State {
  meta: Meta;
  settings: Settings;
  companies: Company[];
  applications: Application[];
  contacts: Contact[];
  contactApplications: ContactApplication[];
  activities: Activity[];
  tags: Tag[];
  applicationTags: ApplicationTag[];
  documents: DocumentEntry[];
  proofSubmissions: ProofSubmission[];
  expenses: Expense[];
  trash: TrashEntry[];
}

// Ein noch ungeprüfter Eintrag aus der Datei.
export type RawRow = Record<string, any>;

// Zählt beim Einlesen die Einträge, die nicht übernommen werden.
export interface LoadReport {
  droppedRows: number;
}

// Was beim Laden schiefging (für die Meldung in der Oberfläche).
export interface Recovery {
  error: string | null;
  missing: boolean;
  droppedRows: number;
  corruptCopyPath: string | null;
  restoredFrom: string | null;
  readOnly: boolean;
  newerSchema?: boolean;
}

export interface Database {
  driverType: "json";
  memory: boolean;
  path: string | null; // null bei memory
  state: State;
  recovery: Recovery | null;
  readOnly: boolean;
  backupRotated: boolean;
  backupError: string | null;
  onBackupError: ((message: string) => void) | null;
  timedBackupDay: string | null;
  now: (() => Date) | null;
  batchDepth: number;
  pendingWrite?: boolean;
}
