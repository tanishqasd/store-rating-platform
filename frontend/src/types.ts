export type Role = 'ADMIN' | 'USER' | 'STORE_OWNER';
export type User = {
  id: string;
  name: string;
  email: string;
  address: string;
  role: Role;
  createdAt: string;
  store?: {
    id: string;
    name: string;
    averageRating: number | null;
    ratingCount: number;
  } | null;
};
export type Store = {
  id: string;
  name: string;
  email: string;
  address: string;
  averageRating: number | null;
  ratingCount: number;
  myRating: number | null;
};
export type Rating = {
  id: string;
  rating: number;
  createdAt: string;
  updatedAt: string;
  user: { name: string };
};
export type List<T> = {
  data: T[];
  meta: { total: number; page: number; pageSize: number };
};
