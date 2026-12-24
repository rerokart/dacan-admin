// Login data keys. Kept apart from enums.ts (which uses TypeScript enums) so token.ts
// and its node test load without a TypeScript transform.

/** The auth cookie holding the admin's access token. */
export const ACCESS_TOKEN_NAME = "rerokart_admin_access_token";
