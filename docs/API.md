# API reference

Base path: `/api`. Send JSON for mutations and `Origin` equal to `APP_ORIGIN`. Use the returned session cookie on subsequent requests. Responses are `{ "data": ... }`; collections also include `meta: {total, page, pageSize}`. Errors are `{ "error": { "message": "...", "fields": {"field": "message"} } }`; `fields` is present for validation errors. All API responses disable caching.

## Authentication

| Method / path          | Authorization          | Body / result                                                                                                   |
| ---------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| POST `/auth/register`  | Public                 | `{name,email,address,password}` → 201 public user, always USER. Unknown fields including role are rejected.     |
| POST `/auth/login`     | Public                 | `{email,password}` → 200 public user and HttpOnly session cookie.                                               |
| GET `/auth/me`         | Any authenticated role | Current public user.                                                                                            |
| POST `/auth/logout`    | Any authenticated role | `{}` → session revoked, cookie cleared.                                                                         |
| PATCH `/auth/password` | Any authenticated role | `{currentPassword,newPassword}` → verifies current password, revokes all sessions, clears cookie. Log in again. |

Public users contain `id,name,email,address,role,createdAt`. Password hashes and session internals are never included. Incorrect email and password share the same 401 message.

## Administrator

| Method / path          | Body / result                                                                                                                           |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| GET `/admin/dashboard` | `{users,stores,ratings}`, calculated with database counts in one consistent transaction.                                                |
| GET `/admin/users`     | User collection; filters `name,email,address,role`; sort `name,email,address,role`.                                                     |
| POST `/admin/users`    | `{name,email,address,password,role}` → 201 public user. Role: ADMIN, USER or STORE_OWNER.                                               |
| GET `/admin/users/:id` | Public user plus `store: {id,name,averageRating,ratingCount}` or null. Unknown UUID → 404.                                              |
| GET `/admin/stores`    | Store collection; filters `name,email,address`; sort `name,email,address,averageRating`.                                                |
| POST `/admin/stores`   | `{name,email,address,ownerId?}` or `{name,email,address,owner?:{name,email,address,password}}` → 201 store. Use at most one owner mode. |

All routes above require ADMIN. Owner creation and store creation are transactional. Only STORE_OWNER accounts without an existing store may be assigned. A conflicting owner/email returns 409; an absent/wrong-role owner returns 422. An omitted owner is permitted.

## Member stores and ratings

| Method / path            | Body / result                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------------- |
| GET `/stores`            | Store collection, filters `name,address`, sort `name,address,averageRating`.                 |
| GET `/stores/:id`        | One store, or 404.                                                                           |
| PUT `/stores/:id/rating` | `{rating: 1}` through `{rating: 5}` → 200 updated store aggregate and current member rating. |

These routes require USER. Each store includes `id,name,email,address,ownerId,createdAt,updatedAt,averageRating,ratingCount,myRating`. `averageRating` and `myRating` are null when absent. The owner ID is an identifier, not private contact information. Rating input is an integer JSON number; strings, decimals, unknown fields and missing values are rejected. The authenticated user's ID is always authoritative. PUT updates the existing unique row and returns 200 for both first submission and modification.

## Store owner

| Method / path          | Result                                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------------------- |
| GET `/owner/dashboard` | `{store,averageRating,ratingCount}`; store is null when unassigned.                                       |
| GET `/owner/ratings`   | Collection of `{id,user:{name},rating,createdAt,updatedAt}`. Filter `name`; sort `name,rating,updatedAt`. |

These routes require STORE_OWNER. Store scope comes only from the authenticated user; passing a storeId is rejected. No rater email, address, password or session data is returned. Empty/unassigned stores produce empty collections and a null average.

## List parameters

All list routes accept `page` (integer ≥1, maximum 100000), `pageSize` (1–50, default 10), `direction` (`asc`/`desc`) and the route's whitelisted `sort`. Default sort is `name asc`, except owner ratings (`updatedAt desc`). Unknown query keys and sort fields return 422. Filters combine with AND and are case-insensitive. Store filters escape LIKE wildcards for literal matching; admin user and owner-name filters use Prisma `contains`, where SQL wildcard behavior applies. Page totals count the entire filtered result. Out-of-range pages return empty data with accurate totals. Null averages sort last; ID breaks ties. Roles sort in enum order ADMIN, USER, STORE_OWNER.

Example: `GET /admin/users?name=sharma&address=pune&role=USER&sort=email&direction=desc&page=1&pageSize=10`.

Example rating response:

```json
{
  "data": {
    "id": "<store-uuid>",
    "name": "The Cornerstone Bookshop",
    "email": "store1@storerate.local",
    "address": "12 Park Avenue, Mumbai, Maharashtra",
    "ownerId": "<owner-uuid>",
    "createdAt": "2026-12-02T00:00:00.000Z",
    "updatedAt": "2026-12-02T00:00:00.000Z",
    "averageRating": 4.5,
    "ratingCount": 2,
    "myRating": 5
  }
}
```

## Status codes and health

200 success; 201 created; 400 malformed JSON/wrong current password; 401 missing, revoked, expired or invalid authentication; 403 wrong role/origin; 404 missing resource; 409 duplicate/conflict; 413 oversized body; 415 unsupported mutation content type; 422 invalid input; 429 login/signup limit; 500 safe unexpected error; 503 database unavailable.

`GET /health` is public and performs `SELECT 1`; it returns `{data:{status:"ok"}}` or 503 without database details. Missing API endpoints return JSON 404. A direct browser URL never grants API permission.
