export type Role = "admin" | "member";

export type Profile = {
  id: string;
  display_name: string;
  role: Role;
  created_at: string;
};

export type Tag = {
  id: string;
  name: string;
};

export type Card = {
  id: string;
  created_by: string | null;
  image_path: string | null;
  name: string;
  name_kana: string | null;
  company: string;
  department: string | null;
  title: string | null;
  email: string | null;
  phone: string | null;
  phone_mobile: string | null;
  address: string | null;
  received_at: string | null;
  memo: string | null;
  created_at: string;
  updated_at: string;
};

export type CardListItem = Card & {
  tags: Tag[];
  created_by_name: string | null;
};

export type OcrFields = {
  name: string | null;
  name_kana: string | null;
  company: string | null;
  department: string | null;
  title: string | null;
  email: string | null;
  phone: string | null;
  phone_mobile: string | null;
  address: string | null;
};

export type DuplicateCandidate = {
  id: string;
  name: string;
  company: string;
  title: string | null;
  created_at: string;
  created_by_name: string | null;
};

export type AdminUserRow = {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  status: "active" | "invited" | "banned";
  mfaEnrolled: boolean;
  lastSignInAt: string | null;
  isSelf: boolean;
};
